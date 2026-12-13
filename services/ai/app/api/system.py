import sys
import platform
from fastapi import APIRouter
from ..schemas.system import SystemInfoResponse, SystemCapabilities
from ..config.settings import settings

router = APIRouter(prefix="/api/v1", tags=["System Information"])

@router.get("/system/info", response_model=SystemInfoResponse)
def get_system_info():
    return SystemInfoResponse(
        application="AAZHI (ஆழி) — AI & Marine Analytics Service",
        version=settings.APP_VERSION,
        environment=settings.ENVIRONMENT,
        api_version="v1",
        runtime={
            "python": sys.version.split()[0],
            "platform": platform.platform(),
            "architecture": platform.machine(),
        },
        capabilities=SystemCapabilities(
            langgraph_orchestrator=True,
            vessel_behaviour_intelligence=True,
            environmental_pfz_engine=True,
            pytorch_dnn_inference=True,
            imbl_geofence_engine=True,
            evidence_verifier=True,
            sms_gateway_ready=False # Transparently reflects real operational state
        )
    )
