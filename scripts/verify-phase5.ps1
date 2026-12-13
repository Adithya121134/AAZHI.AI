# ==============================================================================
# [AAZHI] Phase 5 Full System Verification Runner (PowerShell)
# Interactive Marine GIS, Spatial Queries, Scientific Layers & Map Performance
# Problem Statement: SIH26176 - Space Technology
# ==============================================================================

$ErrorActionPreference = "Stop"

Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host "[AAZHI] Phase 5 Full System Verification Runner" -ForegroundColor Cyan
Write-Host "Interactive Marine GIS, Spatial Queries, Scientific Layers & Map Performance" -ForegroundColor Cyan
Write-Host "==============================================================================" -ForegroundColor Cyan

# 1. Validate JSON Schemas
Write-Host "`n[1/5] Validating JSON Schemas & OpenAPI Specification (14 schemas)..." -ForegroundColor Yellow
& "d:\AAZHI.AI\.venv\Scripts\python.exe" "scripts/validate-contracts.py"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] JSON Schemas validation failed." -ForegroundColor Red
    exit 1
}

# 2. Run Backend API Tests
Write-Host "`n[2/5] Running Backend API Test Suites (Express / TypeScript / Spatial Bounds / Time Ranges / Auth / RBAC / Audit)..." -ForegroundColor Yellow
& cmd.exe /c "npm --workspace=services/api run test"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] Backend API tests failed." -ForegroundColor Red
    exit 1
}

# 3. Run Python AI Tests
Write-Host "`n[3/5] Running Python AI Microservice Tests (FastAPI / Spatial Filter / Adapters / Health / System)..." -ForegroundColor Yellow
& "d:\AAZHI.AI\.venv\Scripts\pytest.exe" "services/ai/tests"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] Python AI tests failed." -ForegroundColor Red
    exit 1
}

# 4. Run Angular Unit Tests
Write-Host "`n[4/5] Running Angular Web Unit Tests (Vitest / Signals / LayerManager / Geodesic IMBL / Marine Map)..." -ForegroundColor Yellow
& cmd.exe /c "npm --workspace=apps/web run test -- --watch=false"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] Angular unit tests failed." -ForegroundColor Red
    exit 1
}

# 5. Build Angular Production Bundle
Write-Host "`n[5/5] Building Angular Production Bundle..." -ForegroundColor Yellow
& cmd.exe /c "npm --workspace=apps/web run build"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] Angular production build failed." -ForegroundColor Red
    exit 1
}

Write-Host "`n==============================================================================" -ForegroundColor Green
Write-Host "[PASS] ALL PHASE 5 VERIFICATION SUITES COMPLETED SUCCESSFULLY!" -ForegroundColor Green
Write-Host "Interactive Marine GIS Canvas: ACTIVE (Leaflet + Esri Maritime Dark Canvas)" -ForegroundColor Green
Write-Host "Central Layer Manager: 10 Operational Layers Registered & Validated" -ForegroundColor Green
Write-Host "Dedicated Currents Vector Layer: Directional SVG Arrows (Speed & Direction)" -ForegroundColor Green
Write-Host "Dynamic Geodesic IMBL Safety HUD: Haversine Clearance & Treaty Turning Points" -ForegroundColor Green
Write-Host "Viewport-Bounded Observation Queries: Debounced (350ms) with switchMap cancellation" -ForegroundColor Green
Write-Host "Safe Popup Rendering: XSS Sanitation Enabled across all dynamic attributes" -ForegroundColor Green
Write-Host "PostGIS Integration: Verified Host DB; Spatial SQL marked BLOCKED (External Dependency: PostGIS not installed in PostgreSQL 18 on Windows host)" -ForegroundColor Green
Write-Host "==============================================================================" -ForegroundColor Green
