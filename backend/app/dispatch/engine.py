from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from app.models.all_models import (
    Ambulance, EmergencyRequest, EmergencySeverity, AmbulanceStatus, AmbulanceType
)
from app.services.routing import get_route_osrm, calculate_haversine_distance

class IntelligentDispatchEngine:
    """
    Intelligent Ambulance Allocation Algorithm
    
    Weights and evaluates candidates based on:
    1. Travel Time & Routing Distance (osrm/geodesic)
    2. Vehicle Equipment match to Emergency Severity
    3. Ambulance Category suitability (ALS for Critical/High, BLS for Medium, PTS for Low)
    4. Current Operational Availability (Ready vs in-transition)
    5. Equipment Health & readiness
    """

    def evaluate_candidates(
        self,
        db: Session,
        emergency: EmergencyRequest,
        candidate_ambulances: Optional[List[Ambulance]] = None
    ) -> List[Dict[str, Any]]:
        if candidate_ambulances is None:
            # Strictly select AVAILABLE ambulances only (prevent double assignment)
            candidate_ambulances = db.query(Ambulance).filter(
                Ambulance.status == AmbulanceStatus.AVAILABLE
            ).all()

        if not candidate_ambulances:
            return []

        scored_candidates = []

        patient_lat = emergency.patient_latitude
        patient_lon = emergency.patient_longitude
        severity = emergency.severity
        emg_type = (emergency.emergency_type or "").lower()

        # Severity requirements
        requires_als = severity in [EmergencySeverity.CRITICAL, EmergencySeverity.HIGH] or "cardiac" in emg_type or "trauma" in emg_type
        requires_ventilator = severity == EmergencySeverity.CRITICAL or "respiratory" in emg_type
        requires_cardiac = "cardiac" in emg_type or severity == EmergencySeverity.CRITICAL

        for amb in candidate_ambulances:
            # 1. Routing calculation via active Map Provider
            route_info = get_route_osrm(
                amb.current_latitude,
                amb.current_longitude,
                patient_lat,
                patient_lon,
                db=db
            )
            dist_km = route_info["distance_km"]
            time_mins = route_info["duration_mins"]

            # 2. Time Score (Max 45 points)
            # Response time target: < 10 mins = full 45 pts. Reduces gradually as time grows.
            time_score = max(0.0, 45.0 - (time_mins * 1.5))

            # 3. Equipment & Capability Score (Max 35 points)
            equip_score = 15.0 # Base score for functioning ambulance
            reasons = []

            equipment_match = {
                "ventilator": amb.has_ventilator,
                "defibrillator": amb.has_defibrillator,
                "oxygen": amb.has_oxygen,
                "cardiac_monitor": amb.has_cardiac_monitor
            }

            if requires_als:
                if amb.ambulance_type == AmbulanceType.ALS:
                    equip_score += 10.0
                    reasons.append("Advanced Life Support (ALS) vehicle matches severe emergency")
                else:
                    equip_score -= 5.0
                    reasons.append("BLS vehicle selected for high-severity case (ALS preferred)")
            else:
                if amb.ambulance_type in [AmbulanceType.BLS, AmbulanceType.PTS]:
                    equip_score += 5.0
                    reasons.append("Standard vehicle tier matches patient severity level")

            if requires_ventilator:
                if amb.has_ventilator:
                    equip_score += 5.0
                    reasons.append("Equipped with ventilator for critical/respiratory care")
                else:
                    equip_score -= 8.0
                    reasons.append("Lacks required ventilator unit")

            if requires_cardiac:
                if amb.has_cardiac_monitor and amb.has_defibrillator:
                    equip_score += 5.0
                    reasons.append("Equipped with cardiac monitor & defibrillator")
                elif amb.has_defibrillator:
                    equip_score += 2.0
                    reasons.append("Equipped with defibrillator")

            # 4. Readiness & Proximity Score (Max 20 points)
            readiness_score = 20.0
            if amb.fuel_level < 30.0:
                readiness_score -= 10.0
                reasons.append(f"Low fuel warning ({amb.fuel_level}%)")
            else:
                reasons.append(f"Optimal operational readiness ({amb.fuel_level}% fuel)")

            # Total Score (out of 100)
            total_score = round(max(0.0, min(100.0, time_score + equip_score + readiness_score)), 1)

            reasons.insert(0, f"Estimated ETA: {time_mins} mins ({dist_km} km away)")

            scored_candidates.append({
                "ambulance_id": amb.id,
                "vehicle_number": amb.vehicle_number,
                "ambulance_type": amb.ambulance_type,
                "distance_km": dist_km,
                "estimated_travel_time_mins": time_mins,
                "total_score": total_score,
                "suitability_reasons": reasons,
                "equipment_match": equipment_match,
                "current_status": amb.status,
                "scoring_breakdown": {
                    "time_score": round(time_score, 1),
                    "equipment_score": round(equip_score, 1),
                    "readiness_score": round(readiness_score, 1)
                }
            })

        # Rank by total score descending
        scored_candidates.sort(key=lambda x: x["total_score"], reverse=True)
        return scored_candidates

dispatch_engine = IntelligentDispatchEngine()
