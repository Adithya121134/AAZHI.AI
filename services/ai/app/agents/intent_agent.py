import re
import time
from typing import Optional, Tuple
from app.agents.base import BaseMarineAgent, AgentState
from app.schemas.agent_contracts import UserIntent, BoundingBox, AgentExecutionStep

class IntentUnderstandingAgent(BaseMarineAgent):
    """
    Role 1: Intent Understanding Agent
    Converts raw multilingual user query into a validated, typed UserIntent structure.
    Strictly validates coordinates and geographical bounds.
    """
    def __init__(self):
        super().__init__(
            name="Intent Understanding Specialist",
            role="intent_understanding",
            description="Analyzes multilingual marine requests, validates coordinates, and infers operational intent.",
            allowed_tools=["regex_parser", "bounds_validator", "language_detector"]
        )

    def _detect_language(self, query: str) -> str:
        # Check for Tamil unicode range [\u0B80-\u0BFF]
        tamil_chars = len(re.findall(r'[\u0B80-\u0BFF]', query))
        return "ta" if tamil_chars > 2 else "en"

    def _extract_coordinates(self, query: str) -> Optional[Tuple[float, float]]:
        # Match patterns like "9.2N, 79.3E", "9.25, 79.15", "lat: 9.1, lon: 79.2"
        coord_pat = re.compile(
            r'(-?\d+(?:\.\d+)?)\s*°?\s*([NS])?[\s,;]+(-?\d+(?:\.\d+)?)\s*°?\s*([EW])?',
            re.IGNORECASE
        )
        match = coord_pat.search(query)
        if match:
            v1, d1, v2, d2 = match.groups()
            lat = float(v1)
            lon = float(v2)
            if d1 and d1.upper() == 'S': lat = -lat
            if d2 and d2.upper() == 'W': lon = -lon
            return lat, lon
        return None

    def _infer_intent(self, query: str) -> str:
        q_lower = query.lower()
        
        # Check emergency / distress first
        if any(w in q_lower or w in query for w in ['sos', 'emergency', 'distress', 'help', 'ஆபத்து', 'உதவி']):
            return "WEATHER_HAZARD_ASSESSMENT"

        # Check route / navigation
        if any(w in q_lower or w in query for w in ['route', 'waypoint', 'navigate', 'course', 'வழித்தடம்', 'பாதை']):
            return "ROUTE_PLANNING"

        # Check vessel tracking
        if any(w in q_lower or w in query for w in ['vessel', 'boat', 'fleet', 'trawler', 'ais', 'படகு', 'கப்பல்']):
            if any(w in q_lower or w in query for w in ['fish', 'pfz', 'மண்டலம்']):
                return "COMPREHENSIVE_MISSION"
            return "VESSEL_TRACKING"

        # Check PFZ / fishing
        if any(w in q_lower or w in query for w in ['fish', 'pfz', 'catch', 'tuna', 'pelagic', 'மீன்', 'மீன்பிடி']):
            return "PFZ_DISCOVERY"

        # Check weather / hazard
        if any(w in q_lower or w in query for w in ['weather', 'wave', 'wind', 'cyclone', 'storm', 'வானிலை', 'அலை', 'புயல்', 'காற்றடி']):
            return "WEATHER_HAZARD_ASSESSMENT"

        return "COMPREHENSIVE_MISSION"

    async def execute(self, state: AgentState) -> AgentState:
        t0 = time.perf_counter()
        query = state.user_query.strip()
        detected = self._detect_language(query)
        lang = detected if detected == "ta" else (state.user_language if state.user_language != "en" else detected)

        # Check if coordinates were extracted from query
        coords = self._extract_coordinates(query)
        bbox = state.bounding_box

        validation_passed = True
        validation_error = None

        if coords:
            lat, lon = coords
            if not (-90.0 <= lat <= 90.0 and -180.0 <= lon <= 180.0):
                validation_passed = False
                validation_error = f"Extracted coordinate ({lat}, {lon}) is out of global range [-90..90, -180..180]."
            else:
                # Create localized bounding box around point (+/- 0.5 deg)
                bbox = BoundingBox(
                    min_lat=round(max(-90.0, lat - 0.5), 4),
                    max_lat=round(min(90.0, lat + 0.5), 4),
                    min_lon=round(max(-180.0, lon - 0.5), 4),
                    max_lon=round(min(180.0, lon + 0.5), 4)
                )
        elif not bbox:
            # Regional operational default: Palk Bay & Gulf of Mannar
            bbox = BoundingBox(min_lat=9.0, max_lat=10.5, min_lon=79.0, max_lon=80.0)

        # Validate bounding box coordinates if present
        if bbox and (bbox.min_lat >= bbox.max_lat or bbox.min_lon >= bbox.max_lon):
            validation_passed = False
            validation_error = f"Invalid bounding box: min coordinates ({bbox.min_lat}, {bbox.min_lon}) must be strictly less than max ({bbox.max_lat}, {bbox.max_lon})."

        intent_type = self._infer_intent(query)
        urgency = "HIGH" if any(w in query.lower() for w in ['urgent', 'warning', 'storm', 'hazard', 'அவசரம்']) else "STANDARD"

        user_intent = UserIntent(
            intent_type=intent_type,
            raw_query=query,
            language=lang,
            bounding_box=bbox if validation_passed else None,
            urgency=urgency,
            confidence=0.95 if validation_passed else 0.4,
            validation_passed=validation_passed,
            validation_error=validation_error
        )

        state.intent = user_intent
        state.user_language = lang
        state.bounding_box = bbox if validation_passed else None

        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        step = AgentExecutionStep(
            step_number=len(state.execution_steps) + 1,
            agent_role="intent_understanding",
            status="COMPLETED" if validation_passed else "FAILED",
            tools_invoked=["regex_parser", "bounds_validator", "language_detector"],
            input_summary=f"Query: '{query[:60]}...'",
            output_summary=f"Intent: {intent_type}, Language: {lang}, Bounds: [{bbox.min_lat}..{bbox.max_lat}, {bbox.min_lon}..{bbox.max_lon}]" if bbox else f"Intent: {intent_type}, Language: {lang}, Bounds: None (Validation Failed)",
            duration_ms=round(elapsed_ms, 2),
            error=validation_error
        )
        state.add_step(step)

        if not validation_passed:
            state.error = validation_error

        return state
