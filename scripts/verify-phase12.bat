@echo off
setlocal enabledelayedexpansion

echo ==============================================================================
echo [AAZHI] Phase 12 Full System Verification Runner
echo Risk-Aware Route Optimization MVP - Multi-Criteria Navigational Clearance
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
echo [2/5] Running Backend API Test Suites (Express / TypeScript / Route Planning / Fallback / Scoring)...
cmd.exe /c "npm --workspace=services/api test"
if %ERRORLEVEL% NEQ 0 (
    echo [FAIL] Backend API tests failed.
    exit /b 1
)

echo.
echo [3/5] Running Python AI Microservice Tests (FastAPI / Route Planning Engine / Corridors / Ranking)...
cmd.exe /c "d:\AAZHI.AI\.venv\Scripts\pytest.exe services/ai/tests/test_routing.py"
if %ERRORLEVEL% NEQ 0 (
    echo [FAIL] AI route planning tests failed.
    exit /b 1
)

echo.
echo [4/5] Running Angular Web Unit Tests (Vitest / Signals / Route Planning Card / Disclosures)...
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
echo [PASS] ALL PHASE 12 VERIFICATION SUITES COMPLETED SUCCESSFULLY!
echo Route Planning Engine: OPERATIONAL (services/ai/app/routing/engine.py)
echo API Gateway Route Endpoints: OPERATIONAL (services/api/src/routes/marine.routes.ts)
echo Web Route Optimization Card: OPERATIONAL (apps/web/src/app/features/intelligence-panel/)
echo Multi-Criteria Scoring: Distance (0.35), Marine Hazards (0.35), IMBL Clearance (0.30)
echo Safety Integrity: Distinguishes LOWER_RISK from SAFE; never treats missing data as zero risk
echo ==============================================================================
exit /b 0
