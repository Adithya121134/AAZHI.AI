# AAZHI System Architecture Specification (`docs/ARCHITECTURE.md`)

**Platform Name:** AAZHI (ஆழி) — Agentic Marine Intelligence & Safety Platform  
**Smart India Hackathon 2026** | **Problem Statement:** SIH26176 | **Theme:** Space Technology  
**Team:** Techno Titans  
**Document Version:** 1.0.0 (Phase 1 Foundation Baseline)

---

## 1. High-Level Architecture Overview

AAZHI is an autonomous marine intelligence and maritime safety platform architected around decoupled, resilient microservices communicating over strictly typed API contracts and event-driven patterns.

```mermaid
graph TB
    subgraph ClientTier ["Client Tier (PWA & Offline Edge)"]
        UI_Web["Angular 22 Glassmorphism PWA<br/>(Signals, RxJS, Service Worker)"]
        UI_Cache[("IndexedDB Local Cache<br/>(Advisories, Offline Maps)")]
        UI_Web <--> UI_Cache
    end

    subgraph GatewayTier ["Application Gateway Tier (Port 5000)"]
        API_GW["Node.js + Express + TypeScript Gateway<br/>(Auth, Validation, Tracing, Routes)"]
        API_SMS["SMS Fallback Dispatcher & Webhook Engine"]
    end

    subgraph AITier ["Agentic Intelligence Microservice (Port 8000)"]
        FastAPI_Core["FastAPI Microservice Core"]
        LangGraph_Engine["LangGraph Multi-Agent Orchestrator<br/>(14 Specialized Agents)"]
        PFZ_Engine["Autonomous PFZ Multi-Criteria Engine<br/>(SST Fronts, Chlorophyll Blooms, Bathymetry)"]
        VBI_Engine["Vessel Behaviour Intelligence (VBI)<br/>(Dwell Time, Trajectory Pattern Classification)"]
        Geofence_Engine["Deterministic Geofence & Boundary Engine<br/>(Haversine/Vincenty IMBL Proximity)"]
        Verifier_Engine["Evidence Verification & Conflict Resolution Engine"]
        
        FastAPI_Core --> LangGraph_Engine
        LangGraph_Engine --> PFZ_Engine
        LangGraph_Engine --> VBI_Engine
        LangGraph_Engine --> Geofence_Engine
        LangGraph_Engine --> Verifier_Engine
    end

    subgraph StorageTier ["Persistence & Storage Tier"]
        DB_PostGIS[("PostgreSQL 16 + PostGIS<br/>(SRID 4326: Boundaries, Cells, Traces)")]
        Storage_Blob[("Object Storage / S3 / Local Fixtures<br/>(Satellite GeoTIFFs, NetCDF Rasters)")]
        Cache_Redis[("Redis 7 Cache<br/>(Live Geofence State, Replay Protection)")]
    end

    subgraph ExternalTier ["External Providers & In-Situ Data"]
        INCOIS_Feed["INCOIS PFZ Advisories API"]
        ISRO_Feed["ISRO VEDAS / Oceansat-3 Earth Observation"]
        NOAA_Feed["NOAA Coral Reef Watch / VIIRS SST"]
        IMD_Feed["IMD Marine Weather & Cyclone Alerts"]
        AIS_Feed["Authorized AIS / Participating GPS Telemetry"]
        SMS_Telco["Government SMS Gateway Provider"]
    end

    UI_Web -->|HTTPS / WSS| API_GW
    API_GW -->|HTTP RPC / JSON| FastAPI_Core
    API_GW --> DB_PostGIS
    API_GW --> Cache_Redis
    FastAPI_Core --> DB_PostGIS
    FastAPI_Core --> Storage_Blob
    FastAPI_Core --> INCOIS_Feed
    FastAPI_Core --> ISRO_Feed
    FastAPI_Core --> NOAA_Feed
    FastAPI_Core --> IMD_Feed
    FastAPI_Core --> AIS_Feed
    API_SMS --> SMS_Telco
```

---

## 2. Service Responsibilities & Boundaries

### A. Angular Web Application (`apps/web/`)
- **Role:** Operator Command Interface and Field Fisherman PWA.
- **Key Responsibilities:**
  - High-performance glassmorphism command UI with deep navy backgrounds, cyan illumination, and translucent panels.
  - Interactive Leaflet/OpenLayers GIS rendering SST rasters, chlorophyll contours, vessel positions, PFZ candidates, and IMBL boundaries.
  - Bilingual interface (English & Tamil) tailored for coastal fishing communities.
  - Progressive Web App (PWA) with Service Worker caching and IndexedDB offline persistence.
- **Architectural Guardrail:** Frontend components **never** invoke external marine data providers directly or store third-party credentials. All traffic traverses the API Gateway.

### B. Node.js API Gateway (`services/api/`)
- **Role:** Operational Gateway, Identity, and Communications Orchestrator.
- **Key Responsibilities:**
  - Enforces API versioning, request correlation (`x-request-id`), structured logging, and CORS.
  - Manages database transactions, user identity, mission logs, and audit trails.
  - Bidirectional SMS integration: validates provider webhooks, dispatches emergency alerts, and correlates incoming SMS queries.
  - Handles client synchronization when returning from offline connectivity.
