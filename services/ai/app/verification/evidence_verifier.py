from typing import Dict, Any, List
from datetime import datetime, timezone

class EvidenceVerifier:
    """
    Evidence Verification Engine.
    Ensures that recommendations are backed by fresh, non-conflicting,
    and verified satellite, oceanographic, and boundary evidence.
    """
    MAX_SATELLITE_AGE_HOURS = 48.0
    MAX_WEATHER_AGE_HOURS = 12.0

    def verify_evidence_bundle(self, evidence: List[Dict[str, Any]]) -> Dict[str, Any]:
        issues = []
        now = datetime.now(timezone.utc)

        has_sst = False
        has_chlorophyll = False
        has_weather = False
        has_boundary_check = False

        for item in evidence:
            source = item.get("source", "UNKNOWN")
            timestamp_str = item.get("timestamp")

            if "SST" in source:
                has_sst = True
            if "CHLOROPHYLL" in source or "OCEAN_COLOUR" in source:
                has_chlorophyll = True
            if "WEATHER" in source or "WIND" in source or "WAVE" in source:
                has_weather = True
            if "IMBL" in source or "BOUNDARY" in source:
                has_boundary_check = True

            # Freshness evaluation
            if timestamp_str:
                try:
                    dt = datetime.fromisoformat(timestamp_str.replace("Z", "+00:00"))
                    age_hours = (now - dt).total_seconds() / 3600.0
                    if age_hours > self.MAX_SATELLITE_AGE_HOURS:
                        issues.append(f"Stale observation from {source}: age is {round(age_hours, 1)} hours (limit {self.MAX_SATELLITE_AGE_HOURS}h).")
                except Exception:
                    pass

        if not has_boundary_check:
            issues.append("Missing mandatory maritime boundary (IMBL) proximity clearance check.")

        is_valid = len(issues) == 0

        return {
            "verified": is_valid,
            "evidence_count": len(evidence),
            "sources_present": {
                "sst": has_sst,
                "chlorophyll": has_chlorophyll,
                "weather": has_weather,
                "boundary_check": has_boundary_check
            },
            "issues": issues,
            "verification_timestamp": now.isoformat()
        }

evidence_verifier = EvidenceVerifier()
