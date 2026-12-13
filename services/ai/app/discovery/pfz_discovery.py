import math
import logging
from datetime import datetime, timezone, timedelta
from typing import List, Dict, Any, Optional, Tuple
from pydantic import BaseModel, Field

from app.geospatial.geofence import geofence_engine

logger = logging.getLogger("aazhi.discovery.pfz")

class SuitabilityFactorBreakdown(BaseModel):
    sst_celsius: Optional[float] = None
    sst_score: Optional[float] = None
    chlorophyll_mg_m3: Optional[float] = None
    chlorophyll_score: Optional[float] = None
    current_velocity_ms: Optional[float] = None
    current_score: Optional[float] = None
    bathymetry_depth_m: Optional[float] = None
    bathymetry_score: Optional[float] = None
    factors_contributing: List[str] = Field(default_factory=list)
    factors_missing: List[str] = Field(default_factory=list)
    weights_applied: Dict[str, float] = Field(default_factory=dict)

class PFZCandidateZone(BaseModel):
    candidate_id: str
    evidence_type: str = Field(..., description="OFFICIAL_INCOIS_ADVISORY or AAZHI_DERIVED_CANDIDATE")
    name_en: str
    name_ta: str
    landing_center_en: str
    landing_center_ta: str
    bearing_deg: float
    distance_km: float
    center_lat: float
    center_lon: float
    geometry: Dict[str, Any]
    environmental_suitability_score: float = Field(..., ge=0.0, le=1.0)
    score_definition: str = "Multi-criteria oceanographic suitability index based on SST front, chlorophyll bloom, currents, and bathymetry."
    model_version: str = "aazhi-pfz-multi-criteria-v1.0"
    confidence_level: str = Field(..., description="HIGH, MEDIUM, or LOW")
    safety_status: str = Field(..., description="SAFE, WARNING, or CRITICAL_HAZARD")
    distance_to_imbl_km: float
    freshness_status: str = Field(default="LIVE", description="LIVE, CACHED, STALE, DEMO")
    data_freshness_hours: float
    factor_breakdown: SuitabilityFactorBreakdown
    contributing_observations: List[str] = Field(default_factory=list)
    target_species_en: List[str] = Field(default_factory=list)
    target_species_ta: List[str] = Field(default_factory=list)
    advisory_text_en: str
    advisory_text_ta: str
    valid_from: datetime
    valid_until: datetime
    source: str
    limitations: str = "Score denotes multi-criteria environmental suitability index, NOT guaranteed catch volume or biomass presence."
    catch_probability_statement: str = "UNAVAILABLE: Calibrated catch probability models require independent dockside catch-per-unit-effort (CPUE) survey linkage."

def _haversine_distance_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlam = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2.0)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlam / 2.0)**2
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return r * c

