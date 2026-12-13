@echo off
setlocal enabledelayedexpansion

echo ==============================================================================
echo [AAZHI] Phase 7 Full System Verification Runner
echo Vessel Behaviour Intelligence & Spatial Kinematics Pipeline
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
echo [2/5] Running Backend API Test Suites (Express / TypeScript / Vessel Endpoints / Privacy Masking / RBAC / 400s)...
cmd.exe /c "npm --workspace=services/api run test"
if %ERRORLEVEL% NEQ 0 (
    echo [FAIL] Backend API tests failed.
    exit /b 1
)

echo.
echo [3/5] Running Python AI Microservice Tests (FastAPI / Vessel Behaviour Engine / Gap Splitting / Dwell / Density)...
cmd.exe /c "d:\AAZHI.AI\.venv\Scripts\pytest.exe services/ai/tests"
if %ERRORLEVEL% NEQ 0 (
    echo [FAIL] AI service tests failed.
    exit /b 1
)

echo.
echo [4/5] Running Angular Web Unit Tests (Vitest / Signals / Vessel GIS Layer / Filter Tabs / Evidence Modal)...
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
echo [PASS] ALL PHASE 7 VERIFICATION SUITES COMPLETED SUCCESSFULLY!
echo Vessel Behaviour Engine: OPERATIONAL (services/ai/app/vessels/behaviour_engine.py)
echo Kinematic Metrics: Speed, heading, distance, dwell time, gap splitting (>30m)
echo Privacy Protection: Deterministic SHA-256 masking on all public/unprivileged endpoints
echo Live AIS Feed Status: UNAVAILABLE (Honest disclosure: No hardware AIS receiver configured)
echo Telemetry Provenance: DEMO (Deterministic synthetic tracks for Palk Bay / Gulf of Mannar)
echo Scientific Disclaimer Enforced: Dwell time does NOT prove fish abundance or fishing
echo Access Control and Audit: Position ingestion restricted to ADMIN / AUTHORITY with audit log
echo Interactive GIS Rendering: Directional vessel arrows, track polylines, dwell clusters
echo ==============================================================================
exit /b 0
