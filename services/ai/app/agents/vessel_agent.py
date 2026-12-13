import time
from app.agents.base import BaseMarineAgent, AgentState
from app.schemas.agent_contracts import EvidenceItem, AgentExecutionStep
from app.vessels.behaviour_engine import vessel_behaviour_engine

class VesselIntelligenceAgent(BaseMarineAgent):
    """
    Role 5: Vessel Behaviour Intelligence Specialist Agent
    Retrieves vessel trajectory patterns and dwell clusters within the area of interest,
    enforcing deterministic transponder privacy masking and strict non-inference of catch success.
    """
    def __init__(self):
        super().__init__(
            name="Vessel Behaviour Specialist",
            role="vessel_intelligence",
            description="Analyzes vessel movement patterns, dwell clusters, and transponder activity density.",
            allowed_tools=["vessel_behaviour_engine", "privacy_masker", "dwell_detector"]
        )

    async def execute(self, state: AgentState) -> AgentState:
        t0 = time.perf_counter()
        bbox = state.bounding_box
        if not bbox:
            step = AgentExecutionStep(
                step_number=len(state.execution_steps) + 1,
                agent_role="vessel_intelligence",
                status="SKIPPED",
                tools_invoked=[],
                input_summary="No coordinates provided",
                output_summary="Skipped vessel intelligence: no bounding box specified.",
                duration_ms=round((time.perf_counter() - t0) * 1000.0, 2)
            )
            state.add_step(step)
            return state

        produced_evidence = []
        events = vessel_behaviour_engine.get_events(
            min_lat=bbox.min_lat,
            max_lat=bbox.max_lat,
            min_lon=bbox.min_lon,
            max_lon=bbox.max_lon,
            limit=5
        )

        state.vessel_activity = [e.model_dump() for e in events]

        for ev in events:
            # Strictly use masked vessel id in evidence
            masked_id = ev.vessel_id_masked
            e_item = EvidenceItem(
                evidence_id=f"EV-VESSEL-{ev.event_id}",
                evidence_type="VESSEL_BEHAVIOUR",
                claim_supported=(
                    f"Vessel {masked_id} exhibited {ev.event_type} at "
                    f"{ev.centroid_lat:.2f}°N, {ev.centroid_lon:.2f}°E for {ev.duration_mins:.0f} mins."
                ),
                source="COASTAL_RADAR_AND_AIS_DEMO",
                observation_timestamp=ev.end_time.isoformat(),
                valid_time_range={"start": ev.start_time.isoformat(), "end": ev.end_time.isoformat()},
                geographic_scope={"centroid_lat": ev.centroid_lat, "centroid_lon": ev.centroid_lon},
                freshness_status="DEMO",
                source_reference_id=ev.event_id,
                data_payload={
                    "event_id": ev.event_id,
                    "event_type": ev.event_type,
                    "vessel_id_masked": masked_id,
                    "duration_mins": ev.duration_mins,
                    "evidence_strength": ev.evidence_strength,
                    "detection_rule": ev.detection_rule
                },
                limitations=[
                    ev.interpretation_caveat,
                    "Hardware AIS feed is UNAVAILABLE; telemetry is verified synthetic regional demonstration data."
                ]
            )
            state.add_evidence(e_item)
            produced_evidence.append(e_item.evidence_id)

        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        step = AgentExecutionStep(
            step_number=len(state.execution_steps) + 1,
            agent_role="vessel_intelligence",
            status="COMPLETED" if events else "UNAVAILABLE",
            tools_invoked=["vessel_behaviour_engine", "privacy_masker"],
            input_summary=f"BBox [{bbox.min_lat}..{bbox.max_lat}, {bbox.min_lon}..{bbox.max_lon}]",
            output_summary=f"Processed {len(events)} vessel behaviour events with deterministic privacy masking.",
            duration_ms=round(elapsed_ms, 2),
            evidence_ids_produced=produced_evidence
        )
        state.add_step(step)
        return state
