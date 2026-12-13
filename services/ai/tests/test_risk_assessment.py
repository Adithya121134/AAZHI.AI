import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.risk.schemas import RiskAssessmentRequest
from app.risk.engine import marine_risk_engine

client = TestClient(app)

def test_risk_assessment_low_safe_conditions():
    req = RiskAssessmentRequest(
        latitude=9.25,
        longitude=79.15,
        wind_speed_knots=8.5,
        wind_gust_knots=12.0,
        significant_wave_height_m=0.8,
        wave_period_s=7.0,
        distance_to_imbl_km=15.2,
        fetch_live_data=False
    )
    res = marine_risk_engine.assess_risk(req)
    assert res.overall_risk_level == "LOW"
    assert res.is_safe_for_artisanal_craft is True
    assert len(res.hazards_detected) == 0
    assert "LOW RISK" in res.explanation_en

def test_risk_assessment_high_wave_advisory():
    # 2.8m exceeds high wave threshold 2.5m
    req = RiskAssessmentRequest(
        latitude=9.25,
        longitude=79.15,
        significant_wave_height_m=2.8,
        wind_speed_knots=14.0,
        distance_to_imbl_km=18.0,
        fetch_live_data=False
    )
    res = marine_risk_engine.assess_risk(req)
    assert res.overall_risk_level == "HIGH"
    assert res.is_safe_for_artisanal_craft is False
    assert any("High wave advisory" in h for h in res.hazards_detected)

def test_risk_assessment_extreme_cyclone_alert():
    req = RiskAssessmentRequest(
        latitude=9.10,
        longitude=79.20,
        cyclone_alert_level="CRITICAL",
        significant_wave_height_m=1.0,
        wind_speed_knots=10.0,
        distance_to_imbl_km=20.0,
        fetch_live_data=False
    )
    res = marine_risk_engine.assess_risk(req)
    assert res.overall_risk_level == "EXTREME"
    assert res.is_safe_for_artisanal_craft is False
    assert any("Official Cyclone" in h for h in res.hazards_detected)

def test_risk_assessment_steep_chop_escalation():
    # 1.8m wave with short period 3.5s creates breaking steep chop
    req = RiskAssessmentRequest(
        latitude=9.25,
        longitude=79.15,
        significant_wave_height_m=1.8,
        wave_period_s=3.5,
        wind_speed_knots=14.0,
        distance_to_imbl_km=15.0,
        fetch_live_data=False
    )
    res = marine_risk_engine.assess_risk(req)
    assert res.overall_risk_level == "HIGH"
    assert any("Steep breaking chop hazard" in h for h in res.hazards_detected)

def test_risk_assessment_imbl_danger_proximity():
    # 1.2 km is inside the 2.0 km danger buffer
    req = RiskAssessmentRequest(
        latitude=9.3667,
        longitude=79.5200, # near IMBL point (9.3667, 79.5333)
        significant_wave_height_m=0.8,
        wind_speed_knots=8.0,
        distance_to_imbl_km=1.2,
        fetch_live_data=False
    )
    res = marine_risk_engine.assess_risk(req)
    assert res.overall_risk_level == "HIGH"
    assert res.imbl_status == "CRITICAL_PROXIMITY"
    assert any("danger zone" in h for h in res.hazards_detected)

def test_risk_assessment_insufficient_data():
    # Both wave and wind are missing, and no cyclone alert confirmed
    req = RiskAssessmentRequest(
        latitude=9.25,
        longitude=79.15,
        significant_wave_height_m=None,
        wind_speed_knots=None,
        cyclone_alert_level=None,
        distance_to_imbl_km=15.0,
        fetch_live_data=False
    )
    res = marine_risk_engine.assess_risk(req)
    assert res.overall_risk_level == "INSUFFICIENT_DATA"
    assert res.is_safe_for_artisanal_craft is False
    assert "significant_wave_height_m" in res.missing_inputs
    assert "wind_speed_knots" in res.missing_inputs
    assert "INSUFFICIENT_DATA" in res.explanation_en

def test_api_risk_assess_post():
    payload = {
        "latitude": 9.25,
        "longitude": 79.15,
        "wind_speed_knots": 25.0, # High wind >= 22.0
        "significant_wave_height_m": 1.2,
        "fetch_live_data": False
    }
    resp = client.post("/api/v1/marine/risk/assess", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True
    assert data["overall_risk_level"] == "HIGH"
    assert data["is_safe_for_artisanal_craft"] is False
    assert len(data["contributing_factors"]) >= 3

def test_api_risk_assess_get():
    resp = client.get("/api/v1/marine/risk/assess?latitude=9.25&longitude=79.15&significant_wave_height_m=0.9&wind_speed_knots=10.0&fetch_live_data=false")
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True
    assert data["overall_risk_level"] == "LOW"
    assert data["is_safe_for_artisanal_craft"] is True
