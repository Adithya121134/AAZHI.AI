"""
AAZHI.AI — Phase 12: Risk-Aware Route Optimization Tests
Unit and integration tests for deterministic marine passage planning,
multi-criteria ranking, and boundary/hazard safety constraints.
"""
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.main import app
from app.routing import (
    MarineRoutePlanningEngine,
    route_planning_engine,
    RoutePlanningRequest,
    Waypoint
)

client = TestClient(app)


def test_route_generation_and_ranking():
    """Verify candidate route corridors generation, distance calculation, and ranking."""
    req = RoutePlanningRequest(
        origin=Waypoint(latitude=9.28, longitude=79.12, name="Mandapam Harbor"),
        destination=Waypoint(latitude=9.45, longitude=79.40, name="Palk Bay Fishing Ground"),
        preference="LEAST_RISK",
        max_routes=3
    )

    resp = route_planning_engine.plan_routes(req)
    assert resp.success is True
    assert len(resp.candidate_routes) == 3
    assert resp.recommended_route_id is not None

    for r in resp.candidate_routes:
        assert r.total_distance_km > 15.0
        assert len(r.waypoints) >= 4
        assert 0.0 <= r.composite_score <= 1.0
        assert r.min_imbl_distance_km > 0.0
        # Critical safety rule: Never classify as "SAFE"
        assert r.overall_safety_classification in [
            "LOWER_RISK", "MODERATE_RISK", "HIGH_RISK", "EXTREME_RISK", "INSUFFICIENT_DATA"
        ]
        assert "score_breakdown" in r.model_dump()
        assert r.limitations != ""


def test_identical_origin_destination_rejection():
    """Verify identical origin and destination points return error instead of fabricated path."""
    req = RoutePlanningRequest(
        origin=Waypoint(latitude=9.28, longitude=79.12),
        destination=Waypoint(latitude=9.28, longitude=79.12)
    )

    resp = route_planning_engine.plan_routes(req)
    assert resp.success is False
    assert len(resp.candidate_routes) == 0
    assert resp.error_detail is not None


def test_preference_sorting():
    """Verify preference flag alters route ordering appropriately."""
    # MAX_CLEARANCE should place the route with maximum IMBL distance first
    req_clearance = RoutePlanningRequest(
        origin=Waypoint(latitude=9.28, longitude=79.12),
        destination=Waypoint(latitude=9.45, longitude=79.40),
        preference="MAX_CLEARANCE"
    )
    resp_clearance = route_planning_engine.plan_routes(req_clearance)
    assert resp_clearance.success is True
    assert resp_clearance.candidate_routes[0].route_id == "ROUTE-COASTAL-CLEARANCE"

    # DIRECT should place the shortest route first
    req_direct = RoutePlanningRequest(
        origin=Waypoint(latitude=9.28, longitude=79.12),
        destination=Waypoint(latitude=9.45, longitude=79.40),
        preference="DIRECT"
    )
    resp_direct = route_planning_engine.plan_routes(req_direct)
    assert resp_direct.success is True
    assert resp_direct.candidate_routes[0].route_id == "ROUTE-DIRECT"


def test_invalid_coordinates_pydantic():
    """Verify invalid coordinate inputs raise ValidationError."""
    with pytest.raises(ValidationError):
        Waypoint(latitude=120.0, longitude=79.12)

    with pytest.raises(ValidationError):
        Waypoint(latitude=9.28, longitude=200.0)


def test_api_post_route_planning():
    """Verify FastAPI POST /api/v1/marine/routes/plan endpoint."""
    payload = {
        "origin": {"latitude": 9.28, "longitude": 79.12, "name": "Mandapam"},
        "destination": {"latitude": 9.45, "longitude": 79.35, "name": "Offshore PFZ"},
        "preference": "LEAST_RISK"
    }

    res = client.post("/api/v1/marine/routes/plan", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert len(data["candidate_routes"]) >= 1
    assert "recommended_route_id" in data
    assert "legal_disclaimer" in data


def test_api_get_route_planning():
    """Verify FastAPI GET /api/v1/marine/routes/plan endpoint."""
    res = client.get(
        "/api/v1/marine/routes/plan?origin_lat=9.28&origin_lon=79.12&dest_lat=9.45&dest_lon=79.35"
    )
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert len(data["candidate_routes"]) >= 1
