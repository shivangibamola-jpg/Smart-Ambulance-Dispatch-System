from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from app.services.map_providers import (
    calculate_haversine_distance,
    calculate_bearing,
    map_provider_manager,
)


def get_turn_by_turn_osrm(
    start_lat: float,
    start_lon: float,
    end_lat: float,
    end_lon: float,
    provider_override: Optional[str] = None,
    db: Optional[Session] = None
) -> Dict[str, Any]:
    """
    Calculates road geometry, alternative routes, and turn-by-turn navigation instructions
    using the active configured Map Provider (Google Maps, Mapbox, or OpenStreetMap + OSRM),
    with automatic fallback to the configured fallback provider and geodesic approximation.
    """
    return map_provider_manager.calculate_route(
        start_lat,
        start_lon,
        end_lat,
        end_lon,
        provider_override=provider_override,
        db=db,
    )


def get_route_osrm(
    start_lat: float,
    start_lon: float,
    end_lat: float,
    end_lon: float,
    provider_override: Optional[str] = None,
    db: Optional[Session] = None
) -> Dict[str, Any]:
    """Standardized routing wrapper delegating to active MapProviderManager."""
    return map_provider_manager.calculate_route(
        start_lat,
        start_lon,
        end_lat,
        end_lon,
        provider_override=provider_override,
        db=db,
    )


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
