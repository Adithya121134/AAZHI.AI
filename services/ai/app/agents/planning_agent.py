import time
from typing import List
from app.agents.base import BaseMarineAgent, AgentState
from app.schemas.agent_contracts import AgentExecutionStep

class PlanningOrchestratorAgent(BaseMarineAgent):
    """
    Role 2: Planning & Orchestrator Agent
    Constructs a bounded, typed execution plan specifying which specialist agents must run
    based on the validated user intent, preventing infinite loops or uncontrolled recursive delegation.
    """
    def __init__(self):
        super().__init__(
            name="Mission Planning Orchestrator",
            role="planning_orchestrator",
            description="Builds bounded execution schedules of specialist agents according to validated mission intent.",
            allowed_tools=["workflow_planner", "safety_rule_checker"]
        )

    def determine_plan(self, intent_type: str) -> List[str]:
        if intent_type == "PFZ_DISCOVERY":
            return ["marine_data", "fishing_zone", "weather_safety"]
        elif intent_type == "VESSEL_TRACKING":
            return ["vessel_intelligence", "weather_safety"]
        elif intent_type == "WEATHER_HAZARD_ASSESSMENT":
            return ["weather_safety"]
        elif intent_type == "ROUTE_PLANNING":
            return ["weather_safety", "route_planning"]
        elif intent_type == "COMPREHENSIVE_MISSION":
            return ["marine_data", "fishing_zone", "vessel_intelligence", "weather_safety", "route_planning"]
        else:
            return ["marine_data", "fishing_zone", "weather_safety"]

    async def execute(self, state: AgentState) -> AgentState:
        t0 = time.perf_counter()
        if not state.intent or not state.intent.validation_passed:
            step = AgentExecutionStep(
                step_number=len(state.execution_steps) + 1,
                agent_role="planning_orchestrator",
                status="FAILED",
                tools_invoked=["workflow_planner"],
                input_summary="Validation failed in preceding intent stage",
                output_summary="Orchestration aborted due to invalid intent/bounds.",
                duration_ms=round((time.perf_counter() - t0) * 1000.0, 2),
                error="Intent validation failed"
            )
            state.add_step(step)
            return state

        plan = self.determine_plan(state.intent.intent_type)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0

        step = AgentExecutionStep(
            step_number=len(state.execution_steps) + 1,
            agent_role="planning_orchestrator",
            status="COMPLETED",
            tools_invoked=["workflow_planner", "safety_rule_checker"],
            input_summary=f"Intent: {state.intent.intent_type}, Urgency: {state.intent.urgency}",
            output_summary=f"Scheduled {len(plan)} specialists: {', '.join(plan)} -> evidence_verification -> response_synthesis",
            duration_ms=round(elapsed_ms, 2)
        )
        state.add_step(step)
        return state
