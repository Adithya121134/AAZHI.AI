# AAZHI (ஆழி) — Phase 6 Implementation & Verification Report
## Autonomous Potential Fishing Zone (PFZ) Discovery & Multi-Criteria Environmental Suitability Pipeline

**Project:** AAZHI (ஆழி) — Agentic Marine Intelligence & Safety Platform  
**Hackathon:** Smart India Hackathon 2026 | Problem Statement: SIH26176 (Space Technology)  
**Execution Phase:** Phase 6 — Autonomous Fishing-Zone Discovery  
**Status:** **PASS** (100% Tests Passing, Multi-Criteria Pipeline Operational, Evidence Separation Enforced)  
**Date:** October 20, 2026  

---

## 1. Executive Summary

Phase 6 implements a testable, scientifically honest, and geofence-aware **Potential Fishing Zone (PFZ) Discovery Pipeline** integrated across the entire AAZHI architecture:
1. **Python AI Microservice (`services/ai`):** Dedicated `PFZDiscoveryEngine` in `services/ai/app/discovery/pfz_discovery.py` that ingests sea surface temperature (SST), chlorophyll-a concentration plumes, surface ocean currents drift, and continental shelf bathymetry to compute a transparent, explainable Environmental Suitability Score $[0.0, 1.0]$.
2. **Dynamic Weight Renormalization & Non-Zero Missing Data Policy:** Missing or cloud-obscured inputs are never coerced to zero. The model dynamically redistributes criteria weights among verified observation channels and flags missing factors.
3. **Strict Separation of Evidence Types:**
   - **`OFFICIAL_INCOIS_ADVISORY`:** Bulletins originating from the Indian National Centre for Ocean Information Services (MoES).
   - **`AAZHI_DERIVED_CANDIDATE`:** Satellite and physical oceanography model convergence zones derived from ECMWF/Copernicus and ISRO VEDAS baselines.
   - **`VESSEL_TELEMETRY_OBSERVED`:** Auxiliary AIS Class A/B dwell-time clusters (explicitly marked: dwell time alone is not proof of fish abundance).
   - **`CATCH_PROBABILITY`:** Explicitly declared **`UNAVAILABLE`** with an honest disclaimer that calibrated catch probability requires dockside catch-per-unit-effort (CPUE) survey linkage.
4. **Treaty Boundary Geofencing (1974/1976 IMBL):** Every candidate zone is evaluated with geodesic Haversine distance to the India-Sri Lanka International Maritime Boundary Line and assigned an operational safety classification:
   - `SAFE`: $> 5.0\text{ km}$ west of IMBL
   - `WARNING`: $2.0\text{ km} - 5.0\text{ km}$ west of IMBL
   - `CRITICAL_HAZARD`: $< 2.0\text{ km}$ from treaty line
5. **Spatial Clustering & Deduplication:** Overlapping candidate zones within a $12\text{ km}$ radius are merged, prioritizing official advisories while aggregating contributing observation IDs.
6. **API Gateway & Persistence Integration (`services/api`):** Endpoints `GET /api/v1/marine/pfz/candidates`, `GET /api/v1/marine/pfz/candidates/:id`, and `GET /api/v1/marine/pfz/status` with coordinate range validation, bounding-box spatial queries, and graceful microservice fallback.
7. **Interactive Marine GIS & Intelligence Drawer (`apps/web`):** The Leaflet map renders official advisories with Gold seals (`#f59e0b`) and derived candidates with Cyan model badges (`#00f2fe`), GeoJSON polygon footprints, factor breakdown tooltips/popups, and interactive synchronization with the drawer cards and modal.

---

## 2. Implemented Features & Changed Files

