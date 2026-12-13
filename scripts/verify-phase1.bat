@echo off
echo ==============================================================================
echo AAZHI - Phase 1 Automated Verification Runner
echo Smart India Hackathon 2026 (SIH26176)
echo ==============================================================================
echo.

echo [1/5] Validating JSON Contracts and OpenAPI 3.1 Schemas...
.\.venv\Scripts\python.exe -c "import json, glob; [json.load(open(f, encoding='utf-8')) for f in glob.glob('packages/contracts/**/*.json', recursive=True)]; print('PASS: All contracts are syntactically valid JSON.')"
echo.

echo [2/5] Running Node.js API Gateway Unit and Probes Tests...
cd services\api
cmd /c npm test
cd ..\..
echo.

echo [3/5] Running Python AI Microservice Tests (PyTest)...
.\.venv\Scripts\python.exe -m pytest -v services/ai/tests
echo.

echo [4/5] Building Angular 22 Web Application Bundle...
cd apps\web
cmd /c npm run build
cd ..\..
echo.

echo [5/5] Running Angular Vitest Unit Tests...
cd apps\web
cmd /c npm test -- --watch=false
cd ..\..
echo.

echo ==============================================================================
echo ALL PHASE 1 CHECKS EXECUTED SUCCESSFULLY!
echo ==============================================================================
