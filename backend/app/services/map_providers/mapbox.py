import logging
from datetime import datetime, timezone
from typing import Dict, Any, List
import requests
from app.services.map_providers.base import BaseMapProvider

logger = logging.getLogger(__name__)


class MapboxProvider(BaseMapProvider):
    """
    Mapbox Platform Provider:
    - Mapbox Geocoding v5 (global city, town, village, POI search + reverse geocoding)
    - Mapbox Directions v5 (driving-traffic / driving with alternative routes & turn-by-turn steps)
    """

    provider_id = "mapbox"
    display_name = "Mapbox Platform"

    def __init__(self, access_token: str = ""):
        self.access_token = (access_token or "").strip()

    def is_configured(self) -> bool:
        return bool(self.access_token)

    def geocode(self, query: str, limit: int = 5) -> List[Dict[str, Any]]:
        if not self.is_configured():
            raise ValueError("Mapbox Access Token is not configured")
        if not query or not query.strip():
            return []

        encoded_q = requests.utils.quote(query.strip())
        url = f"https://api.mapbox.com/geocoding/v5/mapbox.places/{encoded_q}.json"
        params = {
            "access_token": self.access_token,
            "limit": min(max(limit, 1), 10),
        }
        resp = requests.get(url, params=params, timeout=5.0)
        resp.raise_for_status()
        data = resp.json()

        now_iso = datetime.now(timezone.utc).isoformat()
        results = []
        for feat in data.get("features", []):
            center = feat.get("center", [0.0, 0.0])  # [lon, lat]
            ctx = {c.get("id", "").split(".")[0]: c.get("text") for c in feat.get("context", [])}
            results.append({
                "latitude": float(center[1]),
                "longitude": float(center[0]),
                "address": feat.get("place_name", query),
                "city": ctx.get("place") or ctx.get("locality"),
                "state": ctx.get("region"),
                "country": ctx.get("country"),
                "provider_name": "Mapbox Geocoding API",
                "data_freshness": now_iso,
            })
        return results

    def reverse_geocode(self, lat: float, lon: float) -> Dict[str, Any]:
        if not self.is_configured():
            raise ValueError("Mapbox Access Token is not configured")

        url = f"https://api.mapbox.com/geocoding/v5/mapbox.places/{lon},{lat}.json"
        params = {
            "access_token": self.access_token,
            "limit": 1,
        }
        resp = requests.get(url, params=params, timeout=5.0)
        resp.raise_for_status()
        data = resp.json()
        features = data.get("features", [])
        if not features:
            return {
                "latitude": lat,
                "longitude": lon,
                "address": f"Coordinates ({lat:.5f}, {lon:.5f})",
                "city": None,
                "state": None,
                "country": None,
                "provider_name": "Mapbox Geocoding API",
                "data_freshness": datetime.now(timezone.utc).isoformat(),
            }

        feat = features[0]
        ctx = {c.get("id", "").split(".")[0]: c.get("text") for c in feat.get("context", [])}
        return {
            "latitude": lat,
            "longitude": lon,
            "address": feat.get("place_name") or f"Coordinates ({lat:.5f}, {lon:.5f})",
            "city": ctx.get("place") or ctx.get("locality"),
            "state": ctx.get("region"),
            "country": ctx.get("country"),
            "provider_name": "Mapbox Geocoding API",
            "data_freshness": datetime.now(timezone.utc).isoformat(),
        }

    def calculate_route(
        self,
        start_lat: float,
        start_lon: float,
        end_lat: float,
        end_lon: float,
        alternatives: bool = True,
        enable_traffic: bool = True
    ) -> Dict[str, Any]:
        if not self.is_configured():
            raise ValueError("Mapbox Access Token is not configured")

        profile = "driving-traffic" if enable_traffic else "driving"
        url = f"https://api.mapbox.com/directions/v5/mapbox/{profile}/{start_lon},{start_lat};{end_lon},{end_lat}"
        params = {
            "access_token": self.access_token,
            "geometries": "geojson",
            "overview": "full",
            "steps": "true",
            "alternatives": "true" if alternatives else "false",
        }
        resp = requests.get(url, params=params, timeout=5.0)
        resp.raise_for_status()
        data = resp.json()
        routes = data.get("routes", [])
        if data.get("code") != "Ok" or not routes:
            raise ValueError(f"Mapbox Directions failed: {data.get('message') or data.get('code')}")

        primary = routes[0]
        distance_km = round(primary["distance"] / 1000.0, 2)
        duration_mins = max(1.0, round(primary["duration"] / 60.0, 1))
        coords = [[pt[1], pt[0]] for pt in primary["geometry"]["coordinates"]]

        instructions = []
        step_idx = 1
        for leg in primary.get("legs", []):
            for step in leg.get("steps", []):
                maneuver = step.get("maneuver", {})
                text = maneuver.get("instruction") or f"Continue on {step.get('name') or 'road'}"
                instructions.append({
                    "step_number": step_idx,
                    "instruction": text,
                    "distance_m": round(step.get("distance", 0.0), 1),
                    "duration_s": round(step.get("duration", 0.0), 1),
                    "maneuver_type": maneuver.get("type", "turn"),
                    "modifier": maneuver.get("modifier", ""),
                })
                step_idx += 1

        alt_routes = []
        for idx, alt in enumerate(routes[1:], start=1):
            alt_coords = [[pt[1], pt[0]] for pt in alt["geometry"]["coordinates"]]
            alt_dist_km = round(alt["distance"] / 1000.0, 2)
            alt_dur_mins = max(1.0, round(alt["duration"] / 60.0, 1))
            summary = alt.get("legs", [{}])[0].get("summary", "")
            alt_routes.append({
                "route_index": idx,
                "summary": summary or f"Alternative Route {idx}",
                "distance_km": alt_dist_km,
                "duration_mins": alt_dur_mins,
                "geometry": alt_coords,
            })

        return {
            "distance_km": distance_km,
            "duration_mins": duration_mins,
            "traffic_duration_mins": duration_mins if enable_traffic else None,
            "geometry": coords,
            "alternative_routes": alt_routes,
            "instructions": instructions,
            "is_fallback": False,
            "fallback_used": False,
            "fallback_reason": None,
            "traffic_adjusted": enable_traffic,
            "provider_name": f"Mapbox Directions ({profile})",
            "traffic_provider": (
                "Mapbox Live Traffic Routing" if enable_traffic else "Mapbox Standard Driving (Traffic-Unadjusted)"
            ),
            "data_freshness": datetime.now(timezone.utc).isoformat(),
        }
