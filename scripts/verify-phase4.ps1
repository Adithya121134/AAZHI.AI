# AAZHI Phase 4 Automated Verification Runner (PowerShell)
# Problem Statement: SIH26176 - Space Technology
$ErrorActionPreference = "Stop"

Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host "[AAZHI] Phase 4 Full System Verification Runner" -ForegroundColor Cyan
Write-Host "Marine Data Integration, Provider Adapters & Data Provenance" -ForegroundColor Cyan
Write-Host "==============================================================================" -ForegroundColor Cyan

Write-Host "`n[1/5] Validating JSON Schemas and OpenAPI Specification (14 schemas)..." -ForegroundColor Yellow
& "d:\AAZHI.AI\.venv\Scripts\python.exe" scripts/validate-contracts.py
if ($LASTEXITCODE -ne 0) { throw "Contracts validation failed." }

Write-Host "`n[2/5] Running Backend API Test Suites (Express / TypeScript / Marine Routes / Auth / RBAC / Audit / DB)..." -ForegroundColor Yellow
cmd.exe /c "npm --workspace=services/api run test"
if ($LASTEXITCODE -ne 0) { throw "Backend API tests failed." }

Write-Host "`n[3/5] Running Python AI Microservice Tests (FastAPI / Open-Meteo / INCOIS / MOSDAC / Copernicus / Health / System)..." -ForegroundColor Yellow
cmd.exe /c "d:\AAZHI.AI\.venv\Scripts\pytest.exe services/ai/tests"
if ($LASTEXITCODE -ne 0) { throw "AI service adapter tests failed." }

Write-Host "`n[4/5] Running Angular Web Unit Tests (Vitest / Signals / Marine Map / Conditions / Auth / RBAC)..." -ForegroundColor Yellow
cmd.exe /c "npm --workspace=apps/web run test -- --watch=false"
if ($LASTEXITCODE -ne 0) { throw "Angular unit tests failed." }

Write-Host "`n[5/5] Building Angular Production Bundle..." -ForegroundColor Yellow
cmd.exe /c "npm --workspace=apps/web run build"
if ($LASTEXITCODE -ne 0) { throw "Angular production build failed." }

Write-Host "`n==============================================================================" -ForegroundColor Green
Write-Host "[PASS] ALL PHASE 4 VERIFICATION SUITES COMPLETED SUCCESSFULLY!" -ForegroundColor Green
Write-Host "Verified Live External Provider: Open-Meteo Marine (ECMWF WAM & Copernicus)" -ForegroundColor Green
Write-Host "Verified Cached External Provider: INCOIS PFZ Convergence (Advisory Archive)" -ForegroundColor Green
Write-Host "Verified Credential-Blocked: MOSDAC (SAC User Token Required) & Copernicus Marine" -ForegroundColor Green
Write-Host "Database Ingestion Idempotency & Provenance Tracking: ACTIVE" -ForegroundColor Green
Write-Host "==============================================================================" -ForegroundColor Green
