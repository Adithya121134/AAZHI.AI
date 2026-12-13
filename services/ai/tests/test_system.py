import pytest
from fastapi.testclient import TestClient
from services.ai.app.main import app

client = TestClient(app)

def test_system_info_returns_200():
    response = client.get("/api/v1/system/info")
    assert response.status_code == 200
    data = response.json()
    assert data["application"] == "AAZHI (ஆழி) — AI & Marine Analytics Service"
    assert data["version"] == "1.0.0"
    assert data["api_version"] == "v1"
    assert "runtime" in data
    assert "python" in data["runtime"]

    capabilities = data["capabilities"]
    assert capabilities["langgraph_orchestrator"] is True
    assert capabilities["vessel_behaviour_intelligence"] is True
    assert capabilities["environmental_pfz_engine"] is True
    assert capabilities["pytorch_dnn_inference"] is True
    assert capabilities["imbl_geofence_engine"] is True
    assert capabilities["evidence_verifier"] is True
    assert capabilities["sms_gateway_ready"] is False # Transparently reflects real operational state

def test_system_info_does_not_expose_secrets():
    response = client.get("/api/v1/system/info")
    text = response.text.lower()
    assert "password" not in text
    assert "secret" not in text
    assert "api_key" not in text
