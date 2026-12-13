# AAZHI Phase 12 Full System Verification Runner (PowerShell)
# Risk-Aware Route Optimization MVP - Multi-Criteria Navigational Clearance
# Problem Statement: SIH26176 - Space Technology

$ErrorActionPreference = "Stop"

Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host "[AAZHI] Phase 12 Full System Verification Runner" -ForegroundColor Cyan
Write-Host "Risk-Aware Route Optimization MVP - Multi-Criteria Navigational Clearance" -ForegroundColor Cyan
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
Write-Host "`n[2/5] Running Backend API Test Suites (Express / TypeScript / Route Planning / Fallback / Scoring)..." -ForegroundColor Yellow
& cmd.exe /c "npm --workspace=services/api test"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] Backend API tests failed." -ForegroundColor Red
    exit 1
}

# 3/5 Python AI Service
Write-Host "`n[3/5] Running Python AI Microservice Tests (FastAPI / Route Planning Engine / Corridors / Ranking)..." -ForegroundColor Yellow
& cmd.exe /c "d:\AAZHI.AI\.venv\Scripts\pytest.exe services/ai/tests/test_routing.py"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] AI route planning tests failed." -ForegroundColor Red
    exit 1
}

# 4/5 Angular Web Unit Tests
Write-Host "`n[4/5] Running Angular Web Unit Tests (Vitest / Signals / Route Planning Card / Disclosures)..." -ForegroundColor Yellow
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
Write-Host "[PASS] ALL PHASE 12 VERIFICATION SUITES COMPLETED SUCCESSFULLY!" -ForegroundColor Green
Write-Host "Route Planning Engine: OPERATIONAL (services/ai/app/routing/engine.py)" -ForegroundColor Green
Write-Host "API Gateway Route Endpoints: OPERATIONAL (services/api/src/routes/marine.routes.ts)" -ForegroundColor Green
Write-Host "Web Route Optimization Card: OPERATIONAL (apps/web/src/app/features/intelligence-panel/)" -ForegroundColor Green
Write-Host "Multi-Criteria Scoring: Distance (0.35), Marine Hazards (0.35), IMBL Clearance (0.30)" -ForegroundColor Green
Write-Host "Safety Integrity: Distinguishes LOWER_RISK from SAFE; never treats missing data as zero risk" -ForegroundColor Green
Write-Host "==============================================================================" -ForegroundColor Green
