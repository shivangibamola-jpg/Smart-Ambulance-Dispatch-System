from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Dict, Any, List, Optional
from app.database.session import get_db
from app.models.all_models import (
    EmergencyRequest, Ambulance, Hospital, DispatchAssignment,
    EmergencyStatus, AmbulanceStatus, EmergencySeverity
)
from app.services.routing import get_route_osrm
from app.services.map_providers import map_provider_manager
from app.services.gps_simulator import gps_simulator
from app.services.websocket_manager import ws_manager
from app.services.geofence import evaluate_ambulance_geofence

router = APIRouter(prefix="/routes", tags=["Routing & Tracking"])

@router.get("/geocode")
def geocode_address(
    q: str = Query(..., min_length=2, description="Global city, village, town, state, or address query"),
    limit: int = Query(5, ge=1, le=10),
    provider: Optional[str] = Query(None, description="Optional provider override: osm_osrm | mapbox | google"),
    db: Session = Depends(get_db)
):
    """
    Global forward geocoding using the active configured Map Provider (Google, Mapbox, or OSM Nominatim)
    with automatic fallback. Supports every Indian state, town, village, and global locations.
    """
    return map_provider_manager.geocode(q, limit=limit, provider_override=provider, db=db)

@router.get("/reverse-geocode")
def reverse_geocode_coords(
    lat: float = Query(..., ge=-90.0, le=90.0),
    lon: float = Query(..., ge=-180.0, le=180.0),
    provider: Optional[str] = Query(None, description="Optional provider override: osm_osrm | mapbox | google"),
    db: Session = Depends(get_db)
):
    """
    Converts latitude/longitude coordinates into a standardized human-readable address
    using the active configured Map Provider.
    """
    return map_provider_manager.reverse_geocode(lat, lon, provider_override=provider, db=db)

@router.get("/calculate")
def calculate_route(
    start_lat: float = Query(...),
    start_lon: float = Query(...),
    end_lat: float = Query(...),
    end_lon: float = Query(...),
    provider: Optional[str] = Query(None, description="Optional provider override: osm_osrm | mapbox | google"),
    db: Session = Depends(get_db)
):
    """
    Computes road navigation route, alternative routes, and turn-by-turn steps
    using the active configured Map/Routing Provider.
    """
    route_data = get_route_osrm(start_lat, start_lon, end_lat, end_lon, provider_override=provider, db=db)
    return route_data

@router.post("/simulate-step/{ambulance_id}")
async def simulate_ambulance_movement(
    ambulance_id: int,
    db: Session = Depends(get_db)
):
    """
    Simulates one GPS coordinate movement increment for an active ambulance
    towards its assigned emergency patient or hospital.
    """
    amb = db.query(Ambulance).filter(Ambulance.id == ambulance_id).first()
    if not amb:
        raise HTTPException(status_code=404, detail="Ambulance not found")

    # Find active assignment
    assignment = db.query(DispatchAssignment).filter(
        DispatchAssignment.ambulance_id == amb.id,
        DispatchAssignment.completed_at.is_(None)
    ).first()

    if not assignment or not assignment.emergency:
        return {"status": "idle", "message": "Ambulance has no active assigned mission to track"}

    emergency = assignment.emergency

    # Determine target destination depending on status
    if emergency.status in [EmergencyStatus.DISPATCHED, EmergencyStatus.EN_ROUTE]:
        target_lat = emergency.patient_latitude
        target_lon = emergency.patient_longitude
        destination_label = "Patient Location"
    elif emergency.status == EmergencyStatus.PATIENT_ONBOARD:
        if emergency.destination_hospital:
            target_lat = emergency.destination_hospital.latitude
            target_lon = emergency.destination_hospital.longitude
            destination_label = f"Hospital ({emergency.destination_hospital.name})"
        else:
            # Fallback to nearest hospital
            target_lat = emergency.patient_latitude + 0.04
            target_lon = emergency.patient_longitude + 0.04
            destination_label = "Hospital"
    else:
        return {"status": "stationary", "message": f"Mission in status: {emergency.status.value}"}

    # Step simulation
    next_pos = gps_simulator.interpolate_next_position(
        amb.current_latitude,
        amb.current_longitude,
        target_lat,
        target_lon,
        step_fraction=0.20
    )

    from datetime import datetime, timezone
    now = datetime.now(timezone.utc)
    amb.current_latitude = next_pos["latitude"]
    amb.current_longitude = next_pos["longitude"]
    amb.current_speed_kmh = next_pos["speed_kmh"]
    amb.current_heading_deg = next_pos["heading_deg"]
    amb.gps_accuracy_m = next_pos.get("accuracy_m", 5.0)
    amb.last_gps_timestamp = now
    amb.is_simulated = True
    db.commit()

    # Recalculate remaining distance/ETA to destination using active Map Provider
    route_rem = get_route_osrm(amb.current_latitude, amb.current_longitude, target_lat, target_lon, db=db)

    # Broadcast GPS update
    await ws_manager.broadcast({
        "event": "AMBULANCE_GPS_TICK",
        "ambulance_id": amb.id,
        "vehicle_number": amb.vehicle_number,
        "latitude": amb.current_latitude,
        "longitude": amb.current_longitude,
        "speed_kmh": next_pos["speed_kmh"],
        "heading_deg": next_pos["heading_deg"],
        "accuracy_m": amb.gps_accuracy_m,
        "remaining_km": route_rem["distance_km"],
        "remaining_eta_mins": route_rem["duration_mins"],
        "destination": destination_label,
        "is_simulated": True,
        "last_gps_timestamp": now.isoformat()
    })

    # Auto-geofence check for simulated ticks
    try:
        await evaluate_ambulance_geofence(amb, db)
    except Exception:
        pass

    return {
        "ambulance_id": amb.id,
        "current_latitude": amb.current_latitude,
        "current_longitude": amb.current_longitude,
        "speed_kmh": next_pos["speed_kmh"],
        "remaining_km": route_rem["distance_km"],
        "remaining_eta_mins": route_rem["duration_mins"],
        "destination": destination_label,
        "is_simulated": True
    }
