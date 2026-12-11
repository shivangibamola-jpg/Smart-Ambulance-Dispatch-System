from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from app.core.config import settings
from app.database.session import engine, Base, get_db
from app.api.endpoints import (
    auth, emergencies, ambulances, dispatch, hospitals, routes, driver, analytics, settings as map_settings_router, rider
)
from app.services.websocket_manager import ws_manager
from app.services.map_providers import map_provider_manager
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("reads")

# Create tables if not exist
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Rural Emergency Ambulance Dispatch & Intelligent Response System API"
)

# Enable CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(emergencies.router, prefix=settings.API_V1_STR)
app.include_router(ambulances.router, prefix=settings.API_V1_STR)
app.include_router(dispatch.router, prefix=settings.API_V1_STR)
app.include_router(hospitals.router, prefix=settings.API_V1_STR)
app.include_router(routes.router, prefix=settings.API_V1_STR)
app.include_router(driver.router, prefix=settings.API_V1_STR)
app.include_router(analytics.router, prefix=settings.API_V1_STR)
app.include_router(map_settings_router.router, prefix=settings.API_V1_STR)
app.include_router(rider.router, prefix=settings.API_V1_STR)

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        while True:
            # Keep connection alive & accept client messages/heartbeats
            data = await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        ws_manager.disconnect(websocket)

@app.get("/")
def health_check():
    return {
        "system": settings.PROJECT_NAME,
        "status": "online",
        "version": settings.VERSION,
        "docs": "/docs"
    }

@app.get("/health")
def container_health_check():
    return {"status": "healthy"}

@app.get("/api/config/maps")
def get_map_config(db: Session = Depends(get_db)):
    """
    Returns public mapping configuration for client interactive map rendering
    based on runtime MapSettings (DB) and .env fallback.
    """
    cfg = map_provider_manager.get_effective_settings(db)
    active_provider = cfg["default_provider"]
    g_key = cfg.get("google_maps_api_key") or ""
    m_tok = cfg.get("mapbox_access_token") or ""

    return {
        "map_provider": active_provider,
        "fallback_provider": cfg["fallback_provider"],
        "routing_engine": cfg["routing_engine"],
        "mapbox_style": cfg["mapbox_style"],
        "enable_traffic": cfg["enable_traffic"],
        "enable_alternatives": cfg["enable_alternatives"],
        "mapbox_access_token": m_tok if m_tok else None,
        "google_maps_js_key": g_key if (active_provider == "google" and g_key) else None,
        "has_google_key": bool(g_key),
        "has_mapbox_token": bool(m_tok),
    }
