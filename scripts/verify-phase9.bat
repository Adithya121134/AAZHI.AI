@echo off
setlocal enabledelayedexpansion

echo ==============================================================================
echo [AAZHI] Phase 9 Full System Verification Runner
echo Collaborative Agentic AI - Multi-Agent Marine Intelligence Orchestration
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
echo [2/5] Running Backend API Test Suites (Express / TypeScript / Multi-Agent Routes / Traces / Audit)...
cmd.exe /c "npm --workspace=services/api test"
if %ERRORLEVEL% NEQ 0 (
    echo [FAIL] Backend API tests failed.
    exit /b 1
)

echo.
echo [3/5] Running Python AI Microservice Tests (FastAPI / 9 Typed Specialist Agents / Orchestrator Graph / Safety Rules)...
cmd.exe /c "d:\AAZHI.AI\.venv\Scripts\pytest.exe services/ai/tests"
if %ERRORLEVEL% NEQ 0 (
    echo [FAIL] AI service tests failed.
    exit /b 1
)

echo.
echo [4/5] Running Angular Web Unit Tests (Vitest / Signals / Multi-Agent Execution Panel / Trace Timeline)...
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
echo [PASS] ALL PHASE 9 VERIFICATION SUITES COMPLETED SUCCESSFULLY!
echo Multi-Agent Orchestrator Graph: OPERATIONAL (services/ai/app/graphs/marine_orchestrator.py)
echo 9 Typed Specialist Agents: OPERATIONAL (services/ai/app/agents/*.py)
echo 1. Intent Understanding Agent: Multilingual parsing (en/ta), bounds validation
echo 2. Planning Orchestrator Agent: Bounded DAG execution plan construction
echo 3. Marine Data Agent: Oceanographic SST and Chlorophyll retrieval
echo 4. Fishing-Zone Agent: Phase 6 PFZ discovery and advisory integration
echo 5. Vessel Intelligence Agent: Phase 7 Vessel activity and transponder masking
echo 6. Weather and Safety Agent: Authoritative UNCLOS IMBL treaty and hazard geofencing
echo 7. Route Planning Agent: Deterministic passage safety and hazard prohibition
echo 8. Evidence Verification Agent: Provenance, bounds, units, contradiction audit
echo 9. Response Synthesis Agent: Bilingual advisory with strict safety override
echo Deterministic Safety Enforcement: LLM never overrides IMBL or weather hazards
echo Degraded Mode Support: Zero fabricated outputs when LLM credentials absent
echo Gateway API: Mounted at /api/v1/agents with auth, validation, and audit logs
echo Web UI: Intelligence Panel Tab 5 with real-time agent execution panel
echo ==============================================================================
