import os
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="allow")

    APP_NAME: str = "AAZHI AI Service"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    PORT: int = int(os.getenv("AI_SERVICE_PORT", "8000"))
    HOST: str = os.getenv("AI_SERVICE_HOST", "127.0.0.1")

    # Storage & DB
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL", 
        "postgresql://aazhi_admin:password@localhost:5432/aazhi_marine"
    )
    ALLOW_OFFLINE_DEV: bool = os.getenv("ALLOW_OFFLINE_DEV", "true").lower() == "true"

    # Marine Data Fixtures & Model Registry Paths
    _repo_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../.."))
    DATA_DIR: str = os.path.join(_repo_root, "database", "seeds")
    MODELS_DIR: str = os.path.abspath(os.path.join(os.path.dirname(__file__), "../models/weights"))

    # Provider Adapter Configurations
    OPEN_METEO_MARINE_URL: str = os.getenv("OPEN_METEO_MARINE_URL", "https://marine-api.open-meteo.com/v1/marine")
    INCOIS_API_URL: str = os.getenv("INCOIS_PFZ_API_URL", "https://incois.gov.in")
    INCOIS_GEOSERVER_URL: str = os.getenv("INCOIS_GEOSERVER_URL", "https://incois.gov.in/geoserver")
    MOSDAC_API_TOKEN: str = os.getenv("MOSDAC_API_TOKEN", "")
    COPERNICUS_MARINE_USERNAME: str = os.getenv("COPERNICUS_MARINE_USERNAME", "")
    COPERNICUS_MARINE_PASSWORD: str = os.getenv("COPERNICUS_MARINE_PASSWORD", "")
    
    # Ingestion policies
    DATA_INGESTION_TIMEOUT_SECONDS: int = int(os.getenv("DATA_INGESTION_TIMEOUT_SECONDS", "15"))
    DATA_INGESTION_MAX_RETRIES: int = int(os.getenv("DATA_INGESTION_MAX_RETRIES", "3"))

    # Geofence threshold defaults
    IMBL_WARNING_BUFFER_KM: float = 5.0
    IMBL_DANGER_BUFFER_KM: float = 2.0

settings = Settings()
