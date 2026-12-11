export interface User {
  id: number;
  email: string;
  full_name: string;
  role: 'USER' | 'ADMIN' | 'DISPATCHER' | 'DRIVER' | 'HOSPITAL_OPERATOR';
  phone_number?: string;
  is_active: boolean;
  created_at: string;
}

export type EmergencySeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type EmergencyStatus = 
  | 'PENDING'
  | 'DISPATCHED'
  | 'EN_ROUTE'
  | 'ARRIVED_SCENE'
  | 'PATIENT_ONBOARD'
  | 'ARRIVED_HOSPITAL'
  | 'RESOLVED'
  | 'CANCELLED';

export type AmbulanceStatus = 'AVAILABLE' | 'DISPATCHED' | 'BUSY' | 'MAINTENANCE';
export type AmbulanceType = 'ALS' | 'BLS' | 'PTS';

export interface Hospital {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  address: string;
  contact_number: string;
  total_beds: number;
  available_beds: number;
  total_icu_beds: number;
  available_icu_beds: number;
  has_emergency_dept: boolean;
  has_trauma_center: boolean;
  has_cardiac_care: boolean;
  has_burn_unit: boolean;
  is_simulated: boolean;
}

export interface Ambulance {
  id: number;
  vehicle_number: string;
  model: string;
  ambulance_type: AmbulanceType;
  status: AmbulanceStatus;
  current_latitude: number;
  current_longitude: number;
  base_station?: string;
  has_ventilator: boolean;
  has_defibrillator: boolean;
  has_oxygen: boolean;
  has_cardiac_monitor: boolean;
  fuel_level: number;
  is_simulated: boolean;
  current_speed_kmh?: number;
  current_heading_deg?: number;
  gps_accuracy_m?: number | null;
  last_gps_timestamp?: string | null;
  is_gps_stale?: boolean;
  is_navigation_active?: boolean;
  navigation_stage?: string;
  current_address?: string | null;
  driver_name?: string;
  driver_phone?: string;
  driver_user_id?: number;
}

export interface EmergencyRequest {
  id: number;
  emergency_code: string;
  patient_name?: string;
  contact_number: string;
  emergency_type: string;
  severity: EmergencySeverity;
  status: EmergencyStatus;
  patient_latitude: number;
  patient_longitude: number;
  patient_address: string;
  landmark?: string;
  number_of_patients: number;
  medical_notes?: string;
  destination_hospital_id?: number;
  destination_hospital_name?: string;
  assigned_ambulance_id?: number;
  assigned_ambulance_vehicle?: string;
  tracking_token?: string;
  tracking_url?: string;
  created_at: string;
  dispatched_at?: string;
  resolved_at?: string;
}

export interface NavigationInstruction {
  step_number: number;
  instruction: string;
  distance_m: number;
  duration_s: number;
  maneuver_type?: string;
  modifier?: string;
}

export interface AlternativeRouteItem {
  route_index: number;
  summary: string;
  distance_km: number;
  duration_mins: number;
  geometry: [number, number][];
}

export interface NavigationRouteResponse {
  ambulance_id: number;
  vehicle_number: string;
  emergency_id?: number | null;
  destination_type: 'PATIENT' | 'HOSPITAL' | 'BASE';
  destination_name: string;
  destination_latitude: number;
  destination_longitude: number;
  distance_remaining_km: number;
  duration_remaining_mins: number;
  traffic_duration_mins?: number | null;
  estimated_arrival_time: string;
  current_speed_kmh: number;
  current_heading_deg: number;
  gps_accuracy_m?: number | null;
  is_simulated: boolean;
  is_stale: boolean;
  last_gps_update?: string | null;
  traffic_adjusted: boolean;
  provider_id?: string;
  provider_name?: string;
  traffic_provider: string;
  data_freshness?: string | null;
  fallback_used?: boolean;
  fallback_reason?: string | null;
  geometry: [number, number][];
  alternative_routes?: AlternativeRouteItem[];
  instructions: NavigationInstruction[];
  google_maps_deeplink: string;
  apple_maps_deeplink: string;
  route_deviation_warning: boolean;
}

export interface MapSettingsConfig {
  default_provider: 'osm_osrm' | 'mapbox' | 'google';
  fallback_provider: 'osm_osrm' | 'mapbox' | 'google';
  routing_engine: 'auto' | 'osrm' | 'mapbox' | 'google';
  mapbox_style: string;
  enable_traffic: boolean;
  enable_alternatives: boolean;
  osrm_url: string;
  has_google_key: boolean;
  has_mapbox_token: boolean;
  google_api_key_masked?: string | null;
  mapbox_token_masked?: string | null;
  updated_at?: string | null;
}

export interface GeocodeResultItem {
  latitude: number;
  longitude: number;
  address: string;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  provider_name: string;
  data_freshness: string;
}

export interface DispatchRecommendation {
  ambulance_id: number;
  vehicle_number: string;
  ambulance_type: AmbulanceType;
  distance_km: number;
  estimated_travel_time_mins: number;
  total_score: number;
  suitability_reasons: string[];
  equipment_match: Record<string, boolean>;
  current_status: AmbulanceStatus;
  scoring_breakdown: {
    time_score: number;
    equipment_score: number;
    readiness_score: number;
  };
}

export interface DispatchRecommendationResponse {
  emergency_id: number;
  emergency_code: string;
  severity: EmergencySeverity;
  recommendations: DispatchRecommendation[];
  selected_recommendation?: DispatchRecommendation;
  explanation: string;
}

export interface HospitalRecommendation {
  hospital_id: number;
  name: string;
  distance_km: number;
  estimated_travel_time_mins: number;
  available_beds: number;
  available_icu_beds: number;
  matched_capabilities: string[];
  total_score: number;
  recommendation_reason: string;
  is_simulated: boolean;
}
