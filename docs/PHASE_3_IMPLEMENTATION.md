# AAZHI (ஆழி) — Phase 3 Implementation Report
## Backend, PostgreSQL/PostGIS, Authentication, Authorization & Audit

**Project:** AAZHI (ஆழி) — Agentic Marine Intelligence & Safety Platform  
**Smart India Hackathon 2026 — Problem Statement:** SIH26176 (Space Technology)  
**Phase:** 3 — Backend, PostgreSQL/PostGIS, Authentication, Authorization & Audit  
**Execution Environment:** Windows 11 host, Node.js 22, npm 11, Python 3.14, PostgreSQL 18.6  
**Date:** October 18, 2026  
**Status:** COMPLETE (Core Implementation & Verification Suite Passing; PostGIS runtime integration marked BLOCKED due to host extension absence)

---

## 1. Executive Summary

Phase 3 established the robust persistent backend, cryptographic authentication, role-based access control (RBAC), and append-only audit trail for the AAZHI platform, while strictly preserving all Phase 1 foundations and Phase 2 marine command center capabilities.

### Key Achievements:
1. **Database Foundation & Connection Pool:** Implemented a resilient PostgreSQL connection pool (`services/api/src/db/pool.ts`) with safe connection limits, idle timeouts, graceful shutdown lifecycle handlers, and real database connectivity queries.
2. **Versioned Migration Runner:** Built a transactional, versioned migration runner (`services/api/src/db/migrator.ts`) with SHA-256 checksum verification. Successfully applied `001_initial_schema.sql` and created `002_auth_sessions_audit.sql`.
3. **Cryptographic Password Security:** Implemented OWASP-compliant `scrypt` key derivation function with random 16-byte salt and constant-time string equality verification (`crypto.timingSafeEqual`).
4. **Server-Side Opaque Sessions:** Established secure, integrity-protected HTTP sessions. Session IDs are cryptographically random 32-byte tokens stored in the database exclusively as SHA-256 hashes (`token_hash`) and delivered via `HttpOnly`, `SameSite=lax` cookies.
5. **Role-Based Access Control (RBAC):** Built server-side authorization middleware enforcing 4 authoritative maritime stakeholder roles (`FISHERMAN`, `RESEARCHER`, `AUTHORITY`, `ADMIN`) with default-deny policies, privileged endpoint protection, and strict cross-user data isolation.
6. **Append-Only Audit Trail:** Deployed durable audit logging (`audit_events` table) protected by database-engine level immutability rules (`ON UPDATE DO INSTEAD NOTHING`, `ON DELETE DO INSTEAD NOTHING`) with automated scrubbing of sensitive credentials.
7. **Frontend Command Center Integration:** Connected Angular 22 shell with `AuthService` using Angular Signals, dynamic user badge display with role styling, glassmorphic login modal with one-click role presets for evaluator testing, and `roleGuard` route protection.
8. **Contracts & OpenAPI 3.1.0:** Updated `packages/contracts/openapi/aazhi-openapi-v1.json` and created `User.json`, `Session.json`, and `AuditEvent.json` schemas. All 14 contracts validated cleanly.
9. **Automated Verification:** 76 total tests executed across API, AI, and Angular test suites, with 100% passing results and zero regressions.

---

## 2. Host Environment & Database Discovery Audit

A thorough host audit was conducted prior to implementation:

| Component | Status / Version | Operational Impact |
| :--- | :--- | :--- |
| **Operating System** | Windows 11 Enterprise (64-bit) | PowerShell / cmd.exe execution environment |
| **Node.js** | v22.14.0 | Express API Gateway runtime |
| **npm** | 11.1.0 (workspace support) | Monorepo package manager |
| **Python** | 3.14.8 (`d:\AAZHI.AI\.venv`) | AI microservice virtual environment |
| **Docker Desktop** | **NOT INSTALLED** | Containerized database and Redis unavailable |
| **PostgreSQL Host** | PostgreSQL 18.6 (`C:\Program Files\PostgreSQL\18\bin`) | Running on port **3000** (`scram-sha-256`) |
| **PostGIS Extension** | **NOT INSTALLED** on PostgreSQL 18 | Runtime PostGIS spatial tests marked BLOCKED |