- **Architectural Guardrail:** No business logic modifies spatial boundaries or recalculates satellite suitability directly; analytical queries are delegated to the AI microservice.

### C. Python AI & Analytics Microservice (`services/ai/`)
- **Role:** Agentic Intelligence, Geospatial Analytics, and Machine Learning Inference.
- **Key Responsibilities:**
  - Coordinates the 14 collaborative LangGraph agents.
  - Executes deterministic geospatial algorithms (IMBL geodesic distance, polygon clipping).
  - Evaluates multi-criteria environmental suitability without requiring human catch reports.
  - Processes vessel dwell time, speed distributions, and repeated passes.
  - Verifies evidence freshness, consistency, and spatial overlap before generating recommendations.
- **Architectural Guardrail:** LLM agents are strictly prohibited from modifying authoritative boundary coordinates or declaring routes safe when observations are missing.

---

## 3. The 14 Collaborative LangGraph Agents

The agentic layer is organized as a directed state graph where agents share a typed `AgentState` and invoke validated tools:

1. **Orchestrator & Intent Understanding Agent:** Parses user queries (English/Tamil), classifies intent (PFZ discovery, weather check, route planning, emergency), and initializes execution graph.
2. **Marine Data Discovery Agent:** Queries metadata registries to identify available satellite passes, in-situ buoys, and weather models covering the target bounding box.
3. **Weather & Cyclone Intelligence Agent:** Analyzes wind speed, wave height, swell period, gale warnings, and IMD cyclone tracking cones.
4. **Ocean Analytics Agent:** Computes thermal fronts, upwelling zones, and eddy peripheries from SST and current vector datasets.
5. **Satellite Intelligence Agent:** Ingests high-resolution ocean colour (chlorophyll-a) and SST grids, evaluating cloud cover masking and spatial gradients.
6. **Vessel Behaviour Intelligence (VBI) Agent:** Computes dwell time, speed profiles, and turning patterns to distinguish fishing-like activities from transit and anchoring.
7. **PFZ Prediction Agent:** Combines environmental suitability, vessel activity, and official INCOIS advisories into a versioned suitability index.
8. **Geospatial Reasoning Agent:** Performs spatial intersections, bathymetric depth filtering, and distance-to-shore calculations.
9. **Maritime Border Monitoring Agent:** Deterministically checks proximity to the India–Sri Lanka IMBL and Marine Protected Areas (Gulf of Mannar).
10. **Route & Mission Planning Agent:** Computes optimal navigation waypoints, estimated fuel consumption, time-of-arrival, and hazard avoidance corridors.
11. **Risk Assessment Agent:** Fuses environmental hazards, boundary proximity, vessel class, and forecast trends into a consolidated safety rating.
12. **Emergency Management Support Agent:** Coordinates distress workflows, automated SOS dispatch, and search-and-rescue boundary feeds.
13. **Evidence Verification Agent:** Mandatory quality gate that scans all collected data for staleness, conflicting evidence, or cloud obstruction before advice generation.
14. **Final Recommendation & Explanation Agent:** Generates clear, actionable, bilingual advice (Tamil & English) with explicit confidence ratings and evidence citations.

---

## 4. Deterministic Safety vs. LLM Planning Boundaries

To guarantee life-critical maritime safety:
- **Immutable Rule 1:** Maritime boundaries (e.g. the 1974 & 1976 India-Sri Lanka IMBL treaty line) are hardcoded from authoritative coordinates. Neither LLM agents nor user prompts can modify boundary geometries.
- **Immutable Rule 2:** Proximity calculations use deterministic spherical trigonometry (Haversine/Vincenty). Warning triggers (`<= 5 km`) and Critical Danger triggers (`<= 2 km`) are evaluated in code, not by prompt inference.
- **Immutable Rule 3:** If weather observations are missing or expired (>12 hours), the system **never** marks a route as "SAFE". It explicitly flags: `"HAZARD STATUS UNVERIFIED — MISSING CURRENT OBSERVATIONS"`.
- **Immutable Rule 4:** Vessel dwell time is never equated with fish abundance. Prolonged stationary behavior is explicitly flagged as anchored or drifting.

---

## 5. Offline and Low-Bandwidth Architecture

1. **Angular Service Worker:** Caches application shell, CSS design tokens, icons, and language localization dictionaries.
2. **IndexedDB Local Store (`aazhi_marine_cache`):** Stores previously downloaded vector boundaries, INCOIS advisory polygons, and the latest route plan.
3. **Offline Indicators:** UI prominently displays cached data age (e.g. `"Data cached 4 hours ago"`). Cached observations are never presented as live telemetry.
4. **SMS Fallback:** When data connectivity (4G/5G) drops below operational thresholds, critical emergency warnings and coordinate queries switch seamlessly to bidirectional SMS over authorized gateway rails.
