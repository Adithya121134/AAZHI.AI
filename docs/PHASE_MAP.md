# AAZHI Complete 24-Phase Product Roadmap (`docs/PHASE_MAP.md`)

This document maps all 24 engineering phases required to deliver the full AAZHI platform for Smart India Hackathon 2026 (Problem Statement ID: SIH26176).

---

## Master Phase Execution Matrix

| Phase | Phase Title | Primary Stack | Core Deliverables | Dependencies | Acceptance Criteria |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **01** | **Foundation & Architecture** | Angular, Node, Python, PostGIS | Monorepo structure, API contracts, health probes, Docker Compose, automated verification runner. | Node.js, Python, Angular CLI | All probes pass; contracts valid JSON; zero credentials committed. |
| **02** | **Angular Glassmorphism Design System** | Angular 22, CSS Tokens | Deep navy palette, translucent panels, accessible contrast, responsive layout, loading states. | Phase 01 | Passes WCAG AA contrast; reduced-transparency fallback active. |
| **03** | **Backend, Database & Identity** | Express, PostgreSQL, JWT | User tables, RBAC middleware, secure session management, migration runner. | Phase 01, PostgreSQL | Migrations apply cleanly; JWT claims enforce role access. |
| **04** | **Marine Data Integration** | Python, FastAPI, Adapters | Configurable adapters for INCOIS PFZ, NOAA SST, ISRO VEDAS, IMD Weather, AIS. | Phase 01, Provider APIs | Preserves provenance metadata; graceful fallback on stale/missing data. |
| **05** | **Interactive Marine GIS** | Leaflet / OpenLayers, PostGIS | Multi-layer marine map with toggleable SST, Chlorophyll, Vessel GPS, and IMBL line. | Phase 02, 04 | Smooth 60fps layer rendering; tile caching operational. |
| **06** | **Autonomous Fishing-Zone Discovery** | Python, NumPy, SciPy | Environmental suitability engine (SST fronts + Chlorophyll bloom) functioning without user catch inputs. | Phase 04 | Uncalibrated scores labeled as suitability; evidence cards generated. |
| **07** | **Vessel Behaviour Intelligence (VBI)** | Python, Scikit-learn, Shapely | Dwell-time calculation, speed profiling, repeated passes, fishing vs transit classification. | Phase 04, AIS data | Stationary behavior classified as anchored/drifting, not fish abundance. |
| **08** | **ML / DNN Model Pipeline** | PyTorch, XGBoost, Scikit-learn | Spatial U-Net suitability baseline, trajectory classifier, model registry documentation. | Phase 06, 07 | Zero fabricated weights; spatial cross-validation to prevent leakage. |
| **09** | **Collaborative Agentic AI** | LangGraph, Python, MCP | 14 tool-using specialized agents, shared typed state, execution trace recorder. | Phase 04, 06, 07, 08 | Agents handle tool failures; execution trace visualizer operational. |
| **10** | **Marine Risk Assessment** | Python, Deterministic Rules | Wind/wave threshold checks, cyclone proximity cones, multi-factor safety ratings. | Phase 04 | Deterministic safety rules separate from LLM predictions. |
| **11** | **Maritime-Border Intelligence** | PostGIS, Python, Haversine | Authoritative 1974/1976 IMBL line, 5km warning and 2km danger buffer alerts. | Phase 03, 05 | Zero LLM override on border geometry; real-time proximity alerts. |
| **12** | **Route Optimization & Mission Planning** | Node.js, Python, A* / Dijkstra | Safe waypoint routing, distance/duration calculations, weather-aware alternatives. | Phase 10, 11 | Hazard intersection detection; departure/return time recommendations. |
| **13** | **Emergency & Distress Management** | Node.js, WebSockets, SMS | One-touch SOS dispatch, distress coordinates broadcast, coastal authority triage. | Phase 03, 11 | Distress events logged immutably in audit table; multi-channel alert. |
| **14** | **Bidirectional SMS Communication** | Express, Telco Webhook | Outbound emergency broadcast & inbound SMS coordinate query parser. | Phase 03, SMS Gateway | Webhook HMAC verification; retry policies; masked phone numbers. |
| **15** | **Offline & Low-Bandwidth Intelligence** | Angular PWA, IndexedDB | Service Worker caching, offline advisory store, background sync on reconnect. | Phase 02, 05 | Clear stale data indicators; cached observations labeled with capture age. |
| **16** | **Tamil, English & Multilingual Interaction** | Angular i18n, Audio synthesis | Complete Tamil translation dictionaries, audio advisory playback for voice literacy. | Phase 02, 09 | All UI text translated; clear maritime terminology in Tamil. |
| **17** | **Evidence Verification & Explainability** | Python, LangGraph Node | Evidence verification agent detecting stale data, cloud masking, and conflicts. | Phase 09 | Blocks recommendations lacking verified boundary or satellite support. |
| **18** | **Continuous Monitoring & Notifications** | Celery / Node Cron, WebPush | Background observation monitoring, automated hazard change alerts. | Phase 03, 04 | Notifications dispatched within 60s of weather/hazard threshold breach. |
| **19** | **Fisherman, Researcher & Authority Portals** | Angular 22 | Role-tailored dashboards: simplified fisher cards, analytical grids, enforcement maps. | Phase 02, 03 | Enforces role-based views and restricts raw vessel breadcrumbs. |
| **20** | **Security, Privacy & Governance** | Express, PostGIS, Crypto | HMAC vessel anonymization, audit logs, secret rotation, penetration hardening. | Phase 03, 14 | Zero plain-text MMSIs in public schemas; OWASP Top 10 compliance. |
| **21** | **Performance & Resilience** | Redis, Gzip, Bundle Optimization | Sub-second API response times, lazy-loaded Angular modules, raster compression. | All previous phases | Angular bundle < 350kB transfer; API p95 latency < 150ms. |
| **22** | **Integration & End-to-End Testing** | Vitest, PyTest, Supertest, Cypress | Cross-service flow tests (Angular -> Node Gateway -> Python AI -> PostGIS). | All previous phases | 100% core test suites passing across all three services. |
| **23** | **SIH Demonstration & Field Validation** | Scenario Scripting, Fixtures | Real-world Palk Bay / Gulf of Mannar simulated voyage with live advisory test. | All previous phases | Smooth end-to-end demonstration covering all hackathon criteria. |
| **24** | **Deployment & Operations** | Docker, Nginx, Cloudflare | Multi-container production deployment, SSL certificates, monitoring dashboards. | All previous phases | Zero-downtime rolling restart; automated container health recovery. |
