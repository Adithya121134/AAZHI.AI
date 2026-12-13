from datetime import datetime, timezone
from typing import Dict, Any, List, Optional, Literal
from pydantic import BaseModel, Field

IntentType = Literal[
    "PFZ_DISCOVERY",
    "VESSEL_TRACKING",
    "WEATHER_HAZARD_ASSESSMENT",
    "ROUTE_PLANNING",
    "COMPREHENSIVE_MISSION",
    "UNKNOWN"
]

AgentRole = Literal[
    "intent_understanding",
    "planning_orchestrator",
    "marine_data",
    "fishing_zone",
    "vessel_intelligence",
    "weather_safety",
    "route_planning",
    "evidence_verification",
    "response_synthesis"
]

AgentStepStatus = Literal["COMPLETED", "FAILED", "SKIPPED", "UNAVAILABLE"]

SafetyRating = Literal["SAFE", "CAUTION", "HAZARDOUS", "INSUFFICIENT_DATA"]

class BoundingBox(BaseModel):
    min_lat: float = Field(..., ge=-90.0, le=90.0)
    max_lat: float = Field(..., ge=-90.0, le=90.0)
    min_lon: float = Field(..., ge=-180.0, le=180.0)
    max_lon: float = Field(..., ge=-180.0, le=180.0)

class UserIntent(BaseModel):
    intent_type: IntentType
    raw_query: str
    language: str = "en"
    bounding_box: Optional[BoundingBox] = None
    urgency: Literal["STANDARD", "HIGH", "EMERGENCY"] = "STANDARD"
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    validation_passed: bool = True
    validation_error: Optional[str] = None

class EvidenceItem(BaseModel):
    evidence_id: str
    evidence_type: Literal[
        "SATELLITE_SST",
        "SATELLITE_CHLOROPHYLL",
        "WEATHER_ADVISORY",
        "IMBL_BOUNDARY",
        "VESSEL_BEHAVIOUR",
        "OFFICIAL_PFZ",
        "DERIVED_PFZ",
        "ROUTE_SAFETY",
        "BATHYMETRY"
    ]
    claim_supported: str
    source: str
    observation_timestamp: Optional[str] = None
    retrieval_timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    valid_time_range: Optional[Dict[str, str]] = None
    units: Optional[str] = None
    geographic_scope: Optional[Dict[str, Any]] = None
    freshness_status: Literal["LIVE", "CACHED", "STALE", "DEMO", "UNAVAILABLE"] = "LIVE"
    source_reference_id: Optional[str] = None
    verification_status: Literal["VERIFIED", "UNVERIFIED", "CONTRADICTED", "EXPIRED"] = "UNVERIFIED"
    data_payload: Dict[str, Any] = Field(default_factory=dict)
    limitations: List[str] = Field(default_factory=list)

class AgentExecutionStep(BaseModel):
    step_number: int
    agent_role: AgentRole
    status: AgentStepStatus
    tools_invoked: List[str] = Field(default_factory=list)
    input_summary: str
    output_summary: str
    duration_ms: float
    error: Optional[str] = None
    evidence_ids_produced: List[str] = Field(default_factory=list)

class VerificationFinding(BaseModel):
    check_name: str
    passed: bool
    severity: Literal["INFO", "WARNING", "BLOCKING"]
    details: str

class VerificationReport(BaseModel):
    verified: bool
    evidence_count: int
    verified_evidence_count: int
    findings: List[VerificationFinding] = Field(default_factory=list)
    blocking_issues: List[str] = Field(default_factory=list)
    verification_timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class RiskAssessment(BaseModel):
    overall_safety_rating: SafetyRating
    imbl_proximity_status: Literal["CLEAR", "WARNING", "CRITICAL_PROXIMITY", "UNAVAILABLE"] = "CLEAR"
    distance_to_imbl_km: Optional[float] = None
    weather_condition: Optional[str] = None
    wave_height_m: Optional[float] = None
    wind_speed_kts: Optional[float] = None
    active_hazard_count: int = 0
    hazards_summary: List[str] = Field(default_factory=list)
    deterministic_rule_enforced: bool = True

class AgentExecutionRequest(BaseModel):
    query: str
    language: Optional[str] = "en"
    bounds: Optional[BoundingBox] = None
    include_vessels: Optional[bool] = True
    include_pfz: Optional[bool] = True
    include_weather: Optional[bool] = True
    max_execution_timeout_sec: Optional[float] = 15.0

class AgentExecutionResult(BaseModel):
    trace_id: str
    session_id: str
    user_intent: UserIntent
    execution_status: Literal["SUCCESS", "PARTIAL_SUCCESS", "FAILED", "DEGRADED"]
    total_duration_ms: float
    agents_executed: List[str]
    steps: List[AgentExecutionStep]
    evidence_bundle: List[EvidenceItem]
    verification_report: VerificationReport
    risk_assessment: RiskAssessment
    recommendation_en: str
    recommendation_ta: str
    limitations_disclaimer: str
    degraded_mode: bool = False
    degraded_reason: Optional[str] = None
