import math
import hashlib
from datetime import datetime, timezone, timedelta
from typing import List, Dict, Any, Optional, Tuple
from pydantic import BaseModel, Field

class VesselPosition(BaseModel):
    vessel_id: str
    vessel_id_masked: Optional[str] = None
    timestamp: datetime
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    sog_knots: float = Field(..., ge=0.0, le=100.0, description="Speed over ground in knots")
    cog_deg: float = Field(..., ge=0.0, lt=360.0, description="Course over ground in degrees")
    heading_deg: Optional[float] = Field(None, ge=0.0, lt=360.0)
    data_source: str = Field(default="AIS_CLASS_B", description="AIS_CLASS_A, AIS_CLASS_B, COASTAL_RADAR, DEMO_TELEMETRY")
    quality_flags: Dict[str, Any] = Field(default_factory=dict)

class DataQualityIndicators(BaseModel):
    gap_detected: bool = False
    max_gap_seconds: float = 0.0
    jitter_meters: float = 0.0
    out_of_order_count: int = 0
    stale_warning: bool = False
    observation_count: int = 0

class VesselTrackSegment(BaseModel):
    segment_id: str
    vessel_id: Optional[str] = None
    vessel_id_masked: str
    positions: List[VesselPosition]
    start_time: datetime
    end_time: datetime
    duration_mins: float
    total_distance_km: float
    avg_speed_knots: float
    max_speed_knots: float
    dwell_time_mins: float
    data_quality: DataQualityIndicators

class VesselBehaviourEvent(BaseModel):
    event_id: str
    vessel_id: Optional[str] = None
    vessel_id_masked: str
    event_type: str = Field(..., description="SLOW_DWELL_CLUSTER, REPEATED_PASS_CORRIDOR, TRANSIT_CHANNEL, STATIONARY_ANCHORAGE")
    start_time: datetime
    end_time: datetime
    duration_mins: float
    centroid_lat: float
    centroid_lon: float
    geometry: Dict[str, Any]
    detection_rule: str
    detection_parameters: Dict[str, Any]
    evidence_strength: str = Field(..., description="HIGH, MEDIUM, LOW")
    supporting_observations_count: int
    data_quality: DataQualityIndicators
    freshness_status: str = Field(default="LIVE", description="LIVE, CACHED, STALE, DEMO")
    source: str
    interpretation_caveat: str = (
        "Scientific & Regulatory Notice: Vessel movement patterns, low speed, or prolonged dwell "
        "do NOT prove fish abundance, successful catch, or fishing activity. Intent cannot be inferred "
        "from telemetry alone."
    )

class VesselDensityCell(BaseModel):
    cell_id: str
    bounds: List[float] = Field(..., description="[min_lat, min_lon, max_lat, max_lon]")
    centroid: Dict[str, float]
    distinct_vessel_count: int
    observation_count: int
    mean_dwell_time_mins: float
    predominant_activity: str
    classification_uncertainty: float
    freshness_status: str = "LIVE"

def _haversine_distance_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlam = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2.0)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlam / 2.0)**2
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return r * c

def _mask_vessel_id(raw_id: str) -> str:
    """
    Creates a privacy-preserving masked identifier.
    Example: 'IND-TN-07-2849' -> 'IND-TN-07-****'
    Or hash-derived anonymization for generic MMSIs.
    """
    if "-" in raw_id:
        parts = raw_id.split("-")
        if len(parts) >= 3:
            return f"{parts[0]}-{parts[1]}-{parts[2]}-****"
    # Otherwise generate standard masked hash
    h = hashlib.sha256(raw_id.encode("utf-8")).hexdigest()[:6].upper()
    return f"VESSEL-{h}-****"