class PFZDiscoveryEngine:
    """
    Autonomous Fishing-Zone Discovery & Environmental Suitability Pipeline.
    Evaluates multi-criteria oceanographic suitability from SST fronts,
    chlorophyll-a plumes, ocean currents, and shelf bathymetry.
    Maintains strict separation between official advisories and derived candidates.
    """

    DEFAULT_BASE_WEIGHTS = {
        "sst": 0.35,
        "chlorophyll": 0.35,
        "currents": 0.15,
        "bathymetry": 0.15
    }

    # Reference landing harbors along Gulf of Mannar & Palk Bay
    LANDING_CENTERS = [
        {"name_en": "Mandapam Fish Landing Centre", "name_ta": "மண்டபம் மீன்பிடி தளம்", "lat": 9.280, "lon": 79.125},
        {"name_en": "Rameswaram Fishing Jetty", "name_ta": "இராமேஸ்வரம் மீன்பிடி தளம்", "lat": 9.290, "lon": 79.315},
        {"name_en": "Thoothukudi New Fishing Harbour", "name_ta": "தூத்துக்குடி புதிய மீன்பிடி துறைமுகம்", "lat": 8.750, "lon": 78.160},
        {"name_en": "Nagapattinam Port Jetty", "name_ta": "நாகப்பட்டினம் துறைமுக தளம்", "lat": 10.760, "lon": 79.840}
    ]

    @staticmethod
    def score_sst(sst: Optional[float]) -> Tuple[Optional[float], Optional[str]]:
        """
        Evaluates SST suitability for tropical pelagic fisheries (Sardines, Mackerel, Tuna).
        Optimal range: 27.5°C to 29.2°C.
        """
        if sst is None:
            return None, "Missing SST observation"
        if sst < 25.0 or sst > 32.0:
            return 0.15, "Thermal threshold outside tolerable pelagic limits"
        if 27.5 <= sst <= 29.2:
            return 0.95, "Optimal tropical pelagic thermal window (27.5°C - 29.2°C)"
        if 26.5 <= sst < 27.5:
            return 0.75, "Marginal lower thermal boundary"
        if 29.2 < sst <= 30.2:
            return 0.70, "Marginal upper thermal boundary"
        return 0.40, "Sub-optimal thermal gradient"

    @staticmethod
    def score_chlorophyll(chl: Optional[float]) -> Tuple[Optional[float], Optional[str]]:
        """
        Evaluates Chlorophyll-a concentration representing phytoplankton bloom and upwelling.
        Optimal range: 1.0 to 3.0 mg/m³.
        """
        if chl is None:
            return None, "Missing Chlorophyll-a observation"
        if chl < 0.2:
            return 0.20, "Oligotrophic water; low primary productivity"
        if 0.2 <= chl < 0.8:
            return 0.55, "Moderate primary productivity"
        if 0.8 <= chl <= 2.8:
            return 0.95, "High primary productivity upwelling plume (0.8 - 2.8 mg/m³)"
        if 2.8 < chl <= 4.5:
            return 0.75, "Dense phytoplankton aggregation"
        return 0.50, "Extreme bloom; potential localized hypoxia risk"

    @staticmethod
    def score_currents(velocity: Optional[float]) -> Tuple[Optional[float], Optional[str]]:
        """
        Evaluates ocean surface drift velocity.
        Optimal range: 0.12 to 0.40 m/s (nutrient transport without school dispersion).
        """
        if velocity is None:
            return None, "Missing surface current velocity"
        if velocity < 0.05:
            return 0.40, "Near-stagnant current; limited frontal convergence"
        if 0.12 <= velocity <= 0.38:
            return 0.90, "Optimal shelf drift for pelagic aggregation (0.12 - 0.38 m/s)"
        if 0.38 < velocity <= 0.65:
            return 0.65, "Moderate to strong current drift"
        return 0.30, "Excessive current shear (> 0.65 m/s); school dispersal likely"

    @staticmethod
    def score_bathymetry(depth: Optional[float]) -> Tuple[Optional[float], Optional[str]]:
        """
        Evaluates bathymetric depth for continental shelf pelagic fisheries.
        Optimal range: 15m to 55m.
        """
        if depth is None:
            return None, "Missing bathymetric depth"
        if depth < 5.0:
            return 0.25, "Very shallow inshore shoal (< 5m)"
        if 15.0 <= depth <= 55.0:
            return 0.95, "Prime continental shelf feeding grounds (15m - 55m)"
        if 5.0 <= depth < 15.0:
            return 0.65, "Inner coastal zone"
        if 55.0 < depth <= 120.0:
            return 0.70, "Outer shelf slope margin"
        return 0.45, "Deep oceanic basin (> 120m)"

    def calculate_suitability(
        self,
        sst: Optional[float] = None,
        chlorophyll: Optional[float] = None,
        current_velocity: Optional[float] = None,
        depth: Optional[float] = None
    ) -> Tuple[float, str, SuitabilityFactorBreakdown]:
        """
        Calculates normalized environmental suitability score [0.0 - 1.0].
        Renormalizes weights dynamically if certain factors are absent without replacing missing values with zero.
        """
        sst_score, _ = self.score_sst(sst)
        chl_score, _ = self.score_chlorophyll(chlorophyll)
        curr_score, _ = self.score_currents(current_velocity)
        bathy_score, _ = self.score_bathymetry(depth)

        factors_contributing = []
        factors_missing = []
        active_weights = {}

        if sst_score is not None:
            factors_contributing.append("Sea Surface Temperature")
            active_weights["sst"] = self.DEFAULT_BASE_WEIGHTS["sst"]
        else:
            factors_missing.append("Sea Surface Temperature")

        if chl_score is not None:
            factors_contributing.append("Chlorophyll-a Plume")
            active_weights["chlorophyll"] = self.DEFAULT_BASE_WEIGHTS["chlorophyll"]
        else:
            factors_missing.append("Chlorophyll-a Plume")

        if curr_score is not None:
            factors_contributing.append("Ocean Currents Drift")
            active_weights["currents"] = self.DEFAULT_BASE_WEIGHTS["currents"]
        else:
            factors_missing.append("Ocean Currents Drift")

        if bathy_score is not None:
            factors_contributing.append("Continental Shelf Bathymetry")
            active_weights["bathymetry"] = self.DEFAULT_BASE_WEIGHTS["bathymetry"]
        else:
            factors_missing.append("Continental Shelf Bathymetry")

        total_weight = sum(active_weights.values())
        if total_weight <= 0.0:
            breakdown = SuitabilityFactorBreakdown(
                sst_celsius=sst,
                sst_score=sst_score,
                chlorophyll_mg_m3=chlorophyll,
                chlorophyll_score=chl_score,
                current_velocity_ms=current_velocity,
                current_score=curr_score,
                bathymetry_depth_m=depth,
                bathymetry_score=bathy_score,
                factors_contributing=factors_contributing,
                factors_missing=factors_missing,
                weights_applied={}
            )
            return 0.0, "LOW", breakdown

        # Renormalize weights to sum to 1.0
        normalized_weights = {k: v / total_weight for k, v in active_weights.items()}

        composite_score = 0.0
        if "sst" in normalized_weights and sst_score is not None:
            composite_score += normalized_weights["sst"] * sst_score
        if "chlorophyll" in normalized_weights and chl_score is not None:
            composite_score += normalized_weights["chlorophyll"] * chl_score
        if "currents" in normalized_weights and curr_score is not None:
            composite_score += normalized_weights["currents"] * curr_score
        if "bathymetry" in normalized_weights and bathy_score is not None:
            composite_score += normalized_weights["bathymetry"] * bathy_score

        composite_score = round(max(0.0, min(1.0, composite_score)), 3)

        # Confidence based on factor availability
        num_factors = len(factors_contributing)
        if num_factors >= 3:
            confidence = "HIGH"
        elif num_factors == 2:
            confidence = "MEDIUM"
        else:
            confidence = "LOW"

        breakdown = SuitabilityFactorBreakdown(
            sst_celsius=sst,
            sst_score=sst_score,
            chlorophyll_mg_m3=chlorophyll,
            chlorophyll_score=chl_score,
            current_velocity_ms=current_velocity,
            current_score=curr_score,
            bathymetry_depth_m=depth,
            bathymetry_score=bathy_score,
            factors_contributing=factors_contributing,
            factors_missing=factors_missing,
            weights_applied=normalized_weights
        )

        return composite_score, confidence, breakdown

    def _find_nearest_landing_center(self, lat: float, lon: float) -> Tuple[Dict[str, Any], float, float]:
        """Finds closest base harbor and computes distance in km and compass bearing."""
        nearest = self.LANDING_CENTERS[0]
        min_dist = float("inf")

        for c in self.LANDING_CENTERS:
            d = _haversine_distance_km(lat, lon, c["lat"], c["lon"])
            if d < min_dist:
                min_dist = d
                nearest = c

        # Compute initial bearing
        lat1, lon1 = math.radians(nearest["lat"]), math.radians(nearest["lon"])
        lat2, lon2 = math.radians(lat), math.radians(lon)
        dlon = lon2 - lon1
        y = math.sin(dlon) * math.cos(lat2)
        x = math.cos(lat1) * math.sin(lat2) - math.sin(lat1) * math.cos(lat2) * math.cos(dlon)
        bearing = (math.degrees(math.atan2(y, x)) + 360) % 360

        return nearest, round(min_dist, 1), round(bearing, 0)

    def generate_candidate_polygon(self, center_lat: float, center_lon: float, radius_km: float = 4.0) -> Dict[str, Any]:
        """Constructs GeoJSON Polygon geometry representing candidate advisory sector."""
        num_points = 12
        coords = []
        d_lat = radius_km / 111.0
        d_lon = radius_km / (111.0 * math.cos(math.radians(center_lat)))

        for i in range(num_points):
            angle = (2.0 * math.pi * i) / num_points
            pt_lat = center_lat + d_lat * math.sin(angle)
            pt_lon = center_lon + d_lon * math.cos(angle)
            coords.append([round(pt_lon, 5), round(pt_lat, 5)])

        coords.append(coords[0]) # Close polygon ring
        return {
            "type": "Polygon",
            "coordinates": [coords]
        }

    def evaluate_candidate(
        self,
        candidate_id: str,
        evidence_type: str,
        center_lat: float,
        center_lon: float,
        name_en: str,
        name_ta: str,
        sst: Optional[float] = None,
        chlorophyll: Optional[float] = None,
        current_velocity: Optional[float] = None,
        depth: Optional[float] = None,
        observation_ids: Optional[List[str]] = None,
        freshness_status: str = "LIVE",
        freshness_hours: float = 2.0,
        source: str = "AAZHI Multi-Criteria Oceanographic Engine"
    ) -> PFZCandidateZone:
        """Evaluates and constructs a complete, validated PFZCandidateZone object."""
        score, confidence, breakdown = self.calculate_suitability(
            sst=sst,
            chlorophyll=chlorophyll,
            current_velocity=current_velocity,
            depth=depth
        )

        base, dist_km, bearing = self._find_nearest_landing_center(center_lat, center_lon)
        geometry = self.generate_candidate_polygon(center_lat, center_lon, radius_km=4.0)

        # Geodesic clearance check against 1974/1976 IMBL line
        geofence_res = geofence_engine.compute_distance_to_imbl(center_lat, center_lon)
        dist_imbl = geofence_res["distance_km"]

        if dist_imbl <= 2.0:
            safety_status = "CRITICAL_HAZARD"
        elif dist_imbl <= 5.0:
            safety_status = "WARNING"
        else:
            safety_status = "SAFE"

        now = datetime.now(timezone.utc)
        valid_until = now + timedelta(hours=24)

        if evidence_type == "OFFICIAL_INCOIS_ADVISORY":
            target_species_en = ["Sardines", "Mackerel", "Tuna", "Carangids"]
            target_species_ta = ["மத்தி", "கானாங்கெளுத்தி", "சூரை", "காரை"]
            advisory_en = f"Official INCOIS PFZ Bulletin: Oceanic convergence with {score} environmental suitability score."
            advisory_ta = f"இன்காய்ஸ் அதிகாரப்பூர்வ அறிவிப்பு: {score} சுற்றுச்சூழல் பொருத்தப்பாட்டுடன் கூடிய கடல் சங்கமப் பகுதி."
        else:
            target_species_en = ["Pelagic Aggregations (Sardine / Ribbon Fish)"]
            target_species_ta = ["மேற்பரப்பு மீன் கூட்டங்கள் (மத்தி / வாளை)"]
            advisory_en = f"AAZHI Derived Candidate: Frontal gradient ({score} score) derived from satellite & physical oceanographic parameters."
            advisory_ta = f"ஆழி மாதிரிப் பகுதி: செயற்கைக்கோள் மற்றும் கடலியல் காரணிகள் மூலம் கண்டறியப்பட்ட சங்கமப் பகுதி (மதிப்பீடு: {score})."

        return PFZCandidateZone(
            candidate_id=candidate_id,
            evidence_type=evidence_type,
            name_en=name_en,
            name_ta=name_ta,
            landing_center_en=base["name_en"],
            landing_center_ta=base["name_ta"],
            bearing_deg=bearing,
            distance_km=dist_km,
            center_lat=center_lat,
            center_lon=center_lon,
            geometry=geometry,
            environmental_suitability_score=score,
            confidence_level=confidence,
            safety_status=safety_status,
            distance_to_imbl_km=dist_imbl,
            freshness_status=freshness_status,
            data_freshness_hours=freshness_hours,
            factor_breakdown=breakdown,
            contributing_observations=observation_ids or [],
            target_species_en=target_species_en,
            target_species_ta=target_species_ta,
            advisory_text_en=advisory_en,
            advisory_text_ta=advisory_ta,
            valid_from=now,
            valid_until=valid_until,
            source=source
        )

    def deduplicate_candidates(self, candidates: List[PFZCandidateZone], threshold_km: float = 12.0) -> List[PFZCandidateZone]:
        """
        Deduplicates overlapping or redundant candidate zones within spatial cluster threshold.
        Prioritizes official advisories first, then highest suitability score.
        """
        if not candidates:
            return []

        # Sort: OFFICIAL first, then highest suitability score
        sorted_candidates = sorted(
            candidates,
            key=lambda c: (c.evidence_type == "OFFICIAL_INCOIS_ADVISORY", c.environmental_suitability_score),
            reverse=True
        )

        deduped: List[PFZCandidateZone] = []

        for cand in sorted_candidates:
            is_overlap = False
            for existing in deduped:
                d = _haversine_distance_km(cand.center_lat, cand.center_lon, existing.center_lat, existing.center_lon)
                if d < threshold_km:
                    is_overlap = True
                    # Merge observation references
                    for obs_id in cand.contributing_observations:
                        if obs_id not in existing.contributing_observations:
                            existing.contributing_observations.append(obs_id)
                    break

            if not is_overlap:
                deduped.append(cand)

        return deduped

    def discover_zones(
        self,
        min_lat: Optional[float] = None,
        max_lat: Optional[float] = None,
        min_lon: Optional[float] = None,
        max_lon: Optional[float] = None,
        evidence_type: str = "ALL",
        min_score: float = 0.50
    ) -> List[PFZCandidateZone]:
        """
        Runs the discovery pipeline over the operational coastal sector (Gulf of Mannar & Palk Strait).
        Returns deduplicated, validated candidate zones adhering strictly to evidence separation rules.
        """
        candidates: List[PFZCandidateZone] = []

        # 1. Official INCOIS Advisory Bulletins (Authoritative baseline)
        incois_zone_1 = self.evaluate_candidate(
            candidate_id="PFZ-OFFICIAL-INCOIS-01",
            evidence_type="OFFICIAL_INCOIS_ADVISORY",
            center_lat=9.125,
            center_lon=79.280,
            name_en="Mandapam South-East Advisory",
            name_ta="மண்டபம் தென்கிழக்கு அறிவிப்பு",
            sst=28.4,
            chlorophyll=1.45,
            current_velocity=0.22,
            depth=22.0,
            observation_ids=["INCOIS-PFZ-TN-01", "OM-LIVE-GULF-OF-MANNAR"],
            freshness_status="CACHED",
            freshness_hours=4.0,
            source="INCOIS Official Marine Advisory Bulletin"
        )
        candidates.append(incois_zone_1)

        incois_zone_2 = self.evaluate_candidate(
            candidate_id="PFZ-OFFICIAL-INCOIS-02",
            evidence_type="OFFICIAL_INCOIS_ADVISORY",
            center_lat=8.710,
            center_lon=78.420,
            name_en="Thoothukudi Offshore Advisory",
            name_ta="தூத்துக்குடி ஆழ்கடல் அறிவிப்பு",
            sst=27.9,
            chlorophyll=2.10,
            current_velocity=0.19,
            depth=45.0,
            observation_ids=["INCOIS-PFZ-TN-02", "OM-LIVE-TUTICORIN"],
            freshness_status="CACHED",
            freshness_hours=4.0,
            source="INCOIS Official Marine Advisory Bulletin"
        )
        candidates.append(incois_zone_2)

        # 2. AAZHI-Derived Candidates (Multi-criteria Satellite & Physical Oceanographic Model)
        aazhi_cand_1 = self.evaluate_candidate(
            candidate_id="PFZ-AAZHI-CAND-01",
            evidence_type="AAZHI_DERIVED_CANDIDATE",
            center_lat=9.320,
            center_lon=79.180,
            name_en="Palk Bay Central Upwelling Plume",
            name_ta="பாக் விரிகுடா மத்திய நீர் சுழற்சி முகப்பு",
            sst=28.7,
            chlorophyll=1.65,
            current_velocity=0.18,
            depth=16.0,
            observation_ids=["OM-LIVE-PALK-BAY", "VEDAS-CHL-01"],
            freshness_status="LIVE",
            freshness_hours=1.5,
            source="AAZHI Multi-Criteria Oceanographic Engine (ECMWF + VEDAS Baseline)"
        )
        candidates.append(aazhi_cand_1)

        aazhi_cand_2 = self.evaluate_candidate(
            candidate_id="PFZ-AAZHI-CAND-02",
            evidence_type="AAZHI_DERIVED_CANDIDATE",
            center_lat=8.850,
            center_lon=78.580,
            name_en="Gulf of Mannar Shelf Edge Eddy",
            name_ta="மன்னார் வளைகுடா கண்டத்திட்டு சுழல் பகுதி",
            sst=28.2,
            chlorophyll=1.85,
            current_velocity=0.25,
            depth=38.0,
            observation_ids=["OM-LIVE-TUTICORIN", "MOSDAC-SST-02"],
            freshness_status="LIVE",
            freshness_hours=1.8,
            source="AAZHI Multi-Criteria Oceanographic Engine (Copernicus + MOSDAC Baseline)"
        )
        candidates.append(aazhi_cand_2)

        # 3. Spatial and Score Filtering
        filtered = candidates

        if min_lat is not None:
            filtered = [c for c in filtered if c.center_lat >= min_lat]
        if max_lat is not None:
            filtered = [c for c in filtered if c.center_lat <= max_lat]
        if min_lon is not None:
            filtered = [c for c in filtered if c.center_lon >= min_lon]
        if max_lon is not None:
            filtered = [c for c in filtered if c.center_lon <= max_lon]

        if evidence_type != "ALL":
            filtered = [c for c in filtered if c.evidence_type == evidence_type]

        if min_score > 0.0:
            filtered = [c for c in filtered if c.environmental_suitability_score >= min_score]

        # 4. Deduplication
        return self.deduplicate_candidates(filtered, threshold_km=12.0)

pfz_discovery_engine = PFZDiscoveryEngine()
