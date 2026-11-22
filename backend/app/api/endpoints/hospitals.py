from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
from app.database.session import get_db
from app.models.all_models import Hospital, EmergencyRequest
from app.schemas.all_schemas import (
    HospitalResponse, HospitalCreate, HospitalRecommendation
)
from app.services.hospital_engine import hospital_recommendation_engine

router = APIRouter(prefix="/hospitals", tags=["Hospital Management"])

@router.get("/", response_model=List[HospitalResponse])
def get_hospitals(db: Session = Depends(get_db)):
    return db.query(Hospital).all()

@router.get("/{id}", response_model=HospitalResponse)
def get_hospital_by_id(id: int, db: Session = Depends(get_db)):
    hosp = db.query(Hospital).filter(Hospital.id == id).first()
    if not hosp:
        raise HTTPException(status_code=404, detail="Hospital not found")
    return hosp

@router.get("/recommend/{emergency_id}", response_model=List[HospitalRecommendation])
def get_hospital_recommendations_for_emergency(
    emergency_id: int,
    db: Session = Depends(get_db)
):
    emergency = db.query(EmergencyRequest).filter(EmergencyRequest.id == emergency_id).first()
    if not emergency:
        raise HTTPException(status_code=404, detail="Emergency not found")

    recommendations = hospital_recommendation_engine.recommend_hospitals(db, emergency)
    return recommendations

@router.patch("/{id}/capacity")
def update_hospital_capacity(
    id: int,
    available_beds: int,
    available_icu_beds: int,
    db: Session = Depends(get_db)
):
    hosp = db.query(Hospital).filter(Hospital.id == id).first()
    if not hosp:
        raise HTTPException(status_code=404, detail="Hospital not found")
    
    hosp.available_beds = available_beds
    hosp.available_icu_beds = available_icu_beds
    db.commit()
    return {"message": "Hospital bed capacity updated", "available_beds": hosp.available_beds, "available_icu_beds": hosp.available_icu_beds}
