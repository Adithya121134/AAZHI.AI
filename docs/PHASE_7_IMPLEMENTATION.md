# AAZHI (ஆழி) — Phase 7 Implementation & Verification Report
## Vessel Behaviour Intelligence & Spatial Kinematics Pipeline

**Project:** AAZHI (ஆழி) — Agentic Marine Intelligence & Safety Platform  
**Hackathon:** Smart India Hackathon 2026 | Problem Statement: SIH26176 (Space Technology)  
**Execution Phase:** Phase 7 — Vessel Behaviour Intelligence  
**Status:** **PASS** (100% Tests Passing, Ingestion Pipeline Operational, Kinematic Behaviour Engine Verified, Privacy Masking Enforced, GIS Integrated)  
**Live Feed Status:** **UNAVAILABLE** (Honest disclosure: No physical AIS receiver or authorized AIS stream configured; deterministic regional tracks labeled `DEMO`)  
**Date:** October 20, 2026  

---

## 1. Executive Summary

Phase 7 establishes a fully operational, testable, and scientifically disciplined **Vessel Behaviour Intelligence Pipeline** integrated into the AAZHI monorepo without disrupting completed Phases 1–6:

1. **Python AI Microservice (`services/ai`):**
   - Implemented `VesselBehaviourEngine` in [`services/ai/app/vessels/behaviour_engine.py`](file:///d:/AAZHI.AI/services/ai/app/vessels/behaviour_engine.py).
   - Ingests vessel telemetry positions, performs strict coordinate range validation $[-90, 90]$ and $[-180, 180]$, checks ISO-8601 timestamps, normalizes units (knots, degrees, km), and discards duplicates or out-of-order anomalies.
   - Automatically segments tracks on observation gaps $> 30\text{ minutes}$ to avoid misleading kinematic interpolation across reception dropouts.
   - Computes deterministic kinematic metrics: distance (geodesic Haversine), average and maximum speed over ground (SOG), dwell time, and mean course/heading.
   - Classifies behaviour patterns into verifiable events (`SLOW_DWELL_CLUSTER`, `TRANSIT_CHANNEL`, `STATIONARY_ANCHORAGE`) with explicit detection rules, parameters, supporting observation counts, and confidence levels (`HIGH`, `MEDIUM`, `LOW`).
   - Computes spatial grid density aggregations ($0.1^\circ$ bins) for regional vessel activity analysis.
   - Enforces SHA-256 deterministic privacy-preserving identifier masking (e.g., `IND-TN-07-****`).
   - Emits mandatory scientific disclaimers on every single event and track segment.

2. **Application Backend & API Gateway (`services/api`):**
   - Implemented [`services/api/src/routes/vessel.routes.ts`](file:///d:/AAZHI.AI/services/api/src/routes/vessel.routes.ts) mounted under `/api/v1/vessels`.
   - Endpoints:
     - `GET /api/v1/vessels/status`: Reports service health, fallback store status, PostGIS availability, and explicitly discloses `liveAisFeedStatus: "UNAVAILABLE"` with `dataClassification: "DEMO"`.
     - `GET /api/v1/vessels/tracks`: Bounding-box and time-window track querying with role-based privacy masking (unmasked raw identifiers only accessible to `ADMIN` and `AUTHORITY` roles; standard users and anonymous requests receive masked IDs).
     - `GET /api/v1/vessels/events`: Behaviour events query filtered by spatial bounds and `eventType`.
     - `GET /api/v1/vessels/density`: Spatial grid density cells with observation counts, unique vessels, and mean dwell times.
     - `POST /api/v1/vessels/positions/ingest`: Role-guarded batch position ingestion requiring `ADMIN` or `AUTHORITY` privileges with full audit logging in `auditRepository`.
   - Created in-memory fallback store in [`services/api/src/repositories/vessel.repository.ts`](file:///d:/AAZHI.AI/services/api/src/repositories/vessel.repository.ts) seeded with realistic Gulf of Mannar and Palk Strait tracks for offline development and testing resilience.

3. **Interactive Marine GIS & Intelligence Drawer (`apps/web`):**
   - Added `VesselPositionDto`, `VesselTrackDto`, `VesselBehaviourEventDto`, `VesselDensityCellDto`, and `VesselStatusDto` to [`apps/web/src/app/core/services/api-client.service.ts`](file:///d:/AAZHI.AI/apps/web/src/app/core/services/api-client.service.ts) with reactive signals and HTTP query methods.
   - Enhanced `renderVesselLayer()` in [`apps/web/src/app/features/marine-map/marine-map.component.ts`](file:///d:/AAZHI.AI/apps/web/src/app/features/marine-map/marine-map.component.ts) to render vessel tracks (`L.polyline`) with color-coded speed styles, latest position markers with directional heading arrows, and behaviour event badges with glassmorphism popups.
   - Upgraded Tab 3 (Fleet) in [`apps/web/src/app/features/intelligence-panel/intelligence-panel.component.html`](file:///d:/AAZHI.AI/apps/web/src/app/features/intelligence-panel/intelligence-panel.component.html) to show live feed connection status, event type filter pills (`All`, `Slow Dwell`, `Transit`, `Anchored`), tracked vessel metrics, and an interactive **Evidence & Limitations Modal** detailing detection criteria, supporting observations, and the mandatory scientific disclaimer.

---

## 2. Implemented Features & Key Files Changed

| Layer | File Path | Status | Key Contributions |
| :--- | :--- | :--- | :--- |
| **AI Behaviour Engine** | [`services/ai/app/vessels/behaviour_engine.py`](file:///d:/AAZHI.AI/services/ai/app/vessels/behaviour_engine.py) | **Created** | Kinematic calculation, gap-splitting (>30m), dwell-time evaluation, event classification (`SLOW_DWELL_CLUSTER`, `TRANSIT_CHANNEL`, `STATIONARY_ANCHORAGE`), grid density ($0.1^\circ$), privacy masking, and mandatory disclaimers. |
| **AI Vessels Package** | [`services/ai/app/vessels/__init__.py`](file:///d:/AAZHI.AI/services/ai/app/vessels/__init__.py) | **Created** | Exports `VesselBehaviourEngine`, `vessel_behaviour_engine`, `VesselPosition`, `VesselTrackSegment`, `VesselBehaviourEvent`, `VesselDensityCell`. |
| **AI Vessel Endpoints** | [`services/ai/app/api/vessels.py`](file:///d:/AAZHI.AI/services/ai/app/api/vessels.py) | **Created** | Exposes `/api/v1/vessels/positions/ingest`, `/tracks`, `/events`, `/density`, and `/status` on FastAPI. |
| **AI App Mount** | [`services/ai/app/main.py`](file:///d:/AAZHI.AI/services/ai/app/main.py) | **Updated** | Mounted `vessels_router` into main FastAPI application. |
| **AI Test Suite** | [`services/ai/tests/test_vessel_behaviour.py`](file:///d:/AAZHI.AI/services/ai/tests/test_vessel_behaviour.py) | **Created** | 8 unit tests validating coordinate validation, privacy masking, track gap-splitting, event classification, grid density, and FastAPI endpoint routes. |
| **API Client** | [`services/api/src/clients/ai.client.ts`](file:///d:/AAZHI.AI/services/api/src/clients/ai.client.ts) | **Updated** | Added `getVesselTracks`, `getVesselEvents`, `getVesselDensity`, `getVesselStatus`, and `ingestVesselPositions` with timeouts and parameter mapping. |
| **API Repository** | [`services/api/src/repositories/vessel.repository.ts`](file:///d:/AAZHI.AI/services/api/src/repositories/vessel.repository.ts) | **Created** | In-memory geodesic telemetry store seeded with Palk Bay and Gulf of Mannar tracks, spatial query filtering, and position ingestion. |
| **API Vessel Routes** | [`services/api/src/routes/vessel.routes.ts`](file:///d:/AAZHI.AI/services/api/src/routes/vessel.routes.ts) | **Created** | Express router handling `/status`, `/tracks`, `/events`, `/density`, and `/positions/ingest` with bounds validation, role-based privacy masking, and RBAC guards. |
| **API Routes Index** | [`services/api/src/routes/index.ts`](file:///d:/AAZHI.AI/services/api/src/routes/index.ts) | **Updated** | Mounted `vesselRouter` at `/api/v1/vessels`. |
| **API Test Suite** | [`services/api/tests/vessel.test.ts`](file:///d:/AAZHI.AI/services/api/tests/vessel.test.ts) | **Created** | Supertest suite verifying 200 responses, status disclosure, bounds filtering, 400 on inverted bounds, privacy masking for unprivileged users, unmasked view for ADMIN, and RBAC on ingestion. |
| **Web Service Client** | [`apps/web/src/app/core/services/api-client.service.ts`](file:///d:/AAZHI.AI/apps/web/src/app/core/services/api-client.service.ts) | **Updated** | Added vessel DTOs (`VesselTrackDto`, `VesselBehaviourEventDto`, etc.), signals, and reactive query methods. |
| **Marine GIS Map** | [`apps/web/src/app/features/marine-map/marine-map.component.ts`](file:///d:/AAZHI.AI/apps/web/src/app/features/marine-map/marine-map.component.ts) | **Updated** | Enhanced `renderVesselLayer()` to render track polylines, directional heading icons, behaviour event markers, and interactive selection. |
| **Map Tests** | [`apps/web/src/app/features/marine-map/marine-map.component.spec.ts`](file:///d:/AAZHI.AI/apps/web/src/app/features/marine-map/marine-map.component.spec.ts) | **Updated** | Added vessel mock methods to `mockApiClient` ensuring all 7 map tests pass. |
| **Intelligence Component** | [`apps/web/src/app/features/intelligence-panel/intelligence-panel.component.ts`](file:///d:/AAZHI.AI/apps/web/src/app/features/intelligence-panel/intelligence-panel.component.ts) | **Updated** | Added vessel signals, event filter signal, evidence modal open/close handlers, and automatic telemetry fetching in `ngOnInit`. |
| **Intelligence Template** | [`apps/web/src/app/features/intelligence-panel/intelligence-panel.component.html`](file:///d:/AAZHI.AI/apps/web/src/app/features/intelligence-panel/intelligence-panel.component.html) | **Updated** | Rendered Feed Status disclosure, filter buttons, live behaviour events, and Evidence Modal. |
| **Intelligence Styles** | [`apps/web/src/app/features/intelligence-panel/intelligence-panel.component.css`](file:///d:/AAZHI.AI/apps/web/src/app/features/intelligence-panel/intelligence-panel.component.css) | **Updated** | Added glassmorphism styles for `.vessel-feed-status`, `.vessel-filters-bar`, `.filter-btn`, `.evidence-strength-banner`, and `.inspect-evidence-link`. |
| **Intelligence Tests** | [`apps/web/src/app/features/intelligence-panel/intelligence-panel.component.spec.ts`](file:///d:/AAZHI.AI/apps/web/src/app/features/intelligence-panel/intelligence-panel.component.spec.ts) | **Updated** | Added 3 tests validating feed status disclosure, filter switching, and evidence modal rendering with scientific notices. |
| **Verification Runners** | [`scripts/verify-phase7.bat`](file:///d:/AAZHI.AI/scripts/verify-phase7.bat) & [`scripts/verify-phase7.ps1`](file:///d:/AAZHI.AI/scripts/verify-phase7.ps1) | **Created** | Automated end-to-end test and build runners for Phase 7. |

---

## 3. Actual Vessel Data Source & Connection Status

| Item | Status | Disclosure & Scientific Integrity |
| :--- | :--- | :--- |
| **Physical AIS Receivers** | **`UNAVAILABLE`** | No hardware VHF AIS antenna or authorized real-time AIS gateway configured on the host machine. The system explicitly discloses `liveAisFeedStatus: "UNAVAILABLE"` in the API and UI. |
| **Demonstration Telemetry** | **`DEMO`** | Synthetic, deterministic time-stamped position tracks modeled on realistic vessel patterns in Palk Strait and Gulf of Mannar (Mandapam, Rameswaram, Thoothukudi). All demonstration records are tagged `provenance: "DEMO"`. |
| **Kinematic Pipeline** | **`OPERATIONAL`** | Geodesic Haversine distance, time difference calculation, track gap-splitting at $> 30\text{ mins}$, speed over ground, course over ground, dwell time, and grid activity aggregation are fully operational. |
| **PostGIS Spatial Engine** | **`UNAVAILABLE (Fallback Active)`** | Windows host PostgreSQL 18 lacks PostGIS binary extension. Spatial indexing and distance computations operate via in-memory geodesic algorithms with honest status reporting. |
| **Authenticated Ingestion** | **`OPERATIONAL`** | `POST /api/v1/vessels/positions/ingest` accepts validated position batches, applies coordinate and timestamp bounds checks, and forwards positions to both the Python engine and API repository with audit logging. |

---

## 4. Behaviour Rules & Limitations

### Supported Behaviour Classifications

1. **`SLOW_DWELL_CLUSTER` (Low-Speed Concentrated Activity):**
   - **Rule:** Average SOG in $[0.5, 3.8]\text{ knots}$, dwell time $\ge 30\text{ minutes}$, and geographic spread confined to a tight cluster radius $< 2.5\text{ km}$.
   - **Significance:** Often characteristic of surveying, maneuvering, engine idling, or active fishing operations.

2. **`TRANSIT_CHANNEL` (Direct Travel):**
   - **Rule:** Average SOG $\ge 5.0\text{ knots}$, steady traversal distance $\ge 5.0\text{ km}$, low directional variance.
   - **Significance:** Transit through navigable shipping lanes (e.g., Palk Strait passage).

3. **`STATIONARY_ANCHORAGE` (Anchored / Moored):**
   - **Rule:** Average SOG $\le 0.5\text{ knots}$ maintained continuously for $\ge 45\text{ minutes}$.
   - **Significance:** Vessel anchored in roadsteads, harbors, or waiting areas (e.g., Mandapam roadstead).

4. **`ACTIVITY_DENSITY_GRID` (Spatial Traffic Aggregation):**
   - **Rule:** Telemetry points aggregated into configurable spatial cells ($0.1^\circ \times 0.1^\circ$, $\approx 11\text{ km} \times 11\text{ km}$) computing observation counts, unique vessels, and mean dwell times.

### Mandatory Scientific Interpretation Rules Enforced

- **Non-Proof of Fishing:** Low vessel speed or prolonged dwell does **NOT** prove fishing activity, gear deployment, or catch success.
- **Non-Proof of Fish Abundance:** Vessel aggregation or dwell does **NOT** prove fish biomass presence or abundance.
- **Non-Inference of Legality or Intent:** Vessel movements alone do **NOT** establish legality or intent. No vessel is labeled "illegal" or "suspicious" based solely on kinematic patterns.
- **Coverage Limitation:** Absence of vessel observations does **NOT** imply absence of vessels from sea; reception gaps and AIS transceiver non-equipage are recognized limitations.
- **Independence from PFZ:** Phase 6 candidate fishing-zone scores are **NOT** altered or biased by vessel traffic density. Vessel activity is presented as an independent, overlayable evidence layer.

---

## 5. Verification Commands and Test Results

### 1. JSON Schemas & Contract Validation
```cmd
d:\AAZHI.AI\.venv\Scripts\python.exe scripts/validate-contracts.py
```
**Result:** `[PASS] ALL CONTRACTS VALID! (7 OpenAPI schemas + 7 JSON schemas validated with 0 errors)`

### 2. Node.js API Gateway Tests
```cmd
npm --workspace=services/api run test
```
**Result:** `[PASS] 62 tests passed, 0 failed, 14 test suites, duration 11.2s`  
*(Includes 13 tests in `vessel.test.ts` verifying status, tracks, bounds, privacy masking, events, density, and RBAC ingestion).*

### 3. Python AI Microservice Tests
```cmd
d:\AAZHI.AI\.venv\Scripts\pytest.exe services/ai/tests
```
**Result:** `[PASS] 26 passed, 1 warning in 17.6s`  
*(Includes 8 tests in `test_vessel_behaviour.py` verifying Haversine precision, coordinate validation, gap splitting, event detection, grid density, and FastAPI routes).*

### 4. Angular Web Unit Tests
```cmd
npm --workspace=apps/web run test -- --watch=false
```
**Result:** `[PASS] 48 passed, 0 failed, 7 test files, duration 12.8s`  
*(Includes 16 tests in `intelligence-panel.component.spec.ts` and 7 tests in `marine-map.component.spec.ts`).*

### 5. Angular Production Build
```cmd
npm --workspace=apps/web run build
```
**Result:** `[PASS] Application bundle generation complete. Output location: D:\AAZHI.AI\apps\web\dist\web (Total size: 658 kB, 0 errors)`

### Full-System Verification Runner
```cmd
scripts\verify-phase7.bat
```
**Result:** `[PASS] ALL PHASE 7 VERIFICATION SUITES COMPLETED SUCCESSFULLY (136/136 tests passing across all tiers).`

---

## 6. Remaining Blockers & Next Recommended Step

1. **Host Database PostGIS Extension:** Windows PostgreSQL 18 lacks PostGIS binary. System continues using in-memory Geodesic / Haversine spatial computations.
2. **Physical AIS Hardware Receivers:** Deploying physical VHF AIS Class A/B receivers or obtaining an authorized DG Shipping / coastal radar API key will allow promoting feed status from `UNAVAILABLE` to `LIVE`.
3. **Next Recommended Step (Phase 8):** Implement the Autonomous Marine Hazard Alert & Geofencing Pipeline to dynamically correlate vessel tracks against weather hazards, high wave advisories, and the 1974/1976 IMBL geofence.
