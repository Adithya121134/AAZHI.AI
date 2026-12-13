import logging
from datetime import datetime, timezone
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Query, HTTPException, status
from pydantic import BaseModel, Field

from app.schemas.marine import MarineObservation, ProviderStatusDto, IngestionSummaryDto
from app.data_adapters import (
    OpenMeteoMarineAdapter,
    IncoisPfzAdapter,
    MosdacSatelliteAdapter,
    CopernicusMarineAdapter,
    AdapterError
)
from app.discovery.pfz_discovery import pfz_discovery_engine, PFZCandidateZone

logger = logging.getLogger("aazhi.api.marine")
router = APIRouter(prefix="/api/v1/marine", tags=["Marine Intelligence & Observations"])

# Instantiate registry of adapters
adapters = {
    "OPEN_METEO_MARINE": OpenMeteoMarineAdapter(),
    "INCOIS_PFZ": IncoisPfzAdapter(),
    "ISRO_MOSDAC": MosdacSatelliteAdapter(),
    "COPERNICUS_MARINE": CopernicusMarineAdapter()
}

# In-memory storage for ingested observations & run summaries
_observations_cache: List[MarineObservation] = []
_ingestion_history: List[IngestionSummaryDto] = []

class IngestionRequest(BaseModel):
    provider_id: Optional[str] = Field(None, description="Target provider ID or null to run all operational providers")
    latitude: float = Field(9.28, ge=-90.0, le=90.0, description="Center latitude (default: Mandapam 9.28N)")
    longitude: float = Field(79.12, ge=-180.0, le=180.0, description="Center longitude (default: Mandapam 79.12E)")

