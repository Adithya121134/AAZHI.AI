@echo off
setlocal enabledelayedexpansion

echo ==============================================================================
echo [AAZHI] Phase 10 Full System Verification Runner
echo Marine Risk Assessment MVP - Deterministic Safety Engine & Hazards Integration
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
echo [2/5] Running Backend API Test Suites (Express / TypeScript / Marine Risk Routes / Local Fallback / Audit)...
cmd.exe /c "npm --workspace=services/api test"
if %ERRORLEVEL% NEQ 0 (
    echo [FAIL] Backend API tests failed.
    exit /b 1
)

echo.
echo [3/5] Running Python AI Microservice Tests (FastAPI / MarineRiskEngine / WMO and IMD Thresholds / INSUFFICIENT_DATA Handling)...
cmd.exe /c "d:\AAZHI.AI\.venv\Scripts\pytest.exe services/ai/tests/test_risk_assessment.py"
if %ERRORLEVEL% NEQ 0 (
    echo [FAIL] AI risk assessment tests failed.
    exit /b 1
)

echo.
echo [4/5] Running Angular Web Unit Tests (Vitest / Signals / Marine Risk Card / Hazards Pane)...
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
echo [PASS] ALL PHASE 10 VERIFICATION SUITES COMPLETED SUCCESSFULLY!
echo Marine Risk Engine: OPERATIONAL (services/ai/app/risk/engine.py)
echo API Gateway Risk Endpoints: OPERATIONAL (services/api/src/routes/marine.routes.ts)
echo Web Marine Risk Card: OPERATIONAL (apps/web/src/app/features/intelligence-panel/)
echo Deterministic Rules: WMO and IMD Calibrated Thresholds
echo Missing/Stale Input Rule: Explicitly reports unavailable factors; never assumes safety
echo ==============================================================================
exit /b 0
