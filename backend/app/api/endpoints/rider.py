import secrets
import uuid
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.endpoints.auth import get_current_user
from app.core.config import settings
from app.database.session import get_db
from app.dispatch.engine import dispatch_engine
from app.models.all_models import (
    Ambulance,
    AmbulanceStatus,
    DispatchAssignment,
    EmergencyHistory,
    EmergencyRequest,
    EmergencySeverity,
    EmergencyStatus,
    Hospital,
    User,
)
from app.services.hospital_engine import hospital_recommendation_engine
from app.services.routing import calculate_haversine_distance
from app.services.websocket_manager import ws_manager

router = APIRouter(prefix="/rider", tags=["User / Rider App"])


class RiderBookRequest(BaseModel):
    patient_name: Optional[str] = None
    contact_number: str
    emergency_type: str = "Medical Emergency"
    severity: EmergencySeverity = EmergencySeverity.HIGH
    patient_latitude: float
    patient_longitude: float
    patient_address: str
    landmark: Optional[str] = None
    number_of_patients: int = 1
    medical_notes: Optional[str] = None


@router.get("/nearby-ambulances")
def get_nearby_ambulances(
    lat: float = Query(..., ge=-90.0, le=90.0),
    lon: float = Query(..., ge=-180.0, le=180.0),
    db: Session = Depends(get_db),
):
    """Returns available ambulances near the user's pickup coordinates with estimated ETA."""
    available = db.query(Ambulance).filter(Ambulance.status == AmbulanceStatus.AVAILABLE).all()
    results = []
    for amb in available:
        dist_km = round(calculate_haversine_distance((lat, lon), (amb.current_latitude, amb.current_longitude)), 2)
        eta_mins = max(2, round((dist_km / 40.0) * 60.0))
        results.append({
            "id": amb.id,
            "vehicle_number": amb.vehicle_number,
            "model": amb.model,
            "ambulance_type": amb.ambulance_type.value,
            "current_latitude": amb.current_latitude,
            "current_longitude": amb.current_longitude,
            "distance_km": dist_km,
            "eta_mins": eta_mins,
            "has_ventilator": amb.has_ventilator,
            "has_defibrillator": amb.has_defibrillator,
            "has_oxygen": amb.has_oxygen,
        })
    results.sort(key=lambda x: x["distance_km"])
    return results


@router.post("/request-ride")
async def request_ambulance_ride(
    req: RiderBookRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Uber/Ola-style 1-tap ambulance booking:
    1. Creates the EmergencyRequest linked to the authenticated user.
    2. Auto-selects the nearest suitable hospital.
    3. Runs IntelligentDispatchEngine and auto-assigns the highest-scoring available ambulance.
    """
    now = datetime.now(timezone.utc)
    code = f"EMG-{now.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
    token = secrets.token_urlsafe(32)

    emergency = EmergencyRequest(
        emergency_code=code,
        tracking_token=token,
        requester_user_id=current_user.id,
        patient_name=req.patient_name or current_user.full_name,
        contact_number=req.contact_number or current_user.phone_number or "+91-108",
        emergency_type=req.emergency_type,
        severity=req.severity,
        status=EmergencyStatus.PENDING,
        patient_latitude=req.patient_latitude,
        patient_longitude=req.patient_longitude,
        patient_address=req.patient_address,
        landmark=req.landmark,
        number_of_patients=req.number_of_patients,
        medical_notes=req.medical_notes,
    )
    db.add(emergency)
    db.commit()
    db.refresh(emergency)

    # Auto-recommend destination hospital
    try:
        hosp_recs = hospital_recommendation_engine.recommend_hospitals(db, emergency, limit=1)
        if hosp_recs:
            emergency.destination_hospital_id = hosp_recs[0]["hospital_id"]
            db.commit()
            db.refresh(emergency)
    except Exception:
        pass

    # Auto-assign best available ambulance
    assigned_amb = None
    candidates = dispatch_engine.evaluate_candidates(db, emergency)
    if candidates:
        best = candidates[0]
        amb = db.query(Ambulance).filter(Ambulance.id == best["ambulance_id"]).first()
        if amb and amb.status == AmbulanceStatus.AVAILABLE:
            amb.status = AmbulanceStatus.DISPATCHED
            amb.updated_at = now
            emergency.status = EmergencyStatus.DISPATCHED
            emergency.dispatched_at = now

            assignment = DispatchAssignment(
                emergency_id=emergency.id,
                ambulance_id=amb.id,
                assigned_at=now,
                estimated_distance_km=best["distance_km"],
                estimated_duration_mins=best["estimated_travel_time_mins"],
                dispatch_explanation=f"Auto-dispatched via User App: {', '.join(best['suitability_reasons'])}",
                scoring_breakdown=best["scoring_breakdown"],
            )
            db.add(assignment)
            db.add(
                EmergencyHistory(
                    emergency_id=emergency.id,
                    status_from=EmergencyStatus.PENDING.value,
                    status_to=EmergencyStatus.DISPATCHED.value,
                    note=f"Auto-assigned {amb.vehicle_number} from User App booking",
                )
            )
            db.commit()
            db.refresh(emergency)
            assigned_amb = amb

    await ws_manager.broadcast({
        "event": "NEW_EMERGENCY",
        "emergency_id": emergency.id,
        "code": emergency.emergency_code,
        "severity": emergency.severity.value,
        "status": emergency.status.value,
    })

    return _serialize_ride(emergency, assigned_amb)


@router.get("/my-rides")
def get_my_rides(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Returns all ambulance bookings created by the current authenticated User."""
    rides = (
        db.query(EmergencyRequest)
        .filter(EmergencyRequest.requester_user_id == current_user.id)
        .order_by(EmergencyRequest.created_at.desc())
        .all()
    )
    return [_serialize_ride(r, r.assignment.ambulance if r.assignment else None) for r in rides]


def _serialize_ride(emg: EmergencyRequest, amb: Optional[Ambulance]) -> dict:
    driver_name = None
    driver_phone = None
    if amb and amb.driver and amb.driver.user:
        driver_name = amb.driver.user.full_name
        driver_phone = amb.driver.user.phone_number

    hosp = emg.destination_hospital
    return {
        "emergency_id": emg.id,
        "emergency_code": emg.emergency_code,
        "status": emg.status.value,
        "severity": emg.severity.value,
        "emergency_type": emg.emergency_type,
        "patient_address": emg.patient_address,
        "patient_latitude": emg.patient_latitude,
        "patient_longitude": emg.patient_longitude,
        "tracking_token": emg.tracking_token,
        "tracking_url": f"{settings.FRONTEND_BASE_URL}/track/{emg.tracking_token}" if emg.tracking_token else None,
        "created_at": emg.created_at.isoformat() if emg.created_at else None,
        "ambulance": {
            "id": amb.id,
            "vehicle_number": amb.vehicle_number,
            "model": amb.model,
            "type": amb.ambulance_type.value,
            "current_latitude": amb.current_latitude,
            "current_longitude": amb.current_longitude,
            "current_speed_kmh": amb.current_speed_kmh or 0.0,
            "current_heading_deg": amb.current_heading_deg or 0.0,
            "driver_name": driver_name or "Assigned Paramedic",
            "driver_phone": driver_phone or "+91-108",
        } if amb else None,
        "hospital": {
            "name": hosp.name,
            "address": hosp.address,
            "latitude": hosp.latitude,
            "longitude": hosp.longitude,
        } if hosp else None,
    }
