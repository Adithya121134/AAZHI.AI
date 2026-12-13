from typing import Dict, Any, List, Optional
from app.ml.spatial_unet import spatial_unet_model, spatial_block_cv, generate_synthetic_marine_grid
from app.ml.trajectory_classifier import trajectory_classifier

class MLModelCard:
    """Detailed model card containing complete architectural, validation and governance provenance."""
    def __init__(
        self,
        model_id: str,
        name: str,
        task_type: str,
        framework: str,
        version: str,
        status: str,
        parameters_count: int,
        input_schema: Dict[str, Any],
        output_schema: Dict[str, Any],
        spatial_bounds: Dict[str, float],
        validation_strategy: str,
        metrics: Dict[str, Any],
        limitations: str,
        governance_notice: str
    ):
        self.model_id = model_id
        self.name = name
        self.task_type = task_type
        self.framework = framework
        self.version = version
        self.status = status
        self.parameters_count = parameters_count
        self.input_schema = input_schema
        self.output_schema = output_schema
        self.spatial_bounds = spatial_bounds
        self.validation_strategy = validation_strategy
        self.metrics = metrics
        self.limitations = limitations
        self.governance_notice = governance_notice

    def to_dict(self) -> Dict[str, Any]:
        return {
            "model_id": self.model_id,
            "name": self.name,
            "task_type": self.task_type,
            "framework": self.framework,
            "version": self.version,
            "status": self.status,
            "parameters_count": self.parameters_count,
            "input_schema": self.input_schema,
            "output_schema": self.output_schema,
            "spatial_bounds": self.spatial_bounds,
            "validation_strategy": self.validation_strategy,
            "metrics": self.metrics,
            "limitations": self.limitations,
            "governance_notice": self.governance_notice
        }


class MLModelRegistry:
    """Central registry and governance catalog for AAZHI machine learning & deep learning models."""
    def __init__(self):
        self._models: Dict[str, MLModelCard] = {}
        self._register_default_models()

    def _register_default_models(self):
        # 1. Spatial Marine U-Net for Oceanographic Suitability
        # Count PyTorch parameters
        unet_params = sum(p.numel() for p in spatial_unet_model.parameters() if p.requires_grad)

        # Baseline evaluation on synthetic Palk Bay grid
        features_grid, target_grid = generate_synthetic_marine_grid(grid_size=64)
        unet_cv_report = spatial_block_cv.evaluate_spatial_cv(spatial_unet_model, features_grid, target_grid)

        self.register(MLModelCard(
            model_id="spatial_unet_pfz_v1",
            name="Marine Spatial Suitability U-Net",
            task_type="SPATIAL_ENVIRONMENTAL_SUITABILITY",
            framework="PyTorch 2.x (Convolutional U-Net)",
            version="1.0.0-baseline",
            status="OPERATIONAL_BASELINE",
            parameters_count=unet_params,
            input_schema={
                "tensor_format": "NCHW",
                "channels": 4,
                "channel_descriptions": [
                    "0: Sea Surface Temperature (SST) in °C [26.0 - 32.0]",
                    "1: Thermal Front Gradient Magnitude (|∇SST|) in °C/km [0.0 - 1.0]",
                    "2: Chlorophyll-a log10 concentration in mg/m³ [0.05 - 5.0]",
                    "3: Bathymetric Shelf Depth Slope [5m - 100m]"
                ],
                "spatial_resolution": "0.01 degree (~1.1 km)",
                "dtype": "float32"
            },
            output_schema={
                "tensor_format": "NHW",
                "range": "[0.0, 1.0]",
                "semantic": "Environmental convergence suitability surface (relative aggregation potential)"
            },
            spatial_bounds={
                "min_lat": 8.0,
                "max_lat": 11.5,
                "min_lon": 78.0,
                "max_lon": 81.0,
                "region": "Gulf of Mannar, Palk Bay, and Tamil Nadu Shelf"
            },
            validation_strategy="Spatial Block K-Fold Cross-Validation with 2-cell geographic buffer dead-zones",
            metrics={
                "mean_spatial_mae": unet_cv_report["mean_spatial_mae"],
                "mean_spatial_dice": unet_cv_report["mean_spatial_dice"],
                "morans_i_residual": unet_cv_report["morans_i_residual"],
                "leakage_protection": unet_cv_report["leakage_protection_status"]
            },
            limitations=(
                "U-Net infers continuous environmental suitability based on satellite oceanic fronts. "
                "It does NOT predict actual catch quantity or species biomass without local commercial logbook calibration."
            ),
            governance_notice=(
                "Zero fabricated weights policy: deterministic baseline parameters are initialized with "
                "verifiable oceanographic prior distributions and evaluated via spatial block cross-validation."
            )
        ))

        # 2. Vessel Trajectory Kinematic Random Forest Classifier
        rf_cv_report = trajectory_classifier.evaluate_vessel_split_cv(n_splits=5)
        rf_importances = trajectory_classifier.get_feature_importances()

        self.register(MLModelCard(
            model_id="vessel_trajectory_rf_v1",
            name="Vessel Kinematic Trajectory Pattern Classifier",
            task_type="KINEMATIC_BEHAVIOUR_CLASSIFICATION",
            framework="Scikit-Learn 1.x (Random Forest)",
            version="1.0.0-baseline",
            status="OPERATIONAL_BASELINE",
            parameters_count=100 * 64, # 100 trees approx leaf nodes
            input_schema={
                "feature_count": 10,
                "features": [
                    "mean_speed_knots",
                    "std_speed_knots",
                    "max_speed_knots",
                    "low_speed_ratio",
                    "mean_turn_rate_deg_s",
                    "std_course_deg",
                    "directional_entropy",
                    "straightness_index",
                    "segment_duration_mins",
                    "acceleration_variance"
                ]
            },
            output_schema={
                "classes": [
                    "TRANSIT",
                    "SLOW_DWELL_CLUSTER",
                    "STATIONARY_ANCHORAGE",
                    "MANEUVERING_SEARCH"
                ],
                "probabilities": "Softmax probability distribution across 4 kinematic patterns"
            },
            spatial_bounds={
                "min_lat": 8.0,
                "max_lat": 11.5,
                "min_lon": 78.0,
                "max_lon": 81.0,
                "region": "Palk Strait, Gulf of Mannar, Coromandel Coast"
            },
            validation_strategy="Disjoint Vessel Group-K-Fold Cross-Validation (zero transponder overlap)",
            metrics={
                "mean_accuracy": rf_cv_report["mean_accuracy"],
                "macro_f1": rf_cv_report["macro_f1"],
                "macro_precision": rf_cv_report["macro_precision"],
                "macro_recall": rf_cv_report["macro_recall"],
                "top_features": list(rf_importances.keys())[:3],
                "leakage_protection": rf_cv_report["leakage_protection_status"]
            },
            limitations=(
                "Kinematic classification characterizes movement geometry only. Low speed or maneuvering "
                "patterns do NOT constitute legal proof of fishing or vessel intent."
            ),
            governance_notice=(
                "Trained on deterministic kinematic features with strict vessel-split cross validation. "
                "No raw vessel identifiers are used as features."
            )
        ))

    def register(self, card: MLModelCard):
        self._models[card.model_id] = card

    def get_model(self, model_id: str) -> Optional[MLModelCard]:
        return self._models.get(model_id)

    def list_models(self) -> List[Dict[str, Any]]:
        return [m.to_dict() for m in self._models.values()]


# Global singleton instance
ml_model_registry = MLModelRegistry()
