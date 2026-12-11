import enum
from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Enum, Text, Boolean, JSON
from sqlalchemy.orm import relationship
from app.database.session import Base

class UserRole(str, enum.Enum):
    USER = "USER"
    ADMIN = "ADMIN"
    DISPATCHER = "DISPATCHER"
    DRIVER = "DRIVER"
    HOSPITAL_OPERATOR = "HOSPITAL_OPERATOR"

class EmergencySeverity(str, enum.Enum):
    CRITICAL = "CRITICAL"  # Level 1
    HIGH = "HIGH"          # Level 2
    MEDIUM = "MEDIUM"      # Level 3
    LOW = "LOW"            # Level 4

class EmergencyStatus(str, enum.Enum):
    PENDING = "PENDING"
    DISPATCHED = "DISPATCHED"
    EN_ROUTE = "EN_ROUTE"
    ARRIVED_SCENE = "ARRIVED_SCENE"
    PATIENT_ONBOARD = "PATIENT_ONBOARD"
    ARRIVED_HOSPITAL = "ARRIVED_HOSPITAL"
    RESOLVED = "RESOLVED"
    CANCELLED = "CANCELLED"

class AmbulanceStatus(str, enum.Enum):
    AVAILABLE = "AVAILABLE"
    DISPATCHED = "DISPATCHED"
    BUSY = "BUSY"
    MAINTENANCE = "MAINTENANCE"

class AmbulanceType(str, enum.Enum):
    ALS = "ALS"  # Advanced Life Support
    BLS = "BLS"  # Basic Life Support
    PTS = "PTS"  # Patient Transport Service

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    role = Column(Enum(UserRole), default=UserRole.DISPATCHER, nullable=False)
    phone_number = Column(String(50), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    driver_profile = relationship("AmbulanceDriver", back_populates="user", uselist=False)

class Hospital(Base):
    __tablename__ = "hospitals"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False, index=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    address = Column(String(255), nullable=False)
    contact_number = Column(String(50), nullable=False)
    total_beds = Column(Integer, default=50)
    available_beds = Column(Integer, default=10)
    total_icu_beds = Column(Integer, default=10)
    available_icu_beds = Column(Integer, default=2)
    has_emergency_dept = Column(Boolean, default=True)
    has_trauma_center = Column(Boolean, default=False)
    has_cardiac_care = Column(Boolean, default=False)
    has_burn_unit = Column(Boolean, default=False)
    is_simulated = Column(Boolean, default=False)  # Clearly labels simulated data
    created_at = Column(DateTime, default=datetime.utcnow)

    emergencies = relationship("EmergencyRequest", back_populates="destination_hospital")

class Ambulance(Base):
    __tablename__ = "ambulances"

    id = Column(Integer, primary_key=True, index=True)
    vehicle_number = Column(String(50), unique=True, index=True, nullable=False)
    model = Column(String(100), nullable=False)
    ambulance_type = Column(Enum(AmbulanceType), default=AmbulanceType.BLS, nullable=False)
    status = Column(Enum(AmbulanceStatus), default=AmbulanceStatus.AVAILABLE, nullable=False)
    current_latitude = Column(Float, nullable=False)
    current_longitude = Column(Float, nullable=False)
    base_station = Column(String(255), nullable=True)
    
    # Equipment Checklist
    has_ventilator = Column(Boolean, default=False)
    has_defibrillator = Column(Boolean, default=True)
    has_oxygen = Column(Boolean, default=True)
    has_cardiac_monitor = Column(Boolean, default=False)
    
    fuel_level = Column(Float, default=100.0) # Percentage
    is_simulated = Column(Boolean, default=False)
    
    # Real-time GPS Telemetry & Navigation State
    current_speed_kmh = Column(Float, default=0.0)
    current_heading_deg = Column(Float, default=0.0)
    gps_accuracy_m = Column(Float, nullable=True) # in meters
    last_gps_timestamp = Column(DateTime, nullable=True)
    is_navigation_active = Column(Boolean, default=False)
    navigation_stage = Column(String(50), default="IDLE") # "IDLE" | "TO_PATIENT" | "TO_HOSPITAL"
    current_address = Column(String(255), nullable=True)
    
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    driver = relationship("AmbulanceDriver", back_populates="ambulance", uselist=False)
    assignments = relationship("DispatchAssignment", back_populates="ambulance")
    location_history = relationship("AmbulanceLocationHistory", back_populates="ambulance")

class AmbulanceDriver(Base):
    __tablename__ = "ambulance_drivers"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    ambulance_id = Column(Integer, ForeignKey("ambulances.id"), nullable=True)
    license_number = Column(String(100), nullable=False)
    shift_status = Column(String(50), default="ON_DUTY")
    rating = Column(Float, default=5.0)

    user = relationship("User", back_populates="driver_profile")
    ambulance = relationship("Ambulance", back_populates="driver")

class EmergencyRequest(Base):
    __tablename__ = "emergency_requests"

    id = Column(Integer, primary_key=True, index=True)
    emergency_code = Column(String(50), unique=True, index=True, nullable=False) # e.g. "EMG-2026-XXXX"
    patient_name = Column(String(255), nullable=True)
    contact_number = Column(String(50), nullable=False)
    emergency_type = Column(String(100), nullable=False) # Cardiac, Trauma, Respiratory, Maternal, General
    severity = Column(Enum(EmergencySeverity), nullable=False, default=EmergencySeverity.HIGH)
    status = Column(Enum(EmergencyStatus), nullable=False, default=EmergencyStatus.PENDING)
    
    patient_latitude = Column(Float, nullable=False)
    patient_longitude = Column(Float, nullable=False)
    patient_address = Column(String(255), nullable=False)
    landmark = Column(String(255), nullable=True)
    number_of_patients = Column(Integer, default=1)
    medical_notes = Column(Text, nullable=True)
    
    destination_hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=True)
    requester_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    tracking_token = Column(String(64), unique=True, index=True, nullable=True) # Public tracking token for caller/patient
    created_at = Column(DateTime, default=datetime.utcnow)
    dispatched_at = Column(DateTime, nullable=True)
    resolved_at = Column(DateTime, nullable=True)

    destination_hospital = relationship("Hospital", back_populates="emergencies")
    assignment = relationship("DispatchAssignment", back_populates="emergency", uselist=False)
    history = relationship("EmergencyHistory", back_populates="emergency")

