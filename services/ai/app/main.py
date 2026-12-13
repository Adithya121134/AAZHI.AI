from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from .config.settings import settings
from .api.health import router as health_router
from .api.system import router as system_router
from .api.marine import router as marine_router
from .api.vessels import router as vessels_router
from .api.ml import router as ml_router
from .api.agents import router as agents_router

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Agentic Marine Intelligence & Safety AI Microservice for AAZHI (SIH26176)",
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount Routes
app.include_router(health_router)
app.include_router(system_router)
app.include_router(marine_router)
app.include_router(vessels_router)
app.include_router(ml_router)
app.include_router(agents_router)

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={
            "error": {
                "code": "INTERNAL_SERVER_ERROR",
                "message": str(exc),
                "path": str(request.url.path)
            }
        }
    )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("services.ai.app.main:app", host=settings.HOST, port=settings.PORT, reload=True)
