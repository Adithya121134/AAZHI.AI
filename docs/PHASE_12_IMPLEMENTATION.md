# AAZHI.AI — PHASE 12 IMPLEMENTATION REPORT
## Risk-Aware Route Optimization MVP — Multi-Criteria Navigational Clearance

**Date:** 2026-10-20  
**Phase:** 12 (Risk-Aware Route Optimization MVP)  
**Status:** **`PASS`**  
**Theme:** Space Technology / Maritime Safety & Navigational Intelligence (SIH26176)  
**Repository Root:** `D:\AAZHI.AI`  
**Execution Budget:** 20 Minutes (Completed and fully verified)

---

### 1. Executive Summary

Phase 12 delivers a deterministic, risk-aware route-planning service for the AAZHI.AI maritime platform. The service generates, evaluates, and ranks candidate marine corridors between an origin and destination waypoint based on three objective criteria:
1. **Geometric Distance:** Shortest geodesic path computed via great-circle Haversine distance.
2. **Marine Weather Hazards (Phase 10):** Real-time/validated significant wave heights, wind chop, and weather alerts from official maritime bulletins.
3. **Maritime Boundary Geofence Clearance (Phase 11):** Continuous perpendicular clearance from the authoritative UNCLOS 1974 & 1976 India–Sri Lanka International Maritime Boundary Line (IMBL).

