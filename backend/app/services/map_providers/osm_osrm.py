import logging
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional
import requests
from app.services.map_providers.base import BaseMapProvider

logger = logging.getLogger(__name__)

NOMINATIM_HEADERS = {
    "User-Agent": "READS-Rural-Emergency-Ambulance-Dispatch/1.2 (contact@reads.org)"
}


class OSMOSRMProvider(BaseMapProvider):
    """
    OpenStreetMap (Nominatim Geocoding) + OSRM (Open Source Routing Machine) Provider.
    Supports global urban and rural addresses & road routing without requiring an API key.
    """

    provider_id = "osm_osrm"
    display_name = "OpenStreetMap + OSRM"

    def __init__(self, osrm_url: str = "https://router.project-osrm.org"):
        self.osrm_url = osrm_url.rstrip("/")

    def is_configured(self) -> bool:
        return bool(self.osrm_url)

    def geocode(self, query: str, limit: int = 5) -> List[Dict[str, Any]]:
        if not query or not query.strip():
            return []
        url = "https://nominatim.openstreetmap.org/search"
        params = {
            "q": query.strip(),
            "format": "jsonv2",
            "addressdetails": 1,
            "limit": min(max(limit, 1), 10),
        }
        resp = requests.get(url, params=params, headers=NOMINATIM_HEADERS, timeout=5.0)
        resp.raise_for_status()
        items = resp.json()
        now_iso = datetime.now(timezone.utc).isoformat()
        results = []
        for item in items:
            addr_obj = item.get("address", {})
            city = (
                addr_obj.get("city")
                or addr_obj.get("town")
                or addr_obj.get("village")
                or addr_obj.get("county")
            )
            results.append({
                "latitude": float(item["lat"]),
                "longitude": float(item["lon"]),
                "address": item.get("display_name", query),
                "city": city,
                "state": addr_obj.get("state"),
                "country": addr_obj.get("country"),
                "provider_name": "OpenStreetMap Nominatim",
                "data_freshness": now_iso,
            })
        return results

    def reverse_geocode(self, lat: float, lon: float) -> Dict[str, Any]:
        url = "https://nominatim.openstreetmap.org/reverse"
        params = {
            "lat": lat,
            "lon": lon,
            "format": "jsonv2",
            "addressdetails": 1,
        }
        resp = requests.get(url, params=params, headers=NOMINATIM_HEADERS, timeout=5.0)
        resp.raise_for_status()
        data = resp.json()
        addr_obj = data.get("address", {})
        city = (
            addr_obj.get("city")
            or addr_obj.get("town")
            or addr_obj.get("village")
            or addr_obj.get("county")
        )
        return {
            "latitude": float(data.get("lat", lat)),
            "longitude": float(data.get("lon", lon)),
            "address": data.get("display_name") or f"Coordinates ({lat:.5f}, {lon:.5f})",
            "city": city,
            "state": addr_obj.get("state"),
            "country": addr_obj.get("country"),
            "provider_name": "OpenStreetMap Nominatim",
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
        alt_flag = "true" if alternatives else "false"
        url = (
            f"{self.osrm_url}/route/v1/driving/"
            f"{start_lon},{start_lat};{end_lon},{end_lat}"
            f"?overview=full&geometries=geojson&steps=true&alternatives={alt_flag}"
        )
        response = requests.get(url, timeout=4.0)
        response.raise_for_status()
        data = response.json()
        if data.get("code") != "Ok" or not data.get("routes"):
            raise ValueError(f"OSRM returned invalid status: {data.get('code')}")

        routes = data["routes"]
        primary = routes[0]
        distance_km = round(primary["distance"] / 1000.0, 2)
        duration_mins = max(1.0, round(primary["duration"] / 60.0, 1))
        coords = [[pt[1], pt[0]] for pt in primary["geometry"]["coordinates"]]

        instructions = []
        step_idx = 1
        for leg in primary.get("legs", []):
            for step in leg.get("steps", []):
                maneuver = step.get("maneuver", {})
                m_type = maneuver.get("type", "turn")
                m_mod = maneuver.get("modifier", "")
                name = step.get("name") or "road"
                dist_m = round(step.get("distance", 0.0), 1)
                dur_s = round(step.get("duration", 0.0), 1)

                if m_type == "depart":
                    text = f"Depart on {name}"
                elif m_type == "arrive":
                    text = "Arrive at destination"
                elif m_mod:
                    text = f"Turn {m_mod} onto {name}"
                else:
                    text = f"Continue on {name}"

                instructions.append({
                    "step_number": step_idx,
                    "instruction": text,
                    "distance_m": dist_m,
                    "duration_s": dur_s,
                    "maneuver_type": m_type,
                    "modifier": m_mod,
                })
                step_idx += 1

        # Extract alternative routes if returned
        alt_routes = []
        for idx, alt in enumerate(routes[1:], start=1):
            alt_coords = [[pt[1], pt[0]] for pt in alt["geometry"]["coordinates"]]
            alt_dist_km = round(alt["distance"] / 1000.0, 2)
            alt_dur_mins = max(1.0, round(alt["duration"] / 60.0, 1))
            leg_summary = ""
            if alt.get("legs"):
                leg_summary = alt["legs"][0].get("summary", "")
            alt_routes.append({
                "route_index": idx,
                "summary": leg_summary or f"Alternative Route {idx}",
                "distance_km": alt_dist_km,
                "duration_mins": alt_dur_mins,
                "geometry": alt_coords,
            })

        return {
            "distance_km": distance_km,
            "duration_mins": duration_mins,
            "traffic_duration_mins": None,
            "geometry": coords,
            "alternative_routes": alt_routes,
            "instructions": instructions,
            "is_fallback": False,
            "fallback_used": False,
            "fallback_reason": None,
            "traffic_adjusted": False,
            "provider_name": "OSRM OpenStreetMap Road Network",
            "traffic_provider": "OSRM OpenStreetMap Road Network (Traffic-Unadjusted)",
            "data_freshness": datetime.now(timezone.utc).isoformat(),
        }
