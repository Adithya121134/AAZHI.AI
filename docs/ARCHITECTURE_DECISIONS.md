# Architecture Decision Records (ADRs) — AAZHI (ஆழி)

This document records the foundational architectural decisions, context, trade-offs, and consequences established during Phase 1.

---

## ADR 001: Monorepo Architecture with Independent Python Virtual Environment
- **Status:** ACCEPTED
- **Context:** AAZHI combines an Angular frontend, a Node.js API gateway, and a Python AI microservice. A unified repository simplifies contract sharing, testing, and continuous integration.
- **Decision:** Use an npm workspace for Node.js services (`apps/web`, `services/api`, `packages/contracts`) while maintaining Python's dependency management via `pyproject.toml` and a dedicated virtual environment (`.venv`).
- **Consequences:** Node dependencies and Python packages remain strictly isolated; shared JSON schemas in `packages/contracts` serve as the single source of truth across both language ecosystems.

---

## ADR 002: Angular 22 with Standalone Components and Signals
- **Status:** ACCEPTED
- **Context:** The maritime command UI requires reactive state management (real-time telemetry, geofence warnings, layer toggles) and high rendering performance on both mobile and desktop.
- **Decision:** Adopt Angular 22 with Standalone Components, Angular Signals for fine-grained reactivity, and RxJS for asynchronous event streams.
- **Consequences:** Eliminates boilerplate NgModule structures; enables lightning-fast UI updates when satellite raster layers and vessel GPS coordinates refresh.

---

## ADR 003: Node.js + Express + TypeScript for Application Gateway
- **Status:** ACCEPTED
- **Context:** The application gateway coordinates client sessions, authentication, database persistence, SMS gateway webhooks, and rate limiting.
- **Decision:** Implement the gateway using Express and TypeScript on Node.js LTS, adhering to strict request correlation (`x-request-id`) and structured logging.
- **Consequences:** Provides high I/O throughput for client requests and WebSocket streams while decoupling the web client from heavy analytical Python processes.

---

## ADR 004: Python FastAPI Microservice for LangGraph & Machine Learning
- **Status:** ACCEPTED
- **Context:** Complex multi-agent reasoning, satellite raster matrix manipulation, and PyTorch inference are native to Python.
- **Decision:** Build a dedicated AI microservice on FastAPI exposing RESTful endpoints (`/health`, `/ready`, `/api/v1/system/info`) and housing the LangGraph multi-agent orchestration engine.
- **Consequences:** Enables rapid integration of Python geospatial libraries (NumPy, SciPy, PyTorch) while isolating AI compute workloads from the web API gateway.

---

## ADR 005: PostgreSQL 16 with PostGIS for Geospatial Storage
- **Status:** ACCEPTED
- **Context:** Spatial operations (Point-in-Polygon for Marine Protected Areas, Line-String proximity for the IMBL, and raster metadata) require spatial indexing.
- **Decision:** Standardize on PostgreSQL with the PostGIS extension using spatial reference system WGS 84 (SRID 4326).
- **Consequences:** Allows efficient spatial bounding-box indexing via GiST indexes; enables geodesic calculations that accurately model the Earth's curvature.

---

## ADR 006: Separation of Deterministic Geofencing from LLM Agents
- **Status:** ACCEPTED
- **Context:** LLMs are probabilistic models subject to hallucination and context drift. Maritime borders (IMBL) involve national security and fisher safety.
- **Decision:** IMBL distance calculations and buffer warnings must execute via deterministic spherical trigonometry in pure code (`services/ai/app/geospatial/geofence.py`). Agents may explain warnings but can never alter coordinates or override alerts.
- **Consequences:** Eliminates the risk of an LLM hallucinating boundary positions or falsely clearing a dangerous crossing.

---

## ADR 007: Categorization of Model Outputs as "Suitability Scores"
- **Status:** ACCEPTED
- **Context:** Heuristic oceanographic models combining SST fronts and chlorophyll gradients estimate environmental suitability, but cannot predict fish presence without empirical validation.
- **Decision:** Model outputs must be formally designated as `environmental_suitability_score` (in the range 0.0 to 1.0) and accompanied by data freshness and confidence flags. The term "Probability of Catch" is prohibited until independent landing survey validation is complete.
- **Consequences:** Prevents misrepresenting environmental proxies as guaranteed catch predictions to fishermen and regulatory authorities.

---

## ADR 008: Decoupled Bidirectional SMS Architecture
- **Status:** ACCEPTED
- **Context:** Artisanal fishermen frequently operate outside 4G/5G mobile broadband coverage, where only 2G SMS voice/text channels remain active.
- **Decision:** Design explicit inbound (webhook receiver) and outbound (alert dispatcher) SMS interfaces with masked phone numbers (`+91-XXXXX-98765`), delivery status tracking, and replay protection.
- **Consequences:** Allows seamless fallback during network dropouts; feature is marked non-operational until real telecommunications gateway credentials are provided.
