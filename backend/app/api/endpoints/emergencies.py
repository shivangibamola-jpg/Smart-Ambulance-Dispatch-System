from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime, timezone
import uuid
import secrets
from app.database.session import get_db
from app.models.all_models import (
    EmergencyRequest, EmergencyHistory, EmergencyStatus, EmergencySeverity,
    Ambulance, AmbulanceStatus, DispatchAssignment, Hospital
)
from app.schemas.all_schemas import (
    EmergencyRequestCreate, EmergencyRequestResponse
)
from app.services.websocket_manager import ws_manager
from app.core.config import settings

router = APIRouter(prefix="/emergencies", tags=["Emergency Requests"])

def generate_emergency_code() -> str:
    timestamp_part = datetime.utcnow().strftime("%Y%m%d")
    unique_suffix = uuid.uuid4().hex[:6].upper()
    return f"EMG-{timestamp_part}-{unique_suffix}"

@router.post("/", response_model=EmergencyRequestResponse)
async def create_emergency_request(
    request_in: EmergencyRequestCreate,
    db: Session = Depends(get_db)
):
    code = generate_emergency_code()
    tracking_token = secrets.token_urlsafe(32)
    emergency = EmergencyRequest(
        emergency_code=code,
        tracking_token=tracking_token,
        patient_name=request_in.patient_name,
        contact_number=request_in.contact_number,
        emergency_type=request_in.emergency_type,
        severity=request_in.severity,
        status=EmergencyStatus.PENDING,
        patient_latitude=request_in.patient_latitude,
        patient_longitude=request_in.patient_longitude,
        patient_address=request_in.patient_address,
        landmark=request_in.landmark,
        number_of_patients=request_in.number_of_patients,
        medical_notes=request_in.medical_notes,
        destination_hospital_id=request_in.destination_hospital_id
    )
    db.add(emergency)
    db.commit()
    db.refresh(emergency)

    # Log to emergency history
    hist = EmergencyHistory(
        emergency_id=emergency.id,
        status_from=None,
        status_to=EmergencyStatus.PENDING.value,
        note=f"Emergency request initiated. Severity: {emergency.severity.value}"
    )
    db.add(hist)
    db.commit()

    # Broadcast real-time websocket event
    await ws_manager.broadcast({
        "event": "NEW_EMERGENCY",
        "emergency_id": emergency.id,
        "code": emergency.emergency_code,
        "severity": emergency.severity.value,
        "latitude": emergency.patient_latitude,
        "longitude": emergency.patient_longitude,
        "address": emergency.patient_address
    })

    resp = EmergencyRequestResponse.model_validate(emergency)
    if emergency.tracking_token:
        resp.tracking_token = emergency.tracking_token
        resp.tracking_url = f"{settings.FRONTEND_BASE_URL}/track/{emergency.tracking_token}"
    return resp

