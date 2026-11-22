import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database.session import SessionLocal
from app.models.all_models import Ambulance, AmbulanceStatus, EmergencyRequest, EmergencySeverity, EmergencyStatus
from app.dispatch.engine import dispatch_engine

client = TestClient(app)

def test_health_check():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["status"] == "online"

def test_auth_login():
    response = client.post(
        "/api/auth/token",
        data={"username": "dispatcher@reads.org", "password": "dispatch123"}
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["user"]["role"] == "DISPATCHER"

def test_get_ambulances():
    response = client.get("/api/ambulances/")
    assert response.status_code == 200
    ambulances = response.json()
    assert len(ambulances) >= 4
    assert any(a["vehicle_number"] == "READS-ALS-01" for a in ambulances)

def test_get_available_ambulances():
    response = client.get("/api/ambulances/available")
    assert response.status_code == 200
    available = response.json()
    for amb in available:
        assert amb["status"] == "AVAILABLE"

def test_create_emergency_request():
    payload = {
        "patient_name": "Test Patient",
        "contact_number": "+91-99999-12345",
        "emergency_type": "Trauma / Fracture",
        "severity": "HIGH",
        "patient_latitude": 28.5600,
        "patient_longitude": 77.3700,
        "patient_address": "Near Community Hall, Ward 3",
        "number_of_patients": 1
    }
    response = client.post("/api/emergencies/", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["emergency_code"].startswith("EMG-")
    assert data["status"] == "PENDING"
    assert data["severity"] == "HIGH"

def test_intelligent_dispatch_allocation():
    db = SessionLocal()
    try:
        import uuid
        code = f"TEST-EMG-{uuid.uuid4().hex[:6].upper()}"
        # Create a test emergency
        emergency = EmergencyRequest(
            emergency_code=code,
            patient_name="Unit Test Subject",
            contact_number="+91-00000-00000",
            emergency_type="Cardiac Arrest",
            severity=EmergencySeverity.CRITICAL,
            patient_latitude=28.5400,
            patient_longitude=77.3800,
            patient_address="Test Address",
            status=EmergencyStatus.PENDING
        )
        db.add(emergency)
        db.commit()

        candidates = dispatch_engine.evaluate_candidates(db, emergency)
        assert len(candidates) > 0
        best = candidates[0]
        assert "total_score" in best
        assert best["total_score"] > 0
        assert "estimated_travel_time_mins" in best
        assert "equipment_match" in best
    finally:
        db.close()

def test_prevent_duplicate_assignment():
    # Attempt to assign an ambulance that is already busy or already assigned
    db = SessionLocal()
    try:
        busy_amb = db.query(Ambulance).filter(Ambulance.status == AmbulanceStatus.DISPATCHED).first()
        emg = db.query(EmergencyRequest).filter(EmergencyRequest.status == EmergencyStatus.PENDING).first()
        
        if busy_amb and emg:
            response = client.post(
                "/api/dispatch/assign",
                json={"emergency_id": emg.id, "ambulance_id": busy_amb.id}
            )
            assert response.status_code == 400
            assert "not available" in response.json()["detail"].lower()
    finally:
        db.close()

def test_hospital_recommendation():
    db = SessionLocal()
    try:
        emg = db.query(EmergencyRequest).first()
        response = client.get(f"/api/hospitals/recommend/{emg.id}")
        assert response.status_code == 200
        recs = response.json()
        assert len(recs) > 0
        assert "matched_capabilities" in recs[0]
        assert "distance_km" in recs[0]
    finally:
        db.close()

def test_analytics_and_ml_endpoints():
    ov = client.get("/api/analytics/overview")
    assert ov.status_code == 200
    ov_data = ov.json()
    assert "kpis" in ov_data
    assert "total_emergencies" in ov_data["kpis"]

    demand = client.get("/api/analytics/emergency-demand")
    assert demand.status_code == 200
    demand_data = demand.json()
    assert len(demand_data["forecast_24_hours"]) == 24
    assert demand_data["model_metadata"]["is_simulated_forecast"] is True