@router.get("/observations", response_model=Dict[str, Any])
async def get_marine_observations(
    provider_id: Optional[str] = Query(None, description="Filter by provider ID"),
    variable_name: Optional[str] = Query(None, description="Filter by variable (e.g. significant_wave_height, sst)"),
    freshness: Optional[str] = Query(None, description="Filter by status: LIVE, CACHED, STALE, DEMO"),
    min_lat: Optional[float] = Query(None, ge=-90.0, le=90.0, description="Minimum latitude"),
    max_lat: Optional[float] = Query(None, ge=-90.0, le=90.0, description="Maximum latitude"),
    min_lon: Optional[float] = Query(None, ge=-180.0, le=180.0, description="Minimum longitude"),
    max_lon: Optional[float] = Query(None, ge=-180.0, le=180.0, description="Maximum longitude"),
    from_time: Optional[str] = Query(None, description="Filter observations >= from_time (ISO-8601)"),
    to_time: Optional[str] = Query(None, description="Filter observations <= to_time (ISO-8601)"),
    limit: int = Query(50, ge=1, le=200, description="Maximum records to return"),
    offset: int = Query(0, ge=0, description="Pagination offset")
):
    """
    Returns normalized marine observations with spatial coordinates,
    physical variables, provenance envelope, and freshness classification.
    """
    global _observations_cache

    # If cache is empty, automatically seed from primary operational adapter
    if not _observations_cache:
        try:
            omm_obs = await adapters["OPEN_METEO_MARINE"].fetch_observations()
            incois_obs = await adapters["INCOIS_PFZ"].fetch_observations()
            _observations_cache.extend(omm_obs)
            _observations_cache.extend(incois_obs)
        except Exception as exc:
            logger.warning(f"Initial observation seed warning: {exc}")

    filtered = _observations_cache

    if provider_id:
        filtered = [o for o in filtered if o.source_id.upper() == provider_id.upper()]

    if variable_name:
        filtered = [o for o in filtered if variable_name in o.variables]

    if freshness:
        filtered = [o for o in filtered if o.freshness_status.upper() == freshness.upper()]

    def _coords(geom: Any) -> Optional[List[float]]:
        if not geom:
            return None
        if isinstance(geom, dict):
            c = geom.get("coordinates")
            return c if isinstance(c, list) and len(c) >= 2 else None
        if hasattr(geom, "coordinates"):
            c = geom.coordinates
            return c if isinstance(c, list) and len(c) >= 2 else None
        return None

    if min_lat is not None and max_lat is not None:
        if min_lat > max_lat:
            raise HTTPException(status_code=400, detail="min_lat cannot be greater than max_lat.")
        filtered = [
            o for o in filtered
            if _coords(o.geometry) is not None and min_lat <= _coords(o.geometry)[1] <= max_lat
        ]

    if min_lon is not None and max_lon is not None:
        if min_lon > max_lon:
            raise HTTPException(status_code=400, detail="min_lon cannot be greater than max_lon.")
        filtered = [
            o for o in filtered
            if _coords(o.geometry) is not None and min_lon <= _coords(o.geometry)[0] <= max_lon
        ]

    if from_time:
        try:
            from_dt = datetime.fromisoformat(from_time.replace("Z", "+00:00"))
            filtered = [
                o for o in filtered
                if datetime.fromisoformat(o.observation_timestamp.replace("Z", "+00:00")) >= from_dt
            ]
        except ValueError:
            raise HTTPException(status_code=400, detail="from_time must be a valid ISO-8601 string.")

    if to_time:
        try:
            to_dt = datetime.fromisoformat(to_time.replace("Z", "+00:00"))
            filtered = [
                o for o in filtered
                if datetime.fromisoformat(o.observation_timestamp.replace("Z", "+00:00")) <= to_dt
            ]
        except ValueError:
            raise HTTPException(status_code=400, detail="to_time must be a valid ISO-8601 string.")

    total = len(filtered)
    paged = filtered[offset : offset + limit]

    return {
        "success": True,
        "data": paged,
        "meta": {
            "total": total,
            "limit": limit,
            "offset": offset,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
    }

@router.get("/providers", response_model=Dict[str, Any])
async def list_marine_providers():
    """
    Returns the real health, availability status, documentation, and licensing
    for all external oceanographic & weather data providers.
    """
    statuses: List[ProviderStatusDto] = []
    for adapter in adapters.values():
        st = await adapter.get_provider_status()
        statuses.append(st)

    return {
        "success": True,
        "data": statuses,
        "meta": {
            "total_providers": len(statuses),
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
    }

@router.post("/ingest", response_model=Dict[str, Any])
async def trigger_data_ingestion(request: IngestionRequest):
    """
    Executes an on-demand data ingestion run from specified or all operational adapters.
    Validates, normalizes, deduplicates, and stores observations.
    """
    global _observations_cache, _ingestion_history

    target_adapters = (
        [adapters[request.provider_id]]
        if request.provider_id and request.provider_id in adapters
        else list(adapters.values())
    )

    run_summaries: List[IngestionSummaryDto] = []
    now = datetime.now(timezone.utc)

    for adapter in target_adapters:
        run_id = f"run-{adapter.provider_id.lower()}-{int(now.timestamp())}"
        summary = IngestionSummaryDto(
            run_id=run_id,
            provider_id=adapter.provider_id,
            dataset_id=adapter.dataset_id,
            status="RUNNING",
            started_at=now
        )

        try:
            bbox = {"latitude": request.latitude, "longitude": request.longitude}
            new_obs = await adapter.fetch_observations(bbox=bbox)
            summary.records_received = len(new_obs)

            # Deduplication & acceptance
            accepted = 0
            skipped = 0
            existing_ids = {o.observation_id for o in _observations_cache}

            for obs in new_obs:
                if obs.observation_id not in existing_ids:
                    _observations_cache.append(obs)
                    existing_ids.add(obs.observation_id)
                    accepted += 1
                else:
                    skipped += 1

            summary.records_accepted = accepted
            summary.records_skipped = skipped
            summary.status = "SUCCESS" if accepted > 0 or skipped > 0 else "PARTIAL"
            summary.completed_at = datetime.now(timezone.utc)

        except AdapterError as err:
            logger.error(f"Ingestion error for {adapter.provider_id}: {err}")
            summary.status = "FAILED"
            summary.error_message = str(err)
            summary.completed_at = datetime.now(timezone.utc)
        except Exception as exc:
            logger.error(f"Unexpected error for {adapter.provider_id}: {exc}")
            summary.status = "FAILED"
            summary.error_message = f"Unexpected failure: {exc}"
            summary.completed_at = datetime.now(timezone.utc)

        _ingestion_history.insert(0, summary)
        run_summaries.append(summary)

    return {
        "success": True,
        "data": {
            "summaries": run_summaries,
            "total_cached_observations": len(_observations_cache)
        },
        "meta": {
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
    }

@router.get("/ingest/status", response_model=Dict[str, Any])
async def get_ingestion_history(limit: int = Query(10, ge=1, le=50)):
    """Returns recent ingestion job records, counts, and error statuses."""
    return {
        "success": True,
        "data": _ingestion_history[:limit],
        "meta": {
            "total_runs": len(_ingestion_history),
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
    }

# --- Phase 6: Autonomous Potential Fishing Zone Discovery Endpoints ---

@router.get("/pfz/candidates", response_model=Dict[str, Any])
async def get_pfz_candidates(
    min_lat: Optional[float] = Query(None, ge=-90.0, le=90.0, description="Minimum latitude"),
    max_lat: Optional[float] = Query(None, ge=-90.0, le=90.0, description="Maximum latitude"),
    min_lon: Optional[float] = Query(None, ge=-180.0, le=180.0, description="Minimum longitude"),
    max_lon: Optional[float] = Query(None, ge=-180.0, le=180.0, description="Maximum longitude"),
    evidence_type: str = Query("ALL", description="ALL, OFFICIAL_INCOIS_ADVISORY, or AAZHI_DERIVED_CANDIDATE"),
    min_score: float = Query(0.0, ge=0.0, le=1.0, description="Minimum environmental suitability score"),
    limit: int = Query(50, ge=1, le=200, description="Maximum records to return"),
    offset: int = Query(0, ge=0, description="Pagination offset")
):
    """
    Returns candidate Potential Fishing Zones (PFZs) evaluated by the autonomous discovery engine.
    Strictly distinguishes official INCOIS advisories from AAZHI-derived candidates.
    Outputs environmental suitability index [0.0 - 1.0], not uncalibrated catch probabilities.
    """
    if min_lat is not None and max_lat is not None and min_lat > max_lat:
        raise HTTPException(status_code=400, detail="min_lat cannot be greater than max_lat.")
    if min_lon is not None and max_lon is not None and min_lon > max_lon:
        raise HTTPException(status_code=400, detail="min_lon cannot be greater than max_lon.")

    allowed_types = ["ALL", "OFFICIAL_INCOIS_ADVISORY", "AAZHI_DERIVED_CANDIDATE"]
    if evidence_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid evidence_type '{evidence_type}'. Must be one of {allowed_types}."
        )

    all_candidates = pfz_discovery_engine.discover_zones(
        min_lat=min_lat,
        max_lat=max_lat,
        min_lon=min_lon,
        max_lon=max_lon,
        evidence_type=evidence_type,
        min_score=min_score
    )

    total = len(all_candidates)
    paginated = all_candidates[offset: offset + limit]

    return {
        "success": True,
        "total": total,
        "limit": limit,
        "offset": offset,
        "candidates": [c.model_dump() for c in paginated],
        "meta": {
            "model_version": "aazhi-pfz-multi-criteria-v1.0",
            "evidence_separation": "Official INCOIS Bulletins and AAZHI-Derived Candidates are distinct categories.",
            "caveat": "Environmental suitability index reflects oceanographic convergence, NOT guaranteed catch volume or biomass.",
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
    }

@router.get("/pfz/candidates/{candidate_id}", response_model=Dict[str, Any])
async def get_pfz_candidate_detail(candidate_id: str):
    """
    Returns granular factor breakdown, contributing observations, confidence level,
    and boundary safety status for a specific candidate fishing zone.
    """
    all_candidates = pfz_discovery_engine.discover_zones(evidence_type="ALL", min_score=0.0)
    match = next((c for c in all_candidates if c.candidate_id == candidate_id), None)

    if not match:
        raise HTTPException(
            status_code=404,
            detail=f"Candidate zone '{candidate_id}' not found in active discovery catalog."
        )

    return {
        "success": True,
        "candidate": match.model_dump(),
        "meta": {
            "model_version": match.model_version,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
    }

@router.get("/pfz/status", response_model=Dict[str, Any])
async def get_pfz_discovery_status():
    """
    Returns operational status, model card parameters, and input availability for the discovery pipeline.
    """
    return {
        "success": True,
        "pipeline_status": "OPERATIONAL",
        "model_id": "spatial_unet_pfz_v1",
        "model_version": "aazhi-pfz-multi-criteria-v1.0",
        "criteria_weights": pfz_discovery_engine.DEFAULT_BASE_WEIGHTS,
        "supported_evidence_types": [
            {
                "type": "OFFICIAL_INCOIS_ADVISORY",
                "authority": "INCOIS Ministry of Earth Sciences",
                "status": "CACHED_BULLETIN_ACTIVE"
            },
            {
                "type": "AAZHI_DERIVED_CANDIDATE",
                "authority": "AAZHI Physical Oceanography Model (ECMWF + VEDAS)",
                "status": "OPERATIONAL"
            },
            {
                "type": "VESSEL_TELEMETRY_OBSERVED",
                "authority": "Coastal AIS Network Dwell-Time Grid",
                "status": "AUXILIARY_INSPECTION"
            },
            {
                "type": "CATCH_PROBABILITY",
                "authority": "Uncalibrated",
                "status": "UNAVAILABLE_NO_DOCK_SURVEY"
            }
        ],
        "limitations": "Scores reflect environmental suitability (SST, Chlorophyll, Currents, Depth). Not a biomass census or catch guarantee.",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }

from app.risk import (
    RiskAssessmentRequest,
    RiskAssessmentResponse,
    marine_risk_engine
)

@router.post("/risk/assess", response_model=RiskAssessmentResponse)
async def assess_marine_risk(payload: RiskAssessmentRequest):
    """
    Evaluates physical oceanographic hazards, wind/wave limits, and authoritative treaty boundaries.
    Safety rule: Absence of hazard observations never implies confirmed safety.
    """
    if payload.fetch_live_data and (payload.significant_wave_height_m is None or payload.wind_speed_knots is None):
        try:
            omm_obs = await adapters["OPEN_METEO_MARINE"].fetch_observations(
                bbox={"latitude": payload.latitude, "longitude": payload.longitude}
            )
            for obs in omm_obs:
                if payload.significant_wave_height_m is None and "wave_height" in obs.variables:
                    val = obs.variables["wave_height"].get("value")
                    if val is not None:
                        payload.significant_wave_height_m = float(val)
                if payload.wave_period_s is None and "wave_period" in obs.variables:
                    val = obs.variables["wave_period"].get("value")
                    if val is not None:
                        payload.wave_period_s = float(val)
        except Exception as e:
            logger.warning(f"Could not auto-fetch live observations for risk assessment: {e}")

    return marine_risk_engine.assess_risk(payload)

@router.get("/risk/assess", response_model=RiskAssessmentResponse)
async def assess_marine_risk_get(
    latitude: float = Query(..., ge=-90.0, le=90.0),
    longitude: float = Query(..., ge=-180.0, le=180.0),
    wind_speed_knots: Optional[float] = Query(None, ge=0.0),
    wind_gust_knots: Optional[float] = Query(None, ge=0.0),
    significant_wave_height_m: Optional[float] = Query(None, ge=0.0),
    wave_period_s: Optional[float] = Query(None, ge=0.0),
    cyclone_alert_level: Optional[str] = Query(None),
    distance_to_imbl_km: Optional[float] = Query(None, ge=0.0),
    fetch_live_data: bool = Query(True)
):
    """Query-parameter endpoint for marine risk assessment."""
    req = RiskAssessmentRequest(
        latitude=latitude,
        longitude=longitude,
        wind_speed_knots=wind_speed_knots,
        wind_gust_knots=wind_gust_knots,
        significant_wave_height_m=significant_wave_height_m,
        wave_period_s=wave_period_s,
        cyclone_alert_level=cyclone_alert_level,
        distance_to_imbl_km=distance_to_imbl_km,
        fetch_live_data=fetch_live_data
    )
    return await assess_marine_risk(req)


from app.geospatial import (
    GeofenceCheckRequest,
    GeofenceCheckResponse,
    geofence_engine
)


@router.post("/geofence/check", response_model=GeofenceCheckResponse)
async def check_geofence(payload: GeofenceCheckRequest):
    """
    Evaluates vessel proximity to authoritative maritime boundaries (IMBL) or custom geofences.
    Deterministic Haversine segment calculations and point-in-polygon verification.
    """
    return geofence_engine.check_geofence(payload)


@router.get("/geofence/check", response_model=GeofenceCheckResponse)
async def check_geofence_get(
    latitude: float = Query(..., ge=-90.0, le=90.0),
    longitude: float = Query(..., ge=-180.0, le=180.0),
    warning_buffer_km: float = Query(5.0, gt=0.0, le=100.0),
    danger_buffer_km: float = Query(2.0, gt=0.0, le=50.0),
    boundary_id: Optional[str] = Query("IMBL_1974_1976")
):
    """Query-parameter endpoint for maritime boundary geofence check."""
    req = GeofenceCheckRequest(
        latitude=latitude,
        longitude=longitude,
        warning_buffer_km=warning_buffer_km,
        danger_buffer_km=danger_buffer_km,
        boundary_id=boundary_id
    )
    return geofence_engine.check_geofence(req)


from app.routing import (
    RoutePlanningRequest,
    RoutePlanningResponse,
    route_planning_engine,
    Waypoint
)


@router.post("/routes/plan", response_model=RoutePlanningResponse)
async def plan_marine_routes(payload: RoutePlanningRequest):
    """
    Generates and ranks risk-aware marine routes between origin and destination.
    Evaluates Haversine distance, authoritative IMBL treaty boundaries, and regional sea state hazards.
    """
    return route_planning_engine.plan_routes(payload)


@router.get("/routes/plan", response_model=RoutePlanningResponse)
async def plan_marine_routes_get(
    origin_lat: float = Query(..., ge=-90.0, le=90.0),
    origin_lon: float = Query(..., ge=-180.0, le=180.0),
    dest_lat: float = Query(..., ge=-90.0, le=90.0),
    dest_lon: float = Query(..., ge=-180.0, le=180.0),
    preference: str = Query("LEAST_RISK"),
    warning_buffer_km: float = Query(5.0, gt=0.0, le=50.0),
    danger_buffer_km: float = Query(2.0, gt=0.0, le=25.0)
):
    """Query-parameter endpoint for marine route optimization."""
    pref = preference if preference in ["DIRECT", "LEAST_RISK", "MAX_CLEARANCE"] else "LEAST_RISK"
    req = RoutePlanningRequest(
        origin=Waypoint(latitude=origin_lat, longitude=origin_lon, name="Departure Harbor"),
        destination=Waypoint(latitude=dest_lat, longitude=dest_lon, name="Destination Zone"),
        preference=pref,
        warning_buffer_km=warning_buffer_km,
        danger_buffer_km=danger_buffer_km
    )
    return route_planning_engine.plan_routes(req)