@router.get("/", response_model=List[EmergencyRequestResponse])
def get_emergency_requests(
    status: Optional[EmergencyStatus] = None,
    severity: Optional[EmergencySeverity] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    query = db.query(EmergencyRequest)
    if status:
        query = query.filter(EmergencyRequest.status == status)
    if severity:
        query = query.filter(EmergencyRequest.severity == severity)
    
    # Order by severity priority (CRITICAL first, then HIGH, etc) and created_at
    records = query.order_by(EmergencyRequest.created_at.desc()).offset(skip).limit(limit).all()

    # Populate relational display attributes
    results = []
    for r in records:
        resp = EmergencyRequestResponse.model_validate(r)
        if r.destination_hospital:
            resp.destination_hospital_name = r.destination_hospital.name
        if r.assignment and r.assignment.ambulance:
            resp.assigned_ambulance_id = r.assignment.ambulance.id
            resp.assigned_ambulance_vehicle = r.assignment.ambulance.vehicle_number
        if r.tracking_token:
            resp.tracking_token = r.tracking_token
            resp.tracking_url = f"{settings.FRONTEND_BASE_URL}/track/{r.tracking_token}"
        results.append(resp)
    return results

@router.get("/{id}", response_model=EmergencyRequestResponse)
def get_emergency_by_id(id: int, db: Session = Depends(get_db)):
    emergency = db.query(EmergencyRequest).filter(EmergencyRequest.id == id).first()
    if not emergency:
        raise HTTPException(status_code=404, detail="Emergency request not found")
    
    resp = EmergencyRequestResponse.model_validate(emergency)
    if emergency.destination_hospital:
        resp.destination_hospital_name = emergency.destination_hospital.name
    if emergency.assignment and emergency.assignment.ambulance:
        resp.assigned_ambulance_id = emergency.assignment.ambulance.id
        resp.assigned_ambulance_vehicle = emergency.assignment.ambulance.vehicle_number
    if emergency.tracking_token:
        resp.tracking_token = emergency.tracking_token
        resp.tracking_url = f"{settings.FRONTEND_BASE_URL}/track/{emergency.tracking_token}"
    return resp

@router.patch("/{id}/cancel", response_model=EmergencyRequestResponse)
async def cancel_emergency_request(id: int, db: Session = Depends(get_db)):
    emergency = db.query(EmergencyRequest).filter(EmergencyRequest.id == id).first()
    if not emergency:
        raise HTTPException(status_code=404, detail="Emergency request not found")
    
    # If ambulance was assigned, release it back to AVAILABLE
    if emergency.assignment and emergency.assignment.ambulance:
        amb = emergency.assignment.ambulance
        amb.status = AmbulanceStatus.AVAILABLE
        db.add(amb)

    old_status = emergency.status
    emergency.status = EmergencyStatus.CANCELLED
    emergency.resolved_at = datetime.utcnow()
    db.commit()
    db.refresh(emergency)

    # Record history
    hist = EmergencyHistory(
        emergency_id=emergency.id,
        status_from=old_status.value if old_status else None,
        status_to=EmergencyStatus.CANCELLED.value,
        note="Emergency cancelled by dispatcher or caller"
    )
    db.add(hist)
    db.commit()

    await ws_manager.broadcast({
        "event": "EMERGENCY_STATUS_UPDATED",
        "emergency_id": emergency.id,
        "status": EmergencyStatus.CANCELLED.value
    })

    return emergency


# ─── Public tracking endpoint (no authentication required) ───────────────────

@router.get("/track/{tracking_token}")
def public_track_emergency(tracking_token: str, db: Session = Depends(get_db)):
    """
    Public endpoint — no auth required.
    Returns live ambulance coordinates, ETA, patient location and emergency status
    so a tracking link can be shared with the caller / patient via SMS / WhatsApp.
    """
    emergency = db.query(EmergencyRequest).filter(
        EmergencyRequest.tracking_token == tracking_token
    ).first()
    if not emergency:
        raise HTTPException(status_code=404, detail="Tracking link not found or expired")

    # Ambulance info (if assigned)
    ambulance_info = None
    if emergency.assignment and emergency.assignment.ambulance:
        amb = emergency.assignment.ambulance
        ambulance_info = {
            "ambulance_id": amb.id,
            "vehicle_number": amb.vehicle_number,
            "current_latitude": amb.current_latitude,
            "current_longitude": amb.current_longitude,
            "current_speed_kmh": amb.current_speed_kmh or 0.0,
            "current_heading_deg": amb.current_heading_deg or 0.0,
            "is_simulated": amb.is_simulated,
            "last_gps_timestamp": (amb.last_gps_timestamp or amb.updated_at).isoformat()
            if (amb.last_gps_timestamp or amb.updated_at) else None,
        }

    # Hospital info (if assigned)
    hospital_info = None
    if emergency.destination_hospital:
        h = emergency.destination_hospital
        hospital_info = {
            "name": h.name,
            "latitude": h.latitude,
            "longitude": h.longitude,
            "address": h.address,
        }

    return {
        "emergency_id": emergency.id,
        "emergency_code": emergency.emergency_code,
        "status": emergency.status.value,
        "severity": emergency.severity.value,
        "emergency_type": emergency.emergency_type,
        "patient_latitude": emergency.patient_latitude,
        "patient_longitude": emergency.patient_longitude,
        "patient_address": emergency.patient_address,
        "created_at": emergency.created_at.isoformat(),
        "dispatched_at": emergency.dispatched_at.isoformat() if emergency.dispatched_at else None,
        "ambulance": ambulance_info,
        "hospital": hospital_info,
    }
