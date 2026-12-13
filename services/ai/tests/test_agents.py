import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.agents.base import AgentState
from app.agents.intent_agent import IntentUnderstandingAgent
from app.agents.planning_agent import PlanningOrchestratorAgent
from app.agents.weather_safety_agent import WeatherSafetyAgent
from app.agents.verification_agent import EvidenceVerificationAgent
from app.agents.response_synthesis_agent import ResponseSynthesisAgent
from app.schemas.agent_contracts import (
    BoundingBox,
    EvidenceItem,
    AgentExecutionRequest
)
from app.graphs.marine_orchestrator import marine_orchestrator

client = TestClient(app)

@pytest.mark.anyio
async def test_intent_understanding_agent():
    agent = IntentUnderstandingAgent()

    # 1. English PFZ query with coordinates
    state1 = AgentState(
        session_id="S1", trace_id="T1",
        user_query="Find tuna fishing zones near 9.25N, 79.15E"
    )
    s1 = await agent.execute(state1)
    assert s1.intent is not None
    assert s1.intent.intent_type == "PFZ_DISCOVERY"
    assert s1.intent.language == "en"
    assert s1.bounding_box is not None
    assert 8.7 <= s1.bounding_box.min_lat <= 9.3

    # 2. Tamil Weather query
    state2 = AgentState(
        session_id="S2", trace_id="T2",
        user_query="ராமேஸ்வரம் பகுதியில் கடல் அலை மற்றும் புயல் எச்சரிக்கை உள்ளதா?"
    )
    s2 = await agent.execute(state2)
    assert s2.intent is not None
    assert s2.intent.intent_type == "WEATHER_HAZARD_ASSESSMENT"
    assert s2.intent.language == "ta"

    # 3. Reject out-of-range coordinates
    state3 = AgentState(
        session_id="S3", trace_id="T3",
        user_query="Check area at 120.0N, 79.0E"
    )
    s3 = await agent.execute(state3)
    assert s3.intent.validation_passed is False
    assert "out of global range" in s3.intent.validation_error


@pytest.mark.anyio
async def test_planning_orchestrator_agent():
    agent = PlanningOrchestratorAgent()

    state = AgentState(session_id="S1", trace_id="T1", user_query="Check fishing and weather")
    state.intent = IntentUnderstandingAgent()._infer_intent(state.user_query)
    from app.schemas.agent_contracts import UserIntent
    state.intent = UserIntent(intent_type="PFZ_DISCOVERY", raw_query=state.user_query)

    s = await agent.execute(state)
    assert len(s.execution_steps) == 1
    assert "marine_data" in s.execution_steps[0].output_summary
    assert "fishing_zone" in s.execution_steps[0].output_summary


@pytest.mark.anyio
async def test_weather_safety_agent_deterministic_imbl_rules():
    agent = WeatherSafetyAgent()

    # Coords close to IMBL (9.4833, 79.8833 is on the line) -> Critical Proximity
    state = AgentState(
        session_id="S1", trace_id="T1", user_query="Check border",
        bounding_box=BoundingBox(min_lat=9.47, max_lat=9.49, min_lon=79.87, max_lon=79.89)
    )
    s = await agent.execute(state)
    assert s.risk_assessment is not None
    assert s.risk_assessment.distance_to_imbl_km <= 2.0
    assert s.risk_assessment.imbl_proximity_status == "CRITICAL_PROXIMITY"
    assert s.risk_assessment.overall_safety_rating == "HAZARDOUS"
    assert s.risk_assessment.deterministic_rule_enforced is True


@pytest.mark.anyio
async def test_evidence_verification_agent_catches_missing_border():
    agent = EvidenceVerificationAgent()

    # Evidence bundle missing boundary check
    state = AgentState(session_id="S1", trace_id="T1", user_query="Test")
    state.add_evidence(EvidenceItem(
        evidence_id="EV-001",
        evidence_type="SATELLITE_SST",
        claim_supported="SST is 28.5C",
        source="NOAA",
        data_payload={"sst": 28.5}
    ))

    s = await agent.execute(state)
    assert s.verification_report is not None
    assert s.verification_report.verified is False
    assert any("Missing mandatory" in iss for iss in s.verification_report.blocking_issues)


@pytest.mark.anyio
async def test_response_synthesis_safety_override():
    agent = ResponseSynthesisAgent()

    state = AgentState(session_id="S1", trace_id="T1", user_query="Test")
    from app.schemas.agent_contracts import RiskAssessment
    state.risk_assessment = RiskAssessment(
        overall_safety_rating="HAZARDOUS",
        imbl_proximity_status="CRITICAL_PROXIMITY",
        distance_to_imbl_km=1.2,
        active_hazard_count=1,
        hazards_summary=["Within 1.2 km of IMBL (2 km danger zone)."]
    )

    s = await agent.execute(state)
    assert "CRITICAL MARITIME SAFETY ADVISORY" in s.recommendation_en
    assert "அவசர கடல் பாதுகாப்பு எச்சரிக்கை" in s.recommendation_ta
    assert "NOT RECOMMENDED" in s.recommendation_en
    assert s.degraded_mode is True


def test_api_agents_status():
    resp = client.get("/api/v1/agents/status")
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True
    assert data["data"]["registered_agents_count"] == 9
    roles = [a["role"] for a in data["data"]["agents"]]
    assert "intent_understanding" in roles
    assert "weather_safety" in roles
    assert "evidence_verification" in roles


def test_api_agents_execute_and_trace():
    payload = {
        "query": "Find candidate fishing zones near Mandapam and verify weather safety",
        "language": "en",
        "bounds": {
            "min_lat": 9.20,
            "max_lat": 9.40,
            "min_lon": 79.10,
            "max_lon": 79.30
        }
    }
    resp = client.post("/api/v1/agents/execute", json=payload)
    assert resp.status_code == 200
    res = resp.json()
    assert res["execution_status"] in ["SUCCESS", "PARTIAL_SUCCESS"]
    assert len(res["steps"]) >= 5
    assert len(res["evidence_bundle"]) >= 2
    assert res["risk_assessment"]["overall_safety_rating"] in ["SAFE", "CAUTION", "HAZARDOUS"]
    assert res["degraded_mode"] is True

    # Retrieve cached trace
    trace_id = res["trace_id"]
    trace_resp = client.get(f"/api/v1/agents/traces/{trace_id}")
    assert trace_resp.status_code == 200
    assert trace_resp.json()["trace_id"] == trace_id

    # 404 on missing trace
    bad_trace = client.get("/api/v1/agents/traces/TRC-NONEXISTENT")
    assert bad_trace.status_code == 404
