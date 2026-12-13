from fastapi import APIRouter, HTTPException
from typing import Dict, Any
from app.schemas.agent_contracts import AgentExecutionRequest, AgentExecutionResult
from app.graphs.marine_orchestrator import marine_orchestrator

router = APIRouter(prefix="/api/v1/agents", tags=["Collaborative Agentic AI"])

@router.get("/status")
async def get_agents_status():
    """Returns capabilities and status of all 9 collaborative marine agents and orchestration graph."""
    return {
        "success": True,
        "data": marine_orchestrator.get_capabilities()
    }

@router.post("/execute", response_model=AgentExecutionResult)
async def execute_agent_workflow(payload: AgentExecutionRequest):
    """
    Executes the collaborative multi-agent marine intelligence graph:
    Intent Understanding -> Planning -> Specialists (Marine, PFZ, Vessels, Weather) ->
    Route Planning -> Evidence Verification -> Multilingual Response Synthesis.
    """
    if not payload.query or not payload.query.strip():
        raise HTTPException(status_code=400, detail="Query string cannot be empty.")

    try:
        result = await marine_orchestrator.execute_workflow(payload)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Agent workflow execution error: {str(e)}")

@router.get("/traces/{trace_id}", response_model=AgentExecutionResult)
async def get_execution_trace(trace_id: str):
    """Retrieves full audit execution trace, evidence bundle, and step history by trace ID."""
    trace = marine_orchestrator.get_trace(trace_id)
    if not trace:
        raise HTTPException(status_code=404, detail=f"Execution trace '{trace_id}' not found.")
    return trace
