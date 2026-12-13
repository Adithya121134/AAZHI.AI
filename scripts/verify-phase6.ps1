# AAZHI Phase 6 Verification Script (PowerShell)
# Autonomous Fishing-Zone Discovery & Environmental Suitability Pipeline
# Problem Statement: SIH26176 - Space Technology

$ErrorActionPreference = "Stop"

Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host " [AAZHI] Phase 6 Full System Verification Runner (PowerShell)" -ForegroundColor Cyan
Write-Host " Autonomous Fishing-Zone Discovery & Environmental Suitability Pipeline" -ForegroundColor Cyan
Write-Host " Problem Statement: SIH26176 - Space Technology" -ForegroundColor Cyan
Write-Host "==============================================================================" -ForegroundColor Cyan

# 1. Contract Validation
Write-Host "`n[1/5] Validating JSON Schemas & OpenAPI Specification..." -ForegroundColor Yellow
& "d:\AAZHI.AI\.venv\Scripts\python.exe" "scripts/validate-contracts.py"
if ($LASTEXITCODE -ne 0) { throw "Schema validation failed." }

# 2. Node.js API Gateway Tests
Write-Host "`n[2/5] Running Backend API Test Suites..." -ForegroundColor Yellow
cmd.exe /c "npm --workspace=services/api run test"
if ($LASTEXITCODE -ne 0) { throw "Backend API test suite failed." }

# 3. Python AI Microservice Tests
Write-Host "`n[3/5] Running Python AI Microservice Tests..." -ForegroundColor Yellow
cmd.exe /c "d:\AAZHI.AI\.venv\Scripts\pytest.exe services/ai/tests"
if ($LASTEXITCODE -ne 0) { throw "Python AI microservice tests failed." }

# 4. Angular Web Unit Tests
Write-Host "`n[4/5] Running Angular Web Unit Tests..." -ForegroundColor Yellow
cmd.exe /c "npm --workspace=apps/web run test -- --watch=false"
if ($LASTEXITCODE -ne 0) { throw "Angular web tests failed." }

# 5. Angular Production Build
Write-Host "`n[5/5] Building Angular Production Bundle..." -ForegroundColor Yellow
cmd.exe /c "npm --workspace=apps/web run build"
if ($LASTEXITCODE -ne 0) { throw "Angular production build failed." }

Write-Host "`n==============================================================================" -ForegroundColor Green
Write-Host " [PASS] ALL PHASE 6 VERIFICATION SUITES COMPLETED SUCCESSFULLY!" -ForegroundColor Green
Write-Host " Autonomous PFZ Discovery Pipeline: OPERATIONAL" -ForegroundColor Green
Write-Host " Multi-Criteria Environmental Scoring: SST (0.35) + Chl-a (0.35) + Currents (0.15) + Bathymetry (0.15)" -ForegroundColor Green
Write-Host " Dynamic Weight Renormalization: Enforced for missing satellite data" -ForegroundColor Green
Write-Host " Evidence Separation: Official INCOIS Bulletins != AAZHI Derived Candidates" -ForegroundColor Green
Write-Host " Catch Probability Status: UNAVAILABLE (Honest scientific disclaimer)" -ForegroundColor Green
Write-Host " IMBL Treaty Boundary Classification: Geodesic distances accurately assigned" -ForegroundColor Green
Write-Host " GIS Map & Drawer Integration: Live rendering with localized Tamil/English" -ForegroundColor Green
Write-Host "==============================================================================" -ForegroundColor Green
