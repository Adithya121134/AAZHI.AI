Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host "AAZHI (ஆழி) — Phase 1 Automated Verification Runner" -ForegroundColor Cyan
Write-Host "Smart India Hackathon 2026 (SIH26176)" -ForegroundColor Cyan
Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host ""

$failures = 0

# 1. JSON & OpenAPI Contracts Validation
Write-Host "[1/5] Validating JSON Contracts and OpenAPI 3.1 Schemas..." -ForegroundColor Yellow
$pyOutput = & ".\.venv\Scripts\python.exe" -c "import json, glob; [json.load(open(f, encoding='utf-8')) for f in glob.glob('packages/contracts/**/*.json', recursive=True)]; print('PASS: All contracts are syntactically valid JSON.')"
if ($LASTEXITCODE -ne 0) {
    Write-Host "FAIL: Contract validation failed!" -ForegroundColor Red
    $failures++
} else {
    Write-Host $pyOutput -ForegroundColor Green
}
Write-Host ""

# 2. Node.js API Gateway Tests
Write-Host "[2/5] Running Node.js API Gateway Unit and Probes Tests..." -ForegroundColor Yellow
cmd.exe /c "cd services\api && npm test"
if ($LASTEXITCODE -ne 0) {
    Write-Host "FAIL: API Gateway tests failed!" -ForegroundColor Red
    $failures++
} else {
    Write-Host "PASS: API Gateway tests passed." -ForegroundColor Green
}
Write-Host ""

# 3. Python AI Microservice Tests
Write-Host "[3/5] Running Python AI Microservice Tests (PyTest)..." -ForegroundColor Yellow
& ".\.venv\Scripts\python.exe" -m pytest -v services/ai/tests
if ($LASTEXITCODE -ne 0) {
    Write-Host "FAIL: Python AI tests failed!" -ForegroundColor Red
    $failures++
} else {
    Write-Host "PASS: Python AI tests passed." -ForegroundColor Green
}
Write-Host ""

# 4. Angular 22 Build
Write-Host "[4/5] Building Angular 22 Web Application Bundle..." -ForegroundColor Yellow
cmd.exe /c "cd apps\web && npm run build"
if ($LASTEXITCODE -ne 0) {
    Write-Host "FAIL: Angular build failed!" -ForegroundColor Red
    $failures++
} else {
    Write-Host "PASS: Angular bundle generated successfully." -ForegroundColor Green
}
Write-Host ""

# 5. Angular Vitest Tests
Write-Host "[5/5] Running Angular Vitest Unit Tests..." -ForegroundColor Yellow
cmd.exe /c "cd apps\web && npm test -- --watch=false"
if ($LASTEXITCODE -ne 0) {
    Write-Host "FAIL: Angular unit tests failed!" -ForegroundColor Red
    $failures++
} else {
    Write-Host "PASS: Angular unit tests passed." -ForegroundColor Green
}
Write-Host ""

Write-Host "==============================================================================" -ForegroundColor Cyan
if ($failures -eq 0) {
    Write-Host "ALL PHASE 1 CHECKS PASSED (0 FAILURES)!" -ForegroundColor Green
    exit 0
} else {
    Write-Host "VERIFICATION COMPLETED WITH $failures FAILURE(S)." -ForegroundColor Red
    exit 1
}
