import math
import requests
from typing import Dict, Any, List, Tuple, Optional
from geopy.distance import geodesic
from app.core.config import settings

def calculate_haversine_distance(coord1: Tuple[float, float], coord2: Tuple[float, float]) -> float:
    """
    Calculates great-circle distance between two points on Earth in kilometres.
    coord: (lat, lon)
    """
    return geodesic(coord1, coord2).kilometers

def calculate_bearing(start_lat: float, start_lon: float, end_lat: float, end_lon: float) -> float:
    """
    Calculates initial bearing (heading in degrees from North) from start to end coordinate.
    """
    lat1, lon1 = math.radians(start_lat), math.radians(start_lon)
    lat2, lon2 = math.radians(end_lat), math.radians(end_lon)
    dlon = lon2 - lon1
    y = math.sin(dlon) * math.cos(lat2)
    x = math.cos(lat1) * math.sin(lat2) - math.sin(lat1) * math.cos(lat2) * math.cos(dlon)
    bearing = (math.degrees(math.atan2(y, x)) + 360) % 360
    return round(bearing, 1)

def get_turn_by_turn_osrm(start_lat: float, start_lon: float, end_lat: float, end_lon: float) -> Dict[str, Any]:
    """
    Retrieves full road geometry and turn-by-turn navigation instructions from OSRM.
    Supports alternatives and step-by-step maneuvers.
    Falls back gracefully if public OSRM is unreachable or rate-limited.
    """
    url = f"{settings.OSRM_URL}/route/v1/driving/{start_lon},{start_lat};{end_lon},{end_lat}?overview=full&geometries=geojson&steps=true"
    try:
        response = requests.get(url, timeout=3.5)
        if response.status_code == 200:
            data = response.json()
            if data.get("code") == "Ok" and len(data.get("routes", [])) > 0:
                route = data["routes"][0]
                distance_km = round(route["distance"] / 1000.0, 2)
                duration_mins = round(route["duration"] / 60.0, 1)
                # Leaflet uses [lat, lon], geojson has [lon, lat]
                coords = [[pt[1], pt[0]] for pt in route["geometry"]["coordinates"]]

                instructions = []
                step_idx = 1
                for leg in route.get("legs", []):
                    for step in leg.get("steps", []):
                        maneuver = step.get("maneuver", {})
                        m_type = maneuver.get("type", "turn")
                        m_mod = maneuver.get("modifier", "")
                        name = step.get("name") or "road"
                        dist_m = round(step.get("distance", 0.0), 1)
                        dur_s = round(step.get("duration", 0.0), 1)

                        # Generate human-readable direction phrase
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
                            "modifier": m_mod
                        })
                        step_idx += 1

                return {
                    "distance_km": distance_km,
                    "duration_mins": duration_mins,
                    "geometry": coords,
                    "instructions": instructions,
                    "is_fallback": False,
                    "traffic_adjusted": False,
                    "traffic_provider": "OSRM OpenStreetMap Road Network (Traffic-Unadjusted)"
                }
    except Exception as e:
        pass

    # Fallback to geodesic route with simulated realistic rural road curvature
    direct_km = calculate_haversine_distance((start_lat, start_lon), (end_lat, end_lon))
    estimated_km = round(direct_km * 1.35, 2)
    avg_speed_kmh = 45.0
    estimated_mins = round((estimated_km / avg_speed_kmh) * 60.0, 1)

    steps = 14
    coords = []
    for i in range(steps + 1):
        frac = i / steps
        # Slight sinusoidal curvature to simulate natural road curves rather than ruler straight line
        curve_offset = math.sin(frac * math.pi) * 0.002
        lat = start_lat + (end_lat - start_lat) * frac + curve_offset
        lon = start_lon + (end_lon - start_lon) * frac - curve_offset
        coords.append([round(lat, 6), round(lon, 6)])

    instructions = [
        {"step_number": 1, "instruction": "Proceed towards destination corridor", "distance_m": round(estimated_km * 400, 1), "duration_s": round(estimated_mins * 25, 1), "maneuver_type": "depart", "modifier": ""},
        {"step_number": 2, "instruction": "Follow primary arterial route", "distance_m": round(estimated_km * 600, 1), "duration_s": round(estimated_mins * 35, 1), "maneuver_type": "continue", "modifier": "straight"},
        {"step_number": 3, "instruction": "Approach destination landmark", "distance_m": 150.0, "duration_s": 20.0, "maneuver_type": "arrive", "modifier": ""}
    ]

    return {
        "distance_km": estimated_km,
        "duration_mins": max(1.0, estimated_mins),
        "geometry": coords,
        "instructions": instructions,
        "is_fallback": True,
        "traffic_adjusted": False,
        "traffic_provider": "Geodesic Approximation Fallback"
    }

def get_route_osrm(start_lat: float, start_lon: float, end_lat: float, end_lon: float) -> Dict[str, Any]:
    """Compatibility wrapper for existing calls"""
    return get_turn_by_turn_osrm(start_lat, start_lon, end_lat, end_lon)

def check_route_deviation(
    current_lat: float,
    current_lon: float,
    route_geometry: List[List[float]],
    threshold_km: float = 0.5
) -> bool:
    """
    Checks if ambulance has deviated by more than threshold_km from the current planned road geometry.
    """
    if not route_geometry:
        return False
    min_dist = float("inf")
    for pt in route_geometry:
        d = calculate_haversine_distance((current_lat, current_lon), (pt[0], pt[1]))
        if d < min_dist:
            min_dist = d
            if min_dist < threshold_km:
                return False
    return min_dist > threshold_km
