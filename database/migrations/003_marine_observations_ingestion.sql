-- ==============================================================================
-- AAZHI (ஆழி) — Marine Intelligence & Safety Platform
-- Migration: 003_marine_observations_ingestion.sql
-- Purpose: Standardized marine observations store and ingestion audit ledger
-- ==============================================================================

-- 1. Standardized Marine Observations Table
CREATE TABLE IF NOT EXISTS marine_observations (
    id VARCHAR(128) PRIMARY KEY,
    provider_id VARCHAR(64) NOT NULL,
    dataset_id VARCHAR(128) NOT NULL,
    variable_name VARCHAR(64) NOT NULL,
    value NUMERIC(12, 4) NOT NULL,
    unit VARCHAR(32) NOT NULL,
    observation_timestamp TIMESTAMPTZ NOT NULL,
    retrieval_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    latitude NUMERIC(8, 5) NOT NULL,
    longitude NUMERIC(8, 5) NOT NULL,
    spatial_resolution VARCHAR(64),
    quality_flags JSONB NOT NULL DEFAULT '{}'::jsonb,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    source_record_id VARCHAR(256),
    freshness_status VARCHAR(32) NOT NULL DEFAULT 'LIVE', -- LIVE, CACHED, STALE, DEMO
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_marine_obs_idempotent UNIQUE (provider_id, dataset_id, variable_name, observation_timestamp, latitude, longitude)
);

-- Indexing for high-performance spatio-temporal querying
CREATE INDEX IF NOT EXISTS idx_marine_obs_variable ON marine_observations(variable_name, observation_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_marine_obs_provider ON marine_observations(provider_id, dataset_id);
CREATE INDEX IF NOT EXISTS idx_marine_obs_coords ON marine_observations(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_marine_obs_freshness ON marine_observations(freshness_status);

-- 2. Ingestion Run Audit Ledger
CREATE TABLE IF NOT EXISTS ingestion_runs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    provider_id VARCHAR(64) NOT NULL,
    dataset_id VARCHAR(128) NOT NULL,
    triggered_by VARCHAR(128) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'RUNNING', -- RUNNING, SUCCESS, PARTIAL, FAILED
    records_received INT NOT NULL DEFAULT 0,
    records_accepted INT NOT NULL DEFAULT 0,
    records_rejected INT NOT NULL DEFAULT 0,
    records_skipped INT NOT NULL DEFAULT 0,
    error_message TEXT,
    started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_ingestion_runs_provider ON ingestion_runs(provider_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_ingestion_runs_status ON ingestion_runs(status);

-- 3. Register Seed Data Sources in marine_sources
INSERT INTO marine_sources (id, name, source_type, licensing, spatial_resolution, temporal_frequency, api_endpoint, is_operational)
VALUES 
    ('OPEN_METEO_MARINE', 'Open-Meteo Marine Weather & Wave Service', 'WEATHER_FORECAST', 'Creative Commons Attribution 4.0 (CC-BY 4.0)', '0.05 degree (~5 km)', 'Hourly', 'https://marine-api.open-meteo.com/v1/marine', TRUE),
    ('INCOIS_PFZ', 'Indian National Centre for Ocean Information Services', 'OCEANOGRAPHIC_MODEL', 'Open Government Data (OGD) India', '0.05 degree (~5 km)', 'Daily / Semi-weekly', 'https://incois.gov.in', TRUE),
    ('ISRO_MOSDAC', 'ISRO Meteorological & Oceanographic Satellite Data Archival Centre', 'SATELLITE_EO', 'ISRO Open Data Policy / Government of India', '1 km', 'Daily', 'https://www.mosdac.gov.in', FALSE),
    ('COPERNICUS_MARINE', 'Copernicus Marine Environment Monitoring Service', 'OCEANOGRAPHIC_MODEL', 'Copernicus Open Access Licence', '0.083 degree (~9 km)', 'Daily', 'https://data.marine.copernicus.eu', FALSE)
ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    api_endpoint = EXCLUDED.api_endpoint,
    is_operational = EXCLUDED.is_operational;
