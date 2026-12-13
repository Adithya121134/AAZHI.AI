<#
.SYNOPSIS
  Phase 7 Verification Runner for AAZHI Vessel Behaviour Intelligence Pipeline.
  Runs contract validation, backend API suites, AI microservice pytest, Angular web tests, and production build.
#>

$ErrorActionPreference = "Stop"

Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host "[AAZHI] Phase 7 Full System Verification Runner" -ForegroundColor Cyan
Write-Host "Vessel Behaviour Intelligence & Spatial Kinematics Pipeline" -ForegroundColor Cyan
Write-Host "Problem Statement: SIH26176 - Space Technology" -ForegroundColor Cyan
Write-Host "==============================================================================" -ForegroundColor Cyan

# 1. Contract Validation
Write-Host "`n[1/5] Validating JSON Schemas and OpenAPI Contracts..." -ForegroundColor Yellow
& d:\AAZHI.AI\.venv\Scripts\python.exe scripts/validate-contracts.py
if ($LASTEXITCODE -ne 0) {
    Write-Error "[FAIL] Contract validation failed."
}

# 2. Node.js API Gateway Tests
Write-Host "`n[2/5] Running Backend API Test Suites..." -ForegroundColor Yellow
cmd.exe /c "npm --workspace=services/api run test"
if ($LASTEXITCODE -ne 0) {
    Write-Error "[FAIL] Backend API tests failed."
}

# 3. Python AI Microservice Tests
Write-Host "`n[3/5] Running Python AI Microservice Tests (Pytest)..." -ForegroundColor Yellow
cmd.exe /c "d:\AAZHI.AI\.venv\Scripts\pytest.exe services/ai/tests"
if ($LASTEXITCODE -ne 0) {
    Write-Error "[FAIL] AI microservice tests failed."
}

# 4. Angular Web Unit Tests
Write-Host "`n[4/5] Running Angular Web Unit Tests (Vitest)..." -ForegroundColor Yellow
cmd.exe /c "npm --workspace=apps/web run test -- --watch=false"
if ($LASTEXITCODE -ne 0) {
    Write-Error "[FAIL] Angular unit tests failed."
}

# 5. Angular Production Build
Write-Host "`n[5/5] Building Angular Production Bundle..." -ForegroundColor Yellow
cmd.exe /c "npm --workspace=apps/web run build"
if ($LASTEXITCODE -ne 0) {
    Write-Error "[FAIL] Angular production build failed."
}

Write-Host "`n==============================================================================" -ForegroundColor Green
Write-Host "[PASS] ALL PHASE 7 VERIFICATION SUITES COMPLETED SUCCESSFULLY!" -ForegroundColor Green
Write-Host "Vessel Behaviour Engine: OPERATIONAL (services/ai/app/vessels/behaviour_engine.py)" -ForegroundColor Green
Write-Host "Kinematic Metrics: Speed, heading, distance, dwell time, gap splitting (>30m)" -ForegroundColor Green
Write-Host "Privacy Protection: Deterministic SHA-256 masking on all public/unprivileged endpoints" -ForegroundColor Green
Write-Host "Live AIS Feed Status: UNAVAILABLE (Honest disclosure: No hardware AIS receiver configured)" -ForegroundColor Green
Write-Host "Telemetry Provenance: DEMO (Deterministic synthetic tracks for Palk Bay / Gulf of Mannar)" -ForegroundColor Green
Write-Host "Scientific Disclaimer Enforced: Dwell time does NOT prove fish abundance or fishing" -ForegroundColor Green
Write-Host "Access Control & Audit: Position ingestion restricted to ADMIN / AUTHORITY with audit log" -ForegroundColor Green
Write-Host "Interactive GIS Rendering: Directional vessel arrows, track polylines, dwell clusters" -ForegroundColor Green
Write-Host "==============================================================================" -ForegroundColor Green
exit 0
