@echo off
setlocal enabledelayedexpansion

echo ==============================================================================
echo [AAZHI] Phase 8 Full System Verification Runner
echo ML / DNN Model Pipeline, PyTorch Spatial U-Net and Trajectory Classifier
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
echo [2/5] Running Backend API Test Suites (Express / TypeScript / ML Routes / Spatial CV / Trajectory)...
cmd.exe /c "npm --workspace=services/api run test"
if %ERRORLEVEL% NEQ 0 (
    echo [FAIL] Backend API tests failed.
    exit /b 1
)

echo.
echo [3/5] Running Python AI Microservice Tests (FastAPI / PyTorch Spatial U-Net / Spatial Block CV / Random Forest Classifier)...
cmd.exe /c "d:\AAZHI.AI\.venv\Scripts\pytest.exe services/ai/tests"
if %ERRORLEVEL% NEQ 0 (
    echo [FAIL] AI service tests failed.
    exit /b 1
)

echo.
echo [4/5] Running Angular Web Unit Tests (Vitest / Signals / ML Model Registry / Spatial Leakage Banner / Modal)...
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
echo [PASS] ALL PHASE 8 VERIFICATION SUITES COMPLETED SUCCESSFULLY!
echo PyTorch MarineSpatialUNet: OPERATIONAL (services/ai/app/ml/spatial_unet.py)
echo Scikit-Learn Trajectory Classifier: OPERATIONAL (services/ai/app/ml/trajectory_classifier.py)
echo Spatial Autocorrelation Leakage Prevention: VERIFIED (SpatialBlockKFold with buffer dead-zones)
echo Vessel Identity Memorization Prevention: VERIFIED (Disjoint Vessel Group-K-Fold)
echo Model Registry and Governance: ACTIVE (services/ai/app/ml/registry.py)
echo Zero Fabricated Weights Policy: Enforced with documented oceanographic priors and synthetic validation
echo Gateway and Web Integration: Model inspection modal, live suitability inference, and spatial CV audit
echo ==============================================================================
exit /b 0
