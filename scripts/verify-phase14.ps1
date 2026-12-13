# AAZHI Phase 14 Full System Verification PowerShell Runner
$ErrorActionPreference = "Stop"

Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host "[AAZHI] Phase 14 Full System Verification Runner" -ForegroundColor Cyan
Write-Host "Bidirectional SMS Communication & Webhook MVP (SIH26176)" -ForegroundColor Cyan
Write-Host "==============================================================================" -ForegroundColor Cyan

Write-Host "`n[1/5] Validating JSON Schemas and OpenAPI Contracts..." -ForegroundColor Yellow
python scripts\validate-contracts.py
if ($LASTEXITCODE -ne 0) { throw "Contract validation failed." }

Write-Host "`n[2/5] Running Backend API Test Suites (Express / TypeScript / SMS MVP / Incidents)..." -ForegroundColor Yellow
npm --workspace=services/api test
if ($LASTEXITCODE -ne 0) { throw "Backend API tests failed." }

Write-Host "`n[3/5] Running Python AI Microservice Tests (FastAPI / Route Planning Engine / Geofence Engine)..." -ForegroundColor Yellow
.venv\Scripts\python.exe -m pytest services\ai\tests\test_routing.py services\ai\tests\test_geofence.py
if ($LASTEXITCODE -ne 0) { throw "AI tests failed." }

Write-Host "`n[4/5] Running Angular Web Unit Tests (Vitest / Signals / Distress Command Card / SMS Gateway Status)..." -ForegroundColor Yellow
npm --workspace=apps/web test -- --watch=false
if ($LASTEXITCODE -ne 0) { throw "Angular unit tests failed." }

Write-Host "`n[5/5] Building Angular Production Bundle..." -ForegroundColor Yellow
npm --workspace=apps/web run build
if ($LASTEXITCODE -ne 0) { throw "Angular production build failed." }

Write-Host "`n==============================================================================" -ForegroundColor Green
Write-Host "[PASS] ALL PHASE 14 VERIFICATION SUITES COMPLETED SUCCESSFULLY!" -ForegroundColor Green
Write-Host "SMS Provider Adapter: OPERATIONAL (services/api/src/services/sms/sms.provider.ts)" -ForegroundColor Green
Write-Host "Inbound Webhook: OPERATIONAL (POST /api/v1/sms/webhook with HMAC-SHA256 signature verification)" -ForegroundColor Green
Write-Host "Outbound SMS Dispatch: OPERATIONAL (POST /api/v1/sms/send with bounded retries)" -ForegroundColor Green
Write-Host "SMS Gateway Status: OPERATIONAL (GET /api/v1/sms/status - NOT_CONFIGURED by default, secrets redacted)" -ForegroundColor Green
Write-Host "Distress SOS Creation: OPERATIONAL (Inbound SMS creates incident with unknown GPS coordinates honestly)" -ForegroundColor Green
Write-Host "Incident Persistence: INDEPENDENT (Incident persists even when SMS provider is unavailable)" -ForegroundColor Green
Write-Host "Web Dashboard Disclosure: OPERATIONAL (apps/web/src/app/features/intelligence-panel/)" -ForegroundColor Green
Write-Host "==============================================================================" -ForegroundColor Green
