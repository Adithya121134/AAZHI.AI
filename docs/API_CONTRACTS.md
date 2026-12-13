# API Contracts & Endpoint Conventions — AAZHI (ஆழி)

This document specifies the RESTful endpoint conventions, error payload standards, and shared schemas governing the AAZHI microservices ecosystem, updated for **Phase 3 (Backend, Authentication, RBAC, and Audit)**.

---

## 1. Endpoint Architecture & Conventions

All HTTP REST endpoints follow kebab-case naming conventions with semantic resource paths:

### A. Operational Probes (Root Scope)
- `GET /health` — Liveness probe (returns HTTP 200 with process uptime).
- `GET /ready` — Readiness probe (returns HTTP 200 when PostgreSQL and dependencies are operational; HTTP 503 when degraded or offline).

### B. Versioned API Resources (`/api/v1/...`)

#### System & Metadata
- `GET /api/v1/system/info` — Service version, platform capabilities, and runtime metadata (no secrets exposed).

#### Identity, Authentication & Sessions (Phase 3 Implemented)
- `POST /api/v1/auth/register` — Register a new maritime stakeholder.
- `POST /api/v1/auth/login` — Authenticate credentials; sets secure HttpOnly `aazhi_session` cookie; returns user profile.
- `POST /api/v1/auth/logout` — Revoke active server session and clear cookie.
- `GET /api/v1/auth/me` — Return current authenticated stakeholder profile and active session metadata.

#### Role-Based Access & User Management (Phase 3 Implemented)
- `GET /api/v1/users` — List user profiles (restricted to `ADMIN` and `AUTHORITY`).
- `GET /api/v1/users/:id` — Get stakeholder profile (allowed for own profile or `ADMIN`).

#### Audit Logging & Governance (Phase 3 Implemented)
- `GET /api/v1/audit/logs` — Query append-only audit trail records (restricted to `ADMIN` and `AUTHORITY`). Supports `limit`, `offset`, `eventType`, and `actorId` filters.

#### Marine Observations, Data Ingestion & Provenance (Phase 4 Implemented)
- `GET /api/v1/marine/observations` — Query verified oceanographic observations (wave height, wave period, ocean current velocity/direction, SST, chlorophyll) with spatial bounds, variable filters, and freshness filters.
- `GET /api/v1/marine/providers` — List external data provider adapters, their real-time probe status, capabilities, and licensing attribution.
- `POST /api/v1/marine/ingest` — Trigger an ingestion cycle for a specified provider adapter (restricted to `ADMIN` and `AUTHORITY`).
- `GET /api/v1/marine/ingest/status` — Query recent ingestion runs, counts of accepted/rejected/skipped records, and failure diagnostics.

#### Planned Marine & Agent Workflows (Phases 5–12 Boundaries)
- `POST /api/v1/pfz/evaluate` — Autonomous environmental suitability evaluation.
- `POST /api/v1/vessels/tracks/analyze` — Vessel behaviour pattern analysis.
- `GET /api/v1/boundaries/imbl` — Authoritative India-Sri Lanka boundary coordinates.
- `POST /api/v1/geospatial/geofence/check` — Vessel-to-boundary distance and alert calculation.
- `POST /api/v1/routes/plan` — Waypoint route optimization and hazard check.
- `POST /api/v1/agent/orchestrate` — LangGraph multi-agent execution workflow.
- `POST /api/v1/sms/webhook` — Inbound SMS command receiver from authorized telco gateway.
- `POST /api/v1/sms/dispatch` — Outbound emergency alert dispatcher.

---

## 2. Standard Response Envelopes

### Success Envelope
```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "requestId": "c1f729e2-5c1a-4d3e-9b2f-7634f590bc12",
    "timestamp": "2026-10-18T10:00:00.000Z"
  }
}
```

### Standard Error Envelope
All error responses (4xx and 5xx) strictly follow this structure:
```json
{
  "success": false,
  "error": {
    "code": "BAD_REQUEST | NOT_FOUND | UNAUTHORIZED | FORBIDDEN | SERVICE_UNAVAILABLE",
    "message": "Human-readable description of the error condition",
    "requestId": "c1f729e2-5c1a-4d3e-9b2f-7634f590bc12",
    "timestamp": "2026-10-18T10:00:00.000Z"
  }
}
```

---

## 3. Authentication Mechanisms

| Mechanism | Description | Usage |
| :--- | :--- | :--- |
| **HttpOnly Cookie (`aazhi_session`)** | Primary session carrier. `HttpOnly: true`, `SameSite: 'lax'`, `Secure: production`. | Web browsers, Single-Page Application (Angular). |
| **Bearer Token (`Authorization: Bearer <token>`)** | Alternative session carrier using the same opaque session token. | Mobile clients, automated CLI utilities, service integrations. |

---

## 4. Shared JSON Schema References

Detailed JSON Schemas (Draft 2020-12) are maintained under `packages/contracts/json-schema/`:
- [`User.json`](file:///d:/AAZHI.AI/packages/contracts/json-schema/User.json) *(Phase 3)*
- [`Session.json`](file:///d:/AAZHI.AI/packages/contracts/json-schema/Session.json) *(Phase 3)*
- [`AuditEvent.json`](file:///d:/AAZHI.AI/packages/contracts/json-schema/AuditEvent.json) *(Phase 3)*
- [`MarineObservation.json`](file:///d:/AAZHI.AI/packages/contracts/json-schema/MarineObservation.json)
- [`PFZCandidate.json`](file:///d:/AAZHI.AI/packages/contracts/json-schema/PFZCandidate.json)
- [`VesselActivityObservation.json`](file:///d:/AAZHI.AI/packages/contracts/json-schema/VesselActivityObservation.json)
- [`VesselActivityCell.json`](file:///d:/AAZHI.AI/packages/contracts/json-schema/VesselActivityCell.json)
- [`HazardAlert.json`](file:///d:/AAZHI.AI/packages/contracts/json-schema/HazardAlert.json)
- [`MaritimeBoundary.json`](file:///d:/AAZHI.AI/packages/contracts/json-schema/MaritimeBoundary.json)
- [`BoundaryProximityAlert.json`](file:///d:/AAZHI.AI/packages/contracts/json-schema/BoundaryProximityAlert.json)
- [`RoutePlan.json`](file:///d:/AAZHI.AI/packages/contracts/json-schema/RoutePlan.json)
- [`AgentRun.json`](file:///d:/AAZHI.AI/packages/contracts/json-schema/AgentRun.json)
- [`SMSMessage.json`](file:///d:/AAZHI.AI/packages/contracts/json-schema/SMSMessage.json)
- [`aazhi-openapi-v1.json`](file:///d:/AAZHI.AI/packages/contracts/openapi/aazhi-openapi-v1.json) *(OpenAPI 3.1.0)*
