from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Dict, Any, List
from app.database.session import get_db
from app.models.all_models import (
    EmergencyRequest, Ambulance, Hospital, DispatchAssignment,
    EmergencyStatus, AmbulanceStatus, EmergencySeverity
)
from app.services.routing import get_route_osrm
from app.services.gps_simulator import gps_simulator
from app.services.websocket_manager import ws_manager

router = APIRouter(prefix="/routes", tags=["Routing & Tracking"])

@router.get("/calculate")
def calculate_route(
    start_lat: float = Query(...),
    start_lon: float = Query(...),
    end_lat: float = Query(...),
    end_lon: float = Query(...)
):
    """
    Computes road navigation route between start and destination coordinates.
    """
    route_data = get_route_osrm(start_lat, start_lon, end_lat, end_lon)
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

    # Recalculate remaining distance/ETA to destination
    route_rem = get_route_osrm(amb.current_latitude, amb.current_longitude, target_lat, target_lon)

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
