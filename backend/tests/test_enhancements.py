import pytest
import uuid
from fastapi.testclient import TestClient
from app.main import app
from app.database.session import get_db, SessionLocal
from app.models.all_models import (
    EmergencyRequest, EmergencyStatus, EmergencySeverity,
    Ambulance, AmbulanceStatus, AmbulanceType, DispatchAssignment, Hospital
)
from app.services.geofence import evaluate_ambulance_geofence

client = TestClient(app)

def test_map_config_endpoint():
    res = client.get("/api/config/maps")
    assert res.status_code == 200
    data = res.json()
    assert "map_provider" in data
    assert "has_google_key" in data

def test_emergency_tracking_token_and_public_endpoint():
    # 1. Create an emergency
    payload = {
        "patient_name": "Test Public Tracking Caller",
        "contact_number": "+91-9876543210",
        "emergency_type": "Trauma",
        "severity": "CRITICAL",
        "patient_latitude": 30.3165,
        "patient_longitude": 78.0322,
        "patient_address": "Near Clock Tower, Dehradun",
        "number_of_patients": 1
    }
    create_res = client.post("/api/emergencies/", json=payload)
    assert create_res.status_code == 200
    emg = create_res.json()
    assert emg.get("tracking_token") is not None
    assert "track" in emg.get("tracking_url", "")

    token = emg["tracking_token"]

    # 2. Access public unauthenticated tracking endpoint
    track_res = client.get(f"/api/emergencies/track/{token}")
    assert track_res.status_code == 200
    track_data = track_res.json()
    assert track_data["emergency_code"] == emg["emergency_code"]
    assert track_data["patient_latitude"] == 30.3165
    assert track_data["status"] == "PENDING"

@pytest.mark.anyio
async def test_geofence_auto_arrival():
    db = SessionLocal()
    try:
        # Create an emergency with status EN_ROUTE
        unique_suffix = uuid.uuid4().hex[:6]
        emg = EmergencyRequest(
            emergency_code=f"EMG-GEOFENCE-{unique_suffix}",
            patient_name="Geofence Subject",
            contact_number="9999999999",
            emergency_type="Cardiac",
            severity=EmergencySeverity.CRITICAL,
            status=EmergencyStatus.EN_ROUTE,
            patient_latitude=30.3200,
            patient_longitude=78.0400,
            patient_address="Geofence Test Point"
        )
        db.add(emg)
        db.commit()
        db.refresh(emg)

        # Create an ambulance located 50 meters away (~0.0004 deg)
        amb = Ambulance(
            vehicle_number=f"UK-07-GEO-{unique_suffix[:4]}",
            model="Force Traveller",
            ambulance_type=AmbulanceType.ALS,
            status=AmbulanceStatus.DISPATCHED,
            current_latitude=30.3202, # ~25 meters away
            current_longitude=78.0401
        )
        db.add(amb)
        db.commit()
        db.refresh(amb)

        # Create active assignment
        assignment = DispatchAssignment(
            emergency_id=emg.id,
            ambulance_id=amb.id
        )
        db.add(assignment)
        db.commit()

        # Evaluate geofence
        result = await evaluate_ambulance_geofence(amb, db)
        assert result is not None
        assert result["trigger"] == "ARRIVED_SCENE"

        # Verify DB updated
        db.refresh(emg)
        assert emg.status == EmergencyStatus.ARRIVED_SCENE

    finally:
        db.close()
