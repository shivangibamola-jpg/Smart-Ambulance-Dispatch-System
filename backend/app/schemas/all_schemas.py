from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List, Dict, Any
from datetime import datetime
from app.models.all_models import (
    UserRole, EmergencySeverity, EmergencyStatus, AmbulanceStatus, AmbulanceType
)

# User Schemas
class UserBase(BaseModel):
    email: EmailStr
    full_name: str
    role: UserRole
    phone_number: Optional[str] = None

class UserCreate(UserBase):
    password: str

class UserResponse(UserBase):
    id: int
    is_active: bool
    created_at: datetime
    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

class TokenData(BaseModel):
    email: Optional[str] = None
    role: Optional[str] = None

# Hospital Schemas
class HospitalBase(BaseModel):
    name: str
    latitude: float
    longitude: float
    address: str
    contact_number: str
    total_beds: int = 50
    available_beds: int = 10
    total_icu_beds: int = 10
    available_icu_beds: int = 2
    has_emergency_dept: bool = True
    has_trauma_center: bool = False
    has_cardiac_care: bool = False
    has_burn_unit: bool = False
    is_simulated: bool = False

class HospitalCreate(HospitalBase):
    pass

class HospitalResponse(HospitalBase):
    id: int
    created_at: datetime
    class Config:
        from_attributes = True

# Ambulance Schemas
class AmbulanceBase(BaseModel):
    vehicle_number: str
    model: str
    ambulance_type: AmbulanceType
    status: AmbulanceStatus = AmbulanceStatus.AVAILABLE
    current_latitude: float
    current_longitude: float
    base_station: Optional[str] = None
    has_ventilator: bool = False
    has_defibrillator: bool = True
    has_oxygen: bool = True
    has_cardiac_monitor: bool = False
    fuel_level: float = 100.0
    is_simulated: bool = False
    current_speed_kmh: Optional[float] = 0.0
    current_heading_deg: Optional[float] = 0.0
    gps_accuracy_m: Optional[float] = None
    last_gps_timestamp: Optional[datetime] = None
    is_navigation_active: Optional[bool] = False
    navigation_stage: Optional[str] = "IDLE"
    current_address: Optional[str] = None

class AmbulanceCreate(AmbulanceBase):
    pass

class AmbulanceResponse(AmbulanceBase):
    id: int
    updated_at: Optional[datetime] = None
    driver_name: Optional[str] = None
    driver_phone: Optional[str] = None
    driver_user_id: Optional[int] = None
    is_gps_stale: Optional[bool] = False
    class Config:
        from_attributes = True

class AmbulanceLocationUpdate(BaseModel):
    latitude: float
    longitude: float
    speed_kmh: Optional[float] = 0.0
    heading_deg: Optional[float] = 0.0
    accuracy_m: Optional[float] = None
    timestamp: Optional[datetime] = None
    is_simulated: Optional[bool] = False

class NavigationInstruction(BaseModel):
    step_number: int
    instruction: str
    distance_m: float
    duration_s: float
    maneuver_type: Optional[str] = None
    modifier: Optional[str] = None

class RouteGeometryStep(BaseModel):
    lat: float
    lon: float

class AlternativeRouteItem(BaseModel):
    route_index: int
    summary: str
    distance_km: float
    duration_mins: float
    geometry: List[List[float]] = []

class NavigationRouteResponse(BaseModel):
    ambulance_id: int
    vehicle_number: str
    emergency_id: Optional[int] = None
    destination_type: str # "PATIENT" | "HOSPITAL" | "BASE"
    destination_name: str
    destination_latitude: float
    destination_longitude: float
    distance_remaining_km: float
    duration_remaining_mins: float
    traffic_duration_mins: Optional[float] = None
    estimated_arrival_time: str
    current_speed_kmh: float
    current_heading_deg: float
    gps_accuracy_m: Optional[float] = None
    is_simulated: bool
    is_stale: bool
    last_gps_update: Optional[str] = None
    traffic_adjusted: bool = False
    provider_id: str = "osm_osrm"
    provider_name: str = "OSRM OpenStreetMap Road Network"
    traffic_provider: str = "OSRM Standard (Traffic-Unadjusted)"
    data_freshness: Optional[str] = None
    fallback_used: bool = False
    fallback_reason: Optional[str] = None
    geometry: List[List[float]] # [[lat, lon], ...]
    alternative_routes: List[AlternativeRouteItem] = []
    instructions: List[NavigationInstruction] = []
    google_maps_deeplink: str
    apple_maps_deeplink: str
    route_deviation_warning: bool = False

