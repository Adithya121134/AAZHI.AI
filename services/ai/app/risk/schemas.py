from typing import List, Optional, Dict, Any, Literal
from pydantic import BaseModel, Field

RiskLevel = Literal["LOW", "MODERATE", "HIGH", "EXTREME", "INSUFFICIENT_DATA"]

class RiskAssessmentRequest(BaseModel):
    latitude: float = Field(..., ge=-90.0, le=90.0, description="WGS84 latitude")
    longitude: float = Field(..., ge=-180.0, le=180.0, description="WGS84 longitude")
    wind_speed_knots: Optional[float] = Field(None, ge=0.0, le=200.0, description="Sustained wind speed in knots")
    wind_gust_knots: Optional[float] = Field(None, ge=0.0, le=250.0, description="Peak wind gust in knots")
    significant_wave_height_m: Optional[float] = Field(None, ge=0.0, le=30.0, description="Significant wave height in meters")
    wave_period_s: Optional[float] = Field(None, ge=0.0, le=40.0, description="Primary wave period in seconds")
    cyclone_alert_level: Optional[str] = Field(None, description="Official alert: NONE, ADVISORY, WATCH, WARNING, CRITICAL")
    distance_to_imbl_km: Optional[float] = Field(None, ge=0.0, description="Computed or authoritative distance to IMBL line in km")
    observation_timestamp: Optional[str] = Field(None, description="ISO-8601 observation timestamp")
    source_freshness: Optional[str] = Field("LIVE", description="Freshness status: LIVE, CACHED, STALE, DEMO, UNAVAILABLE")
    fetch_live_data: bool = Field(True, description="Whether to auto-fetch live Open-Meteo & IMBL distance if parameters are null")

class ContributingFactor(BaseModel):
    factor_name: str = Field(..., description="Name of marine risk parameter")
    observed_value: Optional[str] = Field(None, description="Formatted value with physical unit")
    numeric_value: Optional[float] = Field(None, description="Normalized numeric value")
    threshold_applied: str = Field(..., description="Applied safety threshold and rationale")
    risk_contribution: RiskLevel = Field(..., description="Risk category contributed by this factor")
    freshness: str = Field("LIVE", description="Freshness: LIVE, CACHED, STALE, DEMO, UNAVAILABLE")
    source: str = Field(..., description="Data provider or authoritative citation")
    is_missing: bool = Field(False, description="Whether factor data was absent from inputs")

class RiskAssessmentResponse(BaseModel):
    success: bool = True
    overall_risk_level: RiskLevel = Field(..., description="Overall assessed marine risk category")
    is_safe_for_artisanal_craft: bool = Field(..., description="Whether conditions permit safe small-craft / artisanal navigation")
    latitude: float
    longitude: float
    explanation_en: str = Field(..., description="Concise explanation of risk factors and rationale")
    explanation_ta: str = Field(..., description="Tamil translation of explanation")
    contributing_factors: List[ContributingFactor] = Field(default_factory=list)
    missing_inputs: List[str] = Field(default_factory=list, description="Explicitly missing observational inputs")
    stale_inputs: List[str] = Field(default_factory=list, description="Inputs flagged as stale or cached")
    hazards_detected: List[str] = Field(default_factory=list, description="Active hazards or alerts detected")
    imbl_distance_km: Optional[float] = None
    imbl_status: Optional[str] = None
    data_freshness_overall: str = Field("LIVE", description="Aggregated freshness rating")
    assessment_timestamp: str
    documented_assumptions: str = Field(
        "Thresholds calibrated for traditional motorized and artisanal fishing vessels (OAL < 12m) operating in coastal waters. WMO Sea State and IMD coastal advisory guidelines applied.",
        description="Scientific assumptions and operational vessel envelope"
    )
    limitations: str = Field(
        "Marine risk assessment evaluates physical oceanographic hazards and authoritative treaty boundaries. Absence of hazard alerts does NOT prove conditions are safe.",
        description="Scientific and legal notice"
    )
