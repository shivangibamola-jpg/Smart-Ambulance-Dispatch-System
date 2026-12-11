import logging
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from app.core.config import settings
from app.database.session import SessionLocal
from app.models.all_models import MapSettings
from app.services.map_providers.base import BaseMapProvider, geodesic_fallback_route
from app.services.map_providers.osm_osrm import OSMOSRMProvider
from app.services.map_providers.mapbox import MapboxProvider
from app.services.map_providers.google_maps import GoogleMapsProvider

logger = logging.getLogger(__name__)

VALID_PROVIDERS = {"osm_osrm", "mapbox", "google"}


def normalize_provider_name(name: Optional[str]) -> str:
    if not name:
        return "osm_osrm"
    cleaned = name.strip().lower()
    if cleaned in ("osm", "osrm", "osm_osrm", "openstreetmap"):
        return "osm_osrm"
    if cleaned in ("mapbox",):
        return "mapbox"
    if cleaned in ("google", "google_maps"):
        return "google"
    return "osm_osrm"


def mask_api_key(key: Optional[str]) -> Optional[str]:
    if not key:
        return None
    if len(key) <= 8:
        return "••••" + key[-2:]
    return f"{key[:4]}••••••{key[-4:]}"


class MapProviderManager:
    """
    Centralized Multi-Provider Map, Geocoding, and Routing Orchestrator.
    Reads runtime settings from MapSettings DB (with .env fallback), instantiates
    the active provider (Google Maps, Mapbox, or OpenStreetMap + OSRM), and
    executes deterministic fallback if a provider fails or lacks credentials.
    """

    def get_effective_settings(self, db: Optional[Session] = None) -> Dict[str, Any]:
        own_session = False
        if db is None:
            db = SessionLocal()
            own_session = True
        try:
            record = db.query(MapSettings).first()
            env_default = normalize_provider_name(settings.MAP_PROVIDER)
            if not record:
                return {
                    "default_provider": env_default,
                    "fallback_provider": "osm_osrm",
                    "routing_engine": "auto",
                    "mapbox_style": "streets-v12",
                    "enable_traffic": True,
                    "enable_alternatives": True,
                    "google_maps_api_key": settings.GOOGLE_MAPS_API_KEY or "",
                    "mapbox_access_token": settings.MAPBOX_ACCESS_TOKEN or "",
                    "osrm_url": settings.OSRM_URL or "https://router.project-osrm.org",
                    "updated_at": None,
                }
            return {
                "default_provider": normalize_provider_name(record.default_provider),
                "fallback_provider": normalize_provider_name(record.fallback_provider),
                "routing_engine": record.routing_engine or "auto",
                "mapbox_style": record.mapbox_style or "streets-v12",
                "enable_traffic": bool(record.enable_traffic),
                "enable_alternatives": bool(record.enable_alternatives),
                "google_maps_api_key": record.google_maps_api_key or settings.GOOGLE_MAPS_API_KEY or "",
                "mapbox_access_token": record.mapbox_access_token or settings.MAPBOX_ACCESS_TOKEN or "",
                "osrm_url": record.osrm_url or settings.OSRM_URL or "https://router.project-osrm.org",
                "updated_at": record.updated_at.isoformat() if record.updated_at else None,
            }
        except Exception as exc:
            logger.warning(f"Could not read MapSettings from DB, using env defaults: {exc}")
            return {
                "default_provider": normalize_provider_name(settings.MAP_PROVIDER),
                "fallback_provider": "osm_osrm",
                "routing_engine": "auto",
                "mapbox_style": "streets-v12",
                "enable_traffic": True,
                "enable_alternatives": True,
                "google_maps_api_key": settings.GOOGLE_MAPS_API_KEY or "",
                "mapbox_access_token": settings.MAPBOX_ACCESS_TOKEN or "",
                "osrm_url": settings.OSRM_URL or "https://router.project-osrm.org",
                "updated_at": None,
            }
        finally:
            if own_session:
                db.close()

    def build_provider(self, provider_name: str, cfg: Dict[str, Any]) -> BaseMapProvider:
        norm = normalize_provider_name(provider_name)
        if norm == "google":
            return GoogleMapsProvider(api_key=cfg.get("google_maps_api_key", ""))
        if norm == "mapbox":
            return MapboxProvider(access_token=cfg.get("mapbox_access_token", ""))
        return OSMOSRMProvider(osrm_url=cfg.get("osrm_url", "https://router.project-osrm.org"))

    def _provider_chain(self, primary: str, fallback: str) -> List[str]:
        chain = [normalize_provider_name(primary)]
        fb = normalize_provider_name(fallback)
        if fb not in chain:
            chain.append(fb)
        if "osm_osrm" not in chain:
            chain.append("osm_osrm")
        return chain

    def geocode(
        self,
        query: str,
        limit: int = 5,
        provider_override: Optional[str] = None,
        db: Optional[Session] = None
    ) -> Dict[str, Any]:
        cfg = self.get_effective_settings(db)
        primary = provider_override or cfg["default_provider"]
        chain = self._provider_chain(primary, cfg["fallback_provider"])

        errors: List[str] = []
        for idx, pid in enumerate(chain):
            provider = self.build_provider(pid, cfg)
            if not provider.is_configured():
                errors.append(f"{pid}: credentials not configured")
                continue
            try:
                results = provider.geocode(query, limit=limit)
                return {
                    "query": query,
                    "provider_id": pid,
                    "provider_name": provider.display_name,
                    "fallback_used": idx > 0,
                    "fallback_reason": "; ".join(errors) if idx > 0 else None,
                    "data_freshness": datetime.now(timezone.utc).isoformat(),
                    "results": results,
                }
            except Exception as exc:
                logger.warning(f"Geocode failed on provider {pid}: {exc}")
                errors.append(f"{pid}: {exc}")

        return {
            "query": query,
            "provider_id": "none",
            "provider_name": "Unavailable",
            "fallback_used": True,
            "fallback_reason": "; ".join(errors),
            "data_freshness": datetime.now(timezone.utc).isoformat(),
            "results": [],
        }

    def reverse_geocode(
        self,
        lat: float,
        lon: float,
        provider_override: Optional[str] = None,
        db: Optional[Session] = None
    ) -> Dict[str, Any]:
        cfg = self.get_effective_settings(db)
        primary = provider_override or cfg["default_provider"]
        chain = self._provider_chain(primary, cfg["fallback_provider"])

        errors: List[str] = []
        for idx, pid in enumerate(chain):
            provider = self.build_provider(pid, cfg)
            if not provider.is_configured():
                errors.append(f"{pid}: credentials not configured")
                continue
            try:
                res = provider.reverse_geocode(lat, lon)
                res["fallback_used"] = idx > 0
                res["fallback_reason"] = "; ".join(errors) if idx > 0 else None
                res["provider_id"] = pid
                return res
            except Exception as exc:
                logger.warning(f"Reverse geocode failed on provider {pid}: {exc}")
                errors.append(f"{pid}: {exc}")

        return {
            "latitude": lat,
            "longitude": lon,
            "address": f"Coordinates ({lat:.5f}, {lon:.5f})",
            "city": None,
            "state": None,
            "country": None,
            "provider_id": "fallback",
            "provider_name": "Coordinate Fallback",
            "fallback_used": True,
            "fallback_reason": "; ".join(errors),
            "data_freshness": datetime.now(timezone.utc).isoformat(),
        }

    def calculate_route(
        self,
        start_lat: float,
        start_lon: float,
        end_lat: float,
        end_lon: float,
        provider_override: Optional[str] = None,
        db: Optional[Session] = None
    ) -> Dict[str, Any]:
        cfg = self.get_effective_settings(db)
        routing_eng = cfg.get("routing_engine", "auto")
        if provider_override:
            primary = provider_override
        elif routing_eng and routing_eng != "auto":
            primary = routing_eng
        else:
            primary = cfg["default_provider"]

        chain = self._provider_chain(primary, cfg["fallback_provider"])
        alternatives = cfg.get("enable_alternatives", True)
        enable_traffic = cfg.get("enable_traffic", True)

        errors: List[str] = []
        for idx, pid in enumerate(chain):
            provider = self.build_provider(pid, cfg)
            if not provider.is_configured():
                errors.append(f"{pid}: credentials not configured")
                continue
            try:
                res = provider.calculate_route(
                    start_lat,
                    start_lon,
                    end_lat,
                    end_lon,
                    alternatives=alternatives,
                    enable_traffic=enable_traffic,
                )
                res["provider_id"] = pid
                if idx > 0:
                    res["fallback_used"] = True
                    res["fallback_reason"] = "; ".join(errors)
                return res
            except Exception as exc:
                logger.warning(f"Route calculation failed on provider {pid}: {exc}")
                errors.append(f"{pid}: {exc}")

        # Final deterministic geodesic fallback
        fallback_res = geodesic_fallback_route(
            start_lat,
            start_lon,
            end_lat,
            end_lon,
            fallback_reason="; ".join(errors),
        )
        fallback_res["provider_id"] = "geodesic_fallback"
        return fallback_res


map_provider_manager = MapProviderManager()
