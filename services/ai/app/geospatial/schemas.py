"""
AAZHI.AI — Maritime Boundary & Geofencing Schemas
Strict typed contracts for deterministic geospatial proximity & geofence validation.
"""
from typing import List, Optional, Dict, Any, Literal
from pydantic import BaseModel, Field


GeofenceStatus = Literal[
    "CLEAR",
    "WARNING",
    "CRITICAL_PROXIMITY",
    "INSIDE_RESTRICTED",
    "OUTSIDE",
    "INSUFFICIENT_DATA",
    "INVALID_GEOMETRY"
]

SourceStatus = Literal[
    "VERIFIED_TREATY",
    "CONFIGURED_GEOFENCE",
    "SYNTHETIC_TEST",
    "UNAVAILABLE"
]

CoordinateOrder = Literal["LAT_LON", "LON_LAT"]


class GeofenceCheckRequest(BaseModel):
    latitude: float = Field(..., ge=-90.0, le=90.0, description="Vessel or target latitude in decimal degrees")
    longitude: float = Field(..., ge=-180.0, le=180.0, description="Vessel or target longitude in decimal degrees")
    warning_buffer_km: float = Field(5.0, gt=0.0, le=100.0, description="Warning buffer distance in kilometers (default: 5.0 km)")
    danger_buffer_km: float = Field(2.0, gt=0.0, le=50.0, description="Critical danger buffer distance in kilometers (default: 2.0 km)")
    boundary_id: Optional[str] = Field("IMBL_1974_1976", description="Identifier of boundary layer (default: authoritative IMBL)")
    custom_polygon: Optional[List[List[float]]] = Field(None, description="Optional custom polygon coordinates for geofence check")
    custom_polyline: Optional[List[List[float]]] = Field(None, description="Optional custom polyline coordinates for proximity check")
    coordinate_order: CoordinateOrder = Field("LAT_LON", description="Ordering of coordinates in custom geometries (default: LAT_LON)")


class GeofenceCheckResponse(BaseModel):
    success: bool = True
    status: GeofenceStatus
    distance_km: Optional[float] = None
    is_inside: Optional[bool] = None
    boundary_name: str
    boundary_type: str
    boundary_source: str
    source_status: SourceStatus
    warning_buffer_km: float
    danger_buffer_km: float
    closest_point: Optional[Dict[str, float]] = None
    calculation_time_ms: float
    legal_disclaimer: str
    operational_guidance_en: str
    operational_guidance_ta: str
    timestamp: str
    error_detail: Optional[str] = None
