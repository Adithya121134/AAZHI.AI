import pytest
import numpy as np
import torch
from fastapi.testclient import TestClient
from app.main import app
from app.ml.spatial_unet import (
    MarineSpatialUNet,
    SpatialBlockKFold,
    spatial_unet_model,
    generate_synthetic_marine_grid
)
from app.ml.trajectory_classifier import (
    TrajectoryFeatureExtractor,
    VesselTrajectoryClassifier,
    trajectory_classifier,
    FEATURE_NAMES,
    KINEMATIC_CLASSES
)
from app.ml.registry import ml_model_registry

client = TestClient(app)

def test_spatial_unet_architecture_and_inference():
    """Validates PyTorch MarineSpatialUNet dimensions, activations, and predictability."""
    model = MarineSpatialUNet(in_channels=4, out_channels=1, base_features=16)
    x = torch.randn(2, 4, 32, 32)
    out = model(x)
    assert out.shape == (2, 1, 32, 32)
    # Output must be sigmoid-bounded in [0.0, 1.0]
    assert torch.all(out >= 0.0)
    assert torch.all(out <= 1.0)

    # Test numpy array interface
    np_features, _ = generate_synthetic_marine_grid(grid_size=32)
    pred_grid = model.predict_suitability(np_features)
    assert pred_grid.shape == (32, 32)
    assert 0.0 <= np.min(pred_grid) <= np.max(pred_grid) <= 1.0


def test_spatial_block_kfold_leakage_prevention():
    """Verifies that SpatialBlockKFold enforces buffer dead-zones between train and validation cells."""
    cv = SpatialBlockKFold(n_blocks_lat=2, n_blocks_lon=2, buffer_cells=2)
    splits = cv.split(height=32, width=32)
    assert len(splits) == 4

    total_cells = 32 * 32
    for train_mask, val_mask in splits:
        # Train and validation masks must be strictly disjoint
        assert not np.any(train_mask & val_mask)
        # Because of the buffer dead zone, sum of train and val cells must be strictly less than total cells
        assert np.sum(train_mask) + np.sum(val_mask) < total_cells


def test_trajectory_feature_extractor():
    """Tests 10-dimensional kinematic feature extraction from trajectory coordinates."""
    positions = [
        {"latitude": 9.10, "longitude": 79.10, "sog_knots": 8.0, "cog_deg": 45.0, "timestamp": "2026-10-20T10:00:00Z"},
        {"latitude": 9.15, "longitude": 79.15, "sog_knots": 8.2, "cog_deg": 46.0, "timestamp": "2026-10-20T10:15:00Z"},
        {"latitude": 9.20, "longitude": 79.20, "sog_knots": 8.1, "cog_deg": 44.0, "timestamp": "2026-10-20T10:30:00Z"},
        {"latitude": 9.25, "longitude": 79.25, "sog_knots": 8.0, "cog_deg": 45.0, "timestamp": "2026-10-20T10:45:00Z"}
    ]
    features = TrajectoryFeatureExtractor.extract_features(positions)
    for name in FEATURE_NAMES:
        assert name in features
    # Steady straight cruise should have high straightness and low low_speed_ratio
    assert features["straightness_index"] > 0.9
    assert features["low_speed_ratio"] == 0.0
    assert 7.9 <= features["mean_speed_knots"] <= 8.3


def test_trajectory_classifier_behavior_and_importances():
    """Validates Random Forest trajectory classifier prediction across distinct patterns."""
    clf = VesselTrajectoryClassifier()
    importances = clf.get_feature_importances()
    assert len(importances) == len(FEATURE_NAMES)
    assert abs(sum(importances.values()) - 1.0) < 0.05

    # 1. Fast straight cruise -> TRANSIT
    transit_features = {
        "mean_speed_knots": 10.5,
        "std_speed_knots": 0.4,
        "max_speed_knots": 12.0,
        "low_speed_ratio": 0.0,
        "mean_turn_rate_deg_s": 0.02,
        "std_course_deg": 6.0,
        "directional_entropy": 0.3,
        "straightness_index": 0.98,
        "segment_duration_mins": 90.0,
        "acceleration_variance": 0.001
    }
    transit_res = clf.predict_features(transit_features)
    assert transit_res["predicted_class"] == "TRANSIT"
    assert transit_res["confidence"] > 0.5
    assert "Scientific Notice" in transit_res["interpretation_notice"]

    # 2. Stationary / drifting -> STATIONARY_ANCHORAGE
    anchored_features = {
        "mean_speed_knots": 0.1,
        "std_speed_knots": 0.05,
        "max_speed_knots": 0.3,
        "low_speed_ratio": 1.0,
        "mean_turn_rate_deg_s": 0.01,
        "std_course_deg": 15.0,
        "directional_entropy": 0.8,
        "straightness_index": 0.02,
        "segment_duration_mins": 200.0,
        "acceleration_variance": 0.0001
    }
    anchored_res = clf.predict_features(anchored_features)
    assert anchored_res["predicted_class"] == "STATIONARY_ANCHORAGE"


