import logging
from datetime import datetime, timezone
from typing import Dict, Any, List
import requests
from app.services.map_providers.base import BaseMapProvider, decode_polyline, strip_html_tags

logger = logging.getLogger(__name__)


class GoogleMapsProvider(BaseMapProvider):
    """
    Google Maps Platform Provider:
    - Google Geocoding API (global address search & reverse geocoding)
    - Google Directions API (traffic-aware duration_in_traffic with departure_time=now,
      turn-by-turn instructions, and alternative routes)
    """

    provider_id = "google"
    display_name = "Google Maps Platform"

    def __init__(self, api_key: str = ""):
        self.api_key = (api_key or "").strip()

    def is_configured(self) -> bool:
        return bool(self.api_key)

    @staticmethod
    def _extract_address_component(components: List[Dict[str, Any]], comp_type: str):
        for comp in components:
            if comp_type in comp.get("types", []):
                return comp.get("long_name")
        return None

    def geocode(self, query: str, limit: int = 5) -> List[Dict[str, Any]]:
        if not self.is_configured():
            raise ValueError("Google Maps API key is not configured")
        if not query or not query.strip():
            return []

        url = "https://maps.googleapis.com/maps/api/geocode/json"
        params = {
            "address": query.strip(),
            "key": self.api_key,
        }
        resp = requests.get(url, params=params, timeout=5.0)
        resp.raise_for_status()
        data = resp.json()
        if data.get("status") not in ["OK", "ZERO_RESULTS"]:
            raise ValueError(f"Google Geocoding failed: {data.get('status')} - {data.get('error_message', '')}")

        now_iso = datetime.now(timezone.utc).isoformat()
        results = []
        for item in data.get("results", [])[:limit]:
            loc = item["geometry"]["location"]
            comps = item.get("address_components", [])
            city = (
                self._extract_address_component(comps, "locality")
                or self._extract_address_component(comps, "administrative_area_level_2")
            )
            results.append({
                "latitude": float(loc["lat"]),
                "longitude": float(loc["lng"]),
                "address": item.get("formatted_address", query),
                "city": city,
                "state": self._extract_address_component(comps, "administrative_area_level_1"),
                "country": self._extract_address_component(comps, "country"),
                "provider_name": "Google Maps Geocoding API",
                "data_freshness": now_iso,
            })
        return results

    def reverse_geocode(self, lat: float, lon: float) -> Dict[str, Any]:
        if not self.is_configured():
            raise ValueError("Google Maps API key is not configured")

        url = "https://maps.googleapis.com/maps/api/geocode/json"
        params = {
            "latlng": f"{lat},{lon}",
            "key": self.api_key,
        }
        resp = requests.get(url, params=params, timeout=5.0)
        resp.raise_for_status()
        data = resp.json()
        if data.get("status") not in ["OK", "ZERO_RESULTS"]:
            raise ValueError(f"Google Reverse Geocoding failed: {data.get('status')}")

        results = data.get("results", [])
        if not results:
            return {
                "latitude": lat,
                "longitude": lon,
                "address": f"Coordinates ({lat:.5f}, {lon:.5f})",
                "city": None,
                "state": None,
                "country": None,
                "provider_name": "Google Maps Geocoding API",
                "data_freshness": datetime.now(timezone.utc).isoformat(),
            }

        item = results[0]
        comps = item.get("address_components", [])
        city = (
            self._extract_address_component(comps, "locality")
            or self._extract_address_component(comps, "administrative_area_level_2")
        )
        return {
            "latitude": lat,
            "longitude": lon,
            "address": item.get("formatted_address") or f"Coordinates ({lat:.5f}, {lon:.5f})",
            "city": city,
            "state": self._extract_address_component(comps, "administrative_area_level_1"),
            "country": self._extract_address_component(comps, "country"),
            "provider_name": "Google Maps Geocoding API",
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
            raise ValueError("Google Maps API key is not configured")

        url = "https://maps.googleapis.com/maps/api/directions/json"
        params: Dict[str, Any] = {
            "origin": f"{start_lat},{start_lon}",
            "destination": f"{end_lat},{end_lon}",
            "mode": "driving",
            "alternatives": "true" if alternatives else "false",
            "key": self.api_key,
        }
        if enable_traffic:
            params["departure_time"] = "now"

        resp = requests.get(url, params=params, timeout=5.0)
        resp.raise_for_status()
        data = resp.json()
        if data.get("status") != "OK" or not data.get("routes"):
            raise ValueError(f"Google Directions failed: {data.get('status')} - {data.get('error_message', '')}")

        routes = data["routes"]
        primary = routes[0]
        leg = primary["legs"][0]

        distance_km = round(leg["distance"]["value"] / 1000.0, 2)
        base_dur_mins = max(1.0, round(leg["duration"]["value"] / 60.0, 1))
        traffic_sec = leg.get("duration_in_traffic", {}).get("value")
        traffic_dur_mins = max(1.0, round(traffic_sec / 60.0, 1)) if traffic_sec else None
        effective_dur_mins = traffic_dur_mins or base_dur_mins
        traffic_adjusted = bool(traffic_sec)

        encoded_poly = primary.get("overview_polyline", {}).get("points", "")
        coords = decode_polyline(encoded_poly, precision=5)

        instructions = []
        step_idx = 1
        for leg_item in primary.get("legs", []):
            for step in leg_item.get("steps", []):
                text = strip_html_tags(step.get("html_instructions", "")) or "Continue on route"
                instructions.append({
                    "step_number": step_idx,
                    "instruction": text,
                    "distance_m": round(step.get("distance", {}).get("value", 0.0), 1),
                    "duration_s": round(step.get("duration", {}).get("value", 0.0), 1),
                    "maneuver_type": step.get("maneuver", "turn"),
                    "modifier": "",
                })
                step_idx += 1

        alt_routes = []
        for idx, alt in enumerate(routes[1:], start=1):
            alt_leg = alt["legs"][0]
            alt_poly = alt.get("overview_polyline", {}).get("points", "")
            alt_coords = decode_polyline(alt_poly, precision=5)
            alt_dist_km = round(alt_leg["distance"]["value"] / 1000.0, 2)
            alt_sec = alt_leg.get("duration_in_traffic", {}).get("value") or alt_leg["duration"]["value"]
            alt_dur_mins = max(1.0, round(alt_sec / 60.0, 1))
            alt_routes.append({
                "route_index": idx,
                "summary": alt.get("summary") or f"Alternative Route {idx}",
                "distance_km": alt_dist_km,
                "duration_mins": alt_dur_mins,
                "geometry": alt_coords,
            })

        return {
            "distance_km": distance_km,
            "duration_mins": effective_dur_mins,
            "traffic_duration_mins": traffic_dur_mins,
            "geometry": coords,
            "alternative_routes": alt_routes,
            "instructions": instructions,
            "is_fallback": False,
            "fallback_used": False,
            "fallback_reason": None,
            "traffic_adjusted": traffic_adjusted,
            "provider_name": "Google Maps Directions API",
            "traffic_provider": (
                "Google Maps Live Traffic (duration_in_traffic)" if traffic_adjusted else "Google Maps Driving (Traffic-Unadjusted)"
            ),
            "data_freshness": datetime.now(timezone.utc).isoformat(),
        }
