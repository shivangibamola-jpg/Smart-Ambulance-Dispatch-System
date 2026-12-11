import time
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database.session import get_db
from app.models.all_models import MapSettings, User, UserRole
from app.schemas.all_schemas import (
    MapSettingsResponse,
    MapSettingsUpdate,
    MapProviderTestRequest,
)
from app.api.endpoints.auth import get_current_user
from app.services.map_providers import (
    map_provider_manager,
    normalize_provider_name,
    mask_api_key,
)
from app.services.websocket_manager import ws_manager

router = APIRouter(prefix="/settings", tags=["System & Map Settings"])


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator role is required to modify system map & navigation settings",
        )
    return current_user


def _format_settings_response(cfg: dict) -> MapSettingsResponse:
    g_key = cfg.get("google_maps_api_key") or ""
    m_tok = cfg.get("mapbox_access_token") or ""
    return MapSettingsResponse(
        default_provider=cfg["default_provider"],
        fallback_provider=cfg["fallback_provider"],
        routing_engine=cfg["routing_engine"],
        mapbox_style=cfg["mapbox_style"],
        enable_traffic=cfg["enable_traffic"],
        enable_alternatives=cfg["enable_alternatives"],
        osrm_url=cfg["osrm_url"],
        has_google_key=bool(g_key),
        has_mapbox_token=bool(m_tok),
        google_api_key_masked=mask_api_key(g_key),
        mapbox_token_masked=mask_api_key(m_tok),
        updated_at=cfg.get("updated_at"),
    )


@router.get("/maps", response_model=MapSettingsResponse)
def get_map_settings(db: Session = Depends(get_db)):
    """
    Returns active Map & Navigation provider configuration.
    Secret API keys are masked and never returned in plaintext.
    """
    cfg = map_provider_manager.get_effective_settings(db)
    return _format_settings_response(cfg)


@router.put("/maps", response_model=MapSettingsResponse)
async def update_map_settings(
    payload: MapSettingsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """
    Updates system Map & Navigation provider settings (Admin only).
    Changes immediately propagate to routing, dispatch scoring, geocoding, and live maps.
    """
    default_p = normalize_provider_name(payload.default_provider)
    fallback_p = normalize_provider_name(payload.fallback_provider)
    valid_routing = {"auto", "osrm", "mapbox", "google"}
    routing_eng = (payload.routing_engine or "auto").strip().lower()
    if routing_eng not in valid_routing:
        raise HTTPException(status_code=422, detail=f"Invalid routing_engine. Must be one of {sorted(valid_routing)}")

    record = db.query(MapSettings).first()
    if not record:
        record = MapSettings()
        db.add(record)

    record.default_provider = default_p
    record.fallback_provider = fallback_p
    record.routing_engine = routing_eng
    record.mapbox_style = (payload.mapbox_style or "streets-v12").strip()
    record.enable_traffic = payload.enable_traffic
    record.enable_alternatives = payload.enable_alternatives
    record.osrm_url = (payload.osrm_url or "https://router.project-osrm.org").strip().rstrip("/")

    if payload.clear_google_key:
        record.google_maps_api_key = None
    elif payload.google_maps_api_key and payload.google_maps_api_key.strip():
        record.google_maps_api_key = payload.google_maps_api_key.strip()

    if payload.clear_mapbox_token:
        record.mapbox_access_token = None
    elif payload.mapbox_access_token and payload.mapbox_access_token.strip():
        record.mapbox_access_token = payload.mapbox_access_token.strip()

    record.updated_by_user_id = current_user.id
    record.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(record)

    cfg = map_provider_manager.get_effective_settings(db)

    await ws_manager.broadcast({
        "event": "MAP_SETTINGS_UPDATED",
        "default_provider": cfg["default_provider"],
        "fallback_provider": cfg["fallback_provider"],
        "routing_engine": cfg["routing_engine"],
        "mapbox_style": cfg["mapbox_style"],
    })

    return _format_settings_response(cfg)


@router.post("/maps/test")
def test_map_provider_connection(
    payload: MapProviderTestRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """
    Tests geocoding and route calculation directly against the specified provider
    (without silently hiding errors via fallback) so admins can verify API keys and latency.
    """
    cfg = map_provider_manager.get_effective_settings(db)
    pid = normalize_provider_name(payload.provider)
    provider = map_provider_manager.build_provider(pid, cfg)

    if not provider.is_configured():
        return {
            "provider_id": pid,
            "provider_name": provider.display_name,
            "success": False,
            "configured": False,
            "message": f"{provider.display_name} API key/token is not configured.",
        }

    t0 = time.perf_counter()
    geocode_sample = None
    route_sample = None
    errors = []

    try:
        geo_res = provider.geocode(payload.query, limit=1)
        if geo_res:
            geocode_sample = geo_res[0]
    except Exception as exc:
        errors.append(f"Geocoding error: {exc}")

    try:
        rt_res = provider.calculate_route(
            payload.start_lat,
            payload.start_lon,
            payload.end_lat,
            payload.end_lon,
            alternatives=cfg.get("enable_alternatives", True),
            enable_traffic=cfg.get("enable_traffic", True),
        )
        route_sample = {
            "distance_km": rt_res["distance_km"],
            "duration_mins": rt_res["duration_mins"],
            "traffic_adjusted": rt_res["traffic_adjusted"],
            "alternatives_count": len(rt_res.get("alternative_routes", [])),
            "provider_name": rt_res["provider_name"],
        }
    except Exception as exc:
        errors.append(f"Routing error: {exc}")

    latency_ms = round((time.perf_counter() - t0) * 1000, 1)
    success = len(errors) == 0 and route_sample is not None

    return {
        "provider_id": pid,
        "provider_name": provider.display_name,
        "success": success,
        "configured": True,
        "latency_ms": latency_ms,
        "geocode_sample": geocode_sample,
        "route_sample": route_sample,
        "errors": errors,
        "message": "Connection verified successfully" if success else "; ".join(errors),
    }
