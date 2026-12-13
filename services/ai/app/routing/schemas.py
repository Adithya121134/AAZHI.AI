"""
AAZHI.AI — Phase 12: Risk-Aware Route Optimization Schemas
Strict typed models for origin/destination route planning, multi-criteria ranking,
and safety constraints.
"""
from typing import List, Optional, Dict, Any, Literal
from pydantic import BaseModel, Field


SafetyClassification = Literal[
    "LOWER_RISK",
    "MODERATE_RISK",
    "HIGH_RISK",
    "EXTREME_RISK",
    "INSUFFICIENT_DATA"
]

RoutePreference = Literal["DIRECT", "LEAST_RISK", "MAX_CLEARANCE"]


class Waypoint(BaseModel):
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    name: Optional[str] = None


class RoutePlanningRequest(BaseModel):
    origin: Waypoint = Field(..., description="Departure harbor or coordinates")
    destination: Waypoint = Field(..., description="Destination fishing ground or coordinates")
    vessel_type: Optional[str] = Field("ARTISANAL_CRAFT", description="Vessel class (e.g. ARTISANAL_CRAFT, TRAWLER)")
    preference: RoutePreference = Field("LEAST_RISK", description="Optimization preference (DIRECT, LEAST_RISK, MAX_CLEARANCE)")
    max_routes: int = Field(3, ge=1, le=5, description="Number of candidate routes to generate")
    warning_buffer_km: float = Field(5.0, gt=0.0, le=50.0, description="Warning buffer threshold from IMBL in km")
    danger_buffer_km: float = Field(2.0, gt=0.0, le=25.0, description="Danger buffer threshold from IMBL in km")


class RouteAlternative(BaseModel):
    route_id: str
    route_name_en: str
    route_name_ta: str
    waypoints: List[Dict[str, float]]
    total_distance_km: float
    estimated_duration_hours: Optional[float] = None
    overall_safety_classification: SafetyClassification
    composite_score: float
    score_breakdown: Dict[str, Any]
    min_imbl_distance_km: float
    imbl_closest_waypoint: Dict[str, float]
    imbl_warning: Optional[str] = None
    hazards_encountered: List[str]
    data_freshness: str
    is_navigable_verified: bool
    limitations: str
    operational_advisory_en: str
    operational_advisory_ta: str


class RoutePlanningResponse(BaseModel):
    success: bool = True
    origin: Dict[str, Any]
    destination: Dict[str, Any]
    candidate_routes: List[RouteAlternative]
    recommended_route_id: Optional[str] = None
    calculation_time_ms: float
    legal_disclaimer: str
    timestamp: str
    error_detail: Optional[str] = None
