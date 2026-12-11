import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { LiveMap } from '../maps/LiveMap';
import {
  Navigation,
  PhoneCall,
  MapPin,
  Building2,
  CheckCircle2,
  AlertTriangle,
  Truck,
  Clock,
  ShieldCheck,
} from 'lucide-react';

type MissionStep = 'DISPATCHED' | 'EN_ROUTE' | 'AT_SCENE' | 'TRANSPORTING' | 'COMPLETED';

const INITIAL_MISSION = {
  ambulance: {
    id: 1,
    vehicle_number: 'DL-1C-AMB-101',
    ambulance_type: 'ALS' as const,
    status: 'DISPATCHED' as const,
    latitude: 28.5746,
    longitude: 77.3315,
    driver_name: 'Vikram Singh',
  },
  emergency: {
    id: 101,
    caller_name: 'Rohan Mehta',
    caller_phone: '+91-98110-44521',
    location_address: 'Sector 18 Metro Station, Noida, UP 201301',
    location_lat: 28.5708,
    location_lng: 77.3261,
    severity: 'CRITICAL' as const,
    emergency_type: 'Cardiac Arrest / Chest Pain',
    status: 'DISPATCHED' as MissionStep,
  },
  hospital: {
    id: 101,
    name: 'Kailash Hospital & Heart Institute',
    address: 'H-33, Sector 27, Noida, UP 201301',
    contact_number: '+91-120-2444444',
    latitude: 28.5746,
    longitude: 77.3315,
    total_beds: 320,
    available_beds: 42,
    total_icu_beds: 48,
    available_icu_beds: 9,
    has_emergency_dept: true,
    has_trauma_center: true,
    has_cardiac_care: true,
    has_burn_unit: false,
    is_simulated: false,
  },
};

const STEPS: { key: MissionStep; label: string }[] = [
  { key: 'DISPATCHED', label: 'Dispatched' },
  { key: 'EN_ROUTE', label: 'En Route to Scene' },
  { key: 'AT_SCENE', label: 'At Scene' },
  { key: 'TRANSPORTING', label: 'Transporting to Hospital' },
  { key: 'COMPLETED', label: 'Handover Complete' },
];

