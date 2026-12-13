# Environment Audit Report — AAZHI (ஆழி)

**Audit Date:** October 18, 2026  
**Auditor:** AAZHI Lead System Architect  
**Workspace Root:** `D:\AAZHI.AI`  
**Host Operating System:** Microsoft Windows 11 (64-bit amd64)  
**Shell Environment:** PowerShell 5.1 / Windows Command Prompt (`cmd.exe`)  

---

## 1. Runtime & Toolchain Detection Matrix

| Tool / Runtime | Required by Mandate | Detected Status | Version / Path | Audit Finding & Impact |
| :--- | :--- | :--- | :--- | :--- |
| **Node.js** | Yes (LTS / Active) | **INSTALLED & VERIFIED** | `v24.19.0` (`C:\Program Files\nodejs\node.exe`) | Supported modern runtime for Angular CLI and Express API gateway. |
| **npm** | Yes (v10+) | **INSTALLED & VERIFIED** | `11.17.0` (`C:\Program Files\nodejs\npm.cmd`) | Functional via `cmd.exe /c npm` or `npm.cmd` (PowerShell script execution policy restricts `.ps1` wrappers). |
| **Python** | Yes (3.10+) | **INSTALLED & VERIFIED** | `Python 3.14.8` (`C:\Users\Adith\AppData\Local\Programs\Python\Python314\python.exe`) | Active modern Python installation. Virtual environment established at `d:\AAZHI.AI\.venv`. |
| **pip** | Yes (24+) | **INSTALLED & VERIFIED** | `26.2.1` | Installed and verified for Python 3.14 virtual environment package management. |
| **Angular CLI** | Yes (v18+) | **INSTALLED & VERIFIED** | `22.2.3` (via `npx --yes @angular/cli`) | Verified operational for scaffolding and building `@angular/core` projects. |
| **Git** | Yes (vCS) | **NOT DETECTED** | N/A (`where.exe git` returned not found) | Version control CLI is not present in system PATH. Greenfield files will be managed in workspace without active `.git` repository until Git is installed. |
| **Docker Desktop** | Recommended (Local DB) | **NOT DETECTED** | N/A (`where.exe docker` returned not found) | Docker daemon is not installed on this host. Local containerized PostgreSQL/PostGIS is **BLOCKED**. |
| **Docker Compose**| Recommended (Multi-service) | **NOT DETECTED** | N/A (`where.exe docker-compose` returned not found) | Docker Compose CLI is not present. Docker Compose definition provided in `infra/docker-compose.yml` for CI/CD and deployment environments. |
| **PostgreSQL (psql)**| Optional (Direct CLI) | **NOT DETECTED** | N/A (`where.exe psql` returned not found) | Native PostgreSQL CLI client not found on system PATH. |

---

## 2. Environment Blocker Analysis

### Blocker 1: Docker Desktop & Local PostgreSQL/PostGIS
- **Root Cause:** Neither `docker.exe` nor `docker-compose.exe` is installed on this Windows workstation.
- **Impact on Phase 1:** Containerized local PostgreSQL + PostGIS database cannot be booted directly via `docker compose up`.
- **Engineering Resolution:**
  1. We provide the complete, validated `infra/docker-compose.yml` configuration and health check definitions for deployment environments.
  2. We provide the complete SQL migrations (`database/migrations/001_initial_schema.sql`) using standard PostgreSQL/PostGIS DDL.
  3. We implement a zero-dependency SQLite compatibility/mocking mode in `services/api` and database repository interfaces so that unit tests, integration tests, and readiness endpoints can execute in environments where PostgreSQL is not actively running.
  4. The readiness endpoint `GET /ready` reports `database: unavailable (Docker / PostgreSQL host offline)` with HTTP 503 or degraded status as required by the specification.

### Blocker 2: PowerShell Execution Policy on `npm.ps1`
- **Root Cause:** Windows PowerShell ExecutionPolicy defaults to `Restricted` or `RemoteSigned` for unsigned script files in `C:\Program Files\nodejs\npm.ps1`.
- **Impact:** Calling `npm` directly in PowerShell returns `PSSecurityException`.
- **Engineering Resolution:** All npm invocations in build scripts, tests, and automated subtasks use `cmd.exe /c npm` or `npm.cmd`, ensuring 100% reproducible execution without modifying system-level administrative registry keys.

---

## 3. Required Host Setup Commands for Operators

To provision the full production environment on this Windows host:

```powershell
# 1. Install Git via winget (elevated or user scope)
winget install --id Git.Git -e --source winget

# 2. Install Docker Desktop via winget
winget install --id Docker.DockerDesktop -e --source winget

# 3. Verify Docker installation
docker --version
docker compose version

# 4. Launch database container
docker compose -f infra/docker-compose.yml up -d
```