class NavigationStateUpdate(BaseModel):
    is_navigation_active: bool
    navigation_stage: Optional[str] = None # "TO_PATIENT" | "TO_HOSPITAL" | "IDLE"

# Emergency Request Schemas
class EmergencyRequestBase(BaseModel):
    patient_name: Optional[str] = None
    contact_number: str
    emergency_type: str
    severity: EmergencySeverity
    patient_latitude: float
    patient_longitude: float
    patient_address: str
    landmark: Optional[str] = None
    number_of_patients: int = 1
    medical_notes: Optional[str] = None

class EmergencyRequestCreate(EmergencyRequestBase):
    destination_hospital_id: Optional[int] = None

class EmergencyRequestResponse(EmergencyRequestBase):
    id: int
    emergency_code: str
    status: EmergencyStatus
    destination_hospital_id: Optional[int] = None
    destination_hospital_name: Optional[str] = None
    assigned_ambulance_id: Optional[int] = None
    assigned_ambulance_vehicle: Optional[str] = None
    tracking_token: Optional[str] = None
    tracking_url: Optional[str] = None
    created_at: datetime
    dispatched_at: Optional[datetime] = None
    resolved_at: Optional[datetime] = None
    class Config:
        from_attributes = True

# Dispatch Engine Schemas
class DispatchRecommendation(BaseModel):
    ambulance_id: int
    vehicle_number: str
    ambulance_type: AmbulanceType
    distance_km: float
    estimated_travel_time_mins: float
    total_score: float
    suitability_reasons: List[str]
    equipment_match: Dict[str, bool]
    current_status: AmbulanceStatus
    scoring_breakdown: Dict[str, float]

class DispatchRecommendationResponse(BaseModel):
    emergency_id: int
    emergency_code: str
    severity: EmergencySeverity
    recommendations: List[DispatchRecommendation]
    selected_recommendation: Optional[DispatchRecommendation] = None
    explanation: str

class DispatchAssignRequest(BaseModel):
    emergency_id: int
    ambulance_id: int
    notes: Optional[str] = None

class HospitalRecommendation(BaseModel):
    hospital_id: int
    name: str
    distance_km: float
    estimated_travel_time_mins: float
    available_beds: int
    available_icu_beds: int
    matched_capabilities: List[str]
    total_score: float
    recommendation_reason: str
    is_simulated: bool


# Multi-Provider Map Settings & Geocoding Schemas
class MapSettingsResponse(BaseModel):
    default_provider: str
    fallback_provider: str
    routing_engine: str
    mapbox_style: str
    enable_traffic: bool
    enable_alternatives: bool
    osrm_url: str
    has_google_key: bool
    has_mapbox_token: bool
    google_api_key_masked: Optional[str] = None
    mapbox_token_masked: Optional[str] = None
    updated_at: Optional[str] = None

class MapSettingsUpdate(BaseModel):
    default_provider: str = "osm_osrm"
    fallback_provider: str = "osm_osrm"
    routing_engine: str = "auto"
    mapbox_style: str = "streets-v12"
    enable_traffic: bool = True
    enable_alternatives: bool = True
    osrm_url: str = "https://router.project-osrm.org"
    google_maps_api_key: Optional[str] = None
    mapbox_access_token: Optional[str] = None
    clear_google_key: bool = False
    clear_mapbox_token: bool = False

class MapProviderTestRequest(BaseModel):
    provider: str
    query: str = "AIIMS New Delhi, India"
    start_lat: float = 28.5672
    start_lon: float = 77.2100
    end_lat: float = 28.6139
    end_lon: float = 77.2090

class GeocodeResultItem(BaseModel):
    latitude: float
    longitude: float
    address: str
    city: Optional[str] = None
    state: Optional[str] = None
    country: Optional[str] = None
    provider_name: str
    data_freshness: str

class GeocodeSearchResponse(BaseModel):
    query: str
    provider_id: str
    provider_name: str
    fallback_used: bool
    fallback_reason: Optional[str] = None
    data_freshness: str
    results: List[GeocodeResultItem]
