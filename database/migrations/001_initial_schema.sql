-- ==============================================================================
-- AAZHI (ஆழி) — Marine Intelligence & Safety Platform
-- Migration: 001_initial_schema.sql
-- Database: PostgreSQL 16+ with PostGIS Extension (SRID 4326: WGS84)
-- ==============================================================================

-- 1. Enable Spatial Extensions
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. User Roles & IAM
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    masked_phone VARCHAR(32),
    role VARCHAR(32) NOT NULL DEFAULT 'FISHERMAN', -- FISHERMAN, RESEARCHER, AUTHORITY, ADMIN
    preferred_language VARCHAR(8) NOT NULL DEFAULT 'ta', -- 'ta' (Tamil), 'en' (English)
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. Marine Data Sources Registry
CREATE TABLE IF NOT EXISTS marine_sources (
    id VARCHAR(64) PRIMARY KEY, -- 'INCOIS_PFZ', 'ISRO_VEDAS', 'NOAA_SST', 'IMD_WEATHER'
    name VARCHAR(255) NOT NULL,
    source_type VARCHAR(64) NOT NULL, -- SATELLITE_EO, OCEANOGRAPHIC_MODEL, WEATHER_FORECAST, AIS_TELEMETRY
    licensing VARCHAR(255) NOT NULL,
    spatial_resolution VARCHAR(64),
    temporal_frequency VARCHAR(64),
    api_endpoint VARCHAR(512),
    is_operational BOOLEAN NOT NULL DEFAULT TRUE,
    last_retrieval_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. Authoritative Maritime Boundaries (IMBL, EEZ, MPA)
CREATE TABLE IF NOT EXISTS maritime_boundaries (
    id VARCHAR(128) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    boundary_type VARCHAR(64) NOT NULL, -- IMBL, EEZ, MARINE_PROTECTED_AREA, MILITARY
    authoritative_source VARCHAR(255) NOT NULL,
    version VARCHAR(64) NOT NULL,
    effective_date DATE,
    warning_buffer_km NUMERIC(6, 2) NOT NULL DEFAULT 5.0,
    danger_buffer_km NUMERIC(6, 2) NOT NULL DEFAULT 2.0,
    geometry GEOMETRY(Geometry, 4326) NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_maritime_boundaries_geom ON maritime_boundaries USING GIST(geometry);

-- 5. Marine Hazard Observations & Warnings
CREATE TABLE IF NOT EXISTS hazard_alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    hazard_type VARCHAR(64) NOT NULL, -- HIGH_WAVE, CYCLONE, GALE_WIND, IMBL_PROXIMITY
    severity VARCHAR(32) NOT NULL, -- ADVISORY, WATCH, WARNING, EMERGENCY
    source VARCHAR(64) NOT NULL REFERENCES marine_sources(id),
    valid_from TIMESTAMPTZ NOT NULL,
    valid_until TIMESTAMPTZ NOT NULL,
    geometry GEOMETRY(Geometry, 4326) NOT NULL,
    parameters JSONB NOT NULL DEFAULT '{}'::jsonB,
    verification_status VARCHAR(32) NOT NULL DEFAULT 'VERIFIED',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_hazard_alerts_geom ON hazard_alerts USING GIST(geometry);
CREATE INDEX IF NOT EXISTS idx_hazard_alerts_valid ON hazard_alerts(valid_from, valid_until);

-- 6. Potential Fishing Zone (PFZ) Candidates
CREATE TABLE IF NOT EXISTS pfz_candidates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source_advisory_id VARCHAR(128),
    center_geometry GEOMETRY(Point, 4326) NOT NULL,
    boundary_geometry GEOMETRY(Polygon, 4326),
    suitability_score NUMERIC(4, 3) NOT NULL CHECK (suitability_score >= 0.0 AND suitability_score <= 1.0),
    confidence_level VARCHAR(16) NOT NULL DEFAULT 'MEDIUM', -- LOW, MEDIUM, HIGH
    safety_status VARCHAR(32) NOT NULL DEFAULT 'SAFE',
    sst_front_detected BOOLEAN NOT NULL DEFAULT FALSE,
    chlorophyll_gradient NUMERIC(6, 3),
    target_species TEXT[],
    evidence_bundle JSONB NOT NULL DEFAULT '[]'::jsonb,
    valid_from TIMESTAMPTZ NOT NULL,
    valid_until TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_pfz_candidates_geom ON pfz_candidates USING GIST(center_geometry);
CREATE INDEX IF NOT EXISTS idx_pfz_candidates_valid ON pfz_candidates(valid_from, valid_until);

-- 7. Vessel Behaviour Intelligence: Spatiotemporal Cells (Aggregated)
CREATE TABLE IF NOT EXISTS vessel_activity_cells (
    id VARCHAR(64) PRIMARY KEY, -- e.g. H3 index or spatial grid cell ID
    geometry GEOMETRY(Polygon, 4326) NOT NULL,
    time_window_start TIMESTAMPTZ NOT NULL,
    time_window_end TIMESTAMPTZ NOT NULL,
    distinct_vessel_count INT NOT NULL DEFAULT 0,
    mean_dwell_time_mins NUMERIC(8, 2) NOT NULL DEFAULT 0.0,
    fishing_like_activity_score NUMERIC(4, 3) NOT NULL DEFAULT 0.0 CHECK (fishing_like_activity_score >= 0.0 AND fishing_like_activity_score <= 1.0),
    classification_uncertainty NUMERIC(4, 3) NOT NULL DEFAULT 0.1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_vessel_activity_cells_geom ON vessel_activity_cells USING GIST(geometry);

-- 8. Vessel Telemetry Observations (Anonymized & Protected)
CREATE TABLE IF NOT EXISTS vessel_observations (
    id BIGSERIAL PRIMARY KEY,
    vessel_id_anonymized VARCHAR(64) NOT NULL, -- SHA-256 Hash of MMSI
    position_timestamp TIMESTAMPTZ NOT NULL,
    position GEOMETRY(Point, 4326) NOT NULL,
    speed_knots NUMERIC(5, 2),
    course_deg NUMERIC(5, 2),
    data_source VARCHAR(32) NOT NULL, -- AIS, VMS, PARTICIPATING_GPS
    access_tier VARCHAR(32) NOT NULL DEFAULT 'RESTRICTED_PORTAL',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_vessel_obs_pos ON vessel_observations USING GIST(position);
CREATE INDEX IF NOT EXISTS idx_vessel_obs_time ON vessel_observations(position_timestamp);

-- 9. Route Plans & Missions
CREATE TABLE IF NOT EXISTS routes_and_missions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id),
    name VARCHAR(255) NOT NULL,
    origin_point GEOMETRY(Point, 4326) NOT NULL,
    destination_point GEOMETRY(Point, 4326) NOT NULL,
    route_geometry GEOMETRY(LineString, 4326) NOT NULL,
    planned_departure TIMESTAMPTZ NOT NULL,
    planned_return TIMESTAMPTZ,
    distance_nm NUMERIC(8, 2) NOT NULL,
    risk_score NUMERIC(4, 3) NOT NULL DEFAULT 0.0,
    boundary_clearance BOOLEAN NOT NULL DEFAULT TRUE,
    mission_status VARCHAR(32) NOT NULL DEFAULT 'PLANNED', -- PLANNED, ACTIVE, COMPLETED, ABORTED
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_routes_geom ON routes_and_missions USING GIST(route_geometry);

-- 10. Agent Runs & Auditable Traces
CREATE TABLE IF NOT EXISTS agent_runs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id VARCHAR(128) NOT NULL,
    request_type VARCHAR(64) NOT NULL,
    current_state VARCHAR(64) NOT NULL,
    tools_invoked TEXT[],
    evidence_references JSONB DEFAULT '[]'::jsonb,
    verification_passed BOOLEAN NOT NULL DEFAULT FALSE,
    execution_trace JSONB NOT NULL DEFAULT '[]'::jsonb,
    started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ,
    error_message TEXT
);

-- 11. SMS Communications Log
CREATE TABLE IF NOT EXISTS sms_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    direction VARCHAR(16) NOT NULL, -- INBOUND, OUTBOUND
    sender_masked VARCHAR(32) NOT NULL,
    recipient_masked VARCHAR(32) NOT NULL,
    message_type VARCHAR(32) NOT NULL,
    content_summary TEXT NOT NULL,
    processing_status VARCHAR(32) NOT NULL DEFAULT 'ACCEPTED',
    provider_reference VARCHAR(128),
    retry_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 12. Security Audit Log
CREATE TABLE IF NOT EXISTS audit_events (
    id BIGSERIAL PRIMARY KEY,
    actor_id VARCHAR(128) NOT NULL,
    action VARCHAR(128) NOT NULL,
    resource_type VARCHAR(64) NOT NULL,
    resource_id VARCHAR(128),
    ip_address VARCHAR(45),
    details JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_events(created_at);
