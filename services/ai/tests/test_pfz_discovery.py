import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.discovery.pfz_discovery import pfz_discovery_engine, PFZDiscoveryEngine

client = TestClient(app)

def test_discovery_engine_scoring_reproducibility():
    """Valid inputs must produce deterministic, reproducible suitability scores."""
    engine = PFZDiscoveryEngine()
    score1, conf1, breakdown1 = engine.calculate_suitability(
        sst=28.4,
        chlorophyll=1.5,
        current_velocity=0.25,
        depth=30.0
    )
    score2, conf2, breakdown2 = engine.calculate_suitability(
        sst=28.4,
        chlorophyll=1.5,
        current_velocity=0.25,
        depth=30.0
    )

    assert score1 == score2
    assert 0.85 <= score1 <= 1.0
    assert conf1 == "HIGH"
    assert len(breakdown1.factors_contributing) == 4
    assert len(breakdown1.factors_missing) == 0

def test_missing_data_does_not_become_zero():
    """Missing variables must be explicitly tracked and not falsely treated as numerical zero."""
    engine = PFZDiscoveryEngine()
    score, conf, breakdown = engine.calculate_suitability(
        sst=28.5,
        chlorophyll=None, # Missing chlorophyll (e.g. cloud obstruction)
        current_velocity=0.20,
        depth=25.0
    )

    assert breakdown.chlorophyll_mg_m3 is None
    assert breakdown.chlorophyll_score is None
    assert "Chlorophyll-a Plume" in breakdown.factors_missing
    assert "Sea Surface Temperature" in breakdown.factors_contributing
    # Score should still be high because remaining factors are optimal, not crushed to zero
    assert score >= 0.70
    assert conf == "HIGH" or conf == "MEDIUM"

def test_deduplication_of_spatial_clusters():
    """Candidates within threshold distance must be deduplicated into a single representative zone."""
    engine = PFZDiscoveryEngine()
    c1 = engine.evaluate_candidate(
        candidate_id="TEST-01",
        evidence_type="OFFICIAL_INCOIS_ADVISORY",
        center_lat=9.200,
        center_lon=79.200,
        name_en="Zone A",
        name_ta="மண்டலம் அ",
        sst=28.4,
        chlorophyll=1.4,
        observation_ids=["OBS-1"]
    )
    c2 = engine.evaluate_candidate(
        candidate_id="TEST-02",
        evidence_type="AAZHI_DERIVED_CANDIDATE",
        center_lat=9.205, # ~600m away (well within 12km)
        center_lon=79.205,
        name_en="Zone B (Overlapping)",
        name_ta="மண்டலம் ஆ",
        sst=28.5,
        chlorophyll=1.5,
        observation_ids=["OBS-2"]
    )

    deduped = engine.deduplicate_candidates([c1, c2], threshold_km=12.0)
    assert len(deduped) == 1
    # Official advisory prioritized over derived candidate
    assert deduped[0].candidate_id == "TEST-01"
    assert "OBS-2" in deduped[0].contributing_observations

def test_evidence_type_separation():
    """Official advisories and AAZHI derived candidates must be strictly separated."""
    response = client.get("/api/v1/marine/pfz/candidates?evidence_type=OFFICIAL_INCOIS_ADVISORY")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    for cand in data["candidates"]:
        assert cand["evidence_type"] == "OFFICIAL_INCOIS_ADVISORY"
        assert "INCOIS" in cand["source"]

    response2 = client.get("/api/v1/marine/pfz/candidates?evidence_type=AAZHI_DERIVED_CANDIDATE")
    assert response2.status_code == 200
    data2 = response2.json()
    assert data2["success"] is True
    for cand in data2["candidates"]:
        assert cand["evidence_type"] == "AAZHI_DERIVED_CANDIDATE"
        assert "AAZHI" in cand["source"]

def test_bounding_box_validation():
    """Inverted or invalid spatial bounds must return HTTP 400."""
    # Inverted latitude
    res_lat = client.get("/api/v1/marine/pfz/candidates?min_lat=10.0&max_lat=8.0")
    assert res_lat.status_code == 400
    assert "min_lat cannot be greater than max_lat" in res_lat.json()["detail"]

    # Inverted longitude
    res_lon = client.get("/api/v1/marine/pfz/candidates?min_lon=80.0&max_lon=78.0")
    assert res_lon.status_code == 400
    assert "min_lon cannot be greater than max_lon" in res_lon.json()["detail"]

    # Invalid evidence type
    res_type = client.get("/api/v1/marine/pfz/candidates?evidence_type=FABRICATED_ZONES")
    assert res_type.status_code == 400
    assert "Invalid evidence_type" in res_type.json()["detail"]

def test_candidate_detail_endpoint():
    """Candidate detail endpoint returns full breakdown and scientific limitations."""
    res_list = client.get("/api/v1/marine/pfz/candidates")
    assert res_list.status_code == 200
    candidates = res_list.json()["candidates"]
    assert len(candidates) > 0

    first_id = candidates[0]["candidate_id"]
    res_detail = client.get(f"/api/v1/marine/pfz/candidates/{first_id}")
    assert res_detail.status_code == 200
    cand = res_detail.json()["candidate"]

    assert cand["candidate_id"] == first_id
    assert "factor_breakdown" in cand
    assert "limitations" in cand
    assert "environmental suitability index" in cand["limitations"].lower()
    assert "catch_probability_statement" in cand
    assert "UNAVAILABLE" in cand["catch_probability_statement"]

def test_candidate_not_found():
    """Non-existent candidate returns HTTP 404."""
    res = client.get("/api/v1/marine/pfz/candidates/NON_EXISTENT_ID")
    assert res.status_code == 404
    assert "not found" in res.json()["detail"].lower()

def test_pfz_discovery_status():
    """Status endpoint exposes pipeline status, criteria weights, and evidence taxonomy."""
    res = client.get("/api/v1/marine/pfz/status")
    assert res.status_code == 200
    data = res.json()
    assert data["pipeline_status"] == "OPERATIONAL"
    assert "spatial_unet_pfz_v1" in data["model_id"]
    assert len(data["supported_evidence_types"]) >= 3
