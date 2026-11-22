from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime
from app.database.session import get_db
from app.models.all_models import (
    AmbulanceDriver, Ambulance, EmergencyRequest, DispatchAssignment,
    EmergencyHistory, EmergencyStatus, AmbulanceStatus, User
)
from app.services.websocket_manager import ws_manager

router = APIRouter(prefix="/driver", tags=["Ambulance Driver Operations"])

@router.get("/assigned-mission/{driver_user_id}")
def get_driver_assigned_mission(driver_user_id: int, db: Session = Depends(get_db)):
    driver = db.query(AmbulanceDriver).filter(AmbulanceDriver.user_id == driver_user_id).first()
    if not driver or not driver.ambulance_id:
        return {"has_active_mission": False, "message": "No ambulance assigned to this driver"}

    ambulance = db.query(Ambulance).filter(Ambulance.id == driver.ambulance_id).first()
    if not ambulance:
        return {"has_active_mission": False, "message": "Ambulance not found"}

    # Find active assignment
    assignment = db.query(DispatchAssignment).filter(
        DispatchAssignment.ambulance_id == ambulance.id,
        DispatchAssignment.completed_at.is_(None)
    ).first()

    if not assignment or not assignment.emergency:
        return {
            "has_active_mission": False,
            "ambulance": {
                "id": ambulance.id,
                "vehicle_number": ambulance.vehicle_number,
                "status": ambulance.status.value,
                "type": ambulance.ambulance_type.value,
                "latitude": ambulance.current_latitude,
                "longitude": ambulance.current_longitude
            }
        }

    emg = assignment.emergency
    return {
        "has_active_mission": True,
        "assignment_id": assignment.id,
        "ambulance": {
            "id": ambulance.id,
            "vehicle_number": ambulance.vehicle_number,
            "status": ambulance.status.value,
            "latitude": ambulance.current_latitude,
            "longitude": ambulance.current_longitude
        },
        "emergency": {
            "id": emg.id,
            "code": emg.emergency_code,
            "patient_name": emg.patient_name,
            "contact_number": emg.contact_number,
            "emergency_type": emg.emergency_type,
            "severity": emg.severity.value,
            "status": emg.status.value,
            "patient_latitude": emg.patient_latitude,
            "patient_longitude": emg.patient_longitude,
            "patient_address": emg.patient_address,
            "landmark": emg.landmark,
            "medical_notes": emg.medical_notes,
            "created_at": emg.created_at.isoformat() if emg.created_at else None
        },
        "hospital": {
            "id": emg.destination_hospital.id,
            "name": emg.destination_hospital.name,
            "address": emg.destination_hospital.address,
            "latitude": emg.destination_hospital.latitude,
            "longitude": emg.destination_hospital.longitude,
            "contact_number": emg.destination_hospital.contact_number
        } if emg.destination_hospital else None,
        "dispatch_details": {
            "assigned_at": assignment.assigned_at.isoformat() if assignment.assigned_at else None,
            "accepted_at": assignment.accepted_at.isoformat() if assignment.accepted_at else None,
            "estimated_distance_km": assignment.estimated_distance_km,
            "estimated_duration_mins": assignment.estimated_duration_mins
        }
    }

@router.post("/update-status/{emergency_id}")
async def update_mission_status(
    emergency_id: int,
    new_status: EmergencyStatus,
    db: Session = Depends(get_db)
):
    emergency = db.query(EmergencyRequest).filter(EmergencyRequest.id == emergency_id).first()
    if not emergency:
        raise HTTPException(status_code=404, detail="Emergency not found")

    assignment = db.query(DispatchAssignment).filter(
        DispatchAssignment.emergency_id == emergency.id
    ).first()

    old_status = emergency.status
    emergency.status = new_status
    now = datetime.utcnow()

    amb = assignment.ambulance if assignment else None

    # Track milestone times
    if assignment:
        if new_status == EmergencyStatus.EN_ROUTE and not assignment.accepted_at:
            assignment.accepted_at = now
        elif new_status == EmergencyStatus.ARRIVED_SCENE and not assignment.arrived_scene_at:
            assignment.arrived_scene_at = now
        elif new_status == EmergencyStatus.PATIENT_ONBOARD and not assignment.patient_onboard_at:
            assignment.patient_onboard_at = now
        elif new_status == EmergencyStatus.ARRIVED_HOSPITAL and not assignment.arrived_hospital_at:
            assignment.arrived_hospital_at = now
        elif new_status == EmergencyStatus.RESOLVED:
            assignment.completed_at = now
            emergency.resolved_at = now
            if assignment.assigned_at:
                diff = (now - assignment.assigned_at).total_seconds() / 60.0
                assignment.actual_response_duration_mins = round(diff, 1)

    # If resolved, set ambulance back to AVAILABLE
    if new_status == EmergencyStatus.RESOLVED and amb:
        amb.status = AmbulanceStatus.AVAILABLE
    elif new_status in [EmergencyStatus.DISPATCHED, EmergencyStatus.EN_ROUTE, EmergencyStatus.ARRIVED_SCENE, EmergencyStatus.PATIENT_ONBOARD] and amb:
        amb.status = AmbulanceStatus.BUSY

    db.add(emergency)
    if assignment:
        db.add(assignment)
    if amb:
        db.add(amb)

    hist = EmergencyHistory(
        emergency_id=emergency.id,
        status_from=old_status.value if old_status else None,
        status_to=new_status.value,
        note=f"Driver status updated to {new_status.value}"
    )
    db.add(hist)
    db.commit()

    await ws_manager.broadcast({
        "event": "MISSION_STATUS_UPDATED",
        "emergency_id": emergency.id,
        "status": new_status.value,
        "ambulance_id": amb.id if amb else None,
        "ambulance_status": amb.status.value if amb else None
    })

    return {"status": "success", "new_status": new_status.value, "emergency_id": emergency.id}
