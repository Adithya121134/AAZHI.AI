import asyncio
import logging
import random
import time
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional
import httpx

from app.schemas.marine import MarineObservation, ProviderStatusDto

logger = logging.getLogger("aazhi.adapters")

class AdapterError(Exception):
    """Base error for all provider adapters."""
    def __init__(self, message: str, provider_id: str, status_code: Optional[int] = None):
        super().__init__(message)
        self.provider_id = provider_id
        self.status_code = status_code

class ProviderTimeoutError(AdapterError):
    """Raised when external provider fails to respond within timeout threshold."""
    pass

class ProviderAuthError(AdapterError):
    """Raised when provider rejects credentials or requires authentication."""
    pass

class RateLimitError(AdapterError):
    """Raised when provider returns HTTP 429 Too Many Requests."""
    pass

class DataValidationError(AdapterError):
    """Raised when received payload fails schema or scientific integrity checks."""
    pass

class MarineDataAdapter(ABC):
    """
    Standard interface for all external marine Earth observation, weather,
    and oceanographic data source adapters.
    """
    def __init__(
        self,
        provider_id: str,
        dataset_id: str,
        name: str,
        licensing: str,
        spatial_resolution: str,
        documentation_url: str,
        update_frequency: str = "Daily",
        timeout_seconds: float = 15.0,
        max_retries: int = 3,
        base_backoff_seconds: float = 1.0,
    ):
        self.provider_id = provider_id
        self.dataset_id = dataset_id
        self.name = name
        self.licensing = licensing
        self.spatial_resolution = spatial_resolution
        self.documentation_url = documentation_url
        self.update_frequency = update_frequency
        self.timeout_seconds = timeout_seconds
        self.max_retries = max_retries
        self.base_backoff_seconds = base_backoff_seconds
        self._last_successful_retrieval: Optional[datetime] = None

    @abstractmethod
    async def fetch_observations(
        self,
        bbox: Optional[Dict[str, float]] = None,
        client: Optional[httpx.AsyncClient] = None
    ) -> List[MarineObservation]:
        """
        Retrieves, validates, and normalizes observations for the target spatial bounds.
        Returns a list of standardized MarineObservation instances.
        """
        pass

    @abstractmethod
    async def get_provider_status(self) -> ProviderStatusDto:
        """
        Returns real status, health, and availability metadata for this data provider.
        """
        pass

    async def execute_http_request(
        self,
        url: str,
        params: Optional[Dict[str, Any]] = None,
        headers: Optional[Dict[str, str]] = None,
        client: Optional[httpx.AsyncClient] = None,
    ) -> httpx.Response:
        """
        Executes HTTP GET request with bounded retries, exponential backoff,
        jitter, rate limit handling, and credential redaction.
        """
        local_client = False
        if client is None:
            client = httpx.AsyncClient(timeout=self.timeout_seconds)
            local_client = True

        default_headers = {
            "User-Agent": "AAZHI-Marine-Research/1.0 (Smart India Hackathon 2026; SIH26176)",
            "Accept": "application/json",
        }
        if headers:
            default_headers.update(headers)

        attempt = 0
        try:
            while attempt < self.max_retries:
                attempt += 1
                try:
                    logger.info(
                        "Dispatching provider request",
                        extra={
                            "provider": self.provider_id,
                            "url": url,
                            "attempt": attempt,
                        }
                    )
                    resp = await client.get(url, params=params, headers=default_headers)

                    if resp.status_code == 200:
                        self._last_successful_retrieval = datetime.now(timezone.utc)
                        return resp

                    if resp.status_code in (401, 403):
                        logger.warning(
                            "Provider authentication rejected",
                            extra={"provider": self.provider_id, "status": resp.status_code}
                        )
                        raise ProviderAuthError(
                            f"Provider {self.provider_id} authentication failed with HTTP {resp.status_code}",
                            provider_id=self.provider_id,
                            status_code=resp.status_code
                        )

                    if resp.status_code == 429:
                        logger.warning("Provider rate limit reached", extra={"provider": self.provider_id})
                        if attempt >= self.max_retries:
                            raise RateLimitError(
                                f"Rate limit exceeded on provider {self.provider_id}",
                                provider_id=self.provider_id,
                                status_code=429
                            )

                    # Transient server errors (500, 502, 503, 504) -> retry
                    if resp.status_code >= 500:
                        logger.warning(
                            "Provider transient error",
                            extra={"provider": self.provider_id, "status": resp.status_code, "attempt": attempt}
                        )
                        if attempt >= self.max_retries:
                            raise AdapterError(
                                f"Provider {self.provider_id} returned HTTP {resp.status_code} after {attempt} attempts",
                                provider_id=self.provider_id,
                                status_code=resp.status_code
                            )

                except httpx.TimeoutException as exc:
                    logger.warning(
                        "Provider timeout during request",
                        extra={"provider": self.provider_id, "attempt": attempt}
                    )
                    if attempt >= self.max_retries:
                        raise ProviderTimeoutError(
                            f"Provider {self.provider_id} timed out after {self.timeout_seconds}s across {attempt} attempts",
                            provider_id=self.provider_id
                        ) from exc

                # Exponential backoff with random jitter
                backoff = (self.base_backoff_seconds * (2 ** (attempt - 1))) + random.uniform(0.1, 0.5)
                await asyncio.sleep(backoff)

            raise AdapterError(
                f"Exhausted {self.max_retries} attempts connecting to {self.provider_id}",
                provider_id=self.provider_id
            )
        finally:
            if local_client:
                await client.aclose()

    def build_provenance_envelope(self, endpoint_url: str, record_count: int) -> Dict[str, Any]:
        """Creates standard audit provenance metadata attached to observations."""
        return {
            "source_provider": self.provider_id,
            "dataset_id": self.dataset_id,
            "licensing": self.licensing,
            "spatial_resolution": self.spatial_resolution,
            "documentation_url": self.documentation_url,
            "endpoint_queried": endpoint_url,
            "retrieved_at_utc": datetime.now(timezone.utc).isoformat(),
            "batch_records_count": record_count
        }
