from fastapi.testclient import TestClient
from app.main import app
from app.database.session import SessionLocal
from app.models.all_models import Ambulance

client = TestClient(app)

def test_gps_telemetry_and_navigation_endpoints():
    db = SessionLocal()
    amb = db.query(Ambulance).first()
    db.close()
    assert amb is not None
    amb_id = amb.id

    # 1. Test POST /api/ambulances/{id}/location with real GPS shape
    loc_payload = {
        "latitude": 28.5501,
        "longitude": 77.3802,
        "speed_kmh": 52.4,
        "heading_deg": 145.0,
        "accuracy_m": 4.5,
        "is_simulated": False
    }
    res = client.post(f"/api/ambulances/{amb_id}/location", json=loc_payload)
    assert res.status_code == 200
    data = res.json()
    assert data["current_latitude"] == 28.5501
    assert data["current_speed_kmh"] == 52.4

    # 2. Test GET /api/ambulances/{id}/location
    res_loc = client.get(f"/api/ambulances/{amb_id}/location")
    assert res_loc.status_code == 200
    loc_data = res_loc.json()
    assert loc_data["latitude"] == 28.5501
    assert loc_data["is_simulated"] is False
    assert loc_data["is_stale"] is False

    # 3. Test GET /api/ambulances/{id}/route (Google Maps style route)
    res_route = client.get(f"/api/ambulances/{amb_id}/route")
    assert res_route.status_code == 200
    route_data = res_route.json()
    assert "distance_remaining_km" in route_data
    assert "estimated_arrival_time" in route_data
    assert "geometry" in route_data
    assert len(route_data["geometry"]) >= 2
    assert "google_maps_deeplink" in route_data
    assert "apple_maps_deeplink" in route_data

    # 4. Test POST /api/ambulances/{id}/navigation/start and stop
    res_nav_start = client.post(f"/api/ambulances/{amb_id}/navigation/start?stage=TO_PATIENT")
    assert res_nav_start.status_code == 200
    assert res_nav_start.json()["stage"] == "TO_PATIENT"

    res_nav_stop = client.post(f"/api/ambulances/{amb_id}/navigation/stop")
    assert res_nav_stop.status_code == 200

    # 5. Test GET /api/ambulances/{id}/tracking (Dispatcher tracking state)
    res_track = client.get(f"/api/ambulances/{amb_id}/tracking")
    assert res_track.status_code == 200
    track_data = res_track.json()
    assert "ambulance" in track_data
    assert "gps" in track_data
    assert "navigation" in track_data
    assert track_data["gps"]["speed_kmh"] == 52.4