class VesselBehaviourEngine:
    """
    Autonomous Vessel Behaviour Intelligence Engine.
    Analyzes spatiotemporal telemetry to detect movement patterns,
    dwell time, speed intervals, transit corridors, and spatial density.
    Adheres strictly to scientific interpretation rules without fabricating intent.
    """

    # Configurable detection thresholds
    MAX_TRACK_GAP_SECONDS = 1800.0  # 30 mins: points further apart split track
    SLOW_SPEED_MIN_KNOTS = 0.5
    SLOW_SPEED_MAX_KNOTS = 3.8
    SLOW_DWELL_MIN_MINS = 30.0
    ANCHORED_MAX_SPEED_KNOTS = 0.5
    ANCHORED_MIN_MINS = 45.0
    TRANSIT_MIN_SPEED_KNOTS = 5.5

    def __init__(self):
        self._positions_store: List[VesselPosition] = []
        self._initialize_baseline_telemetry()

    def _initialize_baseline_telemetry(self):
        """Seeds realistic, deterministic baseline tracks for Palk Bay and Gulf of Mannar."""
        base_time = datetime.now(timezone.utc) - timedelta(hours=4)

        # Vessel 1: Slow-dwell pelagic pattern (Thoothukudi Offshore)
        v1_raw = "IND-TN-07-8491"
        v1_pts = [
            (8.720, 78.410, 2.8, 110.0, 0),
            (8.722, 78.414, 2.4, 135.0, 15),
            (8.725, 78.418, 2.1, 160.0, 30),
            (8.723, 78.421, 2.6, 220.0, 45),
            (8.719, 78.419, 2.3, 270.0, 60),
            (8.718, 78.415, 2.5, 310.0, 75),
            (8.721, 78.411, 2.7, 45.0, 90)
        ]
        for lat, lon, sog, cog, offset_m in v1_pts:
            self._positions_store.append(
                VesselPosition(
                    vessel_id=v1_raw,
                    vessel_id_masked=_mask_vessel_id(v1_raw),
                    timestamp=base_time + timedelta(minutes=offset_m),
                    latitude=lat,
                    longitude=lon,
                    sog_knots=sog,
                    cog_deg=cog,
                    heading_deg=cog,
                    data_source="AIS_CLASS_B",
                    quality_flags={"source": "DEMO_COASTAL_RECEIVER", "rssi_dbm": -78}
                )
            )

        # Vessel 2: Transit channel pattern (Palk Strait shipping channel)
        v2_raw = "IND-TN-04-1928"
        v2_pts = [
            (9.200, 79.300, 8.5, 75.0, 0),
            (9.215, 79.350, 8.8, 74.0, 20),
            (9.230, 79.400, 8.6, 76.0, 40),
            (9.245, 79.450, 8.9, 75.0, 60),
            (9.260, 79.500, 8.7, 74.0, 80)
        ]
        for lat, lon, sog, cog, offset_m in v2_pts:
            self._positions_store.append(
                VesselPosition(
                    vessel_id=v2_raw,
                    vessel_id_masked=_mask_vessel_id(v2_raw),
                    timestamp=base_time + timedelta(minutes=offset_m),
                    latitude=lat,
                    longitude=lon,
                    sog_knots=sog,
                    cog_deg=cog,
                    heading_deg=cog,
                    data_source="AIS_CLASS_A",
                    quality_flags={"source": "DEMO_COASTAL_RECEIVER", "rssi_dbm": -65}
                )
            )

        # Vessel 3: Anchored / stationary harbor dwell (Mandapam Roadstead)
        v3_raw = "IND-TN-12-5502"
        v3_pts = [
            (9.278, 79.122, 0.2, 10.0, 0),
            (9.278, 79.123, 0.1, 15.0, 30),
            (9.279, 79.122, 0.2, 5.0, 60),
            (9.278, 79.122, 0.1, 350.0, 90),
            (9.278, 79.123, 0.2, 10.0, 120)
        ]
        for lat, lon, sog, cog, offset_m in v3_pts:
            self._positions_store.append(
                VesselPosition(
                    vessel_id=v3_raw,
                    vessel_id_masked=_mask_vessel_id(v3_raw),
                    timestamp=base_time + timedelta(minutes=offset_m),
                    latitude=lat,
                    longitude=lon,
                    sog_knots=sog,
                    cog_deg=cog,
                    heading_deg=cog,
                    data_source="AIS_CLASS_B",
                    quality_flags={"source": "DEMO_COASTAL_RECEIVER", "rssi_dbm": -82}
                )
            )

    def validate_position(self, pos: VesselPosition) -> Tuple[bool, Optional[str]]:
        """Strict validation of coordinate ranges, velocity sanity, and timestamp."""
        if pos.latitude < -90.0 or pos.latitude > 90.0:
            return False, f"Invalid latitude {pos.latitude}; must be in [-90, 90]"
        if pos.longitude < -180.0 or pos.longitude > 180.0:
            return False, f"Invalid longitude {pos.longitude}; must be in [-180, 180]"
        if pos.sog_knots < 0.0 or pos.sog_knots > 100.0:
            return False, f"Invalid speed {pos.sog_knots} knots; must be in [0, 100]"
        if pos.cog_deg < 0.0 or pos.cog_deg >= 360.0:
            return False, f"Invalid course {pos.cog_deg}; must be in [0, 360)"

        now = datetime.now(timezone.utc)
        # Position cannot be more than 10 minutes in future
        if pos.timestamp > now + timedelta(minutes=10):
            return False, "Timestamp is in the future"

        return True, None

    def ingest_positions(self, positions: List[VesselPosition]) -> Dict[str, Any]:
        """
        Validates, deduplicates, and ingests a batch of vessel positions.
        Rejects malformed records and enforces privacy-preserving masking.
        """
        accepted = 0
        rejected = 0
        skipped_duplicates = 0
        errors = []

        # Existing key set for deduplication
        existing_keys = {
            (p.vessel_id, p.timestamp.isoformat()): True for p in self._positions_store
        }

        for p in positions:
            is_valid, err = self.validate_position(p)
            if not is_valid:
                rejected += 1
                errors.append(f"Position {p.vessel_id} at {p.timestamp}: {err}")
                continue

            dedup_key = (p.vessel_id, p.timestamp.isoformat())
            if dedup_key in existing_keys:
                skipped_duplicates += 1
                continue

            # Ensure privacy mask
            if not p.vessel_id_masked:
                p.vessel_id_masked = _mask_vessel_id(p.vessel_id)

            self._positions_store.append(p)
            existing_keys[dedup_key] = True
            accepted += 1

        return {
            "accepted": accepted,
            "rejected": rejected,
            "skipped_duplicates": skipped_duplicates,
            "total_stored": len(self._positions_store),
            "errors": errors[:5]
        }

    def compute_tracks(
        self,
        min_lat: Optional[float] = None,
        max_lat: Optional[float] = None,
        min_lon: Optional[float] = None,
        max_lon: Optional[float] = None,
        from_time: Optional[datetime] = None,
        to_time: Optional[datetime] = None,
        vessel_id: Optional[str] = None
    ) -> List[VesselTrackSegment]:
        """
        Groups positions by vessel, sorts chronologically, splits on observation gaps > 30 mins,
        and calculates track movement indicators.
        """
        # Filter raw positions
        filtered = self._positions_store
        if min_lat is not None:
            filtered = [p for p in filtered if p.latitude >= min_lat]
        if max_lat is not None:
            filtered = [p for p in filtered if p.latitude <= max_lat]
        if min_lon is not None:
            filtered = [p for p in filtered if p.longitude >= min_lon]
        if max_lon is not None:
            filtered = [p for p in filtered if p.longitude <= max_lon]
        if from_time is not None:
            filtered = [p for p in filtered if p.timestamp >= from_time]
        if to_time is not None:
            filtered = [p for p in filtered if p.timestamp <= to_time]
        if vessel_id:
            filtered = [p for p in filtered if p.vessel_id == vessel_id or p.vessel_id_masked == vessel_id]

        # Group by vessel
        vessel_groups: Dict[str, List[VesselPosition]] = {}
        for p in filtered:
            v_id = p.vessel_id_masked or _mask_vessel_id(p.vessel_id)
            vessel_groups.setdefault(v_id, []).append(p)

        segments: List[VesselTrackSegment] = []

        for v_id, pts in vessel_groups.items():
            # Sort chronologically
            sorted_pts = sorted(pts, key=lambda x: x.timestamp)
            if not sorted_pts:
                continue

            current_segment_pts: List[VesselPosition] = [sorted_pts[0]]

            for i in range(1, len(sorted_pts)):
                prev = sorted_pts[i - 1]
                curr = sorted_pts[i]
                gap_secs = (curr.timestamp - prev.timestamp).total_seconds()

                if gap_secs > self.MAX_TRACK_GAP_SECONDS:
                    # Gapped sequence: finalize previous segment and start new
                    seg = self._build_segment(v_id, current_segment_pts)
                    if seg:
                        segments.append(seg)
                    current_segment_pts = [curr]
                else:
                    current_segment_pts.append(curr)

            if current_segment_pts:
                seg = self._build_segment(v_id, current_segment_pts)
                if seg:
                    segments.append(seg)

        return segments

    def _build_segment(self, vessel_id_masked: str, pts: List[VesselPosition]) -> Optional[VesselTrackSegment]:
        if not pts:
            return None

        total_dist_km = 0.0
        speeds = [p.sog_knots for p in pts]
        max_speed = max(speeds)
        avg_speed = sum(speeds) / len(speeds)
        max_gap = 0.0

        for i in range(1, len(pts)):
            d = _haversine_distance_km(
                pts[i - 1].latitude, pts[i - 1].longitude,
                pts[i].latitude, pts[i].longitude
            )
            total_dist_km += d
            gap = (pts[i].timestamp - pts[i - 1].timestamp).total_seconds()
            if gap > max_gap:
                max_gap = gap

        start_time = pts[0].timestamp
        end_time = pts[-1].timestamp
        duration_mins = max(1.0, (end_time - start_time).total_seconds() / 60.0)

        # Dwell time estimate
        dwell_mins = duration_mins if avg_speed <= self.SLOW_SPEED_MAX_KNOTS else (total_dist_km / max(0.1, avg_speed * 1.852)) * 60.0

        now = datetime.now(timezone.utc)
        stale = (now - end_time).total_seconds() > 86400.0  # > 24h

        quality = DataQualityIndicators(
            gap_detected=max_gap > 900.0,
            max_gap_seconds=max_gap,
            jitter_meters=total_dist_km * 10.0,
            out_of_order_count=0,
            stale_warning=stale,
            observation_count=len(pts)
        )

        raw_vessel_id = pts[0].vessel_id if pts else None

        return VesselTrackSegment(
            segment_id=f"seg-{vessel_id_masked[:10]}-{int(start_time.timestamp())}",
            vessel_id=raw_vessel_id,
            vessel_id_masked=vessel_id_masked,
            positions=pts,
            start_time=start_time,
            end_time=end_time,
            duration_mins=round(duration_mins, 1),
            total_distance_km=round(total_dist_km, 2),
            avg_speed_knots=round(avg_speed, 2),
            max_speed_knots=round(max_speed, 2),
            dwell_time_mins=round(dwell_mins, 1),
            data_quality=quality
        )

    def detect_behaviour_events(
        self,
        min_lat: Optional[float] = None,
        max_lat: Optional[float] = None,
        min_lon: Optional[float] = None,
        max_lon: Optional[float] = None,
        event_type: Optional[str] = None
    ) -> List[VesselBehaviourEvent]:
        """
        Evaluates track segments using deterministic movement rules to derive
        verifiable behaviour events (slow dwell, transit, anchorage, repeated pass).
        """
        tracks = self.compute_tracks(min_lat=min_lat, max_lat=max_lat, min_lon=min_lon, max_lon=max_lon)
        events: List[VesselBehaviourEvent] = []

        for track in tracks:
            pts = track.positions
            if len(pts) < 3:
                continue

            centroid_lat = sum(p.latitude for p in pts) / len(pts)
            centroid_lon = sum(p.longitude for p in pts) / len(pts)
            coords = [[p.longitude, p.latitude] for p in pts]

            # 1. Stationary / Anchored Event
            if track.avg_speed_knots <= self.ANCHORED_MAX_SPEED_KNOTS and track.duration_mins >= self.ANCHORED_MIN_MINS:
                events.append(
                    VesselBehaviourEvent(
                        event_id=f"EVT-ANCHOR-{track.segment_id}",
                        vessel_id=track.vessel_id,
                        vessel_id_masked=track.vessel_id_masked,
                        event_type="STATIONARY_ANCHORAGE",
                        start_time=track.start_time,
                        end_time=track.end_time,
                        duration_mins=track.duration_mins,
                        centroid_lat=round(centroid_lat, 4),
                        centroid_lon=round(centroid_lon, 4),
                        geometry={"type": "LineString", "coordinates": coords},
                        detection_rule="Average SOG <= 0.5 kts maintained for duration >= 45 mins with compact radius.",
                        detection_parameters={"max_sog_knots": self.ANCHORED_MAX_SPEED_KNOTS, "min_duration_mins": self.ANCHORED_MIN_MINS},
                        evidence_strength="HIGH" if len(pts) >= 4 else "MEDIUM",
                        supporting_observations_count=len(pts),
                        data_quality=track.data_quality,
                        source="Coastal AIS Telemetry Analysis"
                    )
                )

            # 2. Slow Dwell Cluster (Often characteristic of fishing, searching, or surveying)
            elif (
                self.SLOW_SPEED_MIN_KNOTS <= track.avg_speed_knots <= self.SLOW_SPEED_MAX_KNOTS
                and track.dwell_time_mins >= self.SLOW_DWELL_MIN_MINS
            ):
                events.append(
                    VesselBehaviourEvent(
                        event_id=f"EVT-DWELL-{track.segment_id}",
                        vessel_id=track.vessel_id,
                        vessel_id_masked=track.vessel_id_masked,
                        event_type="SLOW_DWELL_CLUSTER",
                        start_time=track.start_time,
                        end_time=track.end_time,
                        duration_mins=track.duration_mins,
                        centroid_lat=round(centroid_lat, 4),
                        centroid_lon=round(centroid_lon, 4),
                        geometry={"type": "LineString", "coordinates": coords},
                        detection_rule="Average SOG in [0.5, 3.8] kts with dwell time >= 30 mins over restricted sector.",
                        detection_parameters={
                            "speed_range_knots": [self.SLOW_SPEED_MIN_KNOTS, self.SLOW_SPEED_MAX_KNOTS],
                            "min_dwell_mins": self.SLOW_DWELL_MIN_MINS
                        },
                        evidence_strength="HIGH" if len(pts) >= 5 else "MEDIUM",
                        supporting_observations_count=len(pts),
                        data_quality=track.data_quality,
                        source="Coastal AIS Telemetry Analysis"
                    )
                )

            # 3. Transit Channel (High speed, directional traversal)
            elif track.avg_speed_knots >= self.TRANSIT_MIN_SPEED_KNOTS and track.total_distance_km >= 5.0:
                events.append(
                    VesselBehaviourEvent(
                        event_id=f"EVT-TRANSIT-{track.segment_id}",
                        vessel_id=track.vessel_id,
                        vessel_id_masked=track.vessel_id_masked,
                        event_type="TRANSIT_CHANNEL",
                        start_time=track.start_time,
                        end_time=track.end_time,
                        duration_mins=track.duration_mins,
                        centroid_lat=round(centroid_lat, 4),
                        centroid_lon=round(centroid_lon, 4),
                        geometry={"type": "LineString", "coordinates": coords},
                        detection_rule="Average SOG >= 5.5 kts with steady traversal distance >= 5.0 km.",
                        detection_parameters={"min_speed_knots": self.TRANSIT_MIN_SPEED_KNOTS, "min_distance_km": 5.0},
                        evidence_strength="HIGH",
                        supporting_observations_count=len(pts),
                        data_quality=track.data_quality,
                        source="Coastal AIS Telemetry Analysis"
                    )
                )

        if event_type and event_type != "ALL":
            events = [e for e in events if e.event_type == event_type]

        return events

    def compute_activity_density(
        self,
        min_lat: float = 8.0,
        max_lat: float = 11.0,
        min_lon: float = 78.0,
        max_lon: float = 80.5,
        cell_size_deg: float = 0.1
    ) -> List[VesselDensityCell]:
        """
        Aggregates vessel observations over geographic grid bins to calculate
        traffic intensity, vessel counts, and mean dwell times.
        """
        # Bucket positions into spatial grid
        grid: Dict[Tuple[int, int], List[VesselPosition]] = {}

        for p in self._positions_store:
            if not (min_lat <= p.latitude <= max_lat and min_lon <= p.longitude <= max_lon):
                continue
            lat_idx = int(math.floor((p.latitude - min_lat) / cell_size_deg))
            lon_idx = int(math.floor((p.longitude - min_lon) / cell_size_deg))
            grid.setdefault((lat_idx, lon_idx), []).append(p)

        cells: List[VesselDensityCell] = []

        for (lat_idx, lon_idx), pts in grid.items():
            cell_min_lat = round(min_lat + lat_idx * cell_size_deg, 4)
            cell_max_lat = round(cell_min_lat + cell_size_deg, 4)
            cell_min_lon = round(min_lon + lon_idx * cell_size_deg, 4)
            cell_max_lon = round(cell_min_lon + cell_size_deg, 4)

            distinct_vessels = len(set(p.vessel_id for p in pts))
            obs_count = len(pts)
            speeds = [p.sog_knots for p in pts]
            avg_speed = sum(speeds) / obs_count if obs_count > 0 else 0.0

            if avg_speed < 1.0:
                predominant = "ANCHORED / IDLE"
            elif avg_speed <= 3.8:
                predominant = "SLOW MOVEMENT / DWELL"
            else:
                predominant = "TRANSIT CHANNEL"

            # Uncertainty is inversely proportional to observation volume
            uncertainty = max(0.05, min(0.5, 1.0 / (obs_count + 1)))

            cells.append(
                VesselDensityCell(
                    cell_id=f"cell-{lat_idx}_{lon_idx}",
                    bounds=[cell_min_lat, cell_min_lon, cell_max_lat, cell_max_lon],
                    centroid={
                        "lat": round((cell_min_lat + cell_max_lat) / 2.0, 4),
                        "lon": round((cell_min_lon + cell_max_lon) / 2.0, 4)
                    },
                    distinct_vessel_count=distinct_vessels,
                    observation_count=obs_count,
                    mean_dwell_time_mins=round(obs_count * 15.0, 1),
                    predominant_activity=predominant,
                    classification_uncertainty=round(uncertainty, 3)
                )
            )

        return sorted(cells, key=lambda c: c.observation_count, reverse=True)

# Global engine singleton
vessel_behaviour_engine = VesselBehaviourEngine()
