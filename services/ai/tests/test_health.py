import pytest
from fastapi.testclient import TestClient
from services.ai.app.main import app

client = TestClient(app)

def test_health_check_returns_200():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["service"] == "AAZHI AI Service"
    assert "uptime_seconds" in data
    assert "timestamp" in data

def test_readiness_probe_returns_200_when_offline_dev_allowed():
    response = client.get("/ready")
    assert response.status_code == 200
    data = response.json()
    assert data["ready"] is True
    assert data["status"] == "ready"
    assert "dependencies" in data
    assert "database" in data["dependencies"]
    assert "model_registry" in data["dependencies"]
    assert "data_adapters" in data["dependencies"]

def test_readiness_reports_503_when_offline_dev_disabled(monkeypatch):
    from services.ai.app.config.settings import settings
    monkeypatch.setattr(settings, "ALLOW_OFFLINE_DEV", False)

    response = client.get("/ready")
    assert response.status_code == 503
    data = response.json()
    assert data["ready"] is False
    assert data["status"] == "not_ready"
    assert data["dependencies"]["database"]["connected"] is False
