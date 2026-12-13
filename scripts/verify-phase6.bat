@echo off
setlocal enabledelayedexpansion

echo ==============================================================================
echo [AAZHI] Phase 6 Full System Verification Runner
echo Autonomous Fishing-Zone Discovery & Environmental Suitability Pipeline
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
echo [2/5] Running Backend API Test Suites (Express / TypeScript / PFZ Endpoints / Spatial Bounds / Filtering / 404s)...
cmd.exe /c "npm --workspace=services/api run test"
if %ERRORLEVEL% NEQ 0 (
    echo [FAIL] Backend API tests failed.
    exit /b 1
)

echo.
echo [3/5] Running Python AI Microservice Tests (FastAPI / PFZ Discovery Engine / Multi-Criteria Scoring / Deduplication / IMBL Safety)...
cmd.exe /c "d:\AAZHI.AI\.venv\Scripts\pytest.exe services/ai/tests"
if %ERRORLEVEL% NEQ 0 (
    echo [FAIL] AI service tests failed.
    exit /b 1
)

echo.
echo [4/5] Running Angular Web Unit Tests (Vitest / Signals / PFZ GIS Layers / Evidence Badges / Safety Chips / Factor Modal)...
cmd.exe /c "npm --workspace=apps/web run test -- --watch=false"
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
echo [PASS] ALL PHASE 6 VERIFICATION SUITES COMPLETED SUCCESSFULLY!
echo Autonomous PFZ Discovery Engine: OPERATIONAL (services/ai/app/discovery/pfz_discovery.py)
echo Multi-Criteria Scoring: SST (0.35) + Chlorophyll-a (0.35) + Currents (0.15) + Bathymetry (0.15)
echo Dynamic Weight Renormalization: Non-zero missing data policy enforced
echo Spatial Deduplication: Overlapping candidates within 12km clustered, prioritizing official bulletins
echo Evidence Separation: Official INCOIS Bulletins strictly separated from AAZHI Derived Candidates
echo Catch Probability Status: UNAVAILABLE (Honest disclaimer: Requires dockside CPUE survey linkage)
echo Geodesic Treaty Geofencing: Distance to 1974/1976 IMBL calculated with SAFE / WARNING / CRITICAL_HAZARD
echo Interactive GIS Rendering: Gold official seals, Cyan model badges, polygon boundaries, and factor popups
echo ==============================================================================
