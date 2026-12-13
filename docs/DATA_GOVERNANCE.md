# Data Governance, Privacy & Audit Framework — AAZHI (ஆழி)

This document establishes the data stewardship, privacy-preservation, retention, and licensing policies enforced across the AAZHI platform, updated for **Phase 3 (PostgreSQL Persistence, Audit Trail & RBAC)**.

---

## 1. Data Classification Tiers

| Data Category | Classification | Description & Examples | Access Control Policy |
| :--- | :--- | :--- | :--- |
| **Tier 1: Public Earth Observation** | PUBLIC | Satellite SST, chlorophyll-a, ocean color, IMD marine weather forecasts, INCOIS advisories. | Open access via API Gateway without restriction. |
| **Tier 2: Authoritative Geodata** | PUBLIC RESTRICTED | International Maritime Boundary Line (IMBL), Marine Protected Areas, EEZ limits. | Read-only. Modifications strictly restricted to system administrators with verified treaty documentation. |
| **Tier 3: Aggregated Spatial Analytics** | STAKEHOLDER RESTRICTED | Spatiotemporal vessel activity cells, mean dwell-time grids, fleet density heatmaps. | Available to authorized fishermen, researchers, and coastal maritime authorities. |
| **Tier 4: Individual Vessel Telemetry** | HIGHLY CONFIDENTIAL | Raw GPS tracks, MMSI numbers, license identifiers, proprietary fishing hot-spots. | **Restricted & Anonymized.** Raw MMSIs are cryptographically hashed; individual tracks are never shared with competing vessels. |
| **Tier 5: Communications, IAM & PII** | RESTRICTED PII | Fishermen phone numbers, SMS logs, emergency SOS distress transmissions, user credentials. | Passwords hashed via scrypt; session tokens hashed via SHA-256; phone numbers masked at rest (`+91-XXXXX-98765`); accessible only to owners or maritime rescue authorities. |

---

## 2. Vessel Privacy & Cryptographic Anonymization

To protect commercial privacy and prevent maritime predatory tracking:
1. **One-Way Identifier Hashing:** Raw vessel identifiers (MMSI / VMS ID) are salted and hashed upon ingestion:
   $$\text{vessel\_id\_anonymized} = \text{HMAC-SHA256}(K_{\text{salt}}, \text{MMSI})$$
   The master salt key $K_{\text{salt}}$ is maintained securely in environment secrets.
2. **Spatial Aggregation:** Public and multi-stakeholder dashboards display aggregated spatial cells (`vessel_activity_cells`) rather than raw GPS breadcrumb trails.
3. **Cross-User Data Isolation:** Middleware `requireOwnershipOrRole` ensures no fisherman or third-party can query private navigational records or vessel profiles belonging to another operator.

---

## 3. Data Provenance & Metadata Preservation

Every data record ingested by an adapter maintains a structured provenance envelope:
- `source`: Authoritative issuing body (e.g. `INCOIS`, `ISRO_VEDAS`, `IMD`, `NOAA_CRW`).
- `observation_timestamp`: Universal Coordinated Time (UTC) of satellite capture or buoy reading.
- `spatial_resolution`: Native grid size (e.g. `1 km`, `0.05 deg`).
- `quality_flags`: Cloud contamination mask, sensor confidence rating.
- `licensing`: Specific usage rights and open-government data citations.

---

## 4. Immutable Audit Trail & Access Governance

Security-critical operations are recorded in the `audit_events` table:
- **Append-Only Engine Rules:** PostgreSQL rules prevent modification or deletion of existing audit records (`ON UPDATE DO INSTEAD NOTHING`, `ON DELETE DO INSTEAD NOTHING`).
- **Sanitization Guarantee:** Passwords, session tokens, and cryptographic keys are strictly excluded from audit payloads.
- **Access Restrictions:** The `/api/v1/audit/logs` endpoint is strictly guarded and accessible only by users holding the `ADMIN` or `AUTHORITY` role.

---

## 5. Retention & Lifecycle Policies

- **Raw Satellite Rasters (GeoTIFF / NetCDF):** Retained in Object Storage for 90 days, then moved to cold archive.
- **Aggregated PFZ Candidates & Weather Warnings:** Retained in PostgreSQL for 1 year for seasonal oceanographic research.
- **Individual Vessel GPS Telemetry:** Retained in operational storage for 30 days, after which positions are permanently aggregated into 1km spatial grid cells and raw breadcrumbs are purged.
- **Active User Sessions:** 7-day TTL with automatic cleanup of expired sessions.
- **Security & Operational Audit Records:** Retained for 3 years to comply with maritime incident reporting, statutory safety compliance, and law enforcement protocols.

---

## 6. Marine Data Ingestion, Provider Verification & Provenance (Phase 4)

In Phase 4, the platform integrates real external marine oceanographic feeds with explicit provenance and empirical status:

| Provider | Dataset / Variables | Access Method | Empirical Verification Status | Licensing & Attribution |
| :--- | :--- | :--- | :--- | :--- |
| **Open-Meteo Marine** | Wave height, wave period, wave direction, wind waves, ocean currents | Public HTTPS REST API (`/v1/marine`) | **VERIFIED LIVE** (`9.28°N, 79.12°E`) | CC-BY 4.0 Open Data (ECMWF & Copernicus) |
| **INCOIS (Gov of India)** | Potential Fishing Zones (PFZ), SST, Chlorophyll-a | GeoServer WMS / Advisory Portal | **VERIFIED WMS / CACHED ADVISORY ARCHIVE** (WFS returns 403 Forbidden externally; cached baseline utilized) | Open Government Data (OGD) India / INCOIS MoES |
| **MOSDAC (ISRO)** | Oceansat-3, INSAT-3DR Satellite ocean products | SAC API / MOSDAC Portal | **BLOCKED_PENDING_CREDENTIALS** (Requires SAC User Token) | ISRO / SAC Data Policy |
| **Copernicus Marine** | Global Ocean Physics & Biogeochemistry | CMEMS API / Copernicus FTP | **BLOCKED_PENDING_CREDENTIALS** (Requires CMEMS Account) | Copernicus Marine Open Service Licence |

### Ingestion Idempotency & Conflict Prevention
1. **Deduplication Key:** Enforced via composite unique constraint:
   $$\text{uq\_marine\_obs\_idempotent} = (\text{provider\_id}, \text{dataset\_id}, \text{variable\_name}, \text{observation\_timestamp}, \text{latitude}, \text{longitude})$$
2. **Ingestion Run Audit:** Every ingestion run creates an `ingestion_runs` record recording start/finish timestamps, total records received, accepted, rejected, skipped, and specific failure diagnostics.
3. **Missing Value Integrity:** Observations with missing sensor values are never converted to 0.0 (which would falsify calm seas or zero chlorophyll); instead, null values and quality flag codes are maintained with descriptive error reasons.

