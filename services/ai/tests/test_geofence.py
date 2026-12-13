"""
AAZHI.AI — Phase 11 Maritime Boundary & Geofencing Tests
Unit & Integration tests verifying deterministic geodesic distance,
point-in-polygon verification, buffer alerts, and API contracts.
"""
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.geospatial import (
    GeospatialGeofenceEngine,
    geofence_engine,
    GeofenceCheckRequest
)

client = TestClient(app)


def test_haversine_distance_accuracy():
    """Verify geodesic distance calculation between known geographic coordinates."""
    # Distance between Mandapam (9.28N, 79.12E) and Rameswaram (9.288N, 79.313E) ~ 21.2 km
    dist = geofence_engine.haversine_distance_km(9.28, 79.12, 9.288, 79.313)
    assert 20.0 < dist < 23.0


def test_imbl_proximity_clearance_levels():
    """Verify CLEAR, WARNING, and CRITICAL_PROXIMITY status against authoritative IMBL."""
    # 1. Right on the 1974 Treaty line at Turning Point 5 (9.3667, 79.5333)
    req_critical = GeofenceCheckRequest(latitude=9.3667, longitude=79.5333)
    resp_critical = geofence_engine.check_geofence(req_critical)
    assert resp_critical.success is True
    assert resp_critical.status == "CRITICAL_PROXIMITY"
    assert resp_critical.distance_km < 1.0
    assert resp_critical.source_status == "VERIFIED_TREATY"
    assert "India - Sri Lanka" in resp_critical.boundary_name

    # 2. Point ~3.5 km west of IMBL in Palk Bay
    req_warning = GeofenceCheckRequest(latitude=9.3667, longitude=79.5000, warning_buffer_km=5.0, danger_buffer_km=2.0)
    resp_warning = geofence_engine.check_geofence(req_warning)
    assert resp_warning.success is True
    assert resp_warning.status == "WARNING"
    assert 2.0 < resp_warning.distance_km <= 5.0

    # 3. Mandapam coastal fishing grounds (~14.2 km west of IMBL)
    req_clear = GeofenceCheckRequest(latitude=9.28, longitude=79.12)
    resp_clear = geofence_engine.check_geofence(req_clear)
    assert resp_clear.success is True
    assert resp_clear.status == "CLEAR"
    assert resp_clear.distance_km > 10.0


def test_invalid_coordinates_handling():
    """Verify invalid coordinates are rejected without false 'CLEAR' or 'SAFE' output."""
    from pydantic import ValidationError
    with pytest.raises(ValidationError):
        GeofenceCheckRequest(latitude=120.0, longitude=79.12)

    with pytest.raises(ValidationError):
        GeofenceCheckRequest(latitude=9.28, longitude=200.0)

    # API validation rejection
    resp = client.post("/api/v1/marine/geofence/check", json={"latitude": 120.0, "longitude": 79.12})
    assert resp.status_code == 422


def test_custom_polygon_geofence_synthetic():
    """Verify point-in-polygon and distance calculations for synthetic closed geofence."""
    # Synthetic Marine Protected Area box in Gulf of Mannar: lat [9.0..9.2], lon [78.5..78.7]
    synthetic_polygon = [
        [9.0, 78.5],
        [9.2, 78.5],
        [9.2, 78.7],
        [9.0, 78.7]
    ]

    # Point strictly inside
    req_inside = GeofenceCheckRequest(
        latitude=9.1,
        longitude=78.6,
        boundary_id="TEST_MPA_ZONE",
        custom_polygon=synthetic_polygon
    )
    resp_inside = geofence_engine.check_geofence(req_inside)
    assert resp_inside.success is True
    assert resp_inside.is_inside is True
    assert resp_inside.status == "INSIDE_RESTRICTED"
    assert resp_inside.source_status == "SYNTHETIC_TEST"

    # Point 0.5 km outside (critical buffer)
    req_danger = GeofenceCheckRequest(
        latitude=8.995,
        longitude=78.6,
        boundary_id="TEST_MPA_ZONE",
        custom_polygon=synthetic_polygon,
        danger_buffer_km=2.0
    )
    resp_danger = geofence_engine.check_geofence(req_danger)
    assert resp_danger.success is True
    assert resp_danger.is_inside is False
    assert resp_danger.status == "CRITICAL_PROXIMITY"
    assert resp_danger.distance_km <= 2.0

    # Point far outside (15 km away)
    req_outside = GeofenceCheckRequest(
        latitude=9.5,
        longitude=78.6,
        boundary_id="TEST_MPA_ZONE",
        custom_polygon=synthetic_polygon
    )
    resp_outside = geofence_engine.check_geofence(req_outside)
    assert resp_outside.success is True
    assert resp_outside.is_inside is False
    assert resp_outside.status == "OUTSIDE"
    assert resp_outside.distance_km > 5.0


def test_invalid_polygon_geometry():
    """Verify polygon with < 3 coordinates returns INVALID_GEOMETRY."""
    req_bad_poly = GeofenceCheckRequest(
        latitude=9.28,
        longitude=79.12,
        custom_polygon=[[9.0, 78.5], [9.2, 78.5]]
    )
    resp = geofence_engine.check_geofence(req_bad_poly)
    assert resp.success is False
    assert resp.status == "INVALID_GEOMETRY"


def test_api_post_geofence_check():
    """Verify FastAPI POST /api/v1/marine/geofence/check endpoint."""
    payload = {
        "latitude": 9.28,
        "longitude": 79.12,
        "warning_buffer_km": 5.0,
        "danger_buffer_km": 2.0
    }
    response = client.post("/api/v1/marine/geofence/check", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["status"] == "CLEAR"
    assert data["source_status"] == "VERIFIED_TREATY"
    assert data["distance_km"] > 0
    assert "closest_point" in data
    assert "legal_disclaimer" in data


def test_api_get_geofence_check():
    """Verify FastAPI GET /api/v1/marine/geofence/check endpoint."""
    response = client.get("/api/v1/marine/geofence/check?latitude=9.3667&longitude=79.5333")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["status"] == "CRITICAL_PROXIMITY"
    assert data["distance_km"] < 1.0
