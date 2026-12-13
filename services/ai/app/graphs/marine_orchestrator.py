import time
import uuid
import asyncio
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional

from app.agents.base import AgentState
from app.agents.intent_agent import IntentUnderstandingAgent
from app.agents.planning_agent import PlanningOrchestratorAgent
from app.agents.marine_data_agent import MarineDataAgent
from app.agents.fishing_zone_agent import FishingZoneAgent
from app.agents.vessel_agent import VesselIntelligenceAgent
from app.agents.weather_safety_agent import WeatherSafetyAgent
from app.agents.route_planning_agent import RoutePlanningAgent
from app.agents.verification_agent import EvidenceVerificationAgent
from app.agents.response_synthesis_agent import ResponseSynthesisAgent

from app.schemas.agent_contracts import (
    AgentExecutionRequest,
    AgentExecutionResult,
    AgentExecutionStep,
    VerificationReport,
    RiskAssessment
)

class MarineIntelligenceOrchestrator:
    """
    Collaborative Multi-Agent Marine Intelligence Orchestrator.
    Directs a typed, bounded, directed acyclic execution flow:
      User Request -> Intent Validation -> Task Planning ->
      Specialists (Marine Data, PFZ, Vessels, Weather) ->
      Route Planning -> Evidence Verification -> Response Synthesis
    """
    def __init__(self):
        # Instantiate 9 specialized agents
        self.intent_agent = IntentUnderstandingAgent()
        self.planning_agent = PlanningOrchestratorAgent()
        self.marine_data_agent = MarineDataAgent()
        self.fishing_zone_agent = FishingZoneAgent()
        self.vessel_agent = VesselIntelligenceAgent()
        self.weather_safety_agent = WeatherSafetyAgent()
        self.route_agent = RoutePlanningAgent()
        self.verification_agent = EvidenceVerificationAgent()
        self.synthesis_agent = ResponseSynthesisAgent()

        # In-memory execution trace cache (LRU buffer up to 500 traces)
        self._traces: Dict[str, AgentExecutionResult] = {}

    def get_capabilities(self) -> Dict[str, Any]:
        """Returns metadata on all 9 registered specialist agents and orchestration topology."""
        return {
            "orchestrator_version": "1.0.0-phase9",
            "execution_engine": "Deterministic Typed Async Graph with Fault Isolation",
            "registered_agents_count": 9,
            "agents": [
                {"role": "intent_understanding", "name": self.intent_agent.name, "description": self.intent_agent.description},
                {"role": "planning_orchestrator", "name": self.planning_agent.name, "description": self.planning_agent.description},
                {"role": "marine_data", "name": self.marine_data_agent.name, "description": self.marine_data_agent.description},
                {"role": "fishing_zone", "name": self.fishing_zone_agent.name, "description": self.fishing_zone_agent.description},
                {"role": "vessel_intelligence", "name": self.vessel_agent.name, "description": self.vessel_agent.description},
                {"role": "weather_safety", "name": self.weather_safety_agent.name, "description": self.weather_safety_agent.description},
                {"role": "route_planning", "name": self.route_agent.name, "description": self.route_agent.description},
                {"role": "evidence_verification", "name": self.verification_agent.name, "description": self.verification_agent.description},
                {"role": "response_synthesis", "name": self.synthesis_agent.name, "description": self.synthesis_agent.description}
            ],
            "guardrails": [
                "Deterministic IMBL boundary distance check cannot be overridden by LLM",
                "Continuous suitability index does not claim fish catch assurance",
                "Vessel movement dwell does not prove fishing activity",
                "Spatial block dead-zone buffer prevents oceanographic autocorrelation leakage"
            ]
        }

    async def execute_workflow(self, req: AgentExecutionRequest) -> AgentExecutionResult:
        t_start = time.perf_counter()
        trace_id = f"TRC-{uuid.uuid4().hex[:12].upper()}"
        session_id = f"SES-{uuid.uuid4().hex[:8].upper()}"

        state = AgentState(
            session_id=session_id,
            trace_id=trace_id,
            user_query=req.query,
            user_language=req.language or "en",
            bounding_box=req.bounds
        )

        timeout_sec = min(max(req.max_execution_timeout_sec or 15.0, 3.0), 30.0)

        try:
            # Wrap graph in strict execution timeout
            await asyncio.wait_for(self._run_graph(state, req), timeout=timeout_sec)
        except asyncio.TimeoutError:
            step = AgentExecutionStep(
                step_number=len(state.execution_steps) + 1,
                agent_role="planning_orchestrator",
                status="FAILED",
                tools_invoked=[],
                input_summary="Execution timeout monitor",
                output_summary=f"Execution exceeded timeout ceiling of {timeout_sec:.1f}s. Graph halted safely.",
                duration_ms=round(timeout_sec * 1000.0, 2),
                error=f"TimeoutError: Execution exceeded {timeout_sec}s"
            )
            state.add_step(step)
            state.error = f"Execution exceeded maximum timeout of {timeout_sec}s."
            # Attempt emergency response synthesis
            await self.synthesis_agent.execute(state)

        total_elapsed_ms = round((time.perf_counter() - t_start) * 1000.0, 2)

        # Determine overall execution status
        if state.error:
            exec_status = "FAILED" if not state.recommendation_en else "PARTIAL_SUCCESS"
        elif state.verification_report and not state.verification_report.verified:
            exec_status = "PARTIAL_SUCCESS"
        else:
            exec_status = "SUCCESS"

        result = AgentExecutionResult(
            trace_id=trace_id,
            session_id=session_id,
            user_intent=state.intent,
            execution_status=exec_status,
            total_duration_ms=total_elapsed_ms,
            agents_executed=[s.agent_role for s in state.execution_steps],
            steps=state.execution_steps,
            evidence_bundle=state.evidence_bundle,
            verification_report=state.verification_report or VerificationReport(
                verified=False,
                evidence_count=len(state.evidence_bundle),
                verified_evidence_count=0,
                findings=[],
                blocking_issues=["Verification did not complete"]
            ),
            risk_assessment=state.risk_assessment or RiskAssessment(
                overall_safety_rating="INSUFFICIENT_DATA",
                deterministic_rule_enforced=True
            ),
            recommendation_en=state.recommendation_en or "Advisory generation incomplete.",
            recommendation_ta=state.recommendation_ta or "கடல்சார் வழிகாட்டல் முழுமையடையவில்லை.",
            limitations_disclaimer=state.limitations_disclaimer or (
                "Scientific Notice: Operational advice derived from satellite and boundary models."
            ),
            degraded_mode=state.degraded_mode,
            degraded_reason=state.degraded_reason
        )

        # Cache trace (limit to 500)
        self._traces[trace_id] = result
        if len(self._traces) > 500:
            oldest_key = next(iter(self._traces))
            del self._traces[oldest_key]

        return result

    async def _run_graph(self, state: AgentState, req: AgentExecutionRequest):
        # 1. Intent Understanding
        state = await self.intent_agent.execute(state)
        if not state.intent.validation_passed:
            # Immediate synthesis on invalid input
            await self.synthesis_agent.execute(state)
            return

        # 2. Planning & Orchestration
        state = await self.planning_agent.execute(state)

        # Determine scheduled specialists
        scheduled_roles = self.planning_agent.determine_plan(state.intent.intent_type)

        # 3. Parallel Execution of Independent Read-Only Specialists
        tasks = []
        if "marine_data" in scheduled_roles and (req.include_pfz or req.include_weather):
            tasks.append(self.marine_data_agent.execute(state))
        if "fishing_zone" in scheduled_roles and req.include_pfz:
            tasks.append(self.fishing_zone_agent.execute(state))
        if "vessel_intelligence" in scheduled_roles and req.include_vessels:
            tasks.append(self.vessel_agent.execute(state))
        if "weather_safety" in scheduled_roles and req.include_weather:
            tasks.append(self.weather_safety_agent.execute(state))

        if tasks:
            # Execute specialists concurrently with fault isolation
            results = await asyncio.gather(*tasks, return_exceptions=True)
            for res in results:
                if isinstance(res, Exception):
                    step = AgentExecutionStep(
                        step_number=len(state.execution_steps) + 1,
                        agent_role="planning_orchestrator",
                        status="FAILED",
                        tools_invoked=[],
                        input_summary="Specialist task execution",
                        output_summary=f"Specialist encountered error: {str(res)}",
                        duration_ms=0.0,
                        error=str(res)
                    )
                    state.add_step(step)

        # 4. Route Planning (Conditional on Weather & Boundaries)
        if "route_planning" in scheduled_roles:
            state = await self.route_agent.execute(state)

        # 5. Evidence Verification
        state = await self.verification_agent.execute(state)

        # 6. Response Synthesis
        state = await self.synthesis_agent.execute(state)

    def get_trace(self, trace_id: str) -> Optional[AgentExecutionResult]:
        return self._traces.get(trace_id)


# Global singleton instance
marine_orchestrator = MarineIntelligenceOrchestrator()
