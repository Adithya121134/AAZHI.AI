Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host "[AAZHI] Phase 3 Full System Verification Runner (PowerShell)" -ForegroundColor Cyan
Write-Host "Problem Statement: SIH26176 | Space Technology" -ForegroundColor Cyan
Write-Host "==============================================================================" -ForegroundColor Cyan

$root = "D:\AAZHI.AI"

Write-Host "`n[1/5] Validating JSON Schemas and OpenAPI Specification..." -ForegroundColor Yellow
& "$root\.venv\Scripts\python.exe" "$root\scripts\validate-contracts.py"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] Contracts validation failed." -ForegroundColor Red
    exit 1
}

Write-Host "`n[2/5] Running Backend API Test Suites..." -ForegroundColor Yellow
cmd.exe /c "npm --workspace=services/api run test"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] Backend API tests failed." -ForegroundColor Red
    exit 1
}

Write-Host "`n[3/5] Running Python AI Microservice Test Suites..." -ForegroundColor Yellow
& "$root\.venv\Scripts\pytest.exe" "$root\services\ai"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] AI service tests failed." -ForegroundColor Red
    exit 1
}

Write-Host "`n[4/5] Running Angular Web Unit Tests..." -ForegroundColor Yellow
cmd.exe /c "npm --workspace=apps/web run test -- --watch=false"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] Angular unit tests failed." -ForegroundColor Red
    exit 1
}

Write-Host "`n[5/5] Building Angular Production Bundle..." -ForegroundColor Yellow
cmd.exe /c "npm --workspace=apps/web run build"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] Angular production build failed." -ForegroundColor Red
    exit 1
}

Write-Host "`n==============================================================================" -ForegroundColor Green
Write-Host "[PASS] ALL PHASE 3 VERIFICATION SUITES COMPLETED SUCCESSFULLY!" -ForegroundColor Green
Write-Host "==============================================================================" -ForegroundColor Green
