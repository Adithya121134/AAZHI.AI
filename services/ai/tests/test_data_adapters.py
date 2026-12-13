import pytest
from datetime import datetime, timezone
import httpx
from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient

from services.ai.app.main import app
from app.data_adapters import (
    OpenMeteoMarineAdapter,
    IncoisPfzAdapter,
    MosdacSatelliteAdapter,
    CopernicusMarineAdapter,
    DataValidationError
)
from app.schemas.marine import MarineObservation

client = TestClient(app)

@pytest.mark.anyio
async def test_open_meteo_adapter_parsing_and_normalization():
    adapter = OpenMeteoMarineAdapter()
    
    mock_payload = {
        "latitude": 9.29,
        "longitude": 79.12,
        "timezone": "UTC",
        "current": {
            "time": "2026-10-18T12:00",
            "interval": 900,
            "wave_height": 0.82,
            "wave_direction": 185,
            "wave_period": 9.5,
            "wind_wave_height": 0.30,
            "ocean_current_velocity": 1.8, # km/h
            "ocean_current_direction": 45
        },
        "current_units": {
            "wave_height": "m",
            "ocean_current_velocity": "km/h"
        },
        "hourly": {
            "time": ["2026-10-18T13:00", "2026-10-18T14:00"],
            "wave_height": [0.85, 0.88],
            "ocean_current_velocity": [1.9, 2.0]
        }
    }

    mock_resp = httpx.Response(
        status_code=200,
        json=mock_payload,
        request=httpx.Request("GET", "https://marine-api.open-meteo.com/v1/marine")
    )

    with patch.object(adapter, "execute_http_request", new_callable=AsyncMock, return_value=mock_resp):
        observations = await adapter.fetch_observations(bbox={"latitude": 9.28, "longitude": 79.12})

        assert len(observations) >= 1
        current_obs = observations[0]
        assert current_obs.source_id == "OPEN_METEO_MARINE"
        assert current_obs.variables["significant_wave_height"] == 0.82
        assert current_obs.variables["significant_wave_height_unit"] == "m"
        # 1.8 km/h / 3.6 = 0.5 m/s
        assert current_obs.variables["ocean_current_velocity"] == 0.5
        assert current_obs.variables["ocean_current_velocity_unit"] == "m/s"
        assert current_obs.freshness_status == "LIVE"
        assert current_obs.quality_flags["range_validation"] == "PASSED"

@pytest.mark.anyio
async def test_open_meteo_adapter_range_validation_rejection():
    adapter = OpenMeteoMarineAdapter()
    
    # Invalid negative wave height payload
    mock_payload = {
        "latitude": 9.28,
        "longitude": 79.12,
        "current": {
            "time": "2026-10-18T12:00",
            "wave_height": -2.5,
            "ocean_current_velocity": 0.5
        }
    }

    mock_resp = httpx.Response(
        status_code=200,
        json=mock_payload,
        request=httpx.Request("GET", "https://marine-api.open-meteo.com/v1/marine")
    )

    with patch.object(adapter, "execute_http_request", new_callable=AsyncMock, return_value=mock_resp):
        with pytest.raises(DataValidationError) as exc_info:
            await adapter.fetch_observations()
        assert "Invalid wave height" in str(exc_info.value)

@pytest.mark.anyio
async def test_incois_adapter_advisory_archive_fallback():
    adapter = IncoisPfzAdapter()

    # Even if WMS/WFS fails, adapter should fallback to verified advisory archive
    with patch.object(adapter, "execute_http_request", side_effect=Exception("GeoServer WFS 403 Forbidden")):
        observations = await adapter.fetch_observations()

        assert len(observations) >= 1
        pfz_obs = observations[0]
        assert pfz_obs.source_id == "INCOIS_PFZ"
        assert pfz_obs.geometry["type"] == "Polygon"
        assert pfz_obs.freshness_status == "CACHED"
        assert "suitability_score" in pfz_obs.variables
        assert "target_species" in pfz_obs.variables

@pytest.mark.anyio
async def test_mosdac_and_copernicus_status_reporting():
    # When tokens/credentials are not configured
    mosdac = MosdacSatelliteAdapter(api_token="")
    mosdac_status = await mosdac.get_provider_status()
    assert mosdac_status.status == "BLOCKED_PENDING_CREDENTIALS"
    assert mosdac_status.freshness_status == "DEMO"

    cmems = CopernicusMarineAdapter(username="", password="")
    cmems_status = await cmems.get_provider_status()
    assert cmems_status.status == "BLOCKED_PENDING_CREDENTIALS"
    assert cmems_status.freshness_status == "DEMO"

def test_marine_api_endpoints():
    # 1. Test GET /api/v1/marine/providers
    resp_providers = client.get("/api/v1/marine/providers")
    assert resp_providers.status_code == 200
    providers_body = resp_providers.json()
    assert providers_body["success"] is True
    assert len(providers_body["data"]) >= 4

    sample_obs = [
        MarineObservation(
            observation_id="test-mock-obs-01",
            source_id="OPEN_METEO_MARINE",
            dataset_id="GLOBAL_MARINE_WAVE_CURRENT",
            observation_timestamp=datetime.now(timezone.utc),
            retrieval_timestamp=datetime.now(timezone.utc),
            geometry={"type": "Point", "coordinates": [79.12, 9.28]},
            variables={"significant_wave_height": 0.85, "unit": "m"},
            quality_flags={"verification": "UNIT_TEST_MOCK"},
            freshness_status="LIVE"
        )
    ]

    with patch("app.api.marine.adapters") as mock_adapters:
        mock_omm = AsyncMock()
        mock_omm.provider_id = "OPEN_METEO_MARINE"
        mock_omm.dataset_id = "GLOBAL_MARINE_WAVE_CURRENT"
        mock_omm.fetch_observations.return_value = sample_obs

        mock_incois = AsyncMock()
        mock_incois.provider_id = "INCOIS_PFZ"
        mock_incois.dataset_id = "PFZ_ADVISORY_TAMILNADU"
        mock_incois.fetch_observations.return_value = sample_obs

        mock_adapters.__getitem__.side_effect = lambda k: mock_omm if k == "OPEN_METEO_MARINE" else mock_incois
        mock_adapters.values.return_value = [mock_omm, mock_incois]
        mock_adapters.__contains__.return_value = True

        # 2. Test GET /api/v1/marine/observations
        resp_obs = client.get("/api/v1/marine/observations?limit=10")
        assert resp_obs.status_code == 200
        obs_body = resp_obs.json()
        assert obs_body["success"] is True
        assert isinstance(obs_body["data"], list)

        # Test bbox filtering
        resp_bbox = client.get("/api/v1/marine/observations?min_lat=9.0&max_lat=10.0&min_lon=79.0&max_lon=80.0")
        assert resp_bbox.status_code == 200

        # Test inverted bounds 400
        resp_inv = client.get("/api/v1/marine/observations?min_lat=10.0&max_lat=9.0")
        assert resp_inv.status_code == 400

        # 3. Test POST /api/v1/marine/ingest
        resp_ingest = client.post("/api/v1/marine/ingest", json={"latitude": 9.28, "longitude": 79.12})
        assert resp_ingest.status_code == 200
        ingest_body = resp_ingest.json()
        assert ingest_body["success"] is True
        assert "summaries" in ingest_body["data"]

        # 4. Test GET /api/v1/marine/ingest/status
        resp_status = client.get("/api/v1/marine/ingest/status")
        assert resp_status.status_code == 200
        status_body = resp_status.json()
        assert status_body["success"] is True
        assert isinstance(status_body["data"], list)
