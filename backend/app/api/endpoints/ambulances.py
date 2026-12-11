from fastapi import APIRouter, Depends, HTTPException, Query, Header
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime, timedelta, timezone
from app.database.session import get_db
from app.models.all_models import (
    Ambulance, AmbulanceStatus, AmbulanceLocationHistory, AmbulanceDriver,
    DispatchAssignment, EmergencyRequest, EmergencyStatus, Hospital, User
)
from app.schemas.all_schemas import (
    AmbulanceResponse, AmbulanceCreate, AmbulanceLocationUpdate,
    NavigationRouteResponse, NavigationStateUpdate
)
from app.services.websocket_manager import ws_manager
from app.services.routing import get_turn_by_turn_osrm, check_route_deviation, calculate_bearing
from app.services.map_providers import map_provider_manager
from app.services.geofence import evaluate_ambulance_geofence
from app.api.endpoints.auth import get_current_user

router = APIRouter(prefix="/ambulances", tags=["Ambulances & GPS Tracking"])

STALE_SIGNAL_THRESHOLD_SECONDS = 30 # Considered stale if no updates in 30s

def is_signal_stale(last_update: Optional[datetime]) -> bool:
    if not last_update:
        return True
    now = datetime.now(timezone.utc)
    if last_update.tzinfo is None:
        last_update = last_update.replace(tzinfo=timezone.utc)
    return (now - last_update).total_seconds() > STALE_SIGNAL_THRESHOLD_SECONDS

@router.get("/", response_model=List[AmbulanceResponse])
def get_ambulances(
    status: Optional[AmbulanceStatus] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Ambulance)
    if status:
        query = query.filter(Ambulance.status == status)
    ambulances = query.all()

    results = []
    for amb in ambulances:
        res = AmbulanceResponse.model_validate(amb)
        if amb.driver:
            res.driver_user_id = amb.driver.user_id
            if amb.driver.user:
                res.driver_name = amb.driver.user.full_name
                res.driver_phone = amb.driver.user.phone_number
        res.is_gps_stale = is_signal_stale(amb.last_gps_timestamp or amb.updated_at)
        results.append(res)
    return results

@router.get("/available", response_model=List[AmbulanceResponse])
def get_available_ambulances(db: Session = Depends(get_db)):
    ambulances = db.query(Ambulance).filter(Ambulance.status == AmbulanceStatus.AVAILABLE).all()
    results = []
    for amb in ambulances:
        res = AmbulanceResponse.model_validate(amb)
        if amb.driver and amb.driver.user:
            res.driver_name = amb.driver.user.full_name
            res.driver_phone = amb.driver.user.phone_number
            res.driver_user_id = amb.driver.user_id
        res.is_gps_stale = is_signal_stale(amb.last_gps_timestamp or amb.updated_at)
        results.append(res)
    return results

@router.get("/{id}", response_model=AmbulanceResponse)
def get_ambulance_by_id(id: int, db: Session = Depends(get_db)):
    amb = db.query(Ambulance).filter(Ambulance.id == id).first()
    if not amb:
        raise HTTPException(status_code=404, detail="Ambulance not found")
    res = AmbulanceResponse.model_validate(amb)
    if amb.driver and amb.driver.user:
        res.driver_name = amb.driver.user.full_name
        res.driver_phone = amb.driver.user.phone_number
        res.driver_user_id = amb.driver.user_id
    res.is_gps_stale = is_signal_stale(amb.last_gps_timestamp or amb.updated_at)
    return res

@router.get("/{id}/location")
def get_ambulance_location(id: int, db: Session = Depends(get_db)):
    """GET current GPS location, heading, speed, accuracy and freshness"""
    amb = db.query(Ambulance).filter(Ambulance.id == id).first()
    if not amb:
        raise HTTPException(status_code=404, detail="Ambulance not found")
    
    stale = is_signal_stale(amb.last_gps_timestamp or amb.updated_at)
    return {
        "ambulance_id": amb.id,
        "vehicle_number": amb.vehicle_number,
        "latitude": amb.current_latitude,
        "longitude": amb.current_longitude,
        "speed_kmh": amb.current_speed_kmh or 0.0,
        "heading_deg": amb.current_heading_deg or 0.0,
        "accuracy_m": amb.gps_accuracy_m,
        "is_simulated": amb.is_simulated,
        "is_stale": stale,
        "last_gps_timestamp": (amb.last_gps_timestamp or amb.updated_at).isoformat() if (amb.last_gps_timestamp or amb.updated_at) else None,
        "current_address": amb.current_address or f"Coordinates ({amb.current_latitude:.4f}, {amb.current_longitude:.4f})"
    }