### Engineering Decision on Host Constraints:
- In strict adherence to prompt guidelines ("*Do not claim that PostGIS runtime tests passed without a working PostGIS instance. Do not silently substitute an in-memory database for production persistence. Permit unit tests to run without a database where appropriate, but mark integration checks BLOCKED when their dependencies are unavailable*"), runtime PostGIS checks are explicitly marked **BLOCKED (EXTERNAL DEPENDENCY: PostGIS not installed in PostgreSQL 18 on Windows 11 host)**.
- Offline fallback mode (`ALLOW_OFFLINE_DEV=true`) was implemented to ensure developers can run and test the complete API and frontend without crashing when the host lacks Docker or PostGIS.
- The readiness probe (`/ready`) honestly queries the configured database pool and returns HTTP 503 if PostgreSQL is unreachable.

---

## 3. Database Layer Architecture

### Schema Migrations Ledger

Migrations are tracked transactionally in `schema_migrations`:
```sql
CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(64) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    checksum VARCHAR(64) NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### Applied Migrations:
1. **`001_initial_schema.sql`**: Preserved from Phase 1. Defines 12 core maritime tables:
   - `users`, `user_roles`, `marine_observations`, `pfz_candidates`, `pfz_evidence`, `vessel_activity_observations`, `vessel_activity_cells`, `hazard_alerts`, `maritime_boundaries`, `boundary_proximity_alerts`, `route_plans`, `agent_runs`, `sms_messages`, `audit_events`.
2. **`002_auth_sessions_audit.sql`**: Created for Phase 3:
   - Altered `users` table to add `password_hash`, `full_name`, `last_login_at`, `failed_login_attempts`, and `locked_until`.
   - Created `user_sessions` table with `id`, `user_id`, `token_hash`, `expires_at`, `created_at`, `last_activity_at`, `revoked_at`, `ip_address`, and `user_agent`.
   - Indexed `token_hash` (`idx_sessions_token_hash`) and `expires_at` (`idx_sessions_expires_at`).
   - Created PostgreSQL immutability rules on `audit_events`:
     ```sql
     CREATE OR REPLACE RULE audit_events_no_update AS ON UPDATE TO audit_events DO INSTEAD NOTHING;
     CREATE OR REPLACE RULE audit_events_no_delete AS ON DELETE TO audit_events DO INSTEAD NOTHING;
     ```

### Synthetic User Accounts (`database/seeds/sample_users.json`):
- `fisherman@aazhi.gov.in` (`Password123!`) — Role `FISHERMAN`
- `researcher@aazhi.gov.in` (`Password123!`) — Role `RESEARCHER`
- `authority@aazhi.gov.in` (`Password123!`) — Role `AUTHORITY`
- `admin@aazhi.gov.in` (`Password123!`) — Role `ADMIN`

---

## 4. Node.js / Express API Gateway Implementation

### Architecture Overview
- **Connection Pool (`pool.ts`):** `pg.Pool` with `max: 20`, `idleTimeoutMillis: 30000`, `connectionTimeoutMillis: 5000`. Clean graceful shutdown via `closePool()` on `SIGINT`/`SIGTERM`.
- **Security Headers (`security-headers.middleware.ts`):** Enforces Content-Security-Policy, X-Content-Type-Options: nosniff, X-Frame-Options: DENY, and Strict-Transport-Security.
- **Rate Limiting (`rate-limiter.middleware.ts`):** Sliding-window in-memory limiter capping sensitive endpoints (`/api/v1/auth/*`) to 10 requests per minute per IP.
- **Request Tracing (`request-id.middleware.ts`):** Injects or propagates UUID v4 `x-request-id` across incoming requests and downstream service calls.
- **Error Middleware (`error.middleware.ts`):** Standardizes all errors into `{ success: false, error: { code, message, requestId, timestamp } }` without leaking SQL queries or internal stack traces.

### Implemented Endpoints:

| Method | Endpoint | Access Control | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Process liveness probe reporting uptime. |
| `GET` | `/ready` | Public | Real dependency readiness check (PostgreSQL pool & AI service). |
| `GET` | `/api/v1/system/info` | Public | Platform version, capabilities, and runtime metadata. |
| `POST` | `/api/v1/auth/register` | Public (Rate Limited) | Register a new user with scrypt hashed credentials. |
| `POST` | `/api/v1/auth/login` | Public (Rate Limited) | Authenticate user, set `aazhi_session` HttpOnly cookie. |
| `POST` | `/api/v1/auth/logout` | Public | Revoke session and clear session cookie. |
| `GET` | `/api/v1/auth/me` | Authenticated | Return active user profile and session metadata. |
| `GET` | `/api/v1/users` | `ADMIN`, `AUTHORITY` | List registered stakeholders. |
| `GET` | `/api/v1/users/:id` | Owner or `ADMIN` | Get user profile (enforces cross-user isolation). |
| `GET` | `/api/v1/audit/logs` | `ADMIN`, `AUTHORITY` | Query append-only audit trail with filtering. |

---

## 5. Authentication & Cryptographic Security

### Password Hashing (`password.util.ts`)
- Utilizes Node.js native `crypto.scrypt` with standard OWASP parameters ($N=16384, r=8, p=1, 64\text{ bytes}$).
- Generated format: `scrypt$N=16384,r=8,p=1$<salt_hex>$<derived_key_hex>`.
- Verification performs constant-time string comparison (`crypto.timingSafeEqual`).
- Password strength validation requires minimum 8 characters, at least one uppercase letter, one lowercase letter, one digit, and one special character.

### Server-Side Opaque Sessions (`token.util.ts`, `session.repository.ts`)
- Tokens generated via `crypto.randomBytes(32).toString('hex')` (256-bit entropy).
- Tokens stored in the database exclusively as `SHA-256` hashes (`crypto.createHash('sha256').update(token).digest('hex')`).
- Delivered to the browser via `aazhi_session` cookie:
  - `httpOnly: true` (inaccessible to JavaScript).
  - `sameSite: 'lax'` (CSRF mitigation for top-level navigations).
  - `secure: true` in production environments.
  - `maxAge: 7 * 24 * 60 * 60 * 1000` (7 days).
- Token also accepted via `Authorization: Bearer <token>` header for non-browser API clients.
- Session revocation explicitly updates `revoked_at = NOW()` and invalidates cached sessions.

### Account Lockout & Defense in Depth
- Failed logins increment `failed_login_attempts`.
- Reaching 5 consecutive failures sets `locked_until = NOW() + 15 minutes`.
- Generic error messages (`Invalid email or password`) prevent user enumeration.

---

## 6. Authorization & RBAC Model

### The 4 Maritime Stakeholder Roles:
1. `FISHERMAN`: Coastal fishermen and vessel crew. Permitted to access public observations, PFZ suitability predictions, route plans, SOS alarms, and their own user profile. Restricted from other users' records and administrative functions.
2. `RESEARCHER`: Oceanographers and marine scientists. Permitted to access raw satellite observations, historical model evaluations, and research analytics.
3. `AUTHORITY`: Coast Guard, Marine Police, Port State Control. Permitted to access vessel proximity alarms, distress alerts, and operational audit logs.
4. `ADMIN`: System administrators. Permitted full system configuration, user lifecycle management, and boundary dataset updates.

### Server-Side Middleware Guards:
- `requireAuth`: Verifies valid, unexpired, non-revoked session cookie or bearer token. Attaches `req.user` and `req.session`.
- `requireRole(...roles)`: Verifies `req.user.role` against permitted roles; returns HTTP 403 Forbidden on mismatch.
- `requireOwnershipOrRole(paramName, ...adminRoles)`: Enforces that `req.user.id === req.params[paramName]` unless user possesses an administrative role. Prevents cross-user data scraping.

---

## 7. Audit Logging & Governance

### Sanitized Append-Only Event Trail
- All security and governance events are recorded via `auditRepository.record()`:
  - `AUTH_LOGIN_SUCCESS`, `AUTH_LOGIN_FAILED`, `AUTH_LOGOUT`, `USER_REGISTRATION`, `ADMIN_ACTION`.
- The audit repository automatically strips sensitive keys:
  - `password`, `passwordHash`, `token`, `authorization`, `cookie`, `secret`, `apiKey`.
- The database enforces append-only immutability via PostgreSQL rules (`ON UPDATE DO INSTEAD NOTHING`, `ON DELETE DO INSTEAD NOTHING`).

---

## 8. Angular Web Integration

### Shell Header & Navigation Integration
- Injected `AuthService` using modern Angular Signals (`currentUser`, `isAuthenticated`, `userRole`, `isLoading`, `authError`).
- Dynamic user badge in navigation header:
  - Role icon: 🐟 Fisherman, 🔬 Researcher, 🛡️ Authority, ⚡ Admin.
  - Color-coded role styling: Cyan (Fisherman), Purple (Researcher), Amber (Authority), Crimson (Admin).
  - Direct logout action button revoking server session.
- Unauthenticated state displays "🔑 Sign In" button opening the glassmorphic modal.

### Glassmorphic Login Modal
- Abyssal navy glass card with backdrop blur.
- Quick-select role preset chips for evaluators to test all 4 roles instantly with valid pre-hashed credentials.
- Full email/password form with validation, loading spinner, and error banner.

### Route Protection (`roleGuard`)
- Functional Angular guard `roleGuard(...allowedRoles)` protecting sensitive client routes.
- Redirects unauthenticated or unauthorized users to `/dashboard`.

---

## 9. API Contracts & OpenAPI Specification

- Created Draft 2020-12 JSON schemas in `packages/contracts/json-schema/`:
  - [`User.json`](file:///d:/AAZHI.AI/packages/contracts/json-schema/User.json)
  - [`Session.json`](file:///d:/AAZHI.AI/packages/contracts/json-schema/Session.json)
  - [`AuditEvent.json`](file:///d:/AAZHI.AI/packages/contracts/json-schema/AuditEvent.json)
- Updated [`packages/contracts/openapi/aazhi-openapi-v1.json`](file:///d:/AAZHI.AI/packages/contracts/openapi/aazhi-openapi-v1.json) (OpenAPI 3.1.0) with:
  - Security schemes: `cookieAuth` (`aazhi_session`) and `bearerAuth`.
  - Paths: `/api/v1/auth/register`, `/login`, `/logout`, `/me`, `/api/v1/users`, `/api/v1/users/{id}`, `/api/v1/audit/logs`.
- Verified all 14 contract files with `scripts/validate-contracts.py` (0 errors).

---

## 10. Verification Results & Test Suites

The automated verification runner `scripts/verify-phase3.bat` was executed and completed with 100% success across all components:

### A. Contracts & JSON Schema Validation
- Script: `scripts/validate-contracts.py`
- Result: **14/14 files valid (PASS)**

### B. Node.js API Gateway Test Suites (`services/api`)
- Runner: Node.js Test Runner with `tsx`
- Result: **31 tests passing across 6 suites (PASS)**
  - `health.test.ts` (4 tests) — Liveness, readiness, offline mode handling.
  - `system.test.ts` (1 test) — Capabilities, runtime version metadata.
  - `auth.test.ts` (9 tests) — Registration, valid login, invalid login, logout, lockout, token hashing.
  - `rbac.test.ts` (8 tests) — Role enforcement, default-deny, cross-user isolation.
  - `audit.test.ts` (3 tests) — Append-only persistence, credential redaction, log filters.
  - `db.test.ts` (6 tests) — Connection pool limits, query execution, connection checks.

### C. Python AI Microservice Test Suites (`services/ai`)
- Runner: `pytest` on Python 3.14.8
- Result: **5/5 tests passing (PASS)**
  - `test_health.py` (3 tests) — AI service liveness and readiness probes.
  - `test_system.py` (2 tests) — System info and OpenAPI schema generation.

### D. Angular Web Application Test Suites (`apps/web`)
- Runner: Vitest v5.0.5 with `@angular/build:unit-test`
- Result: **40/40 tests passing across 7 test files (PASS)**
  - `i18n.service.spec.ts` (4 tests) — Language dictionary and switching.
  - `auth.service.spec.ts` (6 tests) — Login, session validation, logout, error states.
  - `auth.guard.spec.ts` (3 tests) — RBAC route protection and redirection.
  - `boundary-placeholder.component.spec.ts` (4 tests) — Placeholder rendering and contract linking.
  - `intelligence-panel.component.spec.ts` (10 tests) — Multi-tab drawer switching, evidence details.
  - `marine-map.component.spec.ts` (5 tests) — Leaflet canvas initialization and layer rendering.
  - `app.spec.ts` (8 tests) — Shell layout, brand title, language toggle, login modal trigger, user badge.

### E. Angular Production Bundle Build
- Command: `ng build`
- Result: **PASS** (Zero errors, 551.88 kB initial bundle, 136.22 kB estimated transfer size).

---

## 11. PASS / FAIL / BLOCKED Acceptance Matrix

| Requirement / Component | Status | Verification Evidence |
| :--- | :---: | :--- |
| **Existing Phase 1 & 2 Functionality Preserved** | **PASS** | Marine GIS map, 13 navigation routes, Leaflet layers, and Tamil/English localization all verified and intact. |
| **PostgreSQL Connection Pool & Lifecycle** | **PASS** | `pool.ts` with limits, idle timeouts, connection check, and graceful shutdown implemented. |
| **Versioned Database Migrations** | **PASS** | `001_initial_schema.sql` and `002_auth_sessions_audit.sql` with SHA-256 checksums and `migrator.ts`. |
| **Database Readiness Probe (`/ready`)** | **PASS** | Probes real database connection; returns 503 if unreachable; reports honest status. |
| **PostGIS Runtime Integration on Windows Host** | **BLOCKED** | External dependency: PostGIS extension not installed in host PostgreSQL 18 binary tree; Docker Desktop absent on machine. |
| **Cryptographic Password Hashing** | **PASS** | Scrypt KDF with random salt, constant-time compare, and OWASP parameters verified via 9 auth tests. |
| **Server-Side Opaque Sessions** | **PASS** | 32-byte tokens hashed with SHA-256; HttpOnly cookies; revocation verified. |
| **Role-Based Access Control (4 Roles)** | **PASS** | `FISHERMAN`, `RESEARCHER`, `AUTHORITY`, `ADMIN` enforced on server; 8 RBAC tests passing. |
| **Cross-User Data Isolation** | **PASS** | Verified that non-admin users cannot access or alter other users' records. |
| **Append-Only Sanitized Audit Trail** | **PASS** | `audit_events` with PostgreSQL rules; credential scrubbing verified via 3 audit tests. |
| **AI Microservice Contract** | **PASS** | Timeout enforcement, correlation ID propagation, and 5/5 pytest checks passing. |
| **Angular Authentication Integration** | **PASS** | Signal-based `AuthService`, dynamic role badge, glassmorphic login modal, role presets, `roleGuard`. |
| **API Contracts & OpenAPI 3.1.0** | **PASS** | All 14 JSON schemas and OpenAPI specification validated via Python validator script. |
| **Zero Secrets in Source Control** | **PASS** | `.env*` excluded via `.gitignore`; `.env.example` updated with placeholders only. |
| **Angular Production Build** | **PASS** | Build completes cleanly in 5.8s with zero compiler warnings or budget errors. |

---

## 12. Windows Operational Commands

To start all services locally on Windows:

```powershell
# 1. Start Node.js API Gateway (Port 5000)
npm --workspace=services/api run dev

# 2. Start Python AI Microservice (Port 8000)
d:\AAZHI.AI\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload

# 3. Start Angular Marine Command Center (Port 4200)
npm --workspace=apps/web run start -- --host 0.0.0.0 --port 4200

# 4. Run Complete Phase 3 Automated Verification Runner
scripts\verify-phase3.bat
```
