import pytest
from datetime import datetime, timezone, timedelta
from fastapi.testclient import TestClient
from app.main import app
from app.vessels.behaviour_engine import (
    VesselBehaviourEngine,
    VesselPosition,
    _haversine_distance_km,
    _mask_vessel_id
)

client = TestClient(app)

def test_haversine_distance_accuracy():
    # Mandapam (9.28, 79.12) to Rameswaram (9.288, 79.312) is ~21 km
    d = _haversine_distance_km(9.28, 79.12, 9.288, 79.312)
    assert 20.0 < d < 22.0

def test_vessel_id_privacy_masking():
    raw1 = "IND-TN-07-8491"
    masked1 = _mask_vessel_id(raw1)
    assert masked1 == "IND-TN-07-****"
    assert "8491" not in masked1

    raw2 = "MMSI419000123"
    masked2 = _mask_vessel_id(raw2)
    assert "****" in masked2
    assert "419000123" not in masked2

def test_position_validation_rejects_out_of_bounds():
    engine = VesselBehaviourEngine()
    now = datetime.now(timezone.utc)

    # Valid
    valid_pos = VesselPosition(
        vessel_id="V-VALID-01",
        timestamp=now,
        latitude=9.2,
        longitude=79.3,
        sog_knots=2.5,
        cog_deg=120.0
    )
    ok, err = engine.validate_position(valid_pos)
    assert ok is True
    assert err is None

    # Invalid latitude > 90 raises validation error
    with pytest.raises(Exception):
        VesselPosition(
            vessel_id="V-INVALID-01",
            timestamp=now,
            latitude=95.0,
            longitude=79.3,
            sog_knots=2.5,
            cog_deg=120.0
        )

    # Negative speed
    with pytest.raises(Exception):
        VesselPosition(
            vessel_id="V-INVALID-02",
            timestamp=now,
            latitude=9.2,
            longitude=79.3,
            sog_knots=-5.0,
            cog_deg=120.0
        )

    # Future timestamp (> 10 mins)
    future_pos = VesselPosition(
        vessel_id="V-INVALID-03",
        timestamp=now + timedelta(hours=2),
        latitude=9.2,
        longitude=79.3,
        sog_knots=2.5,
        cog_deg=120.0
    )
    ok, err = engine.validate_position(future_pos)
    assert ok is False
    assert "future" in err.lower()

def test_ingestion_deduplication_and_rejection():
    engine = VesselBehaviourEngine()
    now = datetime.now(timezone.utc) - timedelta(hours=1)

    p1 = VesselPosition(vessel_id="IND-TEST-01", timestamp=now, latitude=9.1, longitude=79.2, sog_knots=2.0, cog_deg=90.0)
    p2 = VesselPosition(vessel_id="IND-TEST-01", timestamp=now, latitude=9.1, longitude=79.2, sog_knots=2.0, cog_deg=90.0)
    p3 = VesselPosition(vessel_id="IND-TEST-01", timestamp=now + timedelta(minutes=5), latitude=9.11, longitude=79.21, sog_knots=2.2, cog_deg=90.0)

    res = engine.ingest_positions([p1, p2, p3])
    assert res["accepted"] == 2
    assert res["skipped_duplicates"] == 1

def test_track_splitting_on_observation_gap():
    engine = VesselBehaviourEngine()
    engine._positions_store.clear()  # fresh test
    base = datetime.now(timezone.utc) - timedelta(hours=3)

    pts = [
        VesselPosition(vessel_id="V-GAP-01", timestamp=base, latitude=9.0, longitude=79.0, sog_knots=3.0, cog_deg=45.0),
        VesselPosition(vessel_id="V-GAP-01", timestamp=base + timedelta(minutes=10), latitude=9.01, longitude=79.01, sog_knots=3.0, cog_deg=45.0),
        # 45 minute gap (> 30 min MAX_TRACK_GAP_SECONDS)
        VesselPosition(vessel_id="V-GAP-01", timestamp=base + timedelta(minutes=55), latitude=9.05, longitude=79.05, sog_knots=3.0, cog_deg=45.0),
        VesselPosition(vessel_id="V-GAP-01", timestamp=base + timedelta(minutes=65), latitude=9.06, longitude=79.06, sog_knots=3.0, cog_deg=45.0),
    ]
    engine.ingest_positions(pts)

    tracks = engine.compute_tracks(vessel_id="V-GAP-01")
    # Should be split into 2 distinct segments due to 45m gap
    assert len(tracks) == 2
    assert tracks[0].positions[0].timestamp == base
    assert tracks[1].positions[0].timestamp == base + timedelta(minutes=55)

def test_behaviour_event_detection_and_caveat():
    engine = VesselBehaviourEngine()
    # Baseline telemetry includes slow dwell, transit, and anchorage
    events = engine.detect_behaviour_events()
    assert len(events) >= 2

    types = {e.event_type for e in events}
    assert "SLOW_DWELL_CLUSTER" in types or "TRANSIT_CHANNEL" in types or "STATIONARY_ANCHORAGE" in types

    # Verify every event enforces the non-provability caveat
    for ev in events:
        assert ev.vessel_id_masked.endswith("****")
        assert "NOT prove" in ev.interpretation_caveat
        assert ev.evidence_strength in {"HIGH", "MEDIUM", "LOW"}
        assert ev.duration_mins > 0.0
        assert ev.geometry["type"] in {"LineString", "Polygon"}

def test_activity_density_grid():
    engine = VesselBehaviourEngine()
    cells = engine.compute_activity_density(cell_size_deg=0.1)
    assert len(cells) >= 1
    first = cells[0]
    assert first.distinct_vessel_count >= 1
    assert first.observation_count >= 1
    assert len(first.bounds) == 4
    assert 0.0 <= first.classification_uncertainty <= 1.0

def test_api_vessel_endpoints():
    # 1. Status
    res_status = client.get("/api/v1/vessels/status")
    assert res_status.status_code == 200
    assert res_status.json()["success"] is True
    assert res_status.json()["live_ais_feed_status"] == "UNAVAILABLE"

    # 2. Tracks
    res_tracks = client.get("/api/v1/vessels/tracks?limit=10")
    assert res_tracks.status_code == 200
    data = res_tracks.json()
    assert data["success"] is True
    assert len(data["tracks"]) >= 1

    # 3. Events
    res_events = client.get("/api/v1/vessels/events")
    assert res_events.status_code == 200
    assert res_events.json()["success"] is True

    # 4. Density
    res_density = client.get("/api/v1/vessels/density")
    assert res_density.status_code == 200
    assert res_density.json()["success"] is True

    # 5. Invalid bounds returns 400
    res_bad = client.get("/api/v1/vessels/tracks?min_lat=12.0&max_lat=8.0")
    assert res_bad.status_code == 400
