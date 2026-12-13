# Security Architecture & Operational Hardening — AAZHI (ஆழி)

This document outlines the security architecture, threat model mitigations, and operational controls implemented across the AAZHI platform, updated for **Phase 3 (Backend, Authentication, RBAC, and Audit)**.

---

## 1. Threat Model & Defensive Boundaries

```mermaid
graph TD
    Client[Web Browser / Angular App] -->|HTTPS + HttpOnly SameSite Cookie| Gateway[Node.js / Express API Gateway]
    subgraph Gateway Pipeline [API Gateway Defensive Pipeline]
        Hdr[OWASP Security Headers Helmet] --> Limiter[IP Rate Limiter 10 req/min on Auth]
        Limiter --> CookieParser[Cookie & Bearer Token Parser]
        CookieParser --> AuthGuard[Session Validation & RBAC Middleware]
    end
    Gateway -->|Parameterized SQL + Connection Pool| DB[(PostgreSQL + PostGIS)]
    Gateway -->|HTTP + Request Tracing x-request-id| AI[FastAPI Python AI Service]
    AuthGuard -->|Append-Only Sanitized Events| AuditTable[(audit_events Table)]
```

---

## 2. Core Security Controls (Phase 3 Verified)

### A. Authentication & Opaque Server-Side Sessions
- **No Plaintext Passwords:** Passwords are never stored in plaintext or reversible encryption.
- **Scrypt Key Derivation:** Passwords are hashed using Node.js native `crypto.scrypt` with OWASP-recommended parameters:
  - $N = 16384$, $r = 8$, $p = 1$, 64-byte derived key length.
  - Per-user cryptographically random 16-byte salt (`crypto.randomBytes(16)`).
  - Verification uses constant-time string comparison (`crypto.timingSafeEqual`) to prevent timing side-channel attacks.
- **Opaque Session Tokens:**
  - 32-byte cryptographically secure random tokens (`crypto.randomBytes(32).toString('hex')`).
  - Stored in the database as SHA-256 hashes (`token_hash`), ensuring database compromise does not leak live sessions.
  - Delivered to the browser exclusively via `HttpOnly`, `SameSite=lax` cookies (`Secure=true` in production).
  - Explicit session expiration (7 days TTL), renewal, and revocation.
- **Account Lockout & Enumeration Protection:**
  - Generic authentication error messages (`Invalid email or password`) to prevent account harvesting.
  - Account lockout triggered after 5 consecutive failed login attempts (15-minute lock duration).
  - Sliding-window rate limiting on `/api/v1/auth/*` endpoints (maximum 10 attempts per minute per IP).

### B. Role-Based Access Control (RBAC) & Authorization Guards
The platform defines 4 authoritative maritime stakeholder roles:
1. `FISHERMAN`: Access to public ocean observations, personal PFZ advisories, and own user profile.
2. `RESEARCHER`: Access to oceanographic data, satellite feeds, and historical model evaluation.
3. `AUTHORITY`: Access to maritime boundary proximity alerts, distress broadcasts, and operational audit logs.
4. `ADMIN`: Full administrative access, user account management, and system-level configuration.

**Server-Side RBAC Enforcement:**
- **Deny-by-Default:** Protected endpoints reject unauthenticated requests with HTTP 401 Unauthorized.
- **Role Verification:** Endpoints enforce minimum required role via `requireRole('ADMIN', 'AUTHORITY')` returning HTTP 403 Forbidden.
- **Cross-User Data Isolation:** Middleware `requireOwnershipOrRole()` verifies that a non-admin user can only access or modify their own resource identifiers. Cross-user data access attempts are denied with HTTP 403.
- **Zero Client Trust:** Roles and permissions are resolved exclusively from server-side database records, never from client cookies, headers, or localStorage.

### C. Append-Only Audit Logging & Sanitization
- Every security-relevant event (`AUTH_LOGIN_SUCCESS`, `AUTH_LOGIN_FAILED`, `AUTH_LOGOUT`, `USER_REGISTRATION`, `ADMIN_ACTION`) is recorded in the `audit_events` table.
- **Strict Data Sanitization:** Passwords, password hashes, session tokens, authorization headers, and raw credentials are scrubbed prior to audit persistence.
- **PostgreSQL Immutability Rules:**
  ```sql
  CREATE OR REPLACE RULE audit_events_no_update AS ON UPDATE TO audit_events DO INSTEAD NOTHING;
  CREATE OR REPLACE RULE audit_events_no_delete AS ON DELETE TO audit_events DO INSTEAD NOTHING;
  ```

### D. Marine Data Ingestion & External Adapter Security (Phase 4 Verified)
- **Secret & Credential Protection:** External provider credentials (e.g. `MOSDAC_USER_TOKEN`, `COPERNICUS_MARINE_PASSWORD`) are loaded strictly from environment variables, never hardcoded, exposed in client bundles, or logged.
- **Resilient Outbound Ingestion:** Base adapter enforces explicit HTTP timeouts (10 seconds), bounded retries (3 attempts), exponential backoff, and random jitter to protect upstream providers against hammering.
- **Ingestion Access Control:** Endpoint `/api/v1/marine/ingest` is protected by `requireAuth` and `requireRole('ADMIN', 'AUTHORITY')`. Unauthenticated calls yield HTTP 401; unauthorized roles (`FISHERMAN`, `RESEARCHER`) yield HTTP 403 Forbidden.
- **Audit Logging of Data Ingestion:** Every triggered ingestion run emits an immutable `DATA_INGESTION` audit trail event capturing provider ID, run status, and record count metrics.
  Attempted updates or deletions of audit entries are silently ignored at the database engine level.

### D. Network, Transport, and CORS Hardening
- **Strict CORS Policy:** Whitelists only trusted origins from `API_CORS_ORIGIN` (e.g., `http://localhost:4200`). Wildcard `*` is prohibited when credentials are enabled.
- **OWASP Security Headers:**
  - `Content-Security-Policy`: Restricts script and resource origins.
  - `X-Content-Type-Options: nosniff`: Prevents MIME-sniffing.
  - `X-Frame-Options: DENY`: Prevents clickjacking.
  - `Strict-Transport-Security (HSTS)`: Enforces HTTPS in production.
  - `X-XSS-Protection: 0`: Compliant with modern browser standards.
- **Service-to-Service Integration:**
  - Gateway connects to Python AI service with configurable timeouts (5000ms), correlation ID propagation (`x-request-id`), and circuit breaker / graceful degradation fallback.

### E. Secret Management & Isolation
- All secrets (`SESSION_SECRET`, `API_SECRET_KEY`, `DB_PASSWORD`) are loaded strictly from environment variables.
- Production startup fails fast if `SESSION_SECRET` is unset or less than 32 characters.
- `.env*` files are strictly excluded via `.gitignore`.
- `.env.example` provides non-sensitive template defaults only.
