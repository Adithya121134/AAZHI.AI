# AAZHI - Phase 2 Automated Verification Runner (PowerShell)
# Marine Command Interface, Leaflet GIS Shell, Bilingual UI, and Unit Tests
# Smart India Hackathon 2026 (SIH26176)

$ErrorActionPreference = "Stop"

Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host "AAZHI - Phase 2 Automated Verification Runner" -ForegroundColor Cyan
Write-Host "Smart India Hackathon 2026 (SIH26176)" -ForegroundColor Cyan
Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host ""

Write-Host "[1/4] Running Angular 22 Vitest Unit Tests (29 tests across 5 test suites)..." -ForegroundColor Yellow
cmd.exe /c "npm --workspace=apps/web test -- --watch=false"
if ($LASTEXITCODE -ne 0) { throw "Angular unit tests failed with code $LASTEXITCODE" }
Write-Host ""

Write-Host "[2/4] Building Angular 22 Production Application Bundle..." -ForegroundColor Yellow
cmd.exe /c "npm --workspace=apps/web run build"
if ($LASTEXITCODE -ne 0) { throw "Angular production build failed with code $LASTEXITCODE" }
Write-Host ""

Write-Host "[3/4] Verifying Phase 1 Node.js API Gateway Contracts & Probes..." -ForegroundColor Yellow
cmd.exe /c "npm --workspace=services/api test"
if ($LASTEXITCODE -ne 0) { throw "API tests failed with code $LASTEXITCODE" }
Write-Host ""

Write-Host "[4/4] Verifying Python AI Service Health and Geofencing (PyTest)..." -ForegroundColor Yellow
& ".\.venv\Scripts\python.exe" -m pytest -v services/ai/tests
if ($LASTEXITCODE -ne 0) { throw "AI service tests failed with code $LASTEXITCODE" }
Write-Host ""

Write-Host "==============================================================================" -ForegroundColor Green
Write-Host "ALL PHASE 2 VERIFICATION CHECKS PASSED SUCCESSFULLY!" -ForegroundColor Green
Write-Host "==============================================================================" -ForegroundColor Green
