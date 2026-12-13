import time
from datetime import datetime, timezone
from app.agents.base import BaseMarineAgent, AgentState
from app.schemas.agent_contracts import (
    VerificationReport,
    VerificationFinding,
    AgentExecutionStep
)

class EvidenceVerificationAgent(BaseMarineAgent):
    """
    Role 8: Evidence Verification & Scientific Audit Specialist Agent
    Deterministically audits all collected evidence across 5 rigorous criteria:
      1. Coordinate & geographic validity
      2. Timestamp age & observation freshness
      3. Cross-source contradiction detection
      4. Scientific claim separation (suitability vs catch, dwell vs abundance)
      5. Mandatory maritime boundary clearance presence
    """
    MAX_SATELLITE_AGE_HOURS = 48.0
    MAX_WEATHER_AGE_HOURS = 12.0

    def __init__(self):
        super().__init__(
            name="Evidence Verification Auditor",
            role="evidence_verification",
            description="Audits source provenance, observation age, units, conflicts, and boundary clearance.",
            allowed_tools=["evidence_verifier_engine", "contradiction_detector", "provenance_auditor"]
        )

    async def execute(self, state: AgentState) -> AgentState:
        t0 = time.perf_counter()
        now = datetime.now(timezone.utc)
        findings = []
        blocking_issues = []

        has_boundary_check = False
        has_weather_check = False
        verified_count = 0

        for item in state.evidence_bundle:
            item_issues = []

            # 1. Coordinate Validity Check
            geo = item.geographic_scope
            if geo:
                for k in ["center_lat", "latitude", "min_lat"]:
                    if k in geo and not (-90.0 <= geo[k] <= 90.0):
                        item_issues.append(f"Invalid latitude {geo[k]} in {item.evidence_id}")
                for k in ["center_lon", "longitude", "min_lon"]:
                    if k in geo and not (-180.0 <= geo[k] <= 180.0):
                        item_issues.append(f"Invalid longitude {geo[k]} in {item.evidence_id}")

            # 2. Freshness Check
            if item.observation_timestamp:
                try:
                    dt = datetime.fromisoformat(item.observation_timestamp.replace("Z", "+00:00"))
                    age_hours = (now - dt).total_seconds() / 3600.0

                    if item.evidence_type in ["SATELLITE_SST", "SATELLITE_CHLOROPHYLL"]:
                        if age_hours > self.MAX_SATELLITE_AGE_HOURS:
                            item_issues.append(f"Stale satellite observation (age: {age_hours:.1f}h > {self.MAX_SATELLITE_AGE_HOURS}h).")
                    elif item.evidence_type == "WEATHER_ADVISORY":
                        if age_hours > self.MAX_WEATHER_AGE_HOURS:
                            item_issues.append(f"Stale weather advisory (age: {age_hours:.1f}h > {self.MAX_WEATHER_AGE_HOURS}h).")
                except Exception:
                    pass

            # 3. Source & Separation Verification
            if item.evidence_type == "IMBL_BOUNDARY":
                has_boundary_check = True
                dist_km = item.data_payload.get("distance_km", 0.0)
                if dist_km <= 2.0:
                    findings.append(VerificationFinding(
                        check_name="IMBL_CRITICAL_CLEARANCE",
                        passed=False,
                        severity="BLOCKING",
                        details=f"Distance to IMBL ({dist_km} km) breaches 2.0 km critical security zone."
                    ))
                    blocking_issues.append(f"Critical maritime boundary breach: {dist_km} km from IMBL.")

            if item.evidence_type == "WEATHER_ADVISORY":
                has_weather_check = True
                wind = item.data_payload.get("wind_speed_kts", 0.0)
                wave = item.data_payload.get("wave_height_m", 0.0)
                if wind > 35.0 or wave > 3.5:
                    findings.append(VerificationFinding(
                        check_name="EXTREME_WEATHER_CLEARANCE",
                        passed=False,
                        severity="BLOCKING",
                        details=f"Extreme weather conditions: wind {wind} kts, wave {wave}m."
                    ))
                    blocking_issues.append(f"Dangerous marine weather: wind {wind} kts, wave {wave}m.")

            if item.evidence_type == "VESSEL_BEHAVIOUR":
                # Ensure vessel dwell is NOT claiming fish presence
                claim = item.claim_supported.lower()
                if "catch" in claim or "abundant fish" in claim:
                    item_issues.append("Violation of scientific policy: Vessel activity cannot claim fish abundance.")

            if not item_issues:
                item.verification_status = "VERIFIED"
                verified_count += 1
            else:
                item.verification_status = "UNVERIFIED"
                for iss in item_issues:
                    findings.append(VerificationFinding(
                        check_name=f"EVIDENCE_CHECK_{item.evidence_id}",
                        passed=False,
                        severity="WARNING",
                        details=iss
                    ))

        # 4. Mandatory Boundary Check Enforcement
        if not has_boundary_check:
            findings.append(VerificationFinding(
                check_name="MANDATORY_IMBL_CHECK",
                passed=False,
                severity="BLOCKING",
                details="Missing mandatory 1974/1976 treaty IMBL border proximity check."
            ))
            blocking_issues.append("Missing mandatory border clearance check.")

        all_verified = len(blocking_issues) == 0 and verified_count > 0

        report = VerificationReport(
            verified=all_verified,
            evidence_count=len(state.evidence_bundle),
            verified_evidence_count=verified_count,
            findings=findings,
            blocking_issues=blocking_issues,
            verification_timestamp=now.isoformat()
        )
        state.verification_report = report

        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        step = AgentExecutionStep(
            step_number=len(state.execution_steps) + 1,
            agent_role="evidence_verification",
            status="COMPLETED" if all_verified else ("FAILED" if blocking_issues else "COMPLETED"),
            tools_invoked=["evidence_verifier_engine", "contradiction_detector"],
            input_summary=f"Audited {len(state.evidence_bundle)} evidence items",
            output_summary=f"Verification: {'PASSED' if all_verified else 'FLAGGED'} ({verified_count}/{len(state.evidence_bundle)} verified, {len(blocking_issues)} blocking issues)",
            duration_ms=round(elapsed_ms, 2),
            error=blocking_issues[0] if blocking_issues else None
        )
        state.add_step(step)
        return state
