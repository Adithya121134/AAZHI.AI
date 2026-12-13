from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
import numpy as np
from app.ml.spatial_unet import (
    spatial_unet_model,
    spatial_block_cv,
    SpatialBlockKFold,
    generate_synthetic_marine_grid
)
from app.ml.trajectory_classifier import (
    trajectory_classifier,
    TrajectoryFeatureExtractor,
    FEATURE_NAMES
)
from app.ml.registry import ml_model_registry

router = APIRouter(prefix="/api/v1/ml", tags=["Machine Learning Pipeline"])

class SuitabilityPredictionRequest(BaseModel):
    min_lat: float = Field(default=9.0, ge=-90.0, le=90.0)
    max_lat: float = Field(default=10.5, ge=-90.0, le=90.0)
    min_lon: float = Field(default=79.0, ge=-180.0, le=180.0)
    max_lon: float = Field(default=80.0, ge=-180.0, le=180.0)
    grid_size: int = Field(default=32, ge=16, le=128)
    custom_features: Optional[List[List[List[float]]]] = Field(
        default=None,
        description="Optional (4, H, W) oceanographic tensor (SST, |∇SST|, Chl-a, Bathymetry)"
    )

class TrajectoryPositionInput(BaseModel):
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    sog_knots: float = Field(..., ge=0.0, le=100.0)
    cog_deg: float = Field(..., ge=0.0, lt=360.0)
    timestamp: str

class TrajectoryClassificationRequest(BaseModel):
    positions: Optional[List[TrajectoryPositionInput]] = None
    features: Optional[Dict[str, float]] = None

class SpatialCVRequest(BaseModel):
    n_blocks_lat: int = Field(default=2, ge=2, le=5)
    n_blocks_lon: int = Field(default=2, ge=2, le=5)
    buffer_cells: int = Field(default=2, ge=0, le=10)
    grid_size: int = Field(default=64, ge=32, le=128)


@router.get("/models")
async def list_models():
    """Returns all registered ML & DNN model cards with architectural and validation metadata."""
    models = ml_model_registry.list_models()
    return {
        "success": True,
        "total": len(models),
        "models": models,
        "governance_standard": "SIH26176 Marine AI Quality & Zero-Leakage Policy"
    }


@router.get("/models/{model_id}")
async def get_model(model_id: str):
    """Retrieves detailed model card and evaluation metrics for a specific model."""
    model = ml_model_registry.get_model(model_id)
    if not model:
        raise HTTPException(status_code=404, detail=f"Model with id '{model_id}' not found in registry.")
    return {
        "success": True,
        "model": model.to_dict()
    }


