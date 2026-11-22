from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime
from typing import Dict, Any
from app.database.session import get_db
from app.models.all_models import (
    EmergencyRequest, Ambulance, DispatchAssignment, EmergencyHistory,
    EmergencyStatus, AmbulanceStatus
)
from app.schemas.all_schemas import (
    DispatchRecommendationResponse, DispatchAssignRequest, EmergencyRequestResponse
)
from app.dispatch.engine import dispatch_engine
from app.services.websocket_manager import ws_manager

router = APIRouter(prefix="/dispatch", tags=["Intelligent Dispatch Engine"])

@router.get("/recommend/{emergency_id}", response_model=DispatchRecommendationResponse)
def get_dispatch_recommendations(emergency_id: int, db: Session = Depends(get_db)):
    emergency = db.query(EmergencyRequest).filter(EmergencyRequest.id == emergency_id).first()
    if not emergency:
        raise HTTPException(status_code=404, detail="Emergency request not found")

    candidates = dispatch_engine.evaluate_candidates(db, emergency)
    
    if not candidates:
        return DispatchRecommendationResponse(
            emergency_id=emergency.id,
            emergency_code=emergency.emergency_code,
            severity=emergency.severity,
            recommendations=[],
            selected_recommendation=None,
            explanation="NO AVAILABLE AMBULANCES: All fleet units are currently dispatched, busy, or under maintenance. Emergency placed in priority queue."
        )

    best_choice = candidates[0]
    explanation = (
        f"Recommended {best_choice['vehicle_number']} ({best_choice['ambulance_type'].value}) "
        f"with top composite score of {best_choice['total_score']}/100. "
        f"Estimated travel time is {best_choice['estimated_travel_time_mins']} minutes "
        f"({best_choice['distance_km']} km away)."
    )

    return DispatchRecommendationResponse(
        emergency_id=emergency.id,
        emergency_code=emergency.emergency_code,
        severity=emergency.severity,
        recommendations=candidates,
        selected_recommendation=best_choice,
        explanation=explanation
    )

@router.post("/assign")
async def assign_ambulance_to_emergency(
    assign_in: DispatchAssignRequest,
    db: Session = Depends(get_db)
):
    emergency = db.query(EmergencyRequest).filter(EmergencyRequest.id == assign_in.emergency_id).first()
    if not emergency:
        raise HTTPException(status_code=404, detail="Emergency not found")

    if emergency.status in [EmergencyStatus.RESOLVED, EmergencyStatus.CANCELLED]:
        raise HTTPException(status_code=400, detail="Cannot assign ambulance to a resolved or cancelled emergency")

    # Check if emergency is already assigned
    existing_assignment = db.query(DispatchAssignment).filter(
        DispatchAssignment.emergency_id == emergency.id
    ).first()
    if existing_assignment:
        raise HTTPException(status_code=400, detail="Emergency is already assigned to an ambulance")

    # Retrieve ambulance and strictly enforce availability to prevent duplicate assignment
    ambulance = db.query(Ambulance).filter(Ambulance.id == assign_in.ambulance_id).first()
    if not ambulance:
        raise HTTPException(status_code=404, detail="Ambulance not found")

    if ambulance.status != AmbulanceStatus.AVAILABLE:
        raise HTTPException(
            status_code=400,
            detail=f"Ambulance {ambulance.vehicle_number} is not available (Current status: {ambulance.status.value})"
        )

    # Evaluate scoring for historical transparent explanation
    candidates = dispatch_engine.evaluate_candidates(db, emergency, candidate_ambulances=[ambulance])
    eval_info = candidates[0] if candidates else {}

    # Update ambulance status to DISPATCHED
    ambulance.status = AmbulanceStatus.DISPATCHED
    ambulance.updated_at = datetime.utcnow()

    # Update emergency status to DISPATCHED
    old_status = emergency.status
    emergency.status = EmergencyStatus.DISPATCHED
    emergency.dispatched_at = datetime.utcnow()

    # Create Dispatch Assignment
    assignment = DispatchAssignment(
        emergency_id=emergency.id,
        ambulance_id=ambulance.id,
        assigned_at=datetime.utcnow(),
        estimated_distance_km=eval_info.get("distance_km"),
        estimated_duration_mins=eval_info.get("estimated_travel_time_mins"),
        dispatch_explanation=f"Allocated via Intelligent Dispatch Engine. Reasons: {', '.join(eval_info.get('suitability_reasons', []))}",
        scoring_breakdown=eval_info.get("scoring_breakdown")
    )
    db.add(assignment)

    # Emergency History Log
    hist = EmergencyHistory(
        emergency_id=emergency.id,
        status_from=old_status.value if old_status else None,
        status_to=EmergencyStatus.DISPATCHED.value,
        note=f"Assigned to ambulance {ambulance.vehicle_number} ({ambulance.ambulance_type.value})"
    )
    db.add(hist)
    db.commit()

    # Broadcast event
    await ws_manager.broadcast({
        "event": "DISPATCH_ASSIGNED",
        "emergency_id": emergency.id,
        "emergency_code": emergency.emergency_code,
        "ambulance_id": ambulance.id,
        "ambulance_vehicle": ambulance.vehicle_number,
        "eta_mins": eval_info.get("estimated_travel_time_mins")
    })

    return {
        "status": "success",
        "message": f"Ambulance {ambulance.vehicle_number} successfully dispatched to emergency {emergency.emergency_code}",
        "assignment_id": assignment.id,
        "estimated_duration_mins": eval_info.get("estimated_travel_time_mins"),
        "estimated_distance_km": eval_info.get("distance_km"),
        "explanation": assignment.dispatch_explanation
    }
