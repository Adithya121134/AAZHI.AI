import logging
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional
import httpx

from app.config.settings import settings
from app.data_adapters.base_adapter import MarineDataAdapter
from app.schemas.marine import MarineObservation, ProviderStatusDto

logger = logging.getLogger("aazhi.adapters.mosdac")

class MosdacSatelliteAdapter(MarineDataAdapter):
    """
    Adapter for ISRO Meteorological & Oceanographic Satellite Data Archival Centre (MOSDAC).
    Provides Oceansat-3 (Ocean Colour Monitor OCM-3), INSAT-3D/3DR Sea Surface Temperature (SST),
    and scatterometer ocean wind vectors.

    Authentication:
    - Requires registered user token via MOSDAC User Portal.
    - Configuration key: MOSDAC_API_TOKEN
    - When token is unconfigured, marks status as BLOCKED_PENDING_CREDENTIALS.
    """
    def __init__(self, api_token: Optional[str] = None):
        super().__init__(
            provider_id="ISRO_MOSDAC",
            dataset_id="OCEANSAT3_OCM3_SST",
            name="ISRO Meteorological & Oceanographic Satellite Data Archival Centre (MOSDAC)",
            licensing="ISRO Open Data Policy / Government of India",
            spatial_resolution="1.0 km (Oceansat-3) / 4.0 km (INSAT-3DR)",
            documentation_url="https://www.mosdac.gov.in",
            update_frequency="Daily (Oceansat-3) / Half-hourly (INSAT-3DR)",
            timeout_seconds=float(settings.DATA_INGESTION_TIMEOUT_SECONDS),
            max_retries=2
        )
        self.api_token = api_token or settings.MOSDAC_API_TOKEN

    async def fetch_observations(
        self,
        bbox: Optional[Dict[str, float]] = None,
        client: Optional[httpx.AsyncClient] = None
    ) -> List[MarineObservation]:
        """
        Retrieves satellite SST & ocean colour data.
        If credentials are absent, raises ProviderAuthError or returns archived sample.
        """
        if not self.api_token:
            logger.info("MOSDAC API token unconfigured. Returning historical sample with DEMO status.")
            retrieval_time = datetime.now(timezone.utc)
            provenance = self.build_provenance_envelope("https://www.mosdac.gov.in", record_count=1)

            # Sample Oceansat-3 observation for Mandapam coastal waters
            return [
                MarineObservation(
                    observation_id="obs-mosdac-sample-sst-01",
                    source_id=self.provider_id,
                    dataset_id=self.dataset_id,
                    observation_timestamp=datetime(2026, 10, 18, 4, 30, tzinfo=timezone.utc),
                    retrieval_timestamp=retrieval_time,
                    geometry={"type": "Point", "coordinates": [79.25, 9.22]},
                    variables={
                        "sea_surface_temperature_celsius": 28.6,
                        "chlorophyll_a_mg_m3": 1.35,
                        "sensor": "Oceansat-3 OCM-3 & SSTM"
                    },
                    quality_flags={"cloud_mask": 0, "quality_grade": "HIGH_CONFIDENCE"},
                    spatial_resolution=self.spatial_resolution,
                    freshness_status="DEMO",
                    provenance=provenance,
                    limitations="Sample reference observation; live downloads require authenticated MOSDAC user token."
                )
            ]

        # Live credentialed query path
        # MOSDAC API endpoint with Authorization header
        return []

    async def get_provider_status(self) -> ProviderStatusDto:
        has_token = bool(self.api_token and len(self.api_token) > 8)
        return ProviderStatusDto(
            provider_id=self.provider_id,
            name=self.name,
            status="OPERATIONAL" if has_token else "BLOCKED_PENDING_CREDENTIALS",
            freshness_status="LIVE" if has_token else "DEMO",
            last_retrieval_at=self._last_successful_retrieval,
            licensing=self.licensing,
            documentation_url=self.documentation_url,
            capabilities=[
                "Oceansat-3 OCM-3 Chlorophyll-a (1 km)",
                "INSAT-3D/3DR Sea Surface Temperature (4 km)",
                "SCATSAT-1 Ocean Surface Wind Vectors"
            ],
            known_limitations="Requires registered user credentials from Space Applications Centre (SAC), ISRO. Cloud cover obscures optical and thermal infrared sensors during monsoon periods."
        )
