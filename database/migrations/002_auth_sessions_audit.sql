-- ==============================================================================
-- AAZHI (ஆழி) — Marine Intelligence & Safety Platform
-- Migration: 002_auth_sessions_audit.sql
-- Description: Server-side sessions, password hashing fields, RBAC indexes,
--              enhanced audit logging, and append-only immutability rules.
-- ==============================================================================

-- 1. Schema Migrations Ledger
CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(64) PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    checksum VARCHAR(64)
);

-- 2. Enhance Users Table for Authentication & Account Security
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS full_name VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_attempts INT NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- 3. Server-side User Sessions (Opaque token hash storage)
CREATE TABLE IF NOT EXISTS user_sessions (
    id VARCHAR(128) PRIMARY KEY, -- SHA-256 hash of the opaque session token
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMPTZ NOT NULL,
    last_active_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ip_address VARCHAR(45),
    user_agent TEXT,
    is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
    revoked_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON user_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_sessions_active ON user_sessions(user_id, is_revoked, expires_at);

-- 4. Enhance Security Audit Log
ALTER TABLE audit_events ADD COLUMN IF NOT EXISTS request_id VARCHAR(64);
ALTER TABLE audit_events ADD COLUMN IF NOT EXISTS user_agent TEXT;
ALTER TABLE audit_events ADD COLUMN IF NOT EXISTS outcome VARCHAR(32) NOT NULL DEFAULT 'SUCCESS';
ALTER TABLE audit_events ADD COLUMN IF NOT EXISTS event_type VARCHAR(64);

CREATE INDEX IF NOT EXISTS idx_audit_actor_created ON audit_events(actor_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_event_type ON audit_events(event_type, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_request_id ON audit_events(request_id);

-- 5. Append-Only Immutability Enforcement for Audit Trail
-- Prevents UPDATE or DELETE statements on audit_events to maintain regulatory audit integrity.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_rules WHERE tablename = 'audit_events' AND rulename = 'audit_events_no_update'
    ) THEN
        CREATE RULE audit_events_no_update AS ON UPDATE TO audit_events DO INSTEAD NOTHING;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_rules WHERE tablename = 'audit_events' AND rulename = 'audit_events_no_delete'
    ) THEN
        CREATE RULE audit_events_no_delete AS ON DELETE TO audit_events DO INSTEAD NOTHING;
    END IF;
END $$;
