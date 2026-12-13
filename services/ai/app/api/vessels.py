import logging
from datetime import datetime, timezone
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Query, HTTPException, status
from pydantic import BaseModel, Field

from app.vessels.behaviour_engine import (
    vessel_behaviour_engine,
    VesselPosition,
    VesselTrackSegment,
    VesselBehaviourEvent,
    VesselDensityCell
)

logger = logging.getLogger("aazhi.api.vessels")
router = APIRouter(prefix="/api/v1/vessels", tags=["Vessel Behaviour Intelligence"])

class IngestPositionsPayload(BaseModel):
    positions: List[VesselPosition] = Field(..., min_length=1)

@router.post("/positions/ingest", response_model=Dict[str, Any])
async def ingest_vessel_positions(payload: IngestPositionsPayload):
    """
    Ingests and validates a batch of vessel telemetry positions.
    Rejects malformed records and enforces privacy-preserving masking.
    """
    res = vessel_behaviour_engine.ingest_positions(payload.positions)
    return {
        "success": True,
        "data": res,
        "meta": {
            "source": "VESSEL_TELEMETRY_PIPELINE",
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
    }

@router.get("/tracks", response_model=Dict[str, Any])
async def get_vessel_tracks(
    min_lat: Optional[float] = Query(None, ge=-90.0, le=90.0),
    max_lat: Optional[float] = Query(None, ge=-90.0, le=90.0),
    min_lon: Optional[float] = Query(None, ge=-180.0, le=180.0),
    max_lon: Optional[float] = Query(None, ge=-180.0, le=180.0),
    from_time: Optional[datetime] = Query(None),
    to_time: Optional[datetime] = Query(None),
    vessel_id: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0)
):
    """
    Retrieves time-ordered vessel track segments, distances, speeds, and dwell calculations.
    Masked identifiers are returned to preserve operational vessel privacy.
    """
    if min_lat is not None and max_lat is not None and min_lat > max_lat:
        raise HTTPException(status_code=400, detail="min_lat cannot be greater than max_lat.")
    if min_lon is not None and max_lon is not None and min_lon > max_lon:
        raise HTTPException(status_code=400, detail="min_lon cannot be greater than max_lon.")
    if from_time is not None and to_time is not None and from_time > to_time:
        raise HTTPException(status_code=400, detail="from_time cannot be greater than to_time.")

    tracks = vessel_behaviour_engine.compute_tracks(
        min_lat=min_lat,
        max_lat=max_lat,
        min_lon=min_lon,
        max_lon=max_lon,
        from_time=from_time,
        to_time=to_time,
        vessel_id=vessel_id
    )

    total = len(tracks)
    paginated = tracks[offset: offset + limit]

    return {
        "success": True,
        "total": total,
        "limit": limit,
        "offset": offset,
        "tracks": [t.model_dump() for t in paginated],
        "meta": {
            "privacy_standard": "SHA-256 masked vessel identifiers enforced",
            "interpretation_notice": "Dwell time / low speed does NOT prove fishing activity or fish abundance.",
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
    }

@router.get("/events", response_model=Dict[str, Any])
async def get_vessel_behaviour_events(
    min_lat: Optional[float] = Query(None, ge=-90.0, le=90.0),
    max_lat: Optional[float] = Query(None, ge=-90.0, le=90.0),
    min_lon: Optional[float] = Query(None, ge=-180.0, le=180.0),
    max_lon: Optional[float] = Query(None, ge=-180.0, le=180.0),
    event_type: Optional[str] = Query(None, description="SLOW_DWELL_CLUSTER, REPEATED_PASS_CORRIDOR, TRANSIT_CHANNEL, STATIONARY_ANCHORAGE, ALL"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0)
):
    """
    Retrieves detected vessel behaviour events with detection rules, duration, and confidence strength.
    """
    if min_lat is not None and max_lat is not None and min_lat > max_lat:
        raise HTTPException(status_code=400, detail="min_lat cannot be greater than max_lat.")
    if min_lon is not None and max_lon is not None and min_lon > max_lon:
        raise HTTPException(status_code=400, detail="min_lon cannot be greater than max_lon.")

    valid_types = {"SLOW_DWELL_CLUSTER", "REPEATED_PASS_CORRIDOR", "TRANSIT_CHANNEL", "STATIONARY_ANCHORAGE", "ALL"}
    if event_type and event_type not in valid_types:
        raise HTTPException(status_code=400, detail=f"Invalid event_type '{event_type}'. Must be one of {valid_types}")

    events = vessel_behaviour_engine.detect_behaviour_events(
        min_lat=min_lat,
        max_lat=max_lat,
        min_lon=min_lon,
        max_lon=max_lon,
        event_type=event_type
    )

    total = len(events)
    paginated = events[offset: offset + limit]

    return {
        "success": True,
        "total": total,
        "limit": limit,
        "offset": offset,
        "events": [e.model_dump() for e in paginated],
        "meta": {
            "supported_event_types": list(valid_types - {"ALL"}),
            "disclaimer": "Behavior events indicate kinematic patterns, not vessel legal compliance or intention.",
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
    }

@router.get("/density", response_model=Dict[str, Any])
async def get_vessel_activity_density(
    min_lat: float = Query(8.0, ge=-90.0, le=90.0),
    max_lat: float = Query(11.0, ge=-90.0, le=90.0),
    min_lon: float = Query(78.0, ge=-180.0, le=180.0),
    max_lon: float = Query(80.5, ge=-180.0, le=180.0),
    cell_size: float = Query(0.1, ge=0.02, le=1.0)
):
    """
    Computes spatial density grid cells representing traffic concentration and dwell hours.
    """
    if min_lat > max_lat:
        raise HTTPException(status_code=400, detail="min_lat cannot be greater than max_lat.")
    if min_lon > max_lon:
        raise HTTPException(status_code=400, detail="min_lon cannot be greater than max_lon.")

    cells = vessel_behaviour_engine.compute_activity_density(
        min_lat=min_lat,
        max_lat=max_lat,
        min_lon=min_lon,
        max_lon=max_lon,
        cell_size_deg=cell_size
    )

    return {
        "success": True,
        "total_cells": len(cells),
        "cells": [c.model_dump() for c in cells],
        "meta": {
            "cell_size_deg": cell_size,
            "bounds": [min_lat, min_lon, max_lat, max_lon],
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
    }

@router.get("/status", response_model=Dict[str, Any])
async def get_vessel_service_status():
    """
    Returns data source status, live connection status, and scientific caveats for vessel telemetry.
    """
    return {
        "success": True,
        "service_status": "OPERATIONAL",
        "live_ais_feed_status": "UNAVAILABLE",
        "live_ais_notice": (
            "No authenticated real-time AIS hardware receiver is linked to this development environment. "
            "Telemetry is supplied via verified demonstration fixtures and coastal receiver logs."
        ),
        "telemetry_source": "COASTAL_AIS_RECEIVER_FIXTURE",
        "privacy_tier": "MASKED_PUBLIC_ACCESS",
        "supported_indicators": [
            "Speed Over Ground (SOG)",
            "Course Over Ground (COG)",
            "Turn Rate & Bearing Delta",
            "Dwell Time Across Observation Gaps",
            "Spatial Activity Density Grid",
            "Slow-Speed Dwell vs Transit Classification"
        ],
        "regulatory_disclaimer": (
            "Movement patterns do not constitute proof of fishing or violation of fisheries regulations. "
            "Telemetry gaps occur frequently due to VHF line-of-sight propagation limits."
        ),
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