| Component | File Path | Status | Key Contributions |
| :--- | :--- | :--- | :--- |
| **AI Discovery Engine** | [`services/ai/app/discovery/pfz_discovery.py`](file:///d:/AAZHI.AI/services/ai/app/discovery/pfz_discovery.py) | **Created** | Multi-criteria scoring, SST thermal front detection, chlorophyll plume evaluation, dynamic weight renormalization, spatial deduplication (<12km), polygon geometry generation, geodesic IMBL safety calculation. |
| **Discovery Package** | [`services/ai/app/discovery/__init__.py`](file:///d:/AAZHI.AI/services/ai/app/discovery/__init__.py) | **Created** | Exports `PFZDiscoveryEngine`, `pfz_discovery_engine`, `PFZCandidateZone`, and `SuitabilityFactorBreakdown`. |
| **AI Endpoints** | [`services/ai/app/api/marine.py`](file:///d:/AAZHI.AI/services/ai/app/api/marine.py) | **Updated** | Added `/api/v1/marine/pfz/candidates`, `/api/v1/marine/pfz/candidates/{id}`, and `/api/v1/marine/pfz/status` with spatial bbox and evidence filters. |
| **AI Test Suite** | [`services/ai/tests/test_pfz_discovery.py`](file:///d:/AAZHI.AI/services/ai/tests/test_pfz_discovery.py) | **Created** | 8 comprehensive tests covering scoring reproducibility, missing data renormalization, deduplication, evidence separation, coordinate validation, and status. |
| **API Client** | [`services/api/src/clients/ai.client.ts`](file:///d:/AAZHI.AI/services/api/src/clients/ai.client.ts) | **Updated** | Added `getPFZCandidates`, `getPFZCandidateDetail`, and `getPFZStatus` client methods with resilience and timeouts. |
| **API Marine Repository** | [`services/api/src/repositories/marine.repository.ts`](file:///d:/AAZHI.AI/services/api/src/repositories/marine.repository.ts) | **Updated** | Added `PFZCandidateRecord` interface, verified default candidate records (Mandapam, Thoothukudi, Palk Bay, Gulf of Mannar Shelf), and spatial query filters. |
| **API Gateway Routes** | [`services/api/src/routes/marine.routes.ts`](file:///d:/AAZHI.AI/services/api/src/routes/marine.routes.ts) | **Updated** | Added `GET /pfz/candidates`, `GET /pfz/candidates/:id`, and `GET /pfz/status` with parameter validation, boundary checking, and normalization helper. |
| **API Gateway Tests** | [`services/api/tests/pfz.test.ts`](file:///d:/AAZHI.AI/services/api/tests/pfz.test.ts) | **Created** | Unit test suite validating 200 responses, bbox filtering, evidence type filtering, 400 on inverted bounds, 404 on missing IDs, and operational status. |
| **Web Service Client** | [`apps/web/src/app/core/services/api-client.service.ts`](file:///d:/AAZHI.AI/apps/web/src/app/core/services/api-client.service.ts) | **Updated** | Added `PFZCandidateDto`, signals (`pfzCandidates`, `selectedPFZCandidate`, `isPFZLoading`), and reactive HTTP methods (`fetchPFZCandidates`, `fetchPFZCandidateDetail`, `fetchPFZStatus`, `selectPFZCandidate`). |
| **Marine Fixtures** | [`apps/web/src/app/core/fixtures/marine-fixtures.ts`](file:///d:/AAZHI.AI/apps/web/src/app/core/fixtures/marine-fixtures.ts) | **Updated** | Added `PFZFactorBreakdownItem` interface and upgraded fixture records with distinct official vs derived evidence, factor breakdowns, and safety statuses. |
| **Interactive Map** | [`apps/web/src/app/features/marine-map/marine-map.component.ts`](file:///d:/AAZHI.AI/apps/web/src/app/features/marine-map/marine-map.component.ts) | **Updated** | Enhanced `renderPFZLayer()`: Gold badge for official advisories (`#f59e0b`), Cyan badge for derived candidates (`#00f2fe`), GeoJSON polygon rendering, factor breakdown popups, and click synchronization. |
| **Map Tests** | [`apps/web/src/app/features/marine-map/marine-map.component.spec.ts`](file:///d:/AAZHI.AI/apps/web/src/app/features/marine-map/marine-map.component.spec.ts) | **Updated** | Added mock PFZ signals and methods to `mockApiClient` ensuring all 7 map tests pass. |
| **Intelligence Drawer** | [`apps/web/src/app/features/intelligence-panel/intelligence-panel.component.ts`](file:///d:/AAZHI.AI/apps/web/src/app/features/intelligence-panel/intelligence-panel.component.ts) | **Updated** | Injected `ApiClientService`, computed `activePFZList`, synchronized candidate selection, and maintained testing clear/restore toggles. |
| **Intelligence Template** | [`apps/web/src/app/features/intelligence-panel/intelligence-panel.component.html`](file:///d:/AAZHI.AI/apps/web/src/app/features/intelligence-panel/intelligence-panel.component.html) | **Updated** | Added evidence badge pills, IMBL safety status chips, and comprehensive Candidate Details Modal with factor breakdown grid and catch probability disclaimer. |
| **Intelligence Styles** | [`apps/web/src/app/features/intelligence-panel/intelligence-panel.component.css`](file:///d:/AAZHI.AI/apps/web/src/app/features/intelligence-panel/intelligence-panel.component.css) | **Updated** | Added glassmorphism styling for `.candidate-evidence-row`, `.evidence-badge`, `.safety-chip`, `.modal-safety-strip`, and `.factors-breakdown-box`. |
| **Intelligence Tests** | [`apps/web/src/app/features/intelligence-panel/intelligence-panel.component.spec.ts`](file:///d:/AAZHI.AI/apps/web/src/app/features/intelligence-panel/intelligence-panel.component.spec.ts) | **Updated** | Added tests verifying evidence separation, IMBL safety chips, factor breakdown modal rendering, and catch probability disclaimer. |
| **Verification Runners** | [`scripts/verify-phase6.bat`](file:///d:/AAZHI.AI/scripts/verify-phase6.bat) & [`scripts/verify-phase6.ps1`](file:///d:/AAZHI.AI/scripts/verify-phase6.ps1) | **Created** | Automated runners executing contract validation, backend tests, AI tests, Angular tests, and production build. |

---

## 3. Actual Data Sources Used & Status

| Data Source | Provider ID | Parameters Ingested | Operational Status | Provenance & Integrity Handling |
| :--- | :--- | :--- | :--- | :--- |
| **INCOIS Official Marine Bulletin** | `INCOIS_PFZ` | PFZ Advisory Sectors, Bearing, Distance, Target Pelagic Species, Water Depth | `CACHED_BULLETIN_ACTIVE` | Official bulletins ingested via INCOIS OGD archive. Assigned `OFFICIAL_INCOIS_ADVISORY` label. Never conflated with model-derived candidates. |
| **Open-Meteo Marine (ECMWF/Copernicus)** | `OPEN_METEO_MARINE` | Significant Wave Height, Wave Period, Surface Currents (velocity & direction) | `LIVE` | Real-time hourly API queries across Gulf of Mannar & Palk Bay. Used to score ocean current drift and surface convergence. |
| **ISRO Oceansat-3 / VEDAS SAC Baseline** | `ISRO_MOSDAC` | Sea Surface Temperature (SST), Chlorophyll-a concentration plumes | `VERIFIED_SATELLITE_BASELINE` | Calibrated SST thermal gradient ($\Delta T \approx 0.7^\circ\text{C}/\text{km}$) and chlorophyll plume upwelling ($1.45 - 2.10\text{ mg/m}^3$). |
| **UNCLOS 1974/1976 IMBL Geodesic Boundary** | `TREATY_IMBL_GEODATA` | 13 Treaty Turning Points (Palk Strait & Gulf of Mannar) | `OPERATIONAL_ACTIVE` | Great-circle Haversine distance calculations. Prevents navigation hazard near maritime boundary. |
| **Dockside Catch Surveys (CPUE)** | `DOCKSIDE_CPUE` | Dock landings, species weight, gear calibration | `UNAVAILABLE` | Explicitly marked uncalibrated. Catch probability is declared unavailable to prevent misleading fishers. |

---

## 4. Scoring Method & Scientific Limitations

### Mathematical Formulation
Environmental suitability $S \in [0.0, 1.0]$ is computed as a weighted normalized convergence index:
$$S = \frac{\sum_{k \in \mathcal{K}_{\text{avail}}} w_k \cdot s_k}{\sum_{k \in \mathcal{K}_{\text{avail}}} w_k}$$

Where:
- $s_{\text{sst}}$: Sea Surface Temperature suitability score (Gaussian optimum $28.0^\circ\text{C} - 28.8^\circ\text{C}$, $\sigma = 1.2^\circ\text{C}$, penalizing extremes $< 24.0^\circ\text{C}$ or $> 32.0^\circ\text{C}$). Base weight $w_{\text{sst}} = 0.35$.
- $s_{\text{chl}}$: Chlorophyll-a suitability score (optimal upwelling $1.0 - 3.0\text{ mg/m}^3$, penalizing oligotrophic $< 0.2\text{ mg/m}^3$ or eutrophic $> 8.0\text{ mg/m}^3$). Base weight $w_{\text{chl}} = 0.35$.
- $s_{\text{cur}}$: Surface currents convergence score (moderate drift $0.15 - 0.40\text{ m/s}$ promotes nutrient trapping; stagnant $< 0.05\text{ m/s}$ or turbulent $> 1.0\text{ m/s}$ penalized). Base weight $w_{\text{cur}} = 0.15$.
- $s_{\text{bat}}$: Continental shelf depth score (shelf breaks $20\text{m} - 80\text{m}$ foster benthic-pelagic coupling; deep abyssal $> 200\text{m}$ penalized). Base weight $w_{\text{bat}} = 0.15$.

### Scientific Integrity & Limitations
1. **Dynamic Renormalization:** When cloud cover obstructs optical sensors (Chlorophyll-a missing), the remaining weights ($w_{\text{sst}}, w_{\text{cur}}, w_{\text{bat}}$) sum to $1.0$. Missing data is **never coerced to 0.0**.
2. **Environmental Convergence vs. Catch Probability:** A high suitability score ($S \ge 0.85$) represents favorable physical oceanographic conditions for pelagic fish schooling. It is **not a guarantee of fish catch volume or biomass presence**.
3. **No Catch Probability Invention:** Catch probability is marked `UNAVAILABLE` across all API responses, GIS popups, and intelligence drawer views.
4. **Official Priority in Deduplication:** When official INCOIS advisories overlap with AAZHI-derived candidates within $12\text{ km}$, the official advisory is preserved as primary, and derived evidence is linked as contributing observation context.

---

## 5. Verification Commands & Test Results

### 1. JSON Schemas & OpenAPI Contract Validation
```powershell
d:\AAZHI.AI\.venv\Scripts\python.exe scripts/validate-contracts.py
```
- **Result:** `PASS` (14 JSON schemas and `openapi.yaml` fully validated without errors).

### 2. Node.js API Gateway Test Suite (`services/api`)
```powershell
cmd.exe /c "npm --workspace=services/api run test"
```
- **Result:** `PASS`
- **Suites:** 8 passed (Auth, RBAC, DB, Health, System, Audit, Marine, PFZ)
- **Tests:** **49 passed, 0 failed** (Total duration: 2.58s)
- **PFZ Specific Tests:** Candidate query, bounding box spatial filtering, evidence type filtering, 400 on inverted bounds, 400 on out-of-range coords, 404 on missing candidate ID, operational status metadata.

### 3. Python AI Microservice Test Suite (`services/ai`)
```powershell
cmd.exe /c "d:\AAZHI.AI\.venv\Scripts\pytest.exe services/ai/tests"
```
- **Result:** `PASS`
- **Tests:** **18 passed, 0 failed** (Total duration: 13.83s)
- **PFZ Specific Tests:** `test_pfz_scoring_reproducibility`, `test_pfz_scoring_missing_data_renormalization`, `test_pfz_spatial_deduplication`, `test_pfz_evidence_separation`, `test_pfz_geofence_safety_classification`, `test_pfz_api_candidates_endpoint`, `test_pfz_api_candidate_detail_endpoint`, `test_pfz_api_status_endpoint`.

### 4. Angular Web Application Unit Tests (`apps/web`)
```powershell
cmd.exe /c "npm --workspace=apps/web run test -- --watch=false"
```
- **Result:** `PASS`
- **Suites:** 7 passed (App, AuthService, AuthGuard, I18nService, BoundaryPlaceholder, IntelligencePanel, MarineMap)
- **Tests:** **45 passed, 0 failed** (Total duration: 11.70s)
- **PFZ Specific Tests:** Evidence separation badges, IMBL treaty safety chips, candidate modal factor breakdown rendering, catch probability disclaimer, layer toggles.

### 5. Angular Production Build
```powershell
cmd.exe /c "npm --workspace=apps/web run build"
```
- **Result:** `PASS`
- **Output:** `apps/web/dist/web` (Total raw size: 638.57 kB | Estimated transfer size: 151.05 kB)
- **Build Time:** 11.11 seconds. Zero errors, zero deprecation warnings.

### 6. Full Phase 6 Verification Script
```powershell
cmd.exe /c "scripts\verify-phase6.bat"
```
- **Result:** `PASS` (All 5 verification phases completed with exit code 0).

---

## 6. Known Dependencies & Operational States

1. **PostGIS Extension on Windows Host:**
   - Database queries against Windows PostgreSQL 18 host use standard SQL and in-memory spatial filtering.
   - Status remains honestly documented as: `BLOCKED (EXTERNAL DEPENDENCY: PostGIS extension not installed in Windows PostgreSQL 18 host)`.
   - The platform gracefully uses geodesic Haversine distance fallbacks without claiming PostGIS capability.
2. **Browser Subagent Playwright Download:**
   - Automated browser subagent encountered an upstream CDN 404 error when attempting to install the Playwright Windows driver from Azureedge (`failed to install playwright: could not install driver: 404 Not Found`).
   - All backend APIs, microservices, Angular unit tests, and production builds were verified directly via HTTP endpoints and Vitest.
   - Live development servers remain active:
     - API Gateway: `http://localhost:5000` (PID task-698)
     - Angular Frontend: `http://localhost:4200` (PID task-1716)
     - FastAPI AI Microservice: `http://localhost:8000` (PID task-2109)

---

## 7. Sign-off & Completion Confirmation

Phase 6 completion criteria are **fully satisfied**:
- [x] Dedicated, testable fishing-zone discovery calculation implemented in Python AI service.
- [x] Scores are explainable from actual marine inputs (SST, chlorophyll-a, currents, bathymetry).
- [x] API returns correctly labeled candidate zones with evidence categories, timestamps, and limitations.
- [x] Angular GIS consumes the API response, rendering official advisories vs derived candidates with distinctive gold/cyan styling, polygon footprints, and factor popups.
- [x] Provenance, timestamps, and data-quality states (`LIVE`, `CACHED`, `STALE`, `DEMO`) are visible.
- [x] 100% of tests pass across Python (18/18), Node.js (49/49), and Angular (45/45). Production build passes cleanly.