@router.post("/{id}/location", response_model=AmbulanceResponse)
async def update_ambulance_location(
    id: int,
    loc_in: AmbulanceLocationUpdate,
    resolve_address: bool = Query(False, description="Reverse-geocode coordinates into human-readable address"),
    db: Session = Depends(get_db)
):
    """
    Submits real smartphone GPS telemetry or demo GPS tick.
    Validates coordinates, prevents out-of-order timestamps, calculates heading if omitted,
    and broadcasts over WebSocket.
    """
    amb = db.query(Ambulance).filter(Ambulance.id == id).first()
    if not amb:
        raise HTTPException(status_code=404, detail="Ambulance not found")

    # Coordinate boundary validation
    if not (-90.0 <= loc_in.latitude <= 90.0) or not (-180.0 <= loc_in.longitude <= 180.0):
        raise HTTPException(status_code=422, detail="Invalid GPS latitude/longitude coordinates")

    now = datetime.now(timezone.utc)
    incoming_timestamp = loc_in.timestamp or now
    if incoming_timestamp.tzinfo is None:
        incoming_timestamp = incoming_timestamp.replace(tzinfo=timezone.utc)

    # Check for out-of-order GPS updates (prevent older packets from overwriting newer state)
    if amb.last_gps_timestamp:
        last_ts = amb.last_gps_timestamp
        if last_ts.tzinfo is None:
            last_ts = last_ts.replace(tzinfo=timezone.utc)
        if incoming_timestamp < last_ts - timedelta(seconds=5):
            # Ignore stale out-of-order packet
            return amb

    # Calculate heading if not provided and position changed
    calculated_heading = loc_in.heading_deg or 0.0
    if not loc_in.heading_deg and (amb.current_latitude != loc_in.latitude or amb.current_longitude != loc_in.longitude):
        calculated_heading = calculate_bearing(amb.current_latitude, amb.current_longitude, loc_in.latitude, loc_in.longitude)

    amb.current_latitude = loc_in.latitude
    amb.current_longitude = loc_in.longitude
    amb.current_speed_kmh = loc_in.speed_kmh or 0.0
    amb.current_heading_deg = calculated_heading
    amb.gps_accuracy_m = loc_in.accuracy_m
    amb.is_simulated = loc_in.is_simulated if loc_in.is_simulated is not None else amb.is_simulated
    amb.last_gps_timestamp = incoming_timestamp
    amb.updated_at = now

    if resolve_address:
        try:
            rev = map_provider_manager.reverse_geocode(loc_in.latitude, loc_in.longitude, db=db)
            if rev.get("address"):
                amb.current_address = rev["address"][:250]
        except Exception:
            pass

    # Store history breadcrumb
    loc_history = AmbulanceLocationHistory(
        ambulance_id=amb.id,
        latitude=loc_in.latitude,
        longitude=loc_in.longitude,
        speed_kmh=amb.current_speed_kmh,
        heading_deg=amb.current_heading_deg,
        accuracy_m=amb.gps_accuracy_m,
        is_simulated=amb.is_simulated,
        recorded_at=now
    )
    db.add(loc_history)
    db.commit()
    db.refresh(amb)

    # Broadcast real-time WebSocket packet to command center & driver map
    await ws_manager.broadcast({
        "event": "AMBULANCE_LOCATION_UPDATED",
        "ambulance_id": amb.id,
        "vehicle_number": amb.vehicle_number,
        "latitude": amb.current_latitude,
        "longitude": amb.current_longitude,
        "speed_kmh": amb.current_speed_kmh,
        "heading_deg": amb.current_heading_deg,
        "accuracy_m": amb.gps_accuracy_m,
        "is_simulated": amb.is_simulated,
        "is_stale": False,
        "last_gps_timestamp": amb.last_gps_timestamp.isoformat()
    })

    # Evaluate Geofence (100m auto-arrival to Patient Scene or Hospital)
    try:
        await evaluate_ambulance_geofence(amb, db)
    except Exception as ge:
        pass

    return amb