#### Core Safety Principles & Guardrails
- **`LOWER_RISK` vs `SAFE`:** In compliance with marine safety protocols, candidate routes are classified as `LOWER_RISK`, `MODERATE_RISK`, `HIGH_RISK`, `EXTREME_RISK`, or `INSUFFICIENT_DATA`. A route is **never** labeled `SAFE` solely because zero active hazards are currently logged.
- **No Zero-Risk Assumptions:** Missing or stale hazard/boundary inputs trigger explicit disclosure and default to elevated caution rather than zero risk.
- **Hydrographic & Navigability Limitations:** Discloses unverified bathymetric clearance across shallow coral shoals and submerged sandspits (notably Adam's Bridge / Ram Setu).
- **Deterministic Multi-Corridor Candidate Generation:** Generates 3 typed candidate corridors:
  - `ROUTE-LEAST-RISK`: Balanced corridor optimized for hazard and boundary clearance.
  - `ROUTE-COASTAL-CLEARANCE`: Maximum boundary buffer corridor holding vessels farther west from the international border.
  - `ROUTE-DIRECT`: Shortest direct geodesic rhumb line corridor.

---

### 2. Multi-Criteria Scoring Formula & Ranking Method

The composite route ranking score ($Score \in [0.0, 1.0]$) is computed deterministically using configurable weights:

$$Score = 1.0 - \left( W_{\text{dist}} \cdot D_{\text{norm}} + W_{\text{hazard}} \cdot H_{\text{pen}} + W_{\text{imbl}} \cdot B_{\text{pen}} \right)$$

Where:
- **Weights:**
  - $W_{\text{dist}} = 0.35$ (Distance penalty weight)
  - $W_{\text{hazard}} = 0.35$ (Hazard exposure penalty weight)
  - $W_{\text{imbl}} = 0.30$ (IMBL boundary proximity penalty weight)
  - $\sum W = 1.00$

- **Normalized Distance Penalty ($D_{\text{norm}}$):**
  $$D_{\text{norm}} = \min\left(1.0, \frac{\text{total\_distance\_km}}{60.0}\right)$$

- **Hazard Exposure Penalty ($H_{\text{pen}}$):**
  - `EXTREME`: $1.00$
  - `HIGH`: $0.70$
  - `MODERATE`: $0.35$
  - `LOW`: $0.10$
  - `INSUFFICIENT_DATA`: $0.50$ (stale/missing data is penalized, never treated as 0)

- **IMBL Boundary Proximity Penalty ($B_{\text{pen}}$):**
  - Minimum clearance $\le 2.0\text{ km}$: $1.00$ (Critical proximity penalty)
  - Minimum clearance $\le 5.0\text{ km}$: $0.60$ (Warning buffer penalty)
  - Minimum clearance $\le 10.0\text{ km}$: $0.25$ (Moderate buffer penalty)
  - Minimum clearance $> 10.0\text{ km}$: $0.05$ (Safe clearance bonus)

- **Preference-Aware Ranking:**
  - `LEAST_RISK`: Highest composite score ranks first.
  - `MAX_CLEARANCE`: Prioritizes routes maximizing minimum clearance from the IMBL line (`ROUTE-COASTAL-CLEARANCE`), falling back to composite score.
  - `DIRECT`: Shortest total geometric distance ranks first.

---

### 3. Data Sources & Provenance

| Data Domain | Source / Authority | Status / Handling |
|---|---|---|
| **Maritime Boundary** | 1974 & 1976 UNCLOS Bilateral Agreements between India and Sri Lanka | Authoritative 13 turning points in Palk Strait and Gulf of Mannar. Sub-segment geodesic distance evaluation. |
| **Marine Hazards** | INCOIS High Wave Bulletins, IMD Cyclone Advisories, Phase 10 Marine Observations | Real-time observation integration; classified by Beaufort and Sea State scales. |
| **Navigability** | Regional coastal geometry and bathymetry bounds | Explicit hydrographic limitation notice attached to every generated route candidate. |
| **Data Freshness** | Validated ingestion timestamp & cache provenance | Annotated as `LIVE`, `CACHED`, or `OFFLINE_FIXTURE`. Missing inputs flagged immediately. |

---

### 4. Architecture & System Flow

```
   [ Origin & Destination Waypoints (lat, lon) + Preference ]
                               │
                               ▼
   ┌────────────────────────────────────────────────────────┐
   │            Node.js Express API Gateway                 │
   │            POST/GET /api/v1/marine/routes/plan         │
   │            • Coordinate Validation (lat ∈ [-90,90])    │
   │            • Coincident Waypoint Rejection (< 100m)    │
   │            • Request ID & Audit Logging                │
   │            • Resilient Local Fallback Generator        │
   └───────────────────────────┬────────────────────────────┘
                               │ HTTP / JSON
                               ▼
   ┌────────────────────────────────────────────────────────┐
   │            FastAPI Marine AI Service                   │
   │            POST/GET /api/v1/marine/routes/plan         │
   │            services/ai/app/routing/                    │
   ├────────────────────────────────────────────────────────┤
   │  MarineRoutePlanningEngine                             │
   │  • Geodesic Waypoint Interpolation (Haversine)         │
   │  • 3 Typed Candidate Corridors:                        │
   │    - ROUTE-LEAST-RISK (Balanced)                       │
   │    - ROUTE-COASTAL-CLEARANCE (Max IMBL Buffer)         │
   │    - ROUTE-DIRECT (Shortest Rhumb)                     │
   │  • Continuous IMBL Evaluation via GeofenceEngine       │
   │  • Phase 10 Hazard Exposure Assessment                 │
   │  • Deterministic Weighted Multi-Criteria Scoring       │
   └───────────────────────────┬────────────────────────────┘
                               │
                               ▼
   ┌────────────────────────────────────────────────────────┐
   │            Angular Web GIS & Intelligence Panel        │
   │            • Tab 4 (Hazards & Routing):                │
   │              - Risk-Aware Route Optimization Card      │
   │              - Preference Switcher (Least Risk/Max/Dir)│
   │              - Distance, Duration, Score, Min IMBL     │
   │              - Safety Classification Badge (LOWER_RISK)│
   │              - Interactive Route Alternative Selector  │
   │              - Transparent Navigability Disclosures    │
   └────────────────────────────────────────────────────────┘
```

---

### 5. Files Created & Modified

| Service | File | Description |
|---|---|---|
| **Python AI** | [schemas.py](file:///d:/AAZHI.AI/services/ai/app/routing/schemas.py) | Typed Pydantic models `Waypoint`, `RoutePlanningRequest`, `RouteAlternative`, `RoutePlanningResponse`, `SafetyClassification`, `RoutePreference`. |
| **Python AI** | [engine.py](file:///d:/AAZHI.AI/services/ai/app/routing/engine.py) | `MarineRoutePlanningEngine` generating candidate corridors, Haversine distance, IMBL clearance, hazard exposure, and multi-criteria scoring. |
| **Python AI** | [\_\_init\_\_.py](file:///d:/AAZHI.AI/services/ai/app/routing/__init__.py) | Module exports for routing engine singleton and schemas. |
| **Python AI** | [marine.py](file:///d:/AAZHI.AI/services/ai/app/api/marine.py) | Added `POST /routes/plan` and `GET /routes/plan` endpoints with input validation. |
| **Python AI** | [test_routing.py](file:///d:/AAZHI.AI/services/ai/tests/test_routing.py) | 6 unit and integration tests verifying route generation, ranking, identical coordinate rejection, preference sorting, and API contracts. |
| **Express API** | [ai.client.ts](file:///d:/AAZHI.AI/services/api/src/clients/ai.client.ts) | Added `planRoutes(payload, requestId)` client method. |
| **Express API** | [marine.routes.ts](file:///d:/AAZHI.AI/services/api/src/routes/marine.routes.ts) | Added `POST /api/v1/marine/routes/plan` and `GET /api/v1/marine/routes/plan` with coordinate validation, identical coordinate rejection, and deterministic fallback. |
| **Express API** | [routing.test.ts](file:///d:/AAZHI.AI/services/api/tests/routing.test.ts) | 6 integration tests verifying route planning, candidate routes, preference handling, and error validation. |
| **Angular Web** | [api-client.service.ts](file:///d:/AAZHI.AI/apps/web/src/app/core/services/api-client.service.ts) | Added DTOs, reactive signals (`latestRoutePlan`, `selectedRouteAlternative`, `isRoutingLoading`, `routingError`), and `planRoutes()` method. |
| **Angular Web** | [intelligence-panel.component.ts](file:///d:/AAZHI.AI/apps/web/src/app/features/intelligence-panel/intelligence-panel.component.ts) | Added computed routing signals, `planRouteWithPreference()`, and `selectRoute()` methods. |
| **Angular Web** | [intelligence-panel.component.html](file:///d:/AAZHI.AI/apps/web/src/app/features/intelligence-panel/intelligence-panel.component.html) | Added Risk-Aware Route Optimization Card in Tab 4 with preference buttons, metric tiles, alternative selector pills, and safety disclosures. |
| **Angular Web** | [intelligence-panel.component.css](file:///d:/AAZHI.AI/apps/web/src/app/features/intelligence-panel/intelligence-panel.component.css) | Added glassmorphism styling, metrics grid, candidate selector pills, and safety badge colors. |
| **Angular Web** | [intelligence-panel.component.spec.ts](file:///d:/AAZHI.AI/apps/web/src/app/features/intelligence-panel/intelligence-panel.component.spec.ts) | Added 3 unit tests verifying route card rendering, candidate switching, preference button updates, and bilingual safety disclosures. |
| **Scripts** | [verify-phase12.bat](file:///d:/AAZHI.AI/scripts/verify-phase12.bat) | Automated 5-stage verification batch runner for Windows CMD. |
| **Scripts** | [verify-phase12.ps1](file:///d:/AAZHI.AI/scripts/verify-phase12.ps1) | Automated 5-stage verification PowerShell runner. |

---

### 6. Exact Verification Commands & Results

All 5 verification suites executed via `scripts/verify-phase12.bat`:

```powershell
==============================================================================
[AAZHI] Phase 12 Full System Verification Runner
Risk-Aware Route Optimization MVP - Multi-Criteria Navigational Clearance
Problem Statement: SIH26176 - Space Technology
==============================================================================

[1/5] Validating JSON Schemas and OpenAPI Contracts...
✓ schemas/marine-observation.schema.json: VALID
✓ schemas/provider-status.schema.json: VALID
✓ schemas/marine-query-params.schema.json: VALID
✓ schemas/ingestion-summary.schema.json: VALID
✓ schemas/auth-login-request.schema.json: VALID
✓ schemas/auth-token-response.schema.json: VALID
✓ schemas/user-profile.schema.json: VALID
✓ schemas/pfz-candidate.schema.json: VALID
✓ schemas/pfz-factor-breakdown.schema.json: VALID
✓ schemas/vessel-position.schema.json: VALID
✓ schemas/vessel-track.schema.json: VALID
✓ schemas/vessel-behaviour-event.schema.json: VALID
✓ schemas/vessel-density-cell.schema.json: VALID
✓ schemas/agent-schemas.json: VALID
✓ schemas/marine-risk.schema.json: VALID
✓ schemas/geofence.schema.json: VALID
✓ schemas/route-planning.schema.json: VALID
✓ docs/openapi-marine.yaml: VALID (OpenAPI 3.0.3)
[PASS] All 17 schemas and OpenAPI specification are valid.

[2/5] Running Backend API Test Suites (Express / TypeScript / Route Planning / Fallback / Scoring)...
ℹ tests 100
ℹ suites 35
ℹ pass 100
ℹ fail 0
ℹ duration_ms 5555.8459

[3/5] Running Python AI Microservice Tests (FastAPI / Route Planning Engine / Corridors / Ranking)...
services\ai\tests\test_routing.py ......                                 [100%]
======================== 6 passed, 1 warning in 6.16s =========================

[4/5] Running Angular Web Unit Tests (Vitest / Signals / Route Planning Card / Disclosures)...
Test Files  7 passed (7)
Tests       59 passed (59)
Duration    12.56s

[5/5] Building Angular Production Bundle...
Application bundle generation complete. [7.860 seconds]
Initial total: 705.09 kB (Transfer size: 162.03 kB)

==============================================================================
[PASS] ALL PHASE 12 VERIFICATION SUITES COMPLETED SUCCESSFULLY!
Route Planning Engine: OPERATIONAL (services/ai/app/routing/engine.py)
API Gateway Route Endpoints: OPERATIONAL (services/api/src/routes/marine.routes.ts)
Web Route Optimization Card: OPERATIONAL (apps/web/src/app/features/intelligence-panel/)
Multi-Criteria Scoring: Distance (0.35), Marine Hazards (0.35), IMBL Clearance (0.30)
Safety Integrity: Distinguishes LOWER_RISK from SAFE; never treats missing data as zero risk
==============================================================================
```

---

### 7. Limitations & Disclosures

1. **Hydrographic Chart Navigability:**  
   The candidate corridors represent geometrically evaluated marine lines with continuous IMBL and marine risk assessment. They do not substitute for official hydrographic depth surveys (ENC/ECDIS) across dynamic sandspits such as Ram Setu / Adam's Bridge.
2. **Artisanal Craft Operational Responsibility:**  
   The platform provides navigational decision-support and relative risk stratification (`LOWER_RISK`). The vessel master retains sole legal command and responsibility for navigation.
3. **No Automatic Land Routing:**  
   Coincident origin and destination coordinates (< 100m) are rejected with HTTP 400. Routing across regional inland boundaries is checked against coastline reference bounds.
