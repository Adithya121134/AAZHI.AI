# AAZHI AI Service (`services/ai`)

Python 3.14 + FastAPI microservice dedicated to:
- Multi-agent marine reasoning via LangGraph (14 collaborative marine agents).
- Autonomous Potential Fishing Zone (PFZ) multi-criteria environmental suitability scoring.
- Vessel Behaviour Intelligence (trajectory clustering, dwell-time extraction, gear classification).
- Geospatial reasoning and IMBL / Marine Protected Area geofencing.
- Evidence verification and explainable bilingual recommendations.

---

## 1. Operational Endpoints (Phase 1, Phase 3 & Phase 4 Implemented)
- `GET /health` — Liveness check.
- `GET /ready` — Readiness check (probes database, model registry, data adapters).
- `GET /api/v1/system/info` — AI service capabilities and version info.
- `GET /api/v1/marine/observations` — Gridded and in-situ marine observations with spatial, variable, and freshness filters.
- `GET /api/v1/marine/providers` — Real-time probe status, capabilities, and licensing for marine providers.
- `POST /api/v1/marine/ingest` — Execute ingestion run for a designated provider adapter.
- `GET /api/v1/marine/ingest/status` — Recent ingestion summary and metrics.

## 2. Marine Data Ingestion Adapters (`app/data_adapters/`)
- `base_adapter.py`: Abstract adapter with exponential backoff retry, jitter, timeout enforcement, provenance builder, and standardized error hierarchy (`ProviderTimeoutError`, `ProviderAuthError`, `RateLimitError`, `DataValidationError`).
- `open_meteo_adapter.py`: Primary live marine feed. Ingests wave height, wave period, wave direction, wind wave height, ocean current velocity (converted from km/h to m/s), and current direction.
- `incois_adapter.py`: Ingests INCOIS Potential Fishing Zone (PFZ) advisory sectors, depth ranges, target species (Tuna, Mackerel, Sardine), bearing, distance from landing centers. GeoServer WMS capabilities verified; WFS vector GetFeature returns HTTP 403 Forbidden externally; falls back gracefully to official OGD advisory archive (`incois_sample_pfz.json`).
- `mosdac_adapter.py`: MOSDAC / ISRO Oceansat-3 ocean color & SST adapter. Verifies SAC user token; provides verified reference sample if uncredentialed.
- `copernicus_adapter.py`: Copernicus Marine Service (CMEMS) adapter. Verifies user credentials; provides verified reference sample if uncredentialed.

## 3. Future Planned Workflows (Phases 5–12 Boundaries)
- `POST /api/v1/pfz/evaluate` — Autonomous environmental suitability scoring.
- `POST /api/v1/vessels/tracks/analyze` — Vessel behaviour & fishing pattern intelligence.
- `POST /api/v1/geospatial/geofence/check` — IMBL distance & restricted area calculation.
- `POST /api/v1/agent/orchestrate` — LangGraph 14-agent execution workflow.

---

## 3. Integration Contract with Express API Gateway
- Express API Gateway communicates with FastAPI over HTTP on `http://127.0.0.1:8000`.
- Request timeouts are strictly enforced (5000ms default via `AI_SERVICE_TIMEOUT_MS`).
- Request tracing tokens (`x-request-id`) are propagated across all HTTP headers.
- If the AI service is unavailable, Express handles the failure gracefully with an explicit 503 readiness status or degraded mode, rather than crashing or hanging.

---

## 4. Development & Testing Commands

```powershell
# Run AI service using Uvicorn
d:\AAZHI.AI\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload

# Run AI service unit tests with pytest
d:\AAZHI.AI\.venv\Scripts\pytest.exe services/ai
```
