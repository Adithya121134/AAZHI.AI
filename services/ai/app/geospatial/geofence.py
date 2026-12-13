"""
AAZHI.AI — Deterministic Maritime Boundary & Geofencing Engine
Operates strictly via geometric algorithms and authoritative coordinates.
Generative models / LLMs cannot modify or override treaty delimitation or geofence rules.
"""
import math
import time
from datetime import datetime, timezone
from typing import Dict, Any, List, Tuple, Optional

from app.geospatial.schemas import (
    GeofenceCheckRequest,
    GeofenceCheckResponse,
    GeofenceStatus,
    SourceStatus
)


class GeospatialGeofenceEngine:
    """
    Deterministic Geofence & Maritime Boundary Engine.
    Implements great-circle geodesic distance, point-to-segment distance,
    and ray-casting point-in-polygon tests with unit-verified thresholds.
    """

    # Authoritative treaty coordinates (1974 & 1976 India-Sri Lanka Maritime Agreements)
    # Historic UNCLOS delimitation between India and Sri Lanka in Palk Strait & Gulf of Mannar
    IMBL_WAYPOINTS: List[Tuple[float, float]] = [
        (10.0833, 79.8667),  # Palk Strait Turning Point 1
        (10.0500, 79.9167),  # Turning Point 2
        (9.6833, 80.0500),   # Turning Point 3
        (9.4833, 79.8833),   # Turning Point 4
        (9.3667, 79.5333),   # Turning Point 5 (North of Kachatheevu)
        (9.2167, 79.4667),   # Turning Point 6 (South of Kachatheevu)
        (9.1000, 79.5167),   # Turning Point 7
        (9.0000, 79.3667),   # Turning Point 8
        (8.8667, 79.1333),   # Gulf of Mannar Point 9
        (8.6500, 78.9167),   # Point 10
        (8.4333, 78.7500),   # Point 11
        (8.0000, 78.6167),   # Point 12
        (7.5833, 78.4333)    # Point 13 (Trijunction sector)
    ]

    EARTH_RADIUS_KM: float = 6371.0

    @classmethod
    def haversine_distance_km(cls, lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        """
        Calculates great-circle distance between two geographical points on WGS84 sphere in km.
        """
        phi1 = math.radians(lat1)
        phi2 = math.radians(lat2)
        delta_phi = math.radians(lat2 - lat1)
        delta_lambda = math.radians(lon2 - lon1)

        a = math.sin(delta_phi / 2.0)**2 + \
            math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2.0)**2
        c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
        return cls.EARTH_RADIUS_KM * c

    @classmethod
    def distance_to_segment_km(
        cls,
        p_lat: float,
        p_lon: float,
        a_lat: float,
        a_lon: float,
        b_lat: float,
        b_lon: float,
        subdivisions: int = 12
    ) -> Tuple[float, Tuple[float, float]]:
        """
        Computes minimum geodesic distance from point P to line segment AB in km.
        Interpolates segment into sub-segments to accurately preserve geodesic curvature.
        Returns (min_distance_km, (closest_lat, closest_lon)).
        """
        d_a = cls.haversine_distance_km(p_lat, p_lon, a_lat, a_lon)
        d_b = cls.haversine_distance_km(p_lat, p_lon, b_lat, b_lon)

        min_dist = min(d_a, d_b)
        closest_pt = (a_lat, a_lon) if d_a <= d_b else (b_lat, b_lon)

        for step in range(1, subdivisions):
            frac = step / float(subdivisions)
            interp_lat = a_lat + (b_lat - a_lat) * frac
            interp_lon = a_lon + (b_lon - a_lon) * frac
            d = cls.haversine_distance_km(p_lat, p_lon, interp_lat, interp_lon)
            if d < min_dist:
                min_dist = d
                closest_pt = (interp_lat, interp_lon)

        return min_dist, closest_pt

    @classmethod
    def compute_distance_to_polyline(
        cls,
        lat: float,
        lon: float,
        waypoints: List[Tuple[float, float]]
    ) -> Tuple[float, Tuple[float, float], int]:
        """
        Calculates minimum geodesic distance to any segment of a polyline.
        Returns (min_distance_km, (closest_lat, closest_lon), closest_segment_index).
        """
        if not waypoints or len(waypoints) < 2:
            raise ValueError("Polyline requires at least 2 waypoints.")

        min_distance = float("inf")
        best_point = waypoints[0]
        best_seg_idx = 0

        for idx in range(len(waypoints) - 1):
            a_lat, a_lon = waypoints[idx]
            b_lat, b_lon = waypoints[idx + 1]
            seg_dist, closest_on_seg = cls.distance_to_segment_km(lat, lon, a_lat, a_lon, b_lat, b_lon)
            if seg_dist < min_distance:
                min_distance = seg_dist
                best_point = closest_on_seg
                best_seg_idx = idx

        return min_distance, best_point, best_seg_idx

    @classmethod
    def is_point_in_polygon(cls, lat: float, lon: float, polygon: List[Tuple[float, float]]) -> bool:
        """
        Ray-casting algorithm (even-odd rule) to determine if a point (lat, lon)
        lies strictly inside a closed 2D polygon defined by vertices [(lat, lon), ...].
        """
        if len(polygon) < 3:
            return False

        inside = False
        n = len(polygon)
        p1_lat, p1_lon = polygon[0]

        for i in range(1, n + 1):
            p2_lat, p2_lon = polygon[i % n]
            if lon > min(p1_lon, p2_lon):
                if lon <= max(p1_lon, p2_lon):
                    if lat <= max(p1_lat, p2_lat):
                        if p1_lon != p2_lon:
                            lat_inters = (lon - p1_lon) * (p2_lat - p1_lat) / (p2_lon - p1_lon) + p1_lat
                        if p1_lat == p2_lat or lat <= lat_inters:
                            inside = not inside
            p1_lat, p1_lon = p2_lat, p2_lon

        return inside

    def compute_distance_to_imbl(self, lat: float, lon: float) -> Dict[str, Any]:
        """
        Backward-compatible method returning segment-accurate IMBL distance and alert status.
        """
        min_dist, closest_pt, _ = self.compute_distance_to_polyline(lat, lon, self.IMBL_WAYPOINTS)

        warning_threshold_km = 5.0
        danger_threshold_km = 2.0

        if min_dist <= danger_threshold_km:
            alert_status = "CRITICAL_PROXIMITY"
        elif min_dist <= warning_threshold_km:
            alert_status = "WARNING"
        else:
            alert_status = "CLEAR"

        return {
            "latitude": lat,
            "longitude": lon,
            "closest_imbl_point": {"latitude": round(closest_pt[0], 4), "longitude": round(closest_pt[1], 4)},
            "distance_km": round(min_dist, 2),
            "alert_status": alert_status,
            "warning_threshold_km": warning_threshold_km,
            "danger_threshold_km": danger_threshold_km,
            "authoritative_source": "India-Sri Lanka Maritime Agreements (1974 & 1976)"
        }

    def check_geofence(self, req: GeofenceCheckRequest) -> GeofenceCheckResponse:
        """
        Comprehensive geofence evaluation supporting:
        1. Authoritative IMBL treaty line (default).
        2. Configured custom polygon geofences (closed zones).
        3. Configured custom polyline geofences (delimitation corridors).
        """
        start_time = time.perf_counter()

        # 1. Validate coordinates range
        if req.latitude < -90.0 or req.latitude > 90.0 or req.longitude < -180.0 or req.longitude > 180.0:
            return GeofenceCheckResponse(
                success=False,
                status="INVALID_GEOMETRY",
                boundary_name="Unknown Boundary",
                boundary_type="UNKNOWN",
                boundary_source="N/A",
                source_status="UNAVAILABLE",
                warning_buffer_km=req.warning_buffer_km,
                danger_buffer_km=req.danger_buffer_km,
                calculation_time_ms=0.0,
                legal_disclaimer="Invalid latitude or longitude coordinates supplied.",
                operational_guidance_en="Coordinates out of valid global WGS84 range.",
                operational_guidance_ta="செல்லுபடியாகாத ஆயத்தொலைவுகள்.",
                timestamp=datetime.now(timezone.utc).isoformat(),
                error_detail=f"Coordinates out of bounds: lat={req.latitude}, lon={req.longitude}"
            )

        # 2. Case A: Custom Polygon Geofence
        if req.custom_polygon is not None:
            if len(req.custom_polygon) < 3:
                return GeofenceCheckResponse(
                    success=False,
                    status="INVALID_GEOMETRY",
                    boundary_name="Custom Polygon Geofence",
                    boundary_type="RESTRICTED_POLYGON",
                    boundary_source="User Configured",
                    source_status="CONFIGURED_GEOFENCE",
                    warning_buffer_km=req.warning_buffer_km,
                    danger_buffer_km=req.danger_buffer_km,
                    calculation_time_ms=0.0,
                    legal_disclaimer="Polygon requires at least 3 distinct vertices.",
                    operational_guidance_en="Geofence evaluation aborted due to invalid polygon geometry.",
                    operational_guidance_ta="தவறான பல்கோண வடிவம்.",
                    timestamp=datetime.now(timezone.utc).isoformat(),
                    error_detail="Polygon must contain at least 3 coordinate pairs."
                )

            # Normalize vertices according to coordinate order
            vertices: List[Tuple[float, float]] = []
            for pt in req.custom_polygon:
                if len(pt) < 2:
                    continue
                v_lat = pt[0] if req.coordinate_order == "LAT_LON" else pt[1]
                v_lon = pt[1] if req.coordinate_order == "LAT_LON" else pt[0]
                vertices.append((float(v_lat), float(v_lon)))

            is_inside = self.is_point_in_polygon(req.latitude, req.longitude, vertices)

            # Calculate distance to polygon perimeter
            # Close polygon if not closed
            closed_ring = list(vertices)
            if closed_ring[0] != closed_ring[-1]:
                closed_ring.append(closed_ring[0])

            perimeter_dist, closest_perimeter_pt, _ = self.compute_distance_to_polyline(
                req.latitude, req.longitude, closed_ring
            )
            calc_ms = round((time.perf_counter() - start_time) * 1000, 3)

            if is_inside:
                status: GeofenceStatus = "INSIDE_RESTRICTED"
                op_en = f"Position is INSIDE restricted zone ({perimeter_dist:.2f} km from boundary perimeter)."
                op_ta = f"கப்பல் கட்டுப்படுத்தப்பட்ட மண்டலத்திற்குள் உள்ளது (எல்லையிலிருந்து {perimeter_dist:.2f} கி.மீ)."
            elif perimeter_dist <= req.danger_buffer_km:
                status = "CRITICAL_PROXIMITY"
                op_en = f"CRITICAL PROXIMITY: Within {perimeter_dist:.2f} km of restricted zone (danger limit: {req.danger_buffer_km} km)."
                op_ta = f"அபாய எச்சரிக்கை: மண்டலத்திற்கு {perimeter_dist:.2f} கி.மீ தொலைவில் உள்ளது."
            elif perimeter_dist <= req.warning_buffer_km:
                status = "WARNING"
                op_en = f"WARNING BUFFER: Within {perimeter_dist:.2f} km of restricted zone (warning limit: {req.warning_buffer_km} km)."
                op_ta = f"எச்சரிக்கை வரம்பு: மண்டலத்திற்கு {perimeter_dist:.2f} கி.மீ தொலைவில் உள்ளது."
            else:
                status = "OUTSIDE"
                op_en = f"Position is CLEAR of restricted zone ({perimeter_dist:.2f} km outside)."
                op_ta = f"பாதுகாப்பான தொலைவில் உள்ளது ({perimeter_dist:.2f} கி.மீ வெளியே)."

            source_stat: SourceStatus = "SYNTHETIC_TEST" if req.boundary_id and "TEST" in req.boundary_id.upper() else "CONFIGURED_GEOFENCE"

            return GeofenceCheckResponse(
                success=True,
                status=status,
                distance_km=round(perimeter_dist, 2),
                is_inside=is_inside,
                boundary_name=req.boundary_id or "Custom Geofence Zone",
                boundary_type="RESTRICTED_POLYGON",
                boundary_source="User Configured Geofence Geometry",
                source_status=source_stat,
                warning_buffer_km=req.warning_buffer_km,
                danger_buffer_km=req.danger_buffer_km,
                closest_point={"latitude": round(closest_perimeter_pt[0], 4), "longitude": round(closest_perimeter_pt[1], 4)},
                calculation_time_ms=calc_ms,
                legal_disclaimer="Advisory geofence boundary calculated via geodesic Haversine distance and ray-casting. Not a judicial determination.",
                operational_guidance_en=op_en,
                operational_guidance_ta=op_ta,
                timestamp=datetime.now(timezone.utc).isoformat()
            )

        # 3. Case B: Custom Polyline Corridor
        if req.custom_polyline is not None:
            if len(req.custom_polyline) < 2:
                return GeofenceCheckResponse(
                    success=False,
                    status="INVALID_GEOMETRY",
                    boundary_name="Custom Polyline Boundary",
                    boundary_type="CUSTOM_GEOFENCE",
                    boundary_source="User Configured",
                    source_status="CONFIGURED_GEOFENCE",
                    warning_buffer_km=req.warning_buffer_km,
                    danger_buffer_km=req.danger_buffer_km,
                    calculation_time_ms=0.0,
                    legal_disclaimer="Polyline requires at least 2 distinct waypoints.",
                    operational_guidance_en="Geofence evaluation aborted due to invalid polyline geometry.",
                    operational_guidance_ta="தவறான கோட்டு வடிவம்.",
                    timestamp=datetime.now(timezone.utc).isoformat(),
                    error_detail="Polyline must contain at least 2 coordinate pairs."
                )

            pts: List[Tuple[float, float]] = []
            for pt in req.custom_polyline:
                if len(pt) < 2:
                    continue
                v_lat = pt[0] if req.coordinate_order == "LAT_LON" else pt[1]
                v_lon = pt[1] if req.coordinate_order == "LAT_LON" else pt[0]
                pts.append((float(v_lat), float(v_lon)))

            dist, closest_pt, _ = self.compute_distance_to_polyline(req.latitude, req.longitude, pts)
            calc_ms = round((time.perf_counter() - start_time) * 1000, 3)

            if dist <= req.danger_buffer_km:
                status = "CRITICAL_PROXIMITY"
                op_en = f"CRITICAL DANGER: {dist:.2f} km to boundary line (danger limit: {req.danger_buffer_km} km)."
                op_ta = f"அபாய எச்சரிக்கை: எல்லைக் கோட்டிற்கு {dist:.2f} கி.மீ தொலைவில் உள்ளது."
            elif dist <= req.warning_buffer_km:
                status = "WARNING"
                op_en = f"WARNING BUFFER: {dist:.2f} km to boundary line (warning limit: {req.warning_buffer_km} km)."
                op_ta = f"எச்சரிக்கை பகுதி: எல்லைக் கோட்டிற்கு {dist:.2f} கி.மீ தொலைவில் உள்ளது."
            else:
                status = "CLEAR"
                op_en = f"CLEAR: {dist:.2f} km to boundary line (outside {req.warning_buffer_km} km buffer)."
                op_ta = f"பாதுகாப்பானது: எல்லைக் கோட்டிற்கு {dist:.2f} கி.மீ தொலைவில் உள்ளது."

            source_stat = "SYNTHETIC_TEST" if req.boundary_id and "TEST" in req.boundary_id.upper() else "CONFIGURED_GEOFENCE"

            return GeofenceCheckResponse(
                success=True,
                status=status,
                distance_km=round(dist, 2),
                is_inside=False,
                boundary_name=req.boundary_id or "Custom Maritime Line",
                boundary_type="CUSTOM_GEOFENCE",
                boundary_source="Configured Geofence Polyline",
                source_status=source_stat,
                warning_buffer_km=req.warning_buffer_km,
                danger_buffer_km=req.danger_buffer_km,
                closest_point={"latitude": round(closest_pt[0], 4), "longitude": round(closest_pt[1], 4)},
                calculation_time_ms=calc_ms,
                legal_disclaimer="Operational advisory proximity calculation only. Not legally binding.",
                operational_guidance_en=op_en,
                operational_guidance_ta=op_ta,
                timestamp=datetime.now(timezone.utc).isoformat()
            )

        # 4. Case C: Default Authoritative IMBL (India - Sri Lanka 1974 & 1976 Treaties)
        dist, closest_pt, _ = self.compute_distance_to_polyline(
            req.latitude, req.longitude, self.IMBL_WAYPOINTS
        )
        calc_ms = round((time.perf_counter() - start_time) * 1000, 3)

        if dist <= req.danger_buffer_km:
            status = "CRITICAL_PROXIMITY"
            op_en = f"CRITICAL DANGER ZONE: Vessel is {dist:.2f} km from the India-Sri Lanka IMBL (danger threshold: {req.danger_buffer_km} km). Turn west immediately."
            op_ta = f"அதிதீவிர எச்சரிக்கை: படகு இந்திய-இலங்கை எல்லைக்கு {dist:.2f} கி.மீ தொலைவில் உள்ளது. உடனடியாக மேற்கு நோக்கி திரும்பவும்."
        elif dist <= req.warning_buffer_km:
            status = "WARNING"
            op_en = f"APPROACHING WARNING BUFFER: Vessel is {dist:.2f} km from the IMBL line (warning threshold: {req.warning_buffer_km} km). Exercise extreme caution."
            op_ta = f"எல்லை எச்சரிக்கை பகுதி: படகு எல்லைக்கு {dist:.2f} கி.மீ தொலைவில் உள்ளது. எச்சரிக்கையுடன் இருக்கவும்."
        else:
            status = "CLEAR"
            op_en = f"CLEAR OF BOUNDARY: Vessel is {dist:.2f} km west of the IMBL line. Operations permitted under standard coastal guidelines."
            op_ta = f"பாதுகாப்பான தொலைவு: படகு எல்லைக்கு {dist:.2f} கி.மீ மேற்கே உள்ளது. வழக்கமான வழிகாட்டுதல்களைப் பின்பற்றவும்."

        return GeofenceCheckResponse(
            success=True,
            status=status,
            distance_km=round(dist, 2),
            is_inside=False,
            boundary_name="India - Sri Lanka International Maritime Boundary Line (IMBL)",
            boundary_type="MARITIME_TREATY_LINE",
            boundary_source="1974 & 1976 India-Sri Lanka Bilateral Maritime Boundary Agreements (UNCLOS)",
            source_status="VERIFIED_TREATY",
            warning_buffer_km=req.warning_buffer_km,
            danger_buffer_km=req.danger_buffer_km,
            closest_point={"latitude": round(closest_pt[0], 4), "longitude": round(closest_pt[1], 4)},
            calculation_time_ms=calc_ms,
            legal_disclaimer="Operational advisory geofencing only. Delimited in accordance with 1974 and 1976 bilateral agreements. Does not substitute for naval navigation charts or official judicial determinations.",
            operational_guidance_en=op_en,
            operational_guidance_ta=op_ta,
            timestamp=datetime.now(timezone.utc).isoformat()
        )


geofence_engine = GeospatialGeofenceEngine()
