# AAZHI Infrastructure & Deployment Guide (`infra/`)

This directory contains container definitions and configuration templates for running AAZHI's persistent data, cache, and messaging infrastructure.

---

## 1. Services Defined in `infra/docker-compose.yml`

1. **`postgres`**: PostgreSQL 16 with PostGIS 3.4 spatial extensions on port `5432`.
   - Automated bootstrap mounting of migration scripts from `database/migrations/`.
   - Healthcheck querying `pg_isready -U aazhi_admin -d aazhi_marine`.
2. **`redis`**: Redis 7 Alpine in-memory key-value store on port `6379`.
   - Healthcheck querying `redis-cli ping`.

---

## 2. Docker Compose Operational Commands

When Docker Desktop or a compatible container runtime is available on the host:

```powershell
# Start all infrastructure in background
docker compose -f infra/docker-compose.yml up -d

# Verify container health and port bindings
docker compose -f infra/docker-compose.yml ps

# Follow PostgreSQL logs
docker compose -f infra/docker-compose.yml logs -f postgres

# Stop containers without destroying volume data
docker compose -f infra/docker-compose.yml stop

# Destroy containers and remove anonymous volumes
docker compose -f infra/docker-compose.yml down
```

---

## 3. Windows Native Environment & PostGIS Availability Status

On this Windows 11 host machine:
- **Docker Desktop:** Not installed / unavailable.
- **Native PostgreSQL:** PostgreSQL 18.6 is installed at `C:\Program Files\PostgreSQL\18\bin` running on port **3000** (`scram-sha-256`).
- **PostGIS Extension:** Not installed in the Windows PostgreSQL 18 binary tree.

### Offline Development Mode (`ALLOW_OFFLINE_DEV=true`)
When Docker or PostGIS is not available on the developer's machine:
- The Node.js API Gateway and Python AI service run in offline development mode by setting `ALLOW_OFFLINE_DEV=true` in `.env`.
- Database readiness (`/ready`) will honestly report database dependency status (`503` if PostgreSQL is unreachable).
- Unit tests run completely offline with in-memory repositories.
- Integration tests requiring a real PostgreSQL/PostGIS database are marked **BLOCKED (EXTERNAL DEPENDENCY)** until PostGIS or Docker is installed.

### Installing PostGIS on Windows (When Installing Locally)
To enable PostGIS on native Windows PostgreSQL:
1. Open Application Stack Builder from PostgreSQL installation folder (`C:\Program Files\PostgreSQL\18\bin\stackbuilder.exe`).
2. Select PostgreSQL 18 on port 3000.
3. Under Spatial Extensions, check **PostGIS 3.x Bundle for PostgreSQL 18**.
4. Complete installation and execute `CREATE EXTENSION postgis;` in database `aazhi_marine`.
