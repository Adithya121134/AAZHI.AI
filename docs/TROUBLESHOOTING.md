# Known Setup Problems & Troubleshooting Guide — AAZHI (ஆழி)

This document addresses common development environment errors, configuration conflicts, and operational resolutions.

---

## 1. PowerShell Script Execution Policy Error (`npm.ps1 cannot be loaded`)

### Problem
Running `npm` directly in a Windows PowerShell terminal results in:
```text
npm : File C:\Program Files\nodejs\npm.ps1 cannot be loaded because running scripts is disabled on this system.
PSSecurityException: UnauthorizedAccess
```

### Cause
Windows PowerShell default execution policy restricts execution of unsigned local script wrappers (`.ps1`).

### Solution
Use `cmd.exe /c npm` or call the command executable `npm.cmd`:
```powershell
# Instead of: npm install
cmd.exe /c npm install

# Or use npm.cmd directly:
npm.cmd install
```
All scripts in `package.json` and verification scripts in `scripts/` are configured to invoke `cmd.exe /c` automatically.

---

## 2. Docker Desktop Unavailable / PostgreSQL Port Offline

### Problem
When starting the services without Docker Desktop installed:
- `docker compose` returns `ObjectNotFound: docker`.
- The Node.js API Gateway reports `GET /ready` as `503 Service Unavailable`.

### Cause
Docker daemon is not present on the host system to launch `infra/docker-compose.yml`.

### Solution
Enable offline standalone development mode in your `.env` file:
```env
ALLOW_OFFLINE_DEV=true
```
When `ALLOW_OFFLINE_DEV=true` is set:
- The Node.js API Gateway enables memory-backed fallback stores.
- The Python AI microservice loads local GeoJSON fixtures (`database/seeds/`).
- The readiness probe returns HTTP 200 indicating local development operation.

---

## 3. Python ModuleNotFoundError (`No module named 'services'`)

### Problem
Running `pytest` without module path context causes:
```text
ModuleNotFoundError: No module named 'services'
```

### Cause
Python does not automatically include the parent workspace root when pytest is executed from subdirectories.

### Solution
1. Execute pytest via Python module runner from workspace root:
   ```powershell
   .\.venv\Scripts\python.exe -m pytest -v services/ai/tests
   ```
2. The provided test configuration `services/ai/tests/conftest.py` automatically injects the repository root into `sys.path`.

---

## 4. Port Conflicts (Ports 4200, 5000, 8000, 5432)

### Problem
A service fails to start with `EADDRINUSE: address already in use :::5000`.

### Resolution
Identify the PID holding the port and terminate it, or change the port in `.env`:
```powershell
# Find process on port 5000
netstat -ano | findstr :5000

# Terminate process by PID
taskkill /PID <PID> /F
```
Alternative port configuration in `.env`:
```env
API_PORT=5001
AI_SERVICE_PORT=8001
```
