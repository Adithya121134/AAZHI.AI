from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
from datetime import datetime

class GeoPoint(BaseModel):
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)

class MarineObservation(BaseModel):
    observation_id: str
    source_id: str = Field(..., description="e.g. OPEN_METEO_MARINE, INCOIS_PFZ, ISRO_MOSDAC, COPERNICUS_MARINE")
    dataset_id: Optional[str] = Field(default="DEFAULT", description="Provider dataset identifier")
    observation_timestamp: datetime
    retrieval_timestamp: datetime
    geometry: Dict[str, Any] = Field(..., description="GeoJSON Point, LineString or Polygon")
    variables: Dict[str, Any] = Field(..., description="e.g. {'significant_wave_height': 0.85, 'unit': 'm'}")
    quality_flags: Dict[str, Any] = Field(default_factory=dict, description="e.g. {'cloud_mask': 0, 'confidence': 'HIGH'}")
    spatial_resolution: Optional[str] = None
    freshness_status: str = Field(default="LIVE", description="LIVE, CACHED, STALE, UNAVAILABLE, NO_DATA, DEMO")
    provenance: Dict[str, Any] = Field(default_factory=dict)
    limitations: Optional[str] = None

class ProviderStatusDto(BaseModel):
    provider_id: str
    name: str
    status: str = Field(..., description="OPERATIONAL, DEGRADED, BLOCKED_PENDING_CREDENTIALS, OFFLINE")
    freshness_status: str = Field(..., description="LIVE, CACHED, STALE, UNAVAILABLE, DEMO")
    last_retrieval_at: Optional[datetime] = None
    licensing: str
    documentation_url: str
    capabilities: List[str] = Field(default_factory=list)
    known_limitations: str

class IngestionSummaryDto(BaseModel):
    run_id: str
    provider_id: str
    dataset_id: str
    status: str = Field(..., description="RUNNING, SUCCESS, PARTIAL, FAILED")
    records_received: int = 0
    records_accepted: int = 0
    records_rejected: int = 0
    records_skipped: int = 0
    started_at: datetime
    completed_at: Optional[datetime] = None
    error_message: Optional[str] = None


class PFZCandidate(BaseModel):
    candidate_id: str
    geometry: Dict[str, Any]
    environmental_suitability_score: float = Field(..., ge=0.0, le=1.0, description="Suitability score (not an uncalibrated probability)")
    score_definition: str = "Multi-criteria oceanographic suitability index based on SST front, chlorophyll-a gradient, and bathymetry."
    model_version: str = "pfz-heuristic-v1.0"
    evidence_references: List[str] = Field(default_factory=list)
    data_freshness_hours: float
    confidence_level: str = Field(..., description="LOW, MEDIUM, or HIGH based on cloud cover & observation recency")
    safety_status: str = Field(default="SAFE", description="SAFE, WARNING, or CRITICAL_HAZARD")
    limitations: Optional[str] = "Output is an environmental suitability index, not a guaranteed catch volume."

class VesselActivityObservation(BaseModel):
    vessel_id_anonymized: str = Field(..., description="Privacy-preserving one-way hashed identifier")
    position_timestamp: datetime
    position: GeoPoint
    speed_knots: Optional[float] = Field(None, ge=0.0, le=80.0)
    course_degrees: Optional[float] = Field(None, ge=0.0, le=360.0)
    data_source: str = Field(..., description="AIS, VMS, or Participating GPS")
    quality_flag: str = "VALID"
    observation_gap_seconds: Optional[float] = None
    access_classification: str = "RESTRICTED_PORTAL"

class VesselActivityCell(BaseModel):
    cell_id: str
    geometry: Dict[str, Any]
    time_window_start: datetime
    time_window_end: datetime
    distinct_vessel_count: int = Field(default=0, ge=0)
    observation_coverage_pct: float = Field(default=100.0, ge=0.0, le=100.0)
    mean_dwell_time_minutes: float = Field(default=0.0, ge=0.0)
    fishing_like_activity_score: float = Field(default=0.0, ge=0.0, le=1.0)
    classification_uncertainty: float = Field(default=0.1, ge=0.0, le=1.0)
    caveat: str = "Prolonged dwell time alone does not prove fish abundance."

class HazardAlert(BaseModel):
    alert_id: str
    hazard_type: str = Field(..., description="HIGH_WAVE, CYCLONE, GALE_WIND, IMBL_PROXIMITY")
    severity: str = Field(..., description="ADVISORY, WARNING, EMERGENCY")
    geometry: Dict[str, Any]
    valid_from: datetime
    valid_until: datetime
    source: str
    verification_status: str = "VERIFIED"
    delivery_status: str = "PENDING"

class MaritimeBoundary(BaseModel):
    boundary_id: str
    name: str
    authoritative_source: str = "Treaties and Agreements: India-Sri Lanka Maritime Agreements 1974 & 1976"
    version: str = "v1974-1976-WGS84"
    geometry: Dict[str, Any]
    effective_date: str = "1976-01-15"
    classification: str = "INTERNATIONAL_MARITIME_BOUNDARY"
    provenance: str = "Official treaty coordinates verified against UNCLOS repository"

class BoundaryProximityAlert(BaseModel):
    alert_id: str
    vessel_id: str
    boundary_id: str
    estimated_distance_km: float = Field(..., ge=0.0)
    observation_timestamp: datetime
    warning_threshold_km: float
    alert_level: str = Field(..., description="CLEAR, WARNING, CRITICAL_VIOLATION")
    distance_uncertainty_km: float = 0.05

class RoutePlan(BaseModel):
    route_id: str
    origin: GeoPoint
    destination: GeoPoint
    waypoints: List[GeoPoint]
    route_geometry: Dict[str, Any]
    planned_departure: datetime
    planned_return: Optional[datetime] = None
    estimated_distance_nm: float
    estimated_duration_hours: float
    risk_assessment_score: float = Field(..., ge=0.0, le=1.0)
    boundary_clearance: bool = True
    assumptions_and_limitations: str

class AgentRun(BaseModel):
    run_id: str
    request_type: str
    current_state: str
    tools_invoked: List[str] = Field(default_factory=list)
    evidence_references: List[str] = Field(default_factory=list)
    start_time: datetime
    completion_time: Optional[datetime] = None
    validation_status: str = "PENDING"
    error_info: Optional[str] = None
    model_version: str = "langgraph-marine-v1.0"

class SMSMessage(BaseModel):
    internal_id: str
    provider_id: Optional[str] = None
    direction: str = Field(..., description="INBOUND or OUTBOUND")
    sender_masked: str
    recipient_masked: str
    message_type: str = Field(..., description="HAZARD_ALERT, PFZ_QUERY, EMERGENCY_SOS")
    timestamp: datetime
    processing_status: str = Field(..., description="ACCEPTED, QUEUED, DELIVERED, FAILED")
    provider_delivery_status: Optional[str] = None
    retry_count: int = 0
    correlation_id: Optional[str] = None