@router.get("/{id}/route", response_model=NavigationRouteResponse)
def get_ambulance_navigation_route(id: int, db: Session = Depends(get_db)):
    """
    Computes Google Maps-style live driving route, turn-by-turn instructions,
    remaining distance, and dynamic traffic-labelled ETA from the ambulance's
    current GPS location to active destination (Patient or Hospital).
    """
    amb = db.query(Ambulance).filter(Ambulance.id == id).first()
    if not amb:
        raise HTTPException(status_code=404, detail="Ambulance not found")

    # Determine destination based on active mission
    assignment = db.query(DispatchAssignment).filter(
        DispatchAssignment.ambulance_id == amb.id,
        DispatchAssignment.completed_at.is_(None)
    ).first()

    emergency = assignment.emergency if assignment else None

    dest_lat = amb.current_latitude + 0.02
    dest_lon = amb.current_longitude + 0.02
    dest_name = "Base Station Outpost"
    dest_type = "BASE"
    emg_id = None

    if emergency:
        emg_id = emergency.id
        # Stage: If patient onboard or arrived hospital, destination is Hospital
        if emergency.status in [EmergencyStatus.PATIENT_ONBOARD, EmergencyStatus.ARRIVED_HOSPITAL]:
            dest_type = "HOSPITAL"
            if emergency.destination_hospital:
                dest_lat = emergency.destination_hospital.latitude
                dest_lon = emergency.destination_hospital.longitude
                dest_name = emergency.destination_hospital.name
            else:
                dest_lat = emergency.patient_latitude + 0.03
                dest_lon = emergency.patient_longitude + 0.03
                dest_name = "Nearest Referral Hospital"
        else:
            dest_type = "PATIENT"
            dest_lat = emergency.patient_latitude
            dest_lon = emergency.patient_longitude
            dest_name = f"Patient Emergency ({emergency.patient_address})"

    # Calculate turn-by-turn road route using active configured provider
    route_data = get_turn_by_turn_osrm(
        amb.current_latitude,
        amb.current_longitude,
        dest_lat,
        dest_lon,
        db=db
    )

    now = datetime.now(timezone.utc)
    eta_time = (now + timedelta(minutes=route_data["duration_mins"])).strftime("%I:%M %p")
    stale = is_signal_stale(amb.last_gps_timestamp or amb.updated_at)

    # Route deviation check
    deviation = check_route_deviation(
        amb.current_latitude,
        amb.current_longitude,
        route_data["geometry"],
        threshold_km=0.6
    )

    # Deep links for native mobile Google Maps and Apple Maps navigation
    google_deeplink = f"https://www.google.com/maps/dir/?api=1&origin={amb.current_latitude},{amb.current_longitude}&destination={dest_lat},{dest_lon}&travelmode=driving"
    apple_deeplink = f"https://maps.apple.com/?saddr={amb.current_latitude},{amb.current_longitude}&daddr={dest_lat},{dest_lon}&dirflg=d"

    return NavigationRouteResponse(
        ambulance_id=amb.id,
        vehicle_number=amb.vehicle_number,
        emergency_id=emg_id,
        destination_type=dest_type,
        destination_name=dest_name,
        destination_latitude=dest_lat,
        destination_longitude=dest_lon,
        distance_remaining_km=route_data["distance_km"],
        duration_remaining_mins=route_data["duration_mins"],
        traffic_duration_mins=route_data.get("traffic_duration_mins"),
        estimated_arrival_time=eta_time,
        current_speed_kmh=amb.current_speed_kmh or 0.0,
        current_heading_deg=amb.current_heading_deg or 0.0,
        gps_accuracy_m=amb.gps_accuracy_m,
        is_simulated=amb.is_simulated,
        is_stale=stale,
        last_gps_update=(amb.last_gps_timestamp or amb.updated_at).isoformat() if (amb.last_gps_timestamp or amb.updated_at) else None,
        traffic_adjusted=route_data.get("traffic_adjusted", False),
        provider_id=route_data.get("provider_id", "osm_osrm"),
        provider_name=route_data.get("provider_name", "OSRM OpenStreetMap Road Network"),
        traffic_provider=route_data.get("traffic_provider", "OSRM Standard"),
        data_freshness=route_data.get("data_freshness"),
        fallback_used=route_data.get("fallback_used", False),
        fallback_reason=route_data.get("fallback_reason"),
        geometry=route_data["geometry"],
        alternative_routes=route_data.get("alternative_routes", []),
        instructions=route_data.get("instructions", []),
        google_maps_deeplink=google_deeplink,
        apple_maps_deeplink=apple_deeplink,
        route_deviation_warning=deviation
    )

