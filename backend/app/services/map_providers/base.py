import math
import re
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional, Tuple
from geopy.distance import geodesic


def calculate_haversine_distance(coord1: Tuple[float, float], coord2: Tuple[float, float]) -> float:
    """Calculates great-circle distance between two points in kilometres."""
    return geodesic(coord1, coord2).kilometers


def calculate_bearing(start_lat: float, start_lon: float, end_lat: float, end_lon: float) -> float:
    """Calculates initial bearing (heading in degrees from North) from start to end coordinate."""
    lat1, lon1 = math.radians(start_lat), math.radians(start_lon)
    lat2, lon2 = math.radians(end_lat), math.radians(end_lon)
    dlon = lon2 - lon1
    y = math.sin(dlon) * math.cos(lat2)
    x = math.cos(lat1) * math.sin(lat2) - math.sin(lat1) * math.cos(lat2) * math.cos(dlon)
    bearing = (math.degrees(math.atan2(y, x)) + 360) % 360
    return round(bearing, 1)


def decode_polyline(encoded: str, precision: int = 5) -> List[List[float]]:
    """Decodes Google / Mapbox encoded polyline string into [[lat, lon], ...] list."""
    if not encoded:
        return []
    coordinates: List[List[float]] = []
    index = 0
    lat = 0
    lng = 0
    factor = 10 ** precision

    while index < len(encoded):
        result = 0
        shift = 0
        while True:
            b = ord(encoded[index]) - 63
            index += 1
            result |= (b & 0x1F) << shift
            shift += 5
            if b < 0x20:
                break
        dlat = ~(result >> 1) if (result & 1) else (result >> 1)
        lat += dlat

        result = 0
        shift = 0
        while True:
            b = ord(encoded[index]) - 63
            index += 1
            result |= (b & 0x1F) << shift
            shift += 5
            if b < 0x20:
                break
        dlng = ~(result >> 1) if (result & 1) else (result >> 1)
        lng += dlng

        coordinates.append([round(lat / factor, 6), round(lng / factor, 6)])

    return coordinates


def strip_html_tags(text: str) -> str:
    """Strips HTML markup from Google Maps instructions into readable text."""
    if not text:
        return ""
    cleaned = re.sub(r"<div[^>]*>", " ", text)
    cleaned = re.sub(r"<[^>]+>", "", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def geodesic_fallback_route(
    start_lat: float,
    start_lon: float,
    end_lat: float,
    end_lon: float,
    fallback_reason: Optional[str] = None
) -> Dict[str, Any]:
    """
    Standardized offline/unreachable geodesic approximation fallback.
    """
    direct_km = calculate_haversine_distance((start_lat, start_lon), (end_lat, end_lon))
    estimated_km = round(direct_km * 1.35, 2)
    avg_speed_kmh = 45.0
    estimated_mins = max(1.0, round((estimated_km / avg_speed_kmh) * 60.0, 1))

    steps = 14
    coords = []
    for i in range(steps + 1):
        frac = i / steps
        curve_offset = math.sin(frac * math.pi) * 0.002
        lat = start_lat + (end_lat - start_lat) * frac + curve_offset
        lon = start_lon + (end_lon - start_lon) * frac - curve_offset
        coords.append([round(lat, 6), round(lon, 6)])

    instructions = [
        {
            "step_number": 1,
            "instruction": "Proceed towards destination corridor",
            "distance_m": round(estimated_km * 400, 1),
            "duration_s": round(estimated_mins * 25, 1),
            "maneuver_type": "depart",
            "modifier": ""
        },
        {
            "step_number": 2,
            "instruction": "Follow primary arterial route",
            "distance_m": round(estimated_km * 600, 1),
            "duration_s": round(estimated_mins * 35, 1),
            "maneuver_type": "continue",
            "modifier": "straight"
        },
        {
            "step_number": 3,
            "instruction": "Approach destination landmark",
            "distance_m": 150.0,
            "duration_s": 20.0,
            "maneuver_type": "arrive",
            "modifier": ""
        }
    ]

    return {
        "distance_km": estimated_km,
        "duration_mins": estimated_mins,
        "traffic_duration_mins": None,
        "geometry": coords,
        "alternative_routes": [],
        "instructions": instructions,
        "is_fallback": True,
        "fallback_used": True,
        "fallback_reason": fallback_reason or "Routing service unreachable",
        "traffic_adjusted": False,
        "provider_name": "Geodesic Approximation Fallback",
        "traffic_provider": "Geodesic Approximation Fallback (Traffic-Unadjusted)",
        "data_freshness": datetime.now(timezone.utc).isoformat()
    }


class BaseMapProvider(ABC):
    """
    Common standardized interface for all geographical map, geocoding, and routing providers.
    """

    provider_id: str = "base"
    display_name: str = "Base Map Provider"

    @abstractmethod
    def is_configured(self) -> bool:
        """Returns True if provider credentials/endpoints are available."""
        raise NotImplementedError

    @abstractmethod
    def geocode(self, query: str, limit: int = 5) -> List[Dict[str, Any]]:
        """
        Searches any global address, city, village, or landmark and returns standardized list:
        [{latitude, longitude, address, city, state, country, provider_name, data_freshness}]
        """
        raise NotImplementedError

    @abstractmethod
    def reverse_geocode(self, lat: float, lon: float) -> Dict[str, Any]:
        """
        Converts coordinates into a standardized readable address:
        {latitude, longitude, address, city, state, country, provider_name, data_freshness}
        """
        raise NotImplementedError

    @abstractmethod
    def calculate_route(
        self,
        start_lat: float,
        start_lon: float,
        end_lat: float,
        end_lon: float,
        alternatives: bool = True,
        enable_traffic: bool = True
    ) -> Dict[str, Any]:
        """
        Calculates driving directions returning standardized route format:
        {distance_km, duration_mins, traffic_duration_mins, geometry, alternative_routes,
         instructions, traffic_adjusted, provider_name, traffic_provider, data_freshness, is_fallback}
        """
        raise NotImplementedError
