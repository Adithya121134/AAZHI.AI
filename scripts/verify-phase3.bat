@echo off
setlocal enabledelayedexpansion

echo ==============================================================================
echo [AAZHI] Phase 3 Full System Verification Runner
echo Problem Statement: SIH26176 - Space Technology
echo ==============================================================================

echo.
echo [1/5] Validating JSON Schemas and OpenAPI Specification...
d:\AAZHI.AI\.venv\Scripts\python.exe scripts/validate-contracts.py
if %ERRORLEVEL% NEQ 0 (
    echo [FAIL] Contracts validation failed.
    exit /b 1
)

echo.
echo [2/5] Running Backend API Test Suites (Express / TypeScript / Auth / RBAC / Audit / DB)...
cmd.exe /c "npm --workspace=services/api run test"
if %ERRORLEVEL% NEQ 0 (
    echo [FAIL] Backend API tests failed.
    exit /b 1
)

echo.
echo [3/5] Running Python AI Microservice Test Suites (FastAPI / Health / System)...
cmd.exe /c "d:\AAZHI.AI\.venv\Scripts\pytest.exe services/ai"
if %ERRORLEVEL% NEQ 0 (
    echo [FAIL] AI service tests failed.
    exit /b 1
)

echo.
echo [4/5] Running Angular Web Unit Tests (Vitest / Signals / Auth / RBAC Guards)...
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
echo [PASS] ALL PHASE 3 VERIFICATION SUITES COMPLETED SUCCESSFULLY!
echo ==============================================================================