@router.get("/{id}/tracking")
def get_ambulance_tracking_state(id: int, db: Session = Depends(get_db)):
    """Comprehensive real-time tracking details for the dispatcher panel"""
    amb = db.query(Ambulance).filter(Ambulance.id == id).first()
    if not amb:
        raise HTTPException(status_code=404, detail="Ambulance not found")

    assignment = db.query(DispatchAssignment).filter(
        DispatchAssignment.ambulance_id == amb.id,
        DispatchAssignment.completed_at.is_(None)
    ).first()

    emergency = assignment.emergency if assignment else None

    # Fetch active route to destination
    route_resp = get_ambulance_navigation_route(id, db)

    return {
        "ambulance": {
            "id": amb.id,
            "vehicle_number": amb.vehicle_number,
            "model": amb.model,
            "type": amb.ambulance_type.value,
            "status": amb.status.value,
            "fuel_level": amb.fuel_level,
            "is_simulated": amb.is_simulated,
            "is_navigation_active": amb.is_navigation_active,
            "navigation_stage": amb.navigation_stage
        },
        "driver": {
            "name": amb.driver.user.full_name if amb.driver and amb.driver.user else "Standby Driver",
            "phone": amb.driver.user.phone_number if amb.driver and amb.driver.user else None,
            "license": amb.driver.license_number if amb.driver else None
        },
        "gps": {
            "latitude": amb.current_latitude,
            "longitude": amb.current_longitude,
            "speed_kmh": amb.current_speed_kmh or 0.0,
            "heading_deg": amb.current_heading_deg or 0.0,
            "accuracy_m": amb.gps_accuracy_m,
            "is_stale": is_signal_stale(amb.last_gps_timestamp or amb.updated_at),
            "last_update": (amb.last_gps_timestamp or amb.updated_at).isoformat() if (amb.last_gps_timestamp or amb.updated_at) else None,
            "address": amb.current_address or f"Near Lat {amb.current_latitude:.4f}, Lon {amb.current_longitude:.4f}"
        },
        "emergency": {
            "id": emergency.id,
            "code": emergency.emergency_code,
            "severity": emergency.severity.value,
            "status": emergency.status.value,
            "patient_name": emergency.patient_name,
            "patient_address": emergency.patient_address,
            "patient_latitude": emergency.patient_latitude,
            "patient_longitude": emergency.patient_longitude,
            "hospital_name": emergency.destination_hospital.name if emergency.destination_hospital else None,
            "hospital_latitude": emergency.destination_hospital.latitude if emergency.destination_hospital else None,
            "hospital_longitude": emergency.destination_hospital.longitude if emergency.destination_hospital else None,
        } if emergency else None,
        "navigation": route_resp.model_dump()
    }

@router.post("/{id}/navigation/start")
async def start_ambulance_navigation(
    id: int,
    stage: Optional[str] = "TO_PATIENT",
    db: Session = Depends(get_db)
):
    amb = db.query(Ambulance).filter(Ambulance.id == id).first()
    if not amb:
        raise HTTPException(status_code=404, detail="Ambulance not found")

    amb.is_navigation_active = True
    amb.navigation_stage = stage
    db.commit()

    await ws_manager.broadcast({
        "event": "NAVIGATION_STARTED",
        "ambulance_id": amb.id,
        "stage": amb.navigation_stage
    })
    return {"status": "success", "message": f"Navigation active for {amb.vehicle_number}", "stage": amb.navigation_stage}

@router.post("/{id}/navigation/stop")
async def stop_ambulance_navigation(id: int, db: Session = Depends(get_db)):
    amb = db.query(Ambulance).filter(Ambulance.id == id).first()
    if not amb:
        raise HTTPException(status_code=404, detail="Ambulance not found")

    amb.is_navigation_active = False
    amb.navigation_stage = "IDLE"
    db.commit()

    await ws_manager.broadcast({
        "event": "NAVIGATION_STOPPED",
        "ambulance_id": amb.id
    })
    return {"status": "success", "message": f"Navigation stopped for {amb.vehicle_number}"}
