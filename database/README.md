# AAZHI Spatial Database & Storage Architecture (`database/`)

## 1. Storage Tiering Strategy
To avoid database bloat and performance degradation, AAZHI implements a 3-tier storage architecture:

| Storage Tier | Technology | Purpose & Data Retained | Retention Policy |
| :--- | :--- | :--- | :--- |
| **Tier 1: Spatial Relational** | PostgreSQL 16/18 + PostGIS | Authoritative maritime boundaries (IMBL), PFZ candidate polygons, route geometries, spatiotemporal vessel activity cells, user IAM, sessions, SMS logs, and append-only audit traces. | Permanent / Operational (Audit logs retained 3 years). |
| **Tier 2: Object Storage** | S3-Compatible / MinIO / Local Fixtures | Raw high-resolution multi-spectral GeoTIFF rasters (Oceansat-3, MODIS), full NetCDF-4 oceanographic grids, and raw AIS NMEA streams. | 90 days active, archived to cold storage. |
| **Tier 3: In-Memory Cache** | Redis 7 | Live geofence proximity states, SMS replay protection tokens, and active LangGraph agent session memory. | TTL: 1 hour to 24 hours. |

---

## 2. Spatial Reference System & Conventions
- **Standard SRID:** All spatial geometries and geography columns use **WGS 84 (EPSG:4326)**.
- **Coordinate Order:** Longitude first, Latitude second (`[longitude, latitude]`) in GeoJSON and PostGIS coordinate tuples.
- **Distance Calculations:** Geodesic distance measurements (e.g., vessel distance to IMBL) utilize PostGIS spheroid geography functions (`ST_Distance(geog, geog)`) or Haversine formulas. Planar Euclidean projections are never treated as official maritime determinations.

---

## 3. Migration Ledger & History

Database migrations are tracked transactionally in the `schema_migrations` table:

| Migration File | Checksum Verified | Description |
| :--- | :--- | :--- |
| `001_initial_schema.sql` | Yes | Initial spatial schema: 12 domain tables, PostGIS extensions, spatial GIST indexes, and check constraints. |
| `002_auth_sessions_audit.sql` | Yes | Authentication foundation: `schema_migrations` ledger, `users` auth fields, `user_sessions` table, enhanced `audit_events`, and append-only PostgreSQL rules. |
| `003_marine_observations_ingestion.sql` | Yes | Marine Ingestion: `marine_observations` table with composite unique key idempotency, `ingestion_runs` tracking, indexes, and provider seeds. |

### Migration Runner
The Node.js API Gateway includes a built-in programmatic migration runner:
- Located at [`services/api/src/db/migrator.ts`](file:///d:/AAZHI.AI/services/api/src/db/migrator.ts).
- Automatically calculates and verifies SHA-256 checksums.
- Wraps each migration in an atomic transaction (`BEGIN` / `COMMIT` / `ROLLBACK`).

To run migrations manually via `psql`:
```powershell
# In Docker environment (port 5432)
psql -h localhost -p 5432 -U aazhi_admin -d aazhi_marine -f database/migrations/001_initial_schema.sql
psql -h localhost -p 5432 -U aazhi_admin -d aazhi_marine -f database/migrations/002_auth_sessions_audit.sql
psql -h localhost -p 5432 -U aazhi_admin -d aazhi_marine -f database/migrations/003_marine_observations_ingestion.sql

# In Windows Native environment (e.g. port 3000 if PostgreSQL 18 is configured)
psql -h localhost -p 3000 -U postgres -d aazhi_marine -f database/migrations/001_initial_schema.sql
psql -h localhost -p 3000 -U postgres -d aazhi_marine -f database/migrations/002_auth_sessions_audit.sql
psql -h localhost -p 3000 -U postgres -d aazhi_marine -f database/migrations/003_marine_observations_ingestion.sql
```

---

## 4. Synthetic Development Seeds

Synthetic seed accounts for development and evaluation are defined in [`database/seeds/sample_users.json`](file:///d:/AAZHI.AI/database/seeds/sample_users.json):
- **Fisherman:** `fisherman@aazhi.gov.in` (`Password123!`) — Role `FISHERMAN`
- **Researcher:** `researcher@aazhi.gov.in` (`Password123!`) — Role `RESEARCHER`
- **Authority:** `authority@aazhi.gov.in` (`Password123!`) — Role `AUTHORITY`
- **Admin:** `admin@aazhi.gov.in` (`Password123!`) — Role `ADMIN`

> [!IMPORTANT]
> All seed users, sample PFZ coordinates, and vessel tracks are synthetic test fixtures. They must never be presented as live operational feeds or real-time vessel surveillance.
