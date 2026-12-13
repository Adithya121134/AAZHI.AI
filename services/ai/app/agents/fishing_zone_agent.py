import time
from app.agents.base import BaseMarineAgent, AgentState
from app.schemas.agent_contracts import EvidenceItem, AgentExecutionStep
from app.discovery.pfz_discovery import pfz_discovery_engine

class FishingZoneAgent(BaseMarineAgent):
    """
    Role 4: Autonomous Fishing-Zone Specialist Agent
    Retrieves and ranks candidate Potential Fishing Zones (PFZs) from environmental front co-location,
    strictly distinguishing official INCOIS advisories from AAZHI-derived candidates.
    """
    def __init__(self):
        super().__init__(
            name="Potential Fishing Zone Specialist",
            role="fishing_zone",
            description="Evaluates oceanographic frontal convergence and official bulletins to discover candidate fishing zones.",
            allowed_tools=["pfz_discovery_engine", "incois_bulletin_parser", "suitability_scorer"]
        )

    async def execute(self, state: AgentState) -> AgentState:
        t0 = time.perf_counter()
        bbox = state.bounding_box
        if not bbox:
            step = AgentExecutionStep(
                step_number=len(state.execution_steps) + 1,
                agent_role="fishing_zone",
                status="SKIPPED",
                tools_invoked=[],
                input_summary="No bounding box",
                output_summary="Skipped PFZ discovery due to missing coordinates.",
                duration_ms=round((time.perf_counter() - t0) * 1000.0, 2)
            )
            state.add_step(step)
            return state

        produced_evidence = []
        candidates = pfz_discovery_engine.get_candidates(
            min_lat=bbox.min_lat,
            max_lat=bbox.max_lat,
            min_lon=bbox.min_lon,
            max_lon=bbox.max_lon,
            limit=5
        )

        state.pfz_candidates = [c.model_dump() for c in candidates]

        for c in candidates:
            ev_type = "OFFICIAL_PFZ" if c.evidence_type == "OFFICIAL_INCOIS_ADVISORY" else "DERIVED_PFZ"
            ev = EvidenceItem(
                evidence_id=f"EV-PFZ-{c.candidate_id}",
                evidence_type=ev_type,
                claim_supported=(
                    f"Identified {c.name_en} ({c.center_lat:.2f}°N, {c.center_lon:.2f}°E) with "
                    f"environmental suitability score of {c.suitability_score} ({c.confidence_level} confidence)."
                ),
                source=c.source,
                observation_timestamp=c.valid_from,
                valid_time_range={"from": c.valid_from, "until": c.valid_until},
                geographic_scope={"center_lat": c.center_lat, "center_lon": c.center_lon, "radius_km": 15.0},
                freshness_status="LIVE" if c.evidence_type == "OFFICIAL_INCOIS_ADVISORY" else "DEMO",
                source_reference_id=c.candidate_id,
                data_payload={
                    "candidate_id": c.candidate_id,
                    "evidence_type": c.evidence_type,
                    "suitability_score": c.suitability_score,
                    "confidence": c.confidence_level,
                    "distance_to_imbl_km": c.distance_to_imbl_km,
                    "safety_status": c.safety_status,
                    "target_species": c.target_species_en
                },
                limitations=[
                    c.limitations,
                    "Catch Probability Statement: " + c.catch_probability_statement
                ]
            )
            state.add_evidence(ev)
            produced_evidence.append(ev.evidence_id)

        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        step = AgentExecutionStep(
            step_number=len(state.execution_steps) + 1,
            agent_role="fishing_zone",
            status="COMPLETED" if candidates else "UNAVAILABLE",
            tools_invoked=["pfz_discovery_engine"],
            input_summary=f"BBox [{bbox.min_lat}..{bbox.max_lat}, {bbox.min_lon}..{bbox.max_lon}]",
            output_summary=f"Evaluated {len(candidates)} candidate PFZ zones (Top: {candidates[0].name_en if candidates else 'None'})",
            duration_ms=round(elapsed_ms, 2),
            evidence_ids_produced=produced_evidence
        )
        state.add_step(step)
        return state
