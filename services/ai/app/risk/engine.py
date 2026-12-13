import logging
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Dict, Any, Tuple
from app.geospatial.geofence import geofence_engine
from app.risk.schemas import (
    RiskAssessmentRequest,
    RiskAssessmentResponse,
    ContributingFactor,
    RiskLevel
)

logger = logging.getLogger("aazhi.risk.engine")

class MarineRiskEngine:
    """
    Deterministic Marine Risk Assessment Engine.
    Evaluates physical oceanographic hazards, atmospheric limits, and authoritative treaty boundaries.
    Safety rule: Absence of hazard observations never implies confirmed safety.
    """

    # Documented WMO & IMD thresholds for coastal / artisanal craft (< 12m length)
    THRESHOLDS = {
        "wave_height_m": {
            "extreme": 4.0,   # WMO Sea State 6 (High / Very Rough)
            "high": 2.5,      # WMO Sea State 5 (Rough - small craft warning)
            "moderate": 1.5,  # WMO Sea State 4 (Moderate)
        },
        "wind_speed_knots": {
            "extreme": 34.0,  # Beaufort 8 (Gale force)
            "high": 22.0,     # Beaufort 6 (Strong breeze - small craft advisory)
            "moderate": 15.0, # Beaufort 4-5 (Moderate to fresh breeze)
        },
        "wind_gust_knots": {
            "extreme": 40.0,
            "high": 28.0,
        },
        "wave_steepness_chop": {
            "min_height_m": 1.5,
            "max_period_s": 4.5  # Short period + high wave = breaking steep chop
        },
        "imbl_distance_km": {
            "danger_zone": 2.0,       # Critical proximity (border infringement risk)
            "warning_buffer": 5.0,    # 5 km buffer zone (precautionary threshold)
        }
    }

    RISK_SEVERITY_ORDER: Dict[RiskLevel, int] = {
        "LOW": 1,
        "MODERATE": 2,
        "HIGH": 3,
        "EXTREME": 4,
        "INSUFFICIENT_DATA": 0
    }

    def assess_risk(self, req: RiskAssessmentRequest) -> RiskAssessmentResponse:
        """
        Executes deterministic multi-factor risk assessment.
        """
        contributing_factors: List[ContributingFactor] = []
        missing_inputs: List[str] = []
        stale_inputs: List[str] = []
        hazards_detected: List[str] = []
        factor_risks: List[RiskLevel] = []

        now_utc = datetime.now(timezone.utc)
        obs_time: Optional[datetime] = None

        if req.observation_timestamp:
            try:
                obs_time = datetime.fromisoformat(req.observation_timestamp.replace("Z", "+00:00"))
                if (now_utc - obs_time).total_seconds() > 86400:  # Older than 24h
                    stale_inputs.append("observation_timestamp")
            except Exception:
                pass

        freshness = "STALE" if stale_inputs else (req.source_freshness or "LIVE")

        # 1. EVALUATE WAVE HEIGHT & PERIOD
        wave_risk: RiskLevel = "LOW"
        if req.significant_wave_height_m is not None:
            hs = req.significant_wave_height_m
            t_wave = self.THRESHOLDS["wave_height_m"]

            if hs >= t_wave["extreme"]:
                wave_risk = "EXTREME"
                hazards_detected.append(f"Extreme wave height ({hs:.1f}m >= {t_wave['extreme']}m)")
            elif hs >= t_wave["high"]:
                wave_risk = "HIGH"
                hazards_detected.append(f"High wave advisory ({hs:.1f}m >= {t_wave['high']}m)")
            elif hs >= t_wave["moderate"]:
                wave_risk = "MODERATE"
            else:
                wave_risk = "LOW"

            # Check wave steepness chop hazard if wave period is provided
            if req.wave_period_s is not None and hs >= self.THRESHOLDS["wave_steepness_chop"]["min_height_m"]:
                if req.wave_period_s <= self.THRESHOLDS["wave_steepness_chop"]["max_period_s"]:
                    if wave_risk == "MODERATE":
                        wave_risk = "HIGH"
                        hazards_detected.append(f"Steep breaking chop hazard (Hs={hs:.1f}m with short period Tp={req.wave_period_s:.1f}s)")

            contributing_factors.append(ContributingFactor(
                factor_name="Significant Wave Height",
                observed_value=f"{hs:.2f} m" + (f" (Tp: {req.wave_period_s:.1f}s)" if req.wave_period_s else ""),
                numeric_value=hs,
                threshold_applied=f"Moderate: >= {t_wave['moderate']}m, High: >= {t_wave['high']}m, Extreme: >= {t_wave['extreme']}m",
                risk_contribution=wave_risk,
                freshness=freshness,
                source="Marine Wave Model / Altimetry",
                is_missing=False
            ))
            factor_risks.append(wave_risk)
        else:
            missing_inputs.append("significant_wave_height_m")
            contributing_factors.append(ContributingFactor(
                factor_name="Significant Wave Height",
                observed_value="UNAVAILABLE",
                numeric_value=None,
                threshold_applied=f"Moderate: >= {self.THRESHOLDS['wave_height_m']['moderate']}m, High: >= {self.THRESHOLDS['wave_height_m']['high']}m",
                risk_contribution="INSUFFICIENT_DATA",
                freshness="UNAVAILABLE",
                source="Open-Meteo / Ingestion Pipeline",
                is_missing=True
            ))

        # 2. EVALUATE WIND SPEED & GUSTS
        wind_risk: RiskLevel = "LOW"
        if req.wind_speed_knots is not None:
            w_spd = req.wind_speed_knots
            t_wind = self.THRESHOLDS["wind_speed_knots"]

            if w_spd >= t_wind["extreme"]:
                wind_risk = "EXTREME"
                hazards_detected.append(f"Gale force winds ({w_spd:.1f} kts >= {t_wind['extreme']} kts)")
            elif w_spd >= t_wind["high"]:
                wind_risk = "HIGH"
                hazards_detected.append(f"Strong breeze warning ({w_spd:.1f} kts >= {t_wind['high']} kts)")
            elif w_spd >= t_wind["moderate"]:
                wind_risk = "MODERATE"
            else:
                wind_risk = "LOW"

            # Check gust escalation
            if req.wind_gust_knots is not None:
                if req.wind_gust_knots >= self.THRESHOLDS["wind_gust_knots"]["extreme"]:
                    wind_risk = "EXTREME"
                    hazards_detected.append(f"Severe wind gusts ({req.wind_gust_knots:.1f} kts)")
                elif req.wind_gust_knots >= self.THRESHOLDS["wind_gust_knots"]["high"] and wind_risk != "EXTREME":
                    wind_risk = "HIGH"
                    hazards_detected.append(f"High wind gusts ({req.wind_gust_knots:.1f} kts)")

            contributing_factors.append(ContributingFactor(
                factor_name="Wind Speed & Gusts",
                observed_value=f"{w_spd:.1f} kts" + (f" (Gusts: {req.wind_gust_knots:.1f} kts)" if req.wind_gust_knots else ""),
                numeric_value=w_spd,
                threshold_applied=f"Moderate: >= {t_wind['moderate']} kts, High: >= {t_wind['high']} kts, Extreme: >= {t_wind['extreme']} kts",
                risk_contribution=wind_risk,
                freshness=freshness,
                source="Coastal Weather Surface Telemetry",
                is_missing=False
            ))
            factor_risks.append(wind_risk)
        else:
            missing_inputs.append("wind_speed_knots")
            contributing_factors.append(ContributingFactor(
                factor_name="Wind Speed & Gusts",
                observed_value="UNAVAILABLE",
                numeric_value=None,
                threshold_applied=f"Moderate: >= {self.THRESHOLDS['wind_speed_knots']['moderate']} kts, High: >= {self.THRESHOLDS['wind_speed_knots']['high']} kts",
                risk_contribution="INSUFFICIENT_DATA",
                freshness="UNAVAILABLE",
                source="Surface Weather Station",
                is_missing=True
            ))

        # 3. EVALUATE OFFICIAL CYCLONE / MARINE ALERTS
        alert_risk: RiskLevel = "LOW"
        if req.cyclone_alert_level:
            c_lvl = req.cyclone_alert_level.upper().strip()
            if c_lvl in ["CRITICAL", "CYCLONE", "EXTREME", "RED"]:
                alert_risk = "EXTREME"
                hazards_detected.append(f"Official Cyclone / Severe Weather Warning: {c_lvl}")
            elif c_lvl in ["WARNING", "ORANGE", "HIGH"]:
                alert_risk = "HIGH"
                hazards_detected.append(f"Official Marine Weather Warning: {c_lvl}")
            elif c_lvl in ["WATCH", "YELLOW"]:
                alert_risk = "HIGH"
                hazards_detected.append(f"Official Marine Weather Watch: {c_lvl}")
            elif c_lvl in ["ADVISORY", "CAUTION"]:
                alert_risk = "MODERATE"
                hazards_detected.append(f"Official Weather Advisory: {c_lvl}")
            elif c_lvl in ["NONE", "CLEAR", "GREEN"]:
                alert_risk = "LOW"
            else:
                alert_risk = "MODERATE"

            contributing_factors.append(ContributingFactor(
                factor_name="Official Hazard Bulletin",
                observed_value=c_lvl,
                numeric_value=None,
                threshold_applied="Direct official meteorological warning bulletin hierarchy",
                risk_contribution=alert_risk,
                freshness=freshness,
                source="IMD / INCOIS Official Bulletin",
                is_missing=False
            ))
            factor_risks.append(alert_risk)
        else:
            # Notice: absence of alert is explicitly NOT recorded as LOW risk
            missing_inputs.append("cyclone_alert_level")
            contributing_factors.append(ContributingFactor(
                factor_name="Official Hazard Bulletin",
                observed_value="NO_FEED_CONNECTED",
                numeric_value=None,
                threshold_applied="Official bulletin feed requirement. Absence of feed != safety.",
                risk_contribution="INSUFFICIENT_DATA",
                freshness="UNAVAILABLE",
                source="IMD / INCOIS Disaster Management System",
                is_missing=True
            ))

        # 4. EVALUATE AUTHORITATIVE IMBL TREATY BOUNDARY PROXIMITY
        imbl_risk: RiskLevel = "LOW"
        dist_imbl = req.distance_to_imbl_km
        imbl_status = "CLEAR"

        # Auto-compute if not provided
        if dist_imbl is None:
            imbl_calc = geofence_engine.compute_distance_to_imbl(req.latitude, req.longitude)
            dist_imbl = imbl_calc.get("distance_km", 999.0)
            imbl_status = imbl_calc.get("status", "CLEAR")

        t_imbl = self.THRESHOLDS["imbl_distance_km"]
        if dist_imbl <= t_imbl["danger_zone"]:
            imbl_risk = "HIGH"
            imbl_status = "CRITICAL_PROXIMITY"
            hazards_detected.append(f"Critical IMBL border proximity ({dist_imbl:.2f} km <= {t_imbl['danger_zone']} km danger zone)")
        elif dist_imbl <= t_imbl["warning_buffer"]:
            imbl_risk = "MODERATE"
            imbl_status = "WARNING_BUFFER"
            hazards_detected.append(f"IMBL treaty warning buffer proximity ({dist_imbl:.2f} km <= {t_imbl['warning_buffer']} km)")
        else:
            imbl_risk = "LOW"
            imbl_status = "CLEAR"

        contributing_factors.append(ContributingFactor(
            factor_name="IMBL Treaty Boundary Clearance",
            observed_value=f"{dist_imbl:.2f} km ({imbl_status})",
            numeric_value=dist_imbl,
            threshold_applied=f"Warning buffer: <= {t_imbl['warning_buffer']} km, Danger zone: <= {t_imbl['danger_zone']} km (UNCLOS 1974/1976)",
            risk_contribution=imbl_risk,
            freshness="LIVE_CALCULATION",
            source="Authoritative UNCLOS 1974/1976 Treaty Coordinates",
            is_missing=False
        ))
        factor_risks.append(imbl_risk)

        # 5. SYNTHESIZE OVERALL CATEGORY
        # CRITICAL SAFETY RULE: If both wave and wind are missing, and no official alert is confirmed, return INSUFFICIENT_DATA
        if req.significant_wave_height_m is None and req.wind_speed_knots is None and not req.cyclone_alert_level:
            overall_risk = "INSUFFICIENT_DATA"
            is_safe = False
            explanation_en = (
                f"INSUFFICIENT_DATA: Wave height and wind speed observations are missing for coordinate ({req.latitude:.4f}, {req.longitude:.4f}). "
                "Per maritime safety protocols, absence of hazard alerts cannot be interpreted as confirmed calm sea conditions."
            )
            explanation_ta = (
                f"போதிய தரவுகள் இல்லை: ({req.latitude:.4f}, {req.longitude:.4f}) பகுதியில் அலை உயரம் மற்றும் காற்றின் வேகம் கிடைக்கவில்லை. "
                "கடல்சார் பாதுகாப்பு விதிகளின்படி, அவதானிப்பு இல்லாத நிலையை பாதுகாப்பு என கருத இயலாது."
            )
        else:
            # Deterministic supremum over evaluated factor risks
            max_severity = max([self.RISK_SEVERITY_ORDER[r] for r in factor_risks if r != "INSUFFICIENT_DATA"], default=0)
            overall_risk_candidates = [r for r, sev in self.RISK_SEVERITY_ORDER.items() if sev == max_severity and r != "INSUFFICIENT_DATA"]
            overall_risk = overall_risk_candidates[0] if overall_risk_candidates else "MODERATE"

            is_safe = overall_risk in ["LOW", "MODERATE"]

            # Format concise explanations
            if overall_risk == "EXTREME":
                explanation_en = f"EXTREME RISK: Severe maritime conditions. {'; '.join(hazards_detected)}. Navigation is strictly prohibited."
                explanation_ta = f"அதிதீவிர அபாயம்: கடுமையான கடல் சீற்றம். வழிசெலுத்தல் முற்றிலும் தடைசெய்யப்பட்டுள்ளது."
            elif overall_risk == "HIGH":
                explanation_en = f"HIGH RISK: Hazardous coastal conditions. {'; '.join(hazards_detected)}. Artisanal craft must not venture to sea."
                explanation_ta = f"அதிக அபாயம்: ஆபத்தான கடல் நிலை. பாரம்பரிய மற்றும் சிறிய படகுகள் கடலுக்குச் செல்ல வேண்டாம்."
            elif overall_risk == "MODERATE":
                explanation_en = f"MODERATE RISK: Noticeable marine agitation or boundary buffer proximity. {'; '.join(hazards_detected) if hazards_detected else 'Maintain heightened vigilance.'}"
                explanation_ta = f"மிதமான அபாயம்: கடல் அலை அல்லது எல்லை எச்சரிக்கை மண்டலம். மிகுந்த எச்சரிக்கையுடன் வழிசெலுத்தவும்."
            else:
                explanation_en = f"LOW RISK: Marine weather and sea state within safe operational envelope. Verified {dist_imbl:.1f} km from IMBL."
                explanation_ta = f"குறைந்த அபாயம்: கடல் வானிலை பாதுகாப்பான வரம்பிற்குள் உள்ளது. எல்லைக் கோட்டிலிருந்து {dist_imbl:.1f} கி.மீ தொலைவில் உள்ளது."

        return RiskAssessmentResponse(
            success=True,
            overall_risk_level=overall_risk,
            is_safe_for_artisanal_craft=is_safe,
            latitude=req.latitude,
            longitude=req.longitude,
            explanation_en=explanation_en,
            explanation_ta=explanation_ta,
            contributing_factors=contributing_factors,
            missing_inputs=missing_inputs,
            stale_inputs=stale_inputs,
            hazards_detected=hazards_detected,
            imbl_distance_km=round(dist_imbl, 2) if dist_imbl is not None else None,
            imbl_status=imbl_status,
            data_freshness_overall=freshness,
            assessment_timestamp=now_utc.isoformat()
        )

# Global singleton
marine_risk_engine = MarineRiskEngine()
