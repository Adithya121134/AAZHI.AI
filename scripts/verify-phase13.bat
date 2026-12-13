@echo off
setlocal enabledelayedexpansion

echo ==============================================================================
echo [AAZHI] Phase 13 Full System Verification Runner
echo Emergency & Distress Management MVP - Lifecycle, RBAC, Mapped & Unknown Locations
echo Problem Statement: SIH26176 - Space Technology
echo ==============================================================================

echo.
echo [1/5] Validating JSON Schemas and OpenAPI Contracts...
d:\AAZHI.AI\.venv\Scripts\python.exe scripts/validate-contracts.py
if %ERRORLEVEL% NEQ 0 (
    echo [FAIL] Contracts validation failed.
    exit /b 1
)

echo.
echo [2/5] Running Backend API Test Suites (Express / TypeScript / Distress Incidents / Transitions / Privacy)...
cmd.exe /c "npm --workspace=services/api test"
if %ERRORLEVEL% NEQ 0 (
    echo [FAIL] Backend API tests failed.
    exit /b 1
)

echo.
echo [3/5] Running Python AI Microservice Tests (FastAPI / Route Planning Engine / Geofence Engine)...
cmd.exe /c "d:\AAZHI.AI\.venv\Scripts\pytest.exe services/ai/tests/test_routing.py services/ai/tests/test_geofence.py"
if %ERRORLEVEL% NEQ 0 (
    echo [FAIL] AI tests failed.
    exit /b 1
)

echo.
echo [4/5] Running Angular Web Unit Tests (Vitest / Signals / Distress Command Card / SOS Modal / Leaflet Markers)...
cmd.exe /c "npm --workspace=apps/web test -- --watch=false"
if %ERRORLEVEL% NEQ 0 (
    echo [FAIL] Angular unit tests failed.
    exit /b 1
)

echo.
echo [5/5] Building Angular Production Bundle...
cmd.exe /c "npm --workspace=apps/web run build"
if %ERRORLEVEL% NEQ 0 (
    echo [FAIL] Angular production build failed.
    exit /b 1
)

echo.
echo ==============================================================================
echo [PASS] ALL PHASE 13 VERIFICATION SUITES COMPLETED SUCCESSFULLY!
echo Emergency Distress Registry: OPERATIONAL (services/api/src/repositories/emergency.repository.ts)
echo API Gateway Distress Endpoints: OPERATIONAL (services/api/src/routes/emergency.routes.ts)
echo Web Distress Command Card and SOS Modal: OPERATIONAL (apps/web/src/app/features/intelligence-panel/)
echo GIS Map Distress Markers: OPERATIONAL (apps/web/src/app/features/marine-map/)
echo Dispatch Reliability: NOT_CONFIGURED explicitly declared; zero fabricated transmissions
echo ==============================================================================
exit /b 0