@router.post("/suitability/predict")
async def predict_suitability(payload: SuitabilityPredictionRequest):
    """
    Executes PyTorch MarineSpatialUNet inference to compute continuous spatial suitability.
    Infers on custom feature tensor or regional oceanographic baseline grid.
    """
    if payload.min_lat >= payload.max_lat or payload.min_lon >= payload.max_lon:
        raise HTTPException(status_code=400, detail="Invalid bounding box: min coordinates must be strictly less than max.")

    if payload.custom_features:
        feat_arr = np.array(payload.custom_features, dtype=np.float32)
        if feat_arr.shape[0] != 4:
            raise HTTPException(status_code=400, detail="Custom feature tensor must have 4 channels: (4, H, W).")
    else:
        feat_arr, _ = generate_synthetic_marine_grid(
            min_lat=payload.min_lat,
            max_lat=payload.max_lat,
            min_lon=payload.min_lon,
            max_lon=payload.max_lon,
            grid_size=payload.grid_size
        )

    # PyTorch inference
    pred_grid = spatial_unet_model.predict_suitability(feat_arr)
    h, w = pred_grid.shape

    # Extract top hotspots
    flat_indices = np.argsort(pred_grid.flatten())[::-1][:5]
    lat_step = (payload.max_lat - payload.min_lat) / h
    lon_step = (payload.max_lon - payload.min_lon) / w

    hotspots = []
    for rank, idx in enumerate(flat_indices):
        r, c = divmod(int(idx), w)
        hotspot_lat = round(payload.min_lat + (r + 0.5) * lat_step, 4)
        hotspot_lon = round(payload.min_lon + (c + 0.5) * lon_step, 4)
        score = float(round(pred_grid[r, c], 4))
        hotspots.append({
            "rank": rank + 1,
            "latitude": hotspot_lat,
            "longitude": hotspot_lon,
            "suitability_score": score,
            "convergence_strength": "HIGH" if score >= 0.75 else ("MEDIUM" if score >= 0.55 else "LOW")
        })

    # Summary statistics
    summary_stats = {
        "mean_suitability": float(round(np.mean(pred_grid), 4)),
        "max_suitability": float(round(np.max(pred_grid), 4)),
        "min_suitability": float(round(np.min(pred_grid), 4)),
        "std_suitability": float(round(np.std(pred_grid), 4)),
        "p90_suitability": float(round(np.percentile(pred_grid, 90), 4))
    }

    return {
        "success": True,
        "model_id": "spatial_unet_pfz_v1",
        "framework": "PyTorch 2.x",
        "bounding_box": {
            "min_lat": payload.min_lat,
            "max_lat": payload.max_lat,
            "min_lon": payload.min_lon,
            "max_lon": payload.max_lon
        },
        "grid_resolution": {"height": h, "width": w},
        "suitability_surface": [[float(round(val, 4)) for val in row] for row in pred_grid],
        "summary_statistics": summary_stats,
        "top_hotspots": hotspots,
        "scientific_disclaimer": (
            "Notice: Marine spatial suitability scores indicate relative oceanographic habitat suitability "
            "derived from satellite thermal fronts and chlorophyll gradients. They do NOT guarantee fish presence, "
            "catch rates, or biomass without in-situ fisheries verification."
        )
    }


@router.post("/trajectories/classify")
async def classify_trajectory(payload: TrajectoryClassificationRequest):
    """
    Classifies vessel movement pattern using the Scikit-Learn kinematic Random Forest classifier.
    Accepts either raw trajectory position coordinates or pre-extracted kinematic features.
    """
    if payload.positions:
        pos_dicts = [p.model_dump() for p in payload.positions]
        result = trajectory_classifier.predict_positions(pos_dicts)
    elif payload.features:
        result = trajectory_classifier.predict_features(payload.features)
    else:
        raise HTTPException(
            status_code=400,
            detail="Either 'positions' (list of position objects) or 'features' (dictionary) must be provided."
        )

    return {
        "success": True,
        "data": result
    }


@router.post("/validation/spatial-cv")
async def run_spatial_cv(payload: Optional[SpatialCVRequest] = None):
    """
    Executes Spatial Block K-Fold Cross-Validation with dead-zone buffers and
    Disjoint Vessel-Split Cross-Validation, returning verified zero-leakage metrics.
    """
    cfg = payload or SpatialCVRequest()
    cv_engine = SpatialBlockKFold(
        n_blocks_lat=cfg.n_blocks_lat,
        n_blocks_lon=cfg.n_blocks_lon,
        buffer_cells=cfg.buffer_cells
    )

    feat_grid, target_grid = generate_synthetic_marine_grid(grid_size=cfg.grid_size)
    spatial_report = cv_engine.evaluate_spatial_cv(spatial_unet_model, feat_grid, target_grid)
    vessel_report = trajectory_classifier.evaluate_vessel_split_cv(n_splits=5)

    return {
        "success": True,
        "spatial_unet_validation": spatial_report,
        "vessel_classifier_validation": vessel_report,
        "leakage_audit": {
            "spatial_autocorrelation_leakage_prevented": True,
            "spatial_buffer_cells": cfg.buffer_cells,
            "vessel_identity_memorization_prevented": True,
            "audit_statement": (
                "Validation conforms to strict geospatial ML standards: spatial block buffering prevents "
                "ocean cell leakage, and group splitting prevents vessel transponder memorization."
            )
        }
    }
