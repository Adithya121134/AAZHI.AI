# AAZHI Phase 11 Full System Verification Runner (PowerShell)
# Maritime Boundary & Geofencing MVP - Authoritative UNCLOS Delimitation
# Problem Statement: SIH26176 - Space Technology

$ErrorActionPreference = "Stop"

Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host "[AAZHI] Phase 11 Full System Verification Runner" -ForegroundColor Cyan
Write-Host "Maritime Boundary & Geofencing MVP - Authoritative UNCLOS Delimitation" -ForegroundColor Cyan
Write-Host "Problem Statement: SIH26176 - Space Technology" -ForegroundColor Cyan
Write-Host "==============================================================================" -ForegroundColor Cyan

# 1/5 Contracts
Write-Host "`n[1/5] Validating JSON Schemas and OpenAPI Contracts..." -ForegroundColor Yellow
& "d:\AAZHI.AI\.venv\Scripts\python.exe" "scripts/validate-contracts.py"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] Contracts validation failed." -ForegroundColor Red
    exit 1
}

# 2/5 Backend API
Write-Host "`n[2/5] Running Backend API Test Suites (Express / TypeScript / Geofence Routes / Local Fallback / Audit)..." -ForegroundColor Yellow
& cmd.exe /c "npm --workspace=services/api test"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] Backend API tests failed." -ForegroundColor Red
    exit 1
}

# 3/5 Python AI Service
Write-Host "`n[3/5] Running Python AI Microservice Tests (FastAPI / Geofence Engine / Haversine Distance / Point-in-Polygon)..." -ForegroundColor Yellow
& cmd.exe /c "d:\AAZHI.AI\.venv\Scripts\pytest.exe services/ai/tests/test_geofence.py"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] AI geofence tests failed." -ForegroundColor Red
    exit 1
}

# 4/5 Angular Web Unit Tests
Write-Host "`n[4/5] Running Angular Web Unit Tests (Vitest / Signals / IMBL Clearance Card / Hazards Pane)..." -ForegroundColor Yellow
& cmd.exe /c "npm --workspace=apps/web test -- --watch=false"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] Angular unit tests failed." -ForegroundColor Red
    exit 1
}

# 5/5 Production Build
Write-Host "`n[5/5] Building Angular Production Bundle..." -ForegroundColor Yellow
& cmd.exe /c "npm --workspace=apps/web run build"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] Angular production build failed." -ForegroundColor Red
    exit 1
}

Write-Host "`n==============================================================================" -ForegroundColor Green
Write-Host "[PASS] ALL PHASE 11 VERIFICATION SUITES COMPLETED SUCCESSFULLY!" -ForegroundColor Green
Write-Host "Maritime Geofence Engine: OPERATIONAL (services/ai/app/geospatial/geofence.py)" -ForegroundColor Green
Write-Host "API Gateway Geofence Endpoints: OPERATIONAL (services/api/src/routes/marine.routes.ts)" -ForegroundColor Green
Write-Host "Web Boundary Proximity Card: OPERATIONAL (apps/web/src/app/features/intelligence-panel/)" -ForegroundColor Green
Write-Host "Boundary Delimitation: 1974 & 1976 UNCLOS Bilateral Agreements (India-Sri Lanka)" -ForegroundColor Green
Write-Host "Proximity Rule: Distinguishes operational warnings from formal legal determinations" -ForegroundColor Green
Write-Host "==============================================================================" -ForegroundColor Green
exit 0
