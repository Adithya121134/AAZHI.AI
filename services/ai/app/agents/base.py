from abc import ABC, abstractmethod
from typing import Dict, Any, List, Optional
from datetime import datetime, timezone
from pydantic import BaseModel, Field
from app.schemas.agent_contracts import (
    UserIntent,
    BoundingBox,
    EvidenceItem,
    AgentExecutionStep,
    VerificationReport,
    RiskAssessment
)

class AgentState(BaseModel):
    session_id: str
    trace_id: str
    user_query: str
    user_language: str = "en"
    intent: Optional[UserIntent] = None
    bounding_box: Optional[BoundingBox] = None
    execution_steps: List[AgentExecutionStep] = Field(default_factory=list)
    evidence_bundle: List[EvidenceItem] = Field(default_factory=list)
    verification_report: Optional[VerificationReport] = None
    risk_assessment: Optional[RiskAssessment] = None
    pfz_candidates: List[Dict[str, Any]] = Field(default_factory=list)
    vessel_activity: List[Dict[str, Any]] = Field(default_factory=list)
    weather_observations: Dict[str, Any] = Field(default_factory=dict)
    route_plan: Optional[Dict[str, Any]] = None
    recommendation_en: Optional[str] = None
    recommendation_ta: Optional[str] = None
    limitations_disclaimer: Optional[str] = None
    degraded_mode: bool = False
    degraded_reason: Optional[str] = None
    error: Optional[str] = None

    def add_step(self, step: AgentExecutionStep):
        self.execution_steps.append(step)

    def add_evidence(self, evidence: EvidenceItem):
        self.evidence_bundle.append(evidence)


class BaseMarineAgent(ABC):
    def __init__(self, name: str, role: str, description: str, allowed_tools: List[str]):
        self.name = name
        self.role = role
        self.description = description
        self.allowed_tools = allowed_tools

    @abstractmethod
    async def execute(self, state: AgentState) -> AgentState:
        """Execute the agent workflow node, perform tools/logic, and update state."""
        pass
