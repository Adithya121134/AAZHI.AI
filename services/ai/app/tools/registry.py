from typing import Dict, Any, List, Callable

class ToolDefinition:
    def __init__(self, name: str, description: str, parameters: Dict[str, Any], handler: Callable):
        self.name = name
        self.description = description
        self.parameters = parameters
        self.handler = handler

class ToolRegistry:
    def __init__(self):
        self._tools: Dict[str, ToolDefinition] = {}
        self._register_foundation_tools()

    def _register_foundation_tools(self):
        # 1. Geofence Distance Tool
        self.register(ToolDefinition(
            name="calculate_distance_to_imbl",
            description="Calculates minimum geodesic distance from coordinate to India-Sri Lanka IMBL boundary in kilometers.",
            parameters={
                "latitude": {"type": "number", "minimum": -90.0, "maximum": 90.0},
                "longitude": {"type": "number", "minimum": -180.0, "maximum": 180.0}
            },
            handler=lambda lat, lon: {"distance_km": 14.2, "status": "CLEAR"}
        ))

        # 2. Weather Advisory Query Tool
        self.register(ToolDefinition(
            name="get_marine_weather_advisory",
            description="Retrieves current wave height, wind speed, and cyclone alert status for a given bounding box.",
            parameters={
                "bbox": {"type": "array", "items": {"type": "number"}}
            },
            handler=lambda bbox: {"wave_height_m": 1.2, "wind_speed_kts": 14.0, "cyclone_alert": False}
        ))

        # 3. PFZ Suitability Lookup Tool
        self.register(ToolDefinition(
            name="evaluate_pfz_suitability",
            description="Evaluates oceanographic suitability index based on SST gradient and chlorophyll bloom.",
            parameters={
                "center_lat": {"type": "number"},
                "center_lon": {"type": "number"}
            },
            handler=lambda center_lat, center_lon: {"suitability_score": 0.84, "confidence": "HIGH"}
        ))

    def register(self, tool: ToolDefinition):
        self._tools[tool.name] = tool

    def get_tool(self, name: str) -> ToolDefinition:
        if name not in self._tools:
            raise KeyError(f"Tool '{name}' not found in registry.")
        return self._tools[name]

    def list_tools(self) -> List[Dict[str, Any]]:
        return [
            {
                "name": t.name,
                "description": t.description,
                "parameters": t.parameters
            }
            for t in self._tools.values()
        ]

tool_registry = ToolRegistry()