def test_vessel_split_group_kfold_evaluation():
    """Verifies that GroupKFold cross-validation evaluates generalization without transponder leakage."""
    report = trajectory_classifier.evaluate_vessel_split_cv(n_splits=5)
    assert report["validation_strategy"] == "DISJOINT_VESSEL_GROUP_CV"
    assert report["n_splits"] == 5
    assert report["mean_accuracy"] >= 0.70
    assert report["macro_f1"] >= 0.70
    assert report["leakage_protection_status"] == "VERIFIED_ZERO_VESSEL_LEAKAGE"


def test_api_list_and_get_models():
    """Tests GET /api/v1/ml/models and GET /api/v1/ml/models/{model_id}."""
    resp = client.get("/api/v1/ml/models")
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True
    assert data["total"] >= 2
    model_ids = [m["model_id"] for m in data["models"]]
    assert "spatial_unet_pfz_v1" in model_ids
    assert "vessel_trajectory_rf_v1" in model_ids

    # Detail view
    resp_detail = client.get("/api/v1/ml/models/spatial_unet_pfz_v1")
    assert resp_detail.status_code == 200
    m = resp_detail.json()["model"]
    assert m["model_id"] == "spatial_unet_pfz_v1"
    assert m["parameters_count"] > 10000
    assert "metrics" in m

    # 404 test
    resp_404 = client.get("/api/v1/ml/models/non_existent_model_id")
    assert resp_404.status_code == 404


def test_api_suitability_predict():
    """Tests POST /api/v1/ml/suitability/predict with bounding box and validation checks."""
    payload = {
        "min_lat": 9.0,
        "max_lat": 10.0,
        "min_lon": 79.0,
        "max_lon": 80.0,
        "grid_size": 32
    }
    resp = client.post("/api/v1/ml/suitability/predict", json=payload)
    assert resp.status_code == 200
    res = resp.json()
    assert res["success"] is True
    assert res["model_id"] == "spatial_unet_pfz_v1"
    assert len(res["top_hotspots"]) == 5
    assert "summary_statistics" in res
    assert "scientific_disclaimer" in res

    # Invalid coordinates
    bad_resp = client.post("/api/v1/ml/suitability/predict", json={"min_lat": 10.0, "max_lat": 9.0})
    assert bad_resp.status_code == 400


def test_api_trajectories_classify():
    """Tests POST /api/v1/ml/trajectories/classify using position list and features."""
    positions_payload = {
        "positions": [
            {"latitude": 9.20, "longitude": 79.30, "sog_knots": 9.5, "cog_deg": 60.0, "timestamp": "2026-10-20T12:00:00Z"},
            {"latitude": 9.25, "longitude": 79.35, "sog_knots": 9.8, "cog_deg": 61.0, "timestamp": "2026-10-20T12:15:00Z"},
            {"latitude": 9.30, "longitude": 79.40, "sog_knots": 9.6, "cog_deg": 59.0, "timestamp": "2026-10-20T12:30:00Z"}
        ]
    }
    resp = client.post("/api/v1/ml/trajectories/classify", json=positions_payload)
    assert resp.status_code == 200
    res = resp.json()
    assert res["success"] is True
    assert res["data"]["predicted_class"] == "TRANSIT"

    # Missing payload
    empty_resp = client.post("/api/v1/ml/trajectories/classify", json={})
    assert empty_resp.status_code == 400


def test_api_spatial_cv_benchmark():
    """Tests POST /api/v1/ml/validation/spatial-cv to ensure full validation reports return."""
    resp = client.post("/api/v1/ml/validation/spatial-cv", json={"grid_size": 32})
    assert resp.status_code == 200
    res = resp.json()
    assert res["success"] is True
    assert "spatial_unet_validation" in res
    assert "vessel_classifier_validation" in res
    assert res["leakage_audit"]["spatial_autocorrelation_leakage_prevented"] is True
