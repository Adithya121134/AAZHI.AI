from pydantic import BaseModel, Field
from typing import Dict, Any, Optional

class HealthResponse(BaseModel):
    status: str = Field(default="healthy", description="Service vitality status")
    service: str = Field(default="aazhi-ai-service", description="Service identifier")
    version: str = Field(default="1.0.0", description="SemVer release")
    uptime_seconds: float = Field(..., description="Seconds since process start")
    timestamp: str = Field(..., description="ISO 8601 UTC timestamp")

class DependencyStatus(BaseModel):
    connected: bool
    details: str
    latency_ms: Optional[float] = None

class ReadinessResponse(BaseModel):
    ready: bool
    status: str
    timestamp: str
    dependencies: Dict[str, DependencyStatus]

class SystemCapabilities(BaseModel):
    langgraph_orchestrator: bool = True
    vessel_behaviour_intelligence: bool = True
    environmental_pfz_engine: bool = True
    pytorch_dnn_inference: bool = True
    imbl_geofence_engine: bool = True
    evidence_verifier: bool = True
    sms_gateway_ready: bool = False # Inactive until authorized gateway credentials provided

class SystemInfoResponse(BaseModel):
    application: str = "AAZHI (ஆழி) — AI & Marine Analytics Service"
    version: str = "1.0.0"
    environment: str
    api_version: str = "v1"
    runtime: Dict[str, str]
    capabilities: SystemCapabilities
