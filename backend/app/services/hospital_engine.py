from typing import List, Dict, Any
from sqlalchemy.orm import Session
from app.models.all_models import Hospital, EmergencyRequest, EmergencySeverity
from app.services.routing import get_route_osrm

class HospitalRecommendationEngine:
    """
    Recommends nearest and most suitable hospitals based on:
    - Distance and travel time
    - Emergency type / medical department requirements
    - Available bed and ICU capacity
    - Clearly labels simulated operational indicators
    """

    def recommend_hospitals(
        self,
        db: Session,
        emergency: EmergencyRequest,
        limit: int = 5
    ) -> List[Dict[str, Any]]:
        hospitals = db.query(Hospital).all()
        if not hospitals:
            return []

        scored_hospitals = []
        emg_type = (emergency.emergency_type or "").lower()
        severity = emergency.severity

        requires_icu = severity in [EmergencySeverity.CRITICAL, EmergencySeverity.HIGH]
        requires_cardiac = "cardiac" in emg_type
        requires_trauma = "trauma" in emg_type or "accident" in emg_type
        requires_burn = "burn" in emg_type

        for hosp in hospitals:
            # Route / travel time via active Map Provider
            route = get_route_osrm(
                emergency.patient_latitude,
                emergency.patient_longitude,
                hosp.latitude,
                hosp.longitude,
                db=db
            )
            dist_km = route["distance_km"]
            time_mins = route["duration_mins"]

            # Travel time penalty (closer is better: max 40 points)
            time_score = max(0.0, 40.0 - (time_mins * 1.0))

            # Capacity Score (Max 30 points)
            capacity_score = 0.0
            if hosp.available_beds > 0:
                capacity_score += 15.0
            if hosp.available_icu_beds > 0:
                capacity_score += 15.0
            elif not requires_icu and hosp.available_beds > 0:
                capacity_score += 10.0

            # Capabilities Match (Max 30 points)
            facility_score = 0.0
            matched_caps = []

            if hosp.has_emergency_dept:
                facility_score += 10.0
                matched_caps.append("24/7 Emergency Department")

            if requires_icu and hosp.available_icu_beds > 0:
                facility_score += 10.0
                matched_caps.append(f"ICU Bed Available ({hosp.available_icu_beds} ready)")
            elif requires_icu and hosp.available_icu_beds <= 0:
                facility_score -= 10.0
                matched_caps.append("ICU at full capacity")

            if requires_trauma and hosp.has_trauma_center:
                facility_score += 10.0
                matched_caps.append("Level-1/2 Trauma Center")

            if requires_cardiac and hosp.has_cardiac_care:
                facility_score += 10.0
                matched_caps.append("Dedicated Cardiac Care Unit")

            if requires_burn and hosp.has_burn_unit:
                facility_score += 10.0
                matched_caps.append("Specialized Burn Unit")

            total_score = round(max(0.0, min(100.0, time_score + capacity_score + facility_score)), 1)
            reason = f"ETA {time_mins} mins ({dist_km} km) • {hosp.available_beds} beds / {hosp.available_icu_beds} ICU open"

            scored_hospitals.append({
                "hospital_id": hosp.id,
                "name": hosp.name,
                "distance_km": dist_km,
                "estimated_travel_time_mins": time_mins,
                "available_beds": hosp.available_beds,
                "available_icu_beds": hosp.available_icu_beds,
                "matched_capabilities": matched_caps,
                "total_score": total_score,
                "recommendation_reason": reason,
                "is_simulated": hosp.is_simulated
            })

        scored_hospitals.sort(key=lambda x: x["total_score"], reverse=True)
        return scored_hospitals[:limit]

hospital_recommendation_engine = HospitalRecommendationEngine()
