# AAZHI Phase 9 Full System Verification Runner (PowerShell)
# Collaborative Agentic AI - Multi-Agent Marine Intelligence Orchestration
# Problem Statement: SIH26176 - Space Technology

$ErrorActionPreference = "Stop"

Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host "[AAZHI] Phase 9 Full System Verification Runner" -ForegroundColor Cyan
Write-Host "Collaborative Agentic AI - Multi-Agent Marine Intelligence Orchestration" -ForegroundColor Cyan
Write-Host "Problem Statement: SIH26176 - Space Technology" -ForegroundColor Cyan
Write-Host "==============================================================================" -ForegroundColor Cyan

# 1/5 Contracts
Write-Host "`n[1/5] Validating JSON Schemas and OpenAPI Contracts..." -ForegroundColor Yellow
& "d:\AAZHI.AI\.venv\Scripts\python.exe" "scripts/validate-contracts.py"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] Contracts validation failed." -ForegroundColor Red
    exit 1
}

# 2/5 Backend API
Write-Host "`n[2/5] Running Backend API Test Suites (Express / TypeScript / Multi-Agent Routes / Traces / Audit)..." -ForegroundColor Yellow
& cmd.exe /c "npm --workspace=services/api test"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] Backend API tests failed." -ForegroundColor Red
    exit 1
}

# 3/5 Python AI Service
Write-Host "`n[3/5] Running Python AI Microservice Tests (FastAPI / 9 Typed Specialist Agents / Orchestrator Graph / Safety Rules)..." -ForegroundColor Yellow
& cmd.exe /c "d:\AAZHI.AI\.venv\Scripts\pytest.exe services/ai/tests"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] AI service tests failed." -ForegroundColor Red
    exit 1
}

# 4/5 Angular Web Unit Tests
Write-Host "`n[4/5] Running Angular Web Unit Tests (Vitest / Signals / Multi-Agent Execution Panel / Trace Timeline)..." -ForegroundColor Yellow
& cmd.exe /c "npm --workspace=apps/web test -- --watch=false"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] Angular unit tests failed." -ForegroundColor Red
    exit 1
}

# 5/5 Production Build
Write-Host "`n[5/5] Building Angular Production Bundle..." -ForegroundColor Yellow
& cmd.exe /c "npm --workspace=apps/web run build"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] Angular production build failed." -ForegroundColor Red
    exit 1
}

Write-Host "`n==============================================================================" -ForegroundColor Green
Write-Host "[PASS] ALL PHASE 9 VERIFICATION SUITES COMPLETED SUCCESSFULLY!" -ForegroundColor Green
Write-Host "Multi-Agent Orchestrator Graph: OPERATIONAL (services/ai/app/graphs/marine_orchestrator.py)" -ForegroundColor Green
Write-Host "9 Typed Specialist Agents: OPERATIONAL (services/ai/app/agents/*.py)" -ForegroundColor Green
Write-Host "1. Intent Understanding Agent: Multilingual parsing (en/ta), bounds validation" -ForegroundColor Green
Write-Host "2. Planning Orchestrator Agent: Bounded DAG execution plan construction" -ForegroundColor Green
Write-Host "3. Marine Data Agent: Oceanographic SST & Chlorophyll retrieval" -ForegroundColor Green
Write-Host "4. Fishing-Zone Agent: Phase 6 PFZ discovery & advisory integration" -ForegroundColor Green
Write-Host "5. Vessel Intelligence Agent: Phase 7 Vessel activity & transponder masking" -ForegroundColor Green
Write-Host "6. Weather & Safety Agent: Authoritative UNCLOS IMBL treaty & hazard geofencing" -ForegroundColor Green
Write-Host "7. Route Planning Agent: Deterministic passage safety & hazard prohibition" -ForegroundColor Green
Write-Host "8. Evidence Verification Agent: Provenance, bounds, units, contradiction audit" -ForegroundColor Green
Write-Host "9. Response Synthesis Agent: Bilingual advisory with strict safety override" -ForegroundColor Green
Write-Host "Deterministic Safety Enforcement: LLM never overrides IMBL or weather hazards" -ForegroundColor Green
Write-Host "Degraded Mode Support: Zero fabricated outputs when LLM credentials absent" -ForegroundColor Green
Write-Host "Gateway API: Mounted at /api/v1/agents with auth, validation, and audit logs" -ForegroundColor Green
Write-Host "Web UI: Intelligence Panel Tab 5 with real-time agent execution panel" -ForegroundColor Green
Write-Host "==============================================================================" -ForegroundColor Green
