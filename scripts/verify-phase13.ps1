# AAZHI Phase 13 Full System Verification Runner (PowerShell)
# Emergency & Distress Management MVP - Lifecycle, RBAC, Mapped & Unknown Locations
# Problem Statement: SIH26176 - Space Technology

$ErrorActionPreference = "Stop"

Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host "[AAZHI] Phase 13 Full System Verification Runner" -ForegroundColor Cyan
Write-Host "Emergency & Distress Management MVP - Lifecycle, RBAC, Mapped & Unknown Locations" -ForegroundColor Cyan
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
Write-Host "`n[2/5] Running Backend API Test Suites (Express / TypeScript / Distress Incidents / Transitions / Privacy)..." -ForegroundColor Yellow
& cmd.exe /c "npm --workspace=services/api test"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] Backend API tests failed." -ForegroundColor Red
    exit 1
}

# 3/5 Python AI Service
Write-Host "`n[3/5] Running Python AI Microservice Tests (FastAPI / Route Planning Engine / Geofence Engine)..." -ForegroundColor Yellow
& cmd.exe /c "d:\AAZHI.AI\.venv\Scripts\pytest.exe services/ai/tests/test_routing.py services/ai/tests/test_geofence.py"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] AI tests failed." -ForegroundColor Red
    exit 1
}

# 4/5 Angular Web Unit Tests
Write-Host "`n[4/5] Running Angular Web Unit Tests (Vitest / Signals / Distress Command Card / SOS Modal / Leaflet Markers)..." -ForegroundColor Yellow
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
Write-Host "[PASS] ALL PHASE 13 VERIFICATION SUITES COMPLETED SUCCESSFULLY!" -ForegroundColor Green
Write-Host "Emergency Distress Registry: OPERATIONAL (services/api/src/repositories/emergency.repository.ts)" -ForegroundColor Green
Write-Host "API Gateway Distress Endpoints: OPERATIONAL (services/api/src/routes/emergency.routes.ts)" -ForegroundColor Green
Write-Host "Web Distress Command Card & SOS Modal: OPERATIONAL (apps/web/src/app/features/intelligence-panel/)" -ForegroundColor Green
Write-Host "GIS Map Distress Markers: OPERATIONAL (apps/web/src/app/features/marine-map/)" -ForegroundColor Green
Write-Host "Dispatch Reliability: NOT_CONFIGURED explicitly declared; zero fabricated transmissions" -ForegroundColor Green
Write-Host "==============================================================================" -ForegroundColor Green