export const DriverPage: React.FC = () => {
  const { user } = useAuth();
  const [mission, setMission] = useState(INITIAL_MISSION);
  const [step, setStep] = useState<MissionStep>('DISPATCHED');
  const [hospitalLineConnected, setHospitalLineConnected] = useState(false);

  useEffect(() => {
    const driverId = user?.id || 2;
    api
      .get(`/driver/assigned-mission/${driverId}`)
      .then((res) => {
        if (res.data?.has_active_mission && res.data?.ambulance && res.data?.emergency) {
          setMission({
            ambulance: {
              ...INITIAL_MISSION.ambulance,
              ...res.data.ambulance,
              latitude: res.data.ambulance.current_latitude ?? res.data.ambulance.latitude ?? 28.5746,
              longitude: res.data.ambulance.current_longitude ?? res.data.ambulance.longitude ?? 77.3315,
            },
            emergency: {
              ...INITIAL_MISSION.emergency,
              ...res.data.emergency,
              location_lat: res.data.emergency.location_lat ?? res.data.emergency.latitude ?? 28.5708,
              location_lng: res.data.emergency.location_lng ?? res.data.emergency.longitude ?? 77.3261,
            },
            hospital: res.data.hospital
              ? { ...INITIAL_MISSION.hospital, ...res.data.hospital }
              : INITIAL_MISSION.hospital,
          });
        }
      })
      .catch(() => {
        // Keep INITIAL_MISSION fallback
      });
  }, [user?.id]);

  const handleStepChange = (nextStep: MissionStep) => {
    setStep(nextStep);
    api.patch(`/emergencies/${mission.emergency.id}/status?status=${nextStep}`).catch(() => {});
  };

  const { ambulance, emergency, hospital } = mission;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-navy-900 text-white rounded-xl p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 bg-emergency-red rounded-lg">
            <Truck className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-lg font-bold">{ambulance.vehicle_number}</h1>
              <span className="text-[11px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-full font-semibold">
                {step}
              </span>
            </div>
            <p className="text-xs text-slate-300">
              Driver: {ambulance.driver_name || 'Vikram Singh'} • Unit: {ambulance.ambulance_type}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setHospitalLineConnected((v) => !v)}
            className={`flex items-center space-x-1.5 text-xs font-semibold px-3.5 py-2 rounded-lg transition ${
              hospitalLineConnected
                ? 'bg-emerald-600 text-white'
                : 'bg-white/10 text-white hover:bg-white/20 border border-white/20'
            }`}
          >
            <PhoneCall className="w-4 h-4" />
            <span>{hospitalLineConnected ? `Connected: ${hospital.name}` : 'Connect Hospital Line'}</span>
          </button>
        </div>
      </div>

      {/* Mission Status Progression */}
      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">
          Mission Status Controls
        </p>
        <div className="flex flex-wrap gap-2">
          {STEPS.map((s) => (
            <button
              key={s.key}
              onClick={() => handleStepChange(s.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                step === s.key
                  ? 'bg-emergency-red text-white border-emergency-red shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Patient & Hospital Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-600 uppercase tracking-wider flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              Active Emergency
            </span>
            <span className="text-[11px] font-bold bg-rose-50 text-rose-700 px-2 py-0.5 rounded border border-rose-200">
              {emergency.severity}
            </span>
          </div>
          <h2 className="text-base font-bold text-slate-900">{emergency.emergency_type}</h2>
          <p className="text-xs text-slate-600 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400" />
            {emergency.location_address}
          </p>
          <p className="text-xs text-slate-600">
            Caller: <span className="font-semibold text-slate-800">{emergency.caller_name}</span> ({emergency.caller_phone})
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-700 uppercase tracking-wider flex items-center gap-1.5">
              <Building2 className="w-4 h-4" />
              Receiving Hospital
            </span>
            <span className="text-[11px] font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" />
              {hospital.available_icu_beds} ICU Beds Ready
            </span>
          </div>
          <h2 className="text-base font-bold text-slate-900">{hospital.name}</h2>
          <p className="text-xs text-slate-600 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400" />
            {hospital.address}
          </p>
          <p className="text-xs text-slate-600">
            Triage Hotline: <span className="font-semibold text-slate-800">{hospital.contact_number}</span>
          </p>
        </div>
      </div>

      {/* Live Navigation Map */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Navigation className="w-4 h-4 text-emergency-red" />
            <span className="text-sm font-bold text-slate-900">Live Driver Navigation</span>
          </div>
          <span className="text-xs text-slate-500 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            ETA ~6 mins
          </span>
        </div>
        <div className="h-[380px]">
          <LiveMap
            center={[ambulance.latitude, ambulance.longitude]}
            zoom={13}
            height="380px"
            ambulances={[
              {
                id: ambulance.id,
                vehicle_number: ambulance.vehicle_number,
                model: 'Force Traveller 4x4',
                ambulance_type: 'ALS',
                status: 'DISPATCHED',
                current_latitude: ambulance.latitude,
                current_longitude: ambulance.longitude,
                driver_name: ambulance.driver_name,
                has_ventilator: true,
                has_defibrillator: true,
                has_oxygen: true,
                has_cardiac_monitor: true,
                fuel_level: 85,
                is_simulated: false,
              },
            ]}
            hospitals={[hospital]}
            activeRouteGeometry={[
              [ambulance.latitude, ambulance.longitude],
              [emergency.location_lat, emergency.location_lng],
              [hospital.latitude, hospital.longitude],
            ]}
          />
        </div>
      </div>

      {/* Turn-by-Turn Instructions */}
      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
          Turn-by-Turn Route Instructions
        </p>
        <ul className="space-y-2 text-xs text-slate-700">
          <li className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            Head southwest on Sector 27 Rd toward Sector 18 Metro Station (1.2 km)
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            Pick up patient at {emergency.location_address}
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            Proceed to {hospital.name} Emergency Bay ({hospital.address})
          </li>
        </ul>
      </div>
    </div>
  );
};
