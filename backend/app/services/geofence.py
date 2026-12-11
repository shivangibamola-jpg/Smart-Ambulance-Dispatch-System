import logging
from typing import Optional, Dict, Any
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.models.all_models import (
    Ambulance, EmergencyRequest, EmergencyStatus, EmergencyHistory,
    DispatchAssignment
)
from app.services.routing import calculate_haversine_distance
from app.services.websocket_manager import ws_manager

logger = logging.getLogger(__name__)

GEOFENCE_RADIUS_KM = 0.10  # 100 meters

async def evaluate_ambulance_geofence(
    ambulance: Ambulance,
    db: Session
) -> Optional[Dict[str, Any]]:
    """
    Evaluates whether the ambulance has crossed a 100m geofence boundary:
    1. Arrived at Patient Scene (when status == EN_ROUTE)
    2. Arrived at Destination Hospital (when status == PATIENT_ONBOARD)
    
    If boundary crossed, auto-updates emergency status, logs history record,
    and broadcasts real-time WebSocket events.
    """
    # Find active assignment
    assignment = db.query(DispatchAssignment).filter(
        DispatchAssignment.ambulance_id == ambulance.id,
        DispatchAssignment.completed_at.is_(None)
    ).first()

    if not assignment or not assignment.emergency:
        return None

    emergency = assignment.emergency
    now = datetime.now(timezone.utc)

    # 1. Check Scene Geofence (Ambulance -> Patient)
    if emergency.status == EmergencyStatus.EN_ROUTE:
        dist_km = calculate_haversine_distance(
            (ambulance.current_latitude, ambulance.current_longitude),
            (emergency.patient_latitude, emergency.patient_longitude)
        )
        if dist_km <= GEOFENCE_RADIUS_KM:
            old_status = emergency.status
            emergency.status = EmergencyStatus.ARRIVED_SCENE
            db.add(emergency)

            hist = EmergencyHistory(
                emergency_id=emergency.id,
                status_from=old_status.value,
                status_to=EmergencyStatus.ARRIVED_SCENE.value,
                note=f"Geofence Auto-Detection: Ambulance within {int(dist_km * 1000)}m of patient scene."
            )
            db.add(hist)
            db.commit()
            db.refresh(emergency)

            payload = {
                "event": "GEOFENCE_TRIGGERED",
                "trigger": "ARRIVED_SCENE",
                "emergency_id": emergency.id,
                "emergency_code": emergency.emergency_code,
                "ambulance_id": ambulance.id,
                "vehicle_number": ambulance.vehicle_number,
                "distance_m": round(dist_km * 1000, 1),
                "timestamp": now.isoformat(),
                "message": f"Ambulance {ambulance.vehicle_number} has arrived at patient scene (auto-detected within 100m)."
            }
            await ws_manager.broadcast(payload)
            await ws_manager.broadcast({
                "event": "EMERGENCY_STATUS_UPDATED",
                "emergency_id": emergency.id,
                "status": EmergencyStatus.ARRIVED_SCENE.value
            })
            return payload

    # 2. Check Hospital Geofence (Ambulance -> Destination Hospital)
    elif emergency.status == EmergencyStatus.PATIENT_ONBOARD:
        if emergency.destination_hospital:
            hosp = emergency.destination_hospital
            dist_km = calculate_haversine_distance(
                (ambulance.current_latitude, ambulance.current_longitude),
                (hosp.latitude, hosp.longitude)
            )
            if dist_km <= GEOFENCE_RADIUS_KM:
                old_status = emergency.status
                emergency.status = EmergencyStatus.ARRIVED_HOSPITAL
                db.add(emergency)

                hist = EmergencyHistory(
                    emergency_id=emergency.id,
                    status_from=old_status.value,
                    status_to=EmergencyStatus.ARRIVED_HOSPITAL.value,
                    note=f"Geofence Auto-Detection: Ambulance within {int(dist_km * 1000)}m of {hosp.name}."
                )
                db.add(hist)
                db.commit()
                db.refresh(emergency)

                payload = {
                    "event": "GEOFENCE_TRIGGERED",
                    "trigger": "ARRIVED_HOSPITAL",
                    "emergency_id": emergency.id,
                    "emergency_code": emergency.emergency_code,
                    "ambulance_id": ambulance.id,
                    "vehicle_number": ambulance.vehicle_number,
                    "hospital_name": hosp.name,
                    "distance_m": round(dist_km * 1000, 1),
                    "timestamp": now.isoformat(),
                    "message": f"Ambulance {ambulance.vehicle_number} has arrived at {hosp.name} (auto-detected within 100m)."
                }
                await ws_manager.broadcast(payload)
                await ws_manager.broadcast({
                    "event": "EMERGENCY_STATUS_UPDATED",
                    "emergency_id": emergency.id,
                    "status": EmergencyStatus.ARRIVED_HOSPITAL.value
                })
                return payload

    return None
