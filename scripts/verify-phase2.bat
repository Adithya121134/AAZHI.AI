@echo off
echo ==============================================================================
echo AAZHI - Phase 2 Automated Verification Runner
echo Marine Command Interface, Leaflet GIS Shell, Bilingual UI, and Unit Tests
echo Smart India Hackathon 2026 (SIH26176)
echo ==============================================================================
echo.

echo [1/4] Running Angular 22 Vitest Unit Tests (29 tests across 5 test suites)...
cd apps\web
cmd /c npm test -- --watch=false
if %ERRORLEVEL% NEQ 0 (
    echo FAIL: Angular unit tests failed.
    exit /b %ERRORLEVEL%
)
cd ..\..
echo.

echo [2/4] Building Angular 22 Production Application Bundle...
cd apps\web
cmd /c npm run build
if %ERRORLEVEL% NEQ 0 (
    echo FAIL: Angular production build failed.
    exit /b %ERRORLEVEL%
)
cd ..\..
echo.

echo [3/4] Verifying Phase 1 Node.js API Gateway Contracts ^& Probes...
cd services\api
cmd /c npm test
if %ERRORLEVEL% NEQ 0 (
    echo FAIL: API tests failed.
    exit /b %ERRORLEVEL%
)
cd ..\..
echo.

echo [4/4] Verifying Python AI Service Health and Geofencing (PyTest)...
.\.venv\Scripts\python.exe -m pytest -v services/ai/tests
if %ERRORLEVEL% NEQ 0 (
    echo FAIL: AI tests failed.
    exit /b %ERRORLEVEL%
)
echo.

echo ==============================================================================
echo ALL PHASE 2 VERIFICATION CHECKS PASSED SUCCESSFULLY!
echo ==============================================================================
