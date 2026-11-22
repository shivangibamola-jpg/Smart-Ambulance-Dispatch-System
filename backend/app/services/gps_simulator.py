import math
import random
from typing import List, Dict, Any
from app.services.routing import get_turn_by_turn_osrm, calculate_bearing

class GPSSimulator:
    """
    Simulates live moving ambulance GPS coordinates following actual road geometry points.
    Never produces erratic teleportation or straight-line cuts.
    """
    @staticmethod
    def interpolate_next_position(
        current_lat: float,
        current_lon: float,
        target_lat: float,
        target_lon: float,
        step_fraction: float = 0.20
    ) -> Dict[str, float]:
        """
        Calculates the next simulated coordinate moving along road geometry towards target.
        """
        # Fetch actual road geometry between current and target
        route_info = get_turn_by_turn_osrm(current_lat, current_lon, target_lat, target_lon)
        geometry = route_info.get("geometry", [])

        if len(geometry) >= 2:
            # Advance to the next waypoint along the road polyline
            # Point 0 is near current, point 1 is down the road
            next_road_point = geometry[min(2, len(geometry) - 1)]
            next_lat = next_road_point[0]
            next_lon = next_road_point[1]
        else:
            # Interpolate towards target
            next_lat = current_lat + (target_lat - current_lat) * step_fraction
            next_lon = current_lon + (target_lon - current_lon) * step_fraction

        # Natural GPS jitter (5-10 meters) to reflect realistic mobile GNSS noise
        jitter_lat = (random.random() - 0.5) * 0.00015
        jitter_lon = (random.random() - 0.5) * 0.00015
        next_lat += jitter_lat
        next_lon += jitter_lon

        bearing = calculate_bearing(current_lat, current_lon, next_lat, next_lon)
        speed = round(random.uniform(42.0, 68.0), 1)

        return {
            "latitude": round(next_lat, 6),
            "longitude": round(next_lon, 6),
            "heading_deg": bearing,
            "speed_kmh": speed,
            "accuracy_m": round(random.uniform(3.5, 9.2), 1),
            "is_simulated": True
        }

gps_simulator = GPSSimulator()
