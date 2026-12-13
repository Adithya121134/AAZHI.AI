# AAZHI Phase 8 Full System Verification Script (PowerShell)
# Problem Statement: SIH26176 - Space Technology

$ErrorActionPreference = "Stop"

Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host "[AAZHI] Phase 8 Full System Verification Runner" -ForegroundColor Cyan
Write-Host "ML / DNN Model Pipeline, PyTorch Spatial U-Net and Trajectory Classifier" -ForegroundColor Cyan
Write-Host "==============================================================================" -ForegroundColor Cyan

# 1. JSON Schemas & Contracts
Write-Host "`n[1/5] Validating JSON Schemas and OpenAPI Contracts..." -ForegroundColor Yellow
cmd.exe /c "d:\AAZHI.AI\.venv\Scripts\python.exe scripts/validate-contracts.py"
if ($LASTEXITCODE -ne 0) { throw "Contracts validation failed." }

# 2. Backend API Test Suites
Write-Host "`n[2/5] Running Backend API Test Suites (Express / TypeScript / ML Routes / Spatial CV)..." -ForegroundColor Yellow
cmd.exe /c "npm --workspace=services/api run test"
if ($LASTEXITCODE -ne 0) { throw "Backend API tests failed." }

# 3. Python AI Service Tests
Write-Host "`n[3/5] Running Python AI Microservice Tests (FastAPI / PyTorch Spatial U-Net / Trajectory Classifier)..." -ForegroundColor Yellow
cmd.exe /c "d:\AAZHI.AI\.venv\Scripts\pytest.exe services/ai/tests"
if ($LASTEXITCODE -ne 0) { throw "AI service tests failed." }

# 4. Angular Web Unit Tests
Write-Host "`n[4/5] Running Angular Web Unit Tests (Vitest / Signals / ML Model Registry / Modal)..." -ForegroundColor Yellow
cmd.exe /c "npm --workspace=apps/web run test -- --watch=false"
if ($LASTEXITCODE -ne 0) { throw "Angular unit tests failed." }

# 5. Production Build
Write-Host "`n[5/5] Building Angular Production Bundle..." -ForegroundColor Yellow
cmd.exe /c "npm --workspace=apps/web run build"
if ($LASTEXITCODE -ne 0) { throw "Angular production build failed." }

Write-Host "`n==============================================================================" -ForegroundColor Green
Write-Host "[PASS] ALL PHASE 8 VERIFICATION SUITES COMPLETED SUCCESSFULLY!" -ForegroundColor Green
Write-Host "PyTorch MarineSpatialUNet: OPERATIONAL" -ForegroundColor Green
Write-Host "Scikit-Learn Trajectory Classifier: OPERATIONAL" -ForegroundColor Green
Write-Host "Spatial Autocorrelation Leakage Prevention: VERIFIED" -ForegroundColor Green
Write-Host "Vessel Identity Memorization Prevention: VERIFIED" -ForegroundColor Green
Write-Host "Model Registry and Governance: ACTIVE" -ForegroundColor Green
Write-Host "==============================================================================" -ForegroundColor Green
