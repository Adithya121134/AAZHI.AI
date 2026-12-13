# AAZHI API Gateway (`services/api`)

Node.js + Express + TypeScript API Gateway serving as the primary back-end coordination layer for the AAZHI Agentic Marine Intelligence & Safety Platform (SIH26176).

---

## 1. Architectural Structure

```
services/api/src/
├── app.ts                         # Express application assembly & middleware pipeline
├── server.ts                      # HTTP server startup & graceful shutdown lifecycle
├── config/
│   └── env.ts                     # Strict environment variable validation
├── db/
│   ├── pool.ts                    # PostgreSQL connection pool with timeouts & health probe
│   └── migrator.ts                # Transactional database migration runner (SHA-256 verified)
├── security/
│   ├── password.util.ts           # Scrypt KDF password hashing & constant-time verify
│   └── token.util.ts              # Opaque crypto session token generation & SHA-256 hash
├── repositories/
│   ├── db.repository.ts           # Database connection & query execution interface
│   ├── user.repository.ts         # User CRUD, account lockout & synthetic test accounts
│   ├── session.repository.ts      # Server-side opaque session lifecycle & cleanup
│   ├── marine.repository.ts       # Marine observation persistence, spatial queries & ingestion runs
│   └── audit.repository.ts        # Append-only sanitized audit trail persistence
├── services/
│   └── auth.service.ts            # Authentication, registration, login & session logic
├── middleware/
│   ├── auth.middleware.ts         # Session cookie & bearer token extraction
│   ├── rbac.middleware.ts         # requireAuth, requireRole, requireOwnershipOrRole guards
│   ├── rate-limiter.middleware.ts # Sliding-window IP rate limiter
│   ├── security-headers.middleware.ts # OWASP security headers (CSP, HSTS, X-Frame)
│   ├── request-id.middleware.ts   # UUID v4 correlation token injection
│   └── error.middleware.ts        # Standardized API error envelope & status mapping
├── clients/
│   └── ai.client.ts               # HTTP client connecting to Python FastAPI AI service
├── routes/
│   ├── health.routes.ts           # /health, /ready, /api/v1/system/info
│   ├── auth.routes.ts             # /api/v1/auth/register, /login, /logout, /me
│   ├── user.routes.ts             # /api/v1/users, /api/v1/users/:id
│   ├── marine.routes.ts           # /api/v1/marine/observations, /providers, /ingest, /ingest/status
│   └── audit.routes.ts            # /api/v1/audit/logs
└── observability/
    └── logger.ts                  # Structured JSON logger with sensitive data redaction
```

---

## 2. API Endpoints

### Operational Probes
- `GET /health` — Liveness probe (returns 200 with process uptime).
- `GET /ready` — Readiness probe (queries PostgreSQL pool and AI service; returns 503 if unavailable).

### System Information
- `GET /api/v1/system/info` — Returns platform version, capabilities, and runtime info.

### Authentication & Sessions (`/api/v1/auth`)
- `POST /api/v1/auth/register` — Register a new maritime user account.
- `POST /api/v1/auth/login` — Authenticate user; sets `aazhi_session` HttpOnly cookie.
- `POST /api/v1/auth/logout` — Invalidate session and clear session cookie.
- `GET /api/v1/auth/me` — Return authenticated user profile and session metadata.

### User Management (`/api/v1/users`)
- `GET /api/v1/users` — List user profiles (requires `ADMIN` or `AUTHORITY`).
- `GET /api/v1/users/:id` — Get stakeholder profile (allowed for own profile or `ADMIN`).

### Marine Observations & Data Ingestion (`/api/v1/marine` - Phase 4)
- `GET /api/v1/marine/observations` — Query marine observations with spatial bounding box, variable, freshness, and pagination filters.
- `GET /api/v1/marine/providers` — List external marine data providers and live connectivity probe status.
- `POST /api/v1/marine/ingest` — Trigger an ingestion cycle for a designated provider (requires `ADMIN` or `AUTHORITY`).
- `GET /api/v1/marine/ingest/status` — Recent ingestion run metrics and error diagnostics.

### Audit Trail (`/api/v1/audit`)
- `GET /api/v1/audit/logs` — Query append-only audit trail records (requires `ADMIN` or `AUTHORITY`).

---

## 3. Development Commands

```powershell
# Install dependencies
npm install

# Start in development mode with live reload (tsx)
npm --workspace=services/api run dev

# Run unit and API route test suites
npm --workspace=services/api run test

# Build production bundle
npm --workspace=services/api run build
```

---

## 4. Test Coverage (36 Tests Passing Across 7 Suites)
- `tests/health.test.ts` (4 tests) — Liveness and readiness dependency status.
- `tests/system.test.ts` (1 test) — System capabilities and version endpoint.
- `tests/marine.test.ts` (5 tests) — Observations retrieval, provider registry, ingestion authorization, status query.
- `tests/auth.test.ts` (9 tests) — Registration, valid/invalid login, logout, lockout, token hashing.
- `tests/rbac.test.ts` (8 tests) — Role enforcement, default-deny, cross-user isolation.
- `tests/audit.test.ts` (3 tests) — Append-only trail, credential sanitization, query filters.
- `tests/db.test.ts` (6 tests) — Pool configuration, query execution, connection checks.
