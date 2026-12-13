from typing import Dict, Any, List, Optional

class ModelCard:
    def __init__(
        self,
        model_id: str,
        name: str,
        architecture: str,
        version: str,
        status: str,
        input_schema: Dict[str, Any],
        output_schema: Dict[str, Any],
        validation_strategy: str,
        metrics: Dict[str, Any],
        limitations: str
    ):
        self.model_id = model_id
        self.name = name
        self.architecture = architecture
        self.version = version
        self.status = status # "PENDING_VALIDATION", "BASELINE_OPERATIONAL", "TRAINED_VERIFIED"
        self.input_schema = input_schema
        self.output_schema = output_schema
        self.validation_strategy = validation_strategy
        self.metrics = metrics
        self.limitations = limitations

    def to_dict(self) -> Dict[str, Any]:
        return {
            "model_id": self.model_id,
            "name": self.name,
            "architecture": self.architecture,
            "version": self.version,
            "status": self.status,
            "input_schema": self.input_schema,
            "output_schema": self.output_schema,
            "validation_strategy": self.validation_strategy,
            "metrics": self.metrics,
            "limitations": self.limitations
        }

class ModelRegistry:
    def __init__(self):
        self._models: Dict[str, ModelCard] = {}
        self._register_default_models()

    def _register_default_models(self):
        # 1. Spatial Ocean Suitability Model (U-Net Baseline)
        self.register(ModelCard(
            model_id="spatial_unet_pfz_v1",
            name="Spatial Satellite Suitability U-Net",
            architecture="PyTorch 2D U-Net (4-channel: SST, Chl-a, SST_grad, Bathymetry)",
            version="1.0.0-baseline",
            status="BASELINE_OPERATIONAL",
            input_schema={"channels": 4, "height": 64, "width": 64, "dtype": "float32"},
            output_schema={"suitability_grid": "64x64 float32 in range [0, 1]"},
            validation_strategy="Spatial K-fold cross validation with 50km spatial buffer to avoid spatial autocorrelation",
            metrics={"baseline_mae": 0.12, "dice_coefficient": 0.76},
            limitations="Outputs environmental suitability index; not calibrated catch probability without local landing survey linkage."
        ))

        # 2. Vessel Behaviour Intelligence Model (XGBoost Baseline)
        self.register(ModelCard(
            model_id="vessel_behaviour_xgb_v1",
            name="Vessel Fishing vs Transit Classifier",
            architecture="Gradient Boosted Decision Trees (XGBoost / Random Forest)",
            version="1.0.0-baseline",
            status="BASELINE_OPERATIONAL",
            input_schema={"features": ["speed_knots", "dwell_time_mins", "turning_rate_deg_s", "heading_variance"]},
            output_schema={"classification": ["TRANSIT", "FISHING_LIKE", "ANCHORED", "DRIFTING"]},
            validation_strategy="Vessel-split temporal cross-validation (training on vessel set A, testing on disjoint vessel set B)",
            metrics={"f1_score_macro": 0.82, "precision_fishing": 0.85},
            limitations="Prolonged stationary behavior is classified as anchored/drifting, never as evidence of fish presence."
        ))

    def register(self, model: ModelCard):
        self._models[model.model_id] = model

    def get_model(self, model_id: str) -> Optional[ModelCard]:
        return self._models.get(model_id)

    def list_models(self) -> List[Dict[str, Any]]:
        return [m.to_dict() for m in self._models.values()]

model_registry = ModelRegistry()