class DispatchAssignment(Base):
    __tablename__ = "dispatch_assignments"

    id = Column(Integer, primary_key=True, index=True)
    emergency_id = Column(Integer, ForeignKey("emergency_requests.id"), unique=True, nullable=False)
    ambulance_id = Column(Integer, ForeignKey("ambulances.id"), nullable=False)
    dispatched_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    
    assigned_at = Column(DateTime, default=datetime.utcnow)
    accepted_at = Column(DateTime, nullable=True)
    arrived_scene_at = Column(DateTime, nullable=True)
    patient_onboard_at = Column(DateTime, nullable=True)
    arrived_hospital_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    
    estimated_distance_km = Column(Float, nullable=True)
    estimated_duration_mins = Column(Float, nullable=True)
    actual_response_duration_mins = Column(Float, nullable=True)
    dispatch_explanation = Column(Text, nullable=True)
    scoring_breakdown = Column(JSON, nullable=True) # transparent scoring details

    emergency = relationship("EmergencyRequest", back_populates="assignment")
    ambulance = relationship("Ambulance", back_populates="assignments")

class AmbulanceLocationHistory(Base):
    __tablename__ = "ambulance_location_history"

    id = Column(Integer, primary_key=True, index=True)
    ambulance_id = Column(Integer, ForeignKey("ambulances.id"), nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    speed_kmh = Column(Float, default=0.0)
    heading_deg = Column(Float, default=0.0)
    accuracy_m = Column(Float, nullable=True)
    is_simulated = Column(Boolean, default=True)
    recorded_at = Column(DateTime, default=datetime.utcnow)

    ambulance = relationship("Ambulance", back_populates="location_history")

class EmergencyHistory(Base):
    __tablename__ = "emergency_history"

    id = Column(Integer, primary_key=True, index=True)
    emergency_id = Column(Integer, ForeignKey("emergency_requests.id"), nullable=False)
    status_from = Column(String(50), nullable=True)
    status_to = Column(String(50), nullable=False)
    note = Column(Text, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow)

    emergency = relationship("EmergencyRequest", back_populates="history")

class MapSettings(Base):
    __tablename__ = "map_settings"

    id = Column(Integer, primary_key=True, index=True)
    default_provider = Column(String(50), default="osm_osrm", nullable=False)   # "osm_osrm" | "mapbox" | "google"
    fallback_provider = Column(String(50), default="osm_osrm", nullable=False)  # "osm_osrm" | "mapbox" | "google"
    routing_engine = Column(String(50), default="auto", nullable=False)         # "auto" | "osrm" | "mapbox" | "google"
    mapbox_style = Column(String(100), default="streets-v12", nullable=False)
    enable_traffic = Column(Boolean, default=True)
    enable_alternatives = Column(Boolean, default=True)
    google_maps_api_key = Column(String(255), nullable=True)
    mapbox_access_token = Column(String(255), nullable=True)
    osrm_url = Column(String(255), default="https://router.project-osrm.org", nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    updated_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
