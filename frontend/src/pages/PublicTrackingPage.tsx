import React, { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { getWebSocketUrl } from '../services/ws';
import { LiveMap } from '../maps/LiveMap';
import {
  ShieldAlert,
  Phone,
  Clock,
  Compass,
  MapPin,
  Building2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Radio,
  ArrowRight
} from 'lucide-react';

interface PublicTrackingData {
  emergency_id: number;
  emergency_code: string;
  status: string;
  severity: string;
  emergency_type: string;
  patient_latitude: number;
  patient_longitude: number;
  patient_address: string;
  created_at: string;
  dispatched_at?: string;
  ambulance?: {
    ambulance_id: number;
    vehicle_number: string;
    current_latitude: number;
    current_longitude: number;
    current_speed_kmh: number;
    current_heading_deg: number;
    is_simulated: boolean;
    last_gps_timestamp?: string;
  } | null;
  hospital?: {
    name: string;
    latitude: number;
    longitude: number;
    address: string;
  } | null;
}

export const PublicTrackingPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<PublicTrackingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [routeGeometry, setRouteGeometry] = useState<[number, number][]>([]);
  const [etaMins, setEtaMins] = useState<number | null>(null);
  const [distanceKm, setDistanceKm] = useState<number | null>(null);

  const fetchTracking = async () => {
    if (!token) return;
    try {
      const res = await axios.get(`/api/emergencies/track/${token}`);
      setData(res.data);
      setError(null);

      // If ambulance is assigned, calculate road route to target
      if (res.data.ambulance) {
        const amb = res.data.ambulance;
        let destLat = res.data.patient_latitude;
        let destLon = res.data.patient_longitude;

        if (res.data.status === 'PATIENT_ONBOARD' && res.data.hospital) {
          destLat = res.data.hospital.latitude;
          destLon = res.data.hospital.longitude;
        }

        try {
          const routeRes = await axios.get(
            `/api/routes/calculate?start_lat=${amb.current_latitude}&start_lon=${amb.current_longitude}&end_lat=${destLat}&end_lon=${destLon}`
          );
          if (routeRes.data?.geometry) {
            setRouteGeometry(routeRes.data.geometry);
            setEtaMins(routeRes.data.duration_mins);
            setDistanceKm(routeRes.data.distance_km);
          }
        } catch (e) {}
      }
    } catch (err: any) {
      if (err.response?.status === 404) {
        setError('This emergency tracking link has expired or is invalid.');
      } else {
        setError('Unable to load live ambulance tracking at this moment.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTracking();
    const interval = setInterval(fetchTracking, 4000);
    return () => clearInterval(interval);
  }, [token]);

  // Real-time WebSocket updates for position & status
  useEffect(() => {
    const ws = new WebSocket(getWebSocketUrl());

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (
          (msg.event === 'AMBULANCE_LOCATION_UPDATED' || msg.event === 'AMBULANCE_GPS_TICK') &&
          data?.ambulance &&
          msg.ambulance_id === data.ambulance.ambulance_id
        ) {
          setData((prev) => {
            if (!prev || !prev.ambulance) return prev;
            return {
              ...prev,
              ambulance: {
                ...prev.ambulance,
                current_latitude: msg.latitude,
                current_longitude: msg.longitude,
                current_speed_kmh: msg.speed_kmh || 0,
                current_heading_deg: msg.heading_deg || 0,
                last_gps_timestamp: msg.last_gps_timestamp
              }
            };
          });
        }

        if (msg.event === 'EMERGENCY_STATUS_UPDATED' && data && msg.emergency_id === data.emergency_id) {
          setData((prev) => (prev ? { ...prev, status: msg.status } : prev));
        }
      } catch (e) {}
    };

    return () => ws.close();
  }, [data?.ambulance?.ambulance_id, data?.emergency_id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white p-4">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-sm font-semibold tracking-wide">Connecting to Emergency Dispatch & Satellite GPS...</p>
        <p className="text-xs text-slate-400 mt-1">Locating allocated emergency response unit</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 border border-slate-200 text-center space-y-4">
          <div className="w-14 h-14 bg-rose-100 text-rose-600 rounded-full mx-auto flex items-center justify-center">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">Tracking Link Expired</h2>
          <p className="text-xs text-slate-500 leading-relaxed">{error}</p>
          <div className="pt-2">
            <a
              href="tel:108"
              className="inline-flex items-center space-x-2 px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-md transition"
            >
              <Phone className="w-4 h-4" />
              <span>Call Emergency Control (108 / 112)</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  const steps = [
    { key: 'PENDING', label: 'Call Logged' },
    { key: 'DISPATCHED', label: 'Assigned' },
    { key: 'EN_ROUTE', label: 'En Route' },
    { key: 'ARRIVED_SCENE', label: 'At Scene' },
    { key: 'PATIENT_ONBOARD', label: 'Transporting' },
    { key: 'ARRIVED_HOSPITAL', label: 'At Hospital' },
    { key: 'RESOLVED', label: 'Completed' }
  ];

  const currentStepIdx = steps.findIndex((s) => s.key === data.status);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Header / Public Caller Banner */}
      <header className="bg-slate-900 border-b border-slate-800 px-4 py-3 sticky top-0 z-30 flex items-center justify-between">
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center shadow-md">
            <ShieldAlert className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h1 className="text-sm font-black tracking-wide text-white">
              READS <span className="text-rose-500 font-bold text-xs">Live Emergency Tracking</span>
            </h1>
            <p className="text-[10px] text-slate-400 font-mono">
              Emergency ID: <span className="text-emerald-400 font-semibold">{data.emergency_code}</span>
            </p>
          </div>
        </div>

        <a
          href="tel:108"
          className="bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1.5 shadow-sm transition"
        >
          <Phone className="w-3.5 h-3.5" />
          <span>Call 108</span>
        </a>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-3 sm:p-5 space-y-4">
        {/* Real-time Status Stepper */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-lg">
          <div className="flex items-center justify-between mb-3 text-xs">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
              <span className="font-bold uppercase tracking-wider text-emerald-400 text-[11px]">
                Status: {data.status.replace(/_/g, ' ')}
              </span>
            </div>
            <span className="text-[11px] font-semibold text-slate-400">
              Severity: <strong className="text-rose-400">{data.severity}</strong>
            </span>
          </div>

          {/* Stepper Progress Bar */}
          <div className="relative flex items-center justify-between pt-1 pb-2 overflow-x-auto">
            {steps.map((st, i) => {
              const isDone = i <= currentStepIdx;
              const isCurrent = i === currentStepIdx;
              return (
                <div key={st.key} className="flex-1 text-center min-w-[70px]">
                  <div
                    className={`w-6 h-6 mx-auto rounded-full flex items-center justify-center text-[10px] font-bold transition-all ${
                      isCurrent
                        ? 'bg-rose-500 text-white ring-4 ring-rose-500/30 shadow-md scale-110'
                        : isDone
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-800 text-slate-500'
                    }`}
                  >
                    {isDone && !isCurrent ? '✓' : i + 1}
                  </div>
                  <p
                    className={`mt-1.5 text-[10px] truncate px-1 font-medium ${
                      isCurrent ? 'text-white font-bold' : isDone ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {st.label}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live ETA & Telemetry Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 shadow-md">
            <div className="flex items-center space-x-1.5 text-slate-400 text-xs mb-1">
              <Clock className="w-3.5 h-3.5 text-blue-400" />
              <span>Estimated Arrival</span>
            </div>
            <p className="text-xl font-black text-white">
              {etaMins !== null ? `${etaMins} mins` : data.ambulance ? 'Calculating...' : 'Pending'}
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5">Real road network routing</p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 shadow-md">
            <div className="flex items-center space-x-1.5 text-slate-400 text-xs mb-1">
              <Compass className="w-3.5 h-3.5 text-emerald-400" />
              <span>Distance Away</span>
            </div>
            <p className="text-xl font-black text-white">
              {distanceKm !== null ? `${distanceKm} km` : data.ambulance ? 'Calculating...' : 'Pending'}
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5">Remaining road distance</p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 shadow-md">
            <div className="flex items-center space-x-1.5 text-slate-400 text-xs mb-1">
              <Radio className="w-3.5 h-3.5 text-amber-400" />
              <span>Ambulance Unit</span>
            </div>
            <p className="text-base font-black text-white truncate">
              {data.ambulance?.vehicle_number || 'Awaiting Allocation'}
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5">
              {data.ambulance?.is_simulated ? 'Demo GPS Telemetry' : 'Driver Satellite GPS'}
            </p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 shadow-md">
            <div className="flex items-center space-x-1.5 text-slate-400 text-xs mb-1">
              <Building2 className="w-3.5 h-3.5 text-indigo-400" />
              <span>Destination Hospital</span>
            </div>
            <p className="text-sm font-bold text-white truncate">
              {data.hospital?.name || 'Nearest Facility'}
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5 truncate">
              {data.hospital?.address || 'Designated Referral Center'}
            </p>
          </div>
        </div>

        {/* Live Interactive Map with Real GPS Position */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 shadow-lg">
          <div className="flex items-center justify-between mb-2 text-xs">
            <div className="flex items-center space-x-2">
              <span className="font-bold text-white">Live Paramedic Navigation Map</span>
              <span className="text-[10px] bg-slate-800 text-emerald-400 px-2 py-0.5 rounded font-mono">
                Real-Time Updates
              </span>
            </div>
            <span className="text-[11px] text-slate-400">
              Patient Location: <strong className="text-slate-200">{data.patient_address}</strong>
            </span>
          </div>

          <div className="rounded-xl overflow-hidden min-h-[380px]">
            <LiveMap
              ambulances={
                data.ambulance
                  ? [
                      {
                        id: data.ambulance.ambulance_id,
                        vehicle_number: data.ambulance.vehicle_number,
                        model: 'Emergency Response Unit',
                        ambulance_type: 'ALS',
                        status: 'DISPATCHED',
                        current_latitude: data.ambulance.current_latitude,
                        current_longitude: data.ambulance.current_longitude,
                        fuel_level: 100,
                        is_simulated: data.ambulance.is_simulated,
                        has_ventilator: true,
                        has_defibrillator: true,
                        has_oxygen: true,
                        has_cardiac_monitor: true,
                        current_speed_kmh: data.ambulance.current_speed_kmh,
                        current_heading_deg: data.ambulance.current_heading_deg
                      }
                    ]
                  : []
              }
              emergencies={[
                {
                  id: data.emergency_id,
                  emergency_code: data.emergency_code,
                  patient_address: data.patient_address,
                  patient_latitude: data.patient_latitude,
                  patient_longitude: data.patient_longitude,
                  severity: data.severity as any,
                  status: data.status as any,
                  contact_number: 'Confidential',
                  emergency_type: data.emergency_type,
                  number_of_patients: 1,
                  created_at: data.created_at
                }
              ]}
              hospitals={
                data.hospital
                  ? [
                      {
                        id: 999,
                        name: data.hospital.name,
                        latitude: data.hospital.latitude,
                        longitude: data.hospital.longitude,
                        address: data.hospital.address,
                        contact_number: '+91-108',
                        total_beds: 100,
                        available_beds: 25,
                        total_icu_beds: 20,
                        available_icu_beds: 5,
                        has_emergency_dept: true,
                        has_trauma_center: true,
                        has_cardiac_care: true,
                        has_burn_unit: false,
                        is_simulated: false
                      }
                    ]
                  : []
              }
              activeRouteGeometry={routeGeometry}
              center={[data.patient_latitude, data.patient_longitude]}
              zoom={13}
              height="400px"
              followAmbulanceId={data.ambulance?.ambulance_id || null}
            />
          </div>
        </div>

        {/* Caller Emergency Advice & Guidelines */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-xl p-4 text-xs space-y-2">
          <p className="font-bold text-slate-300">Important Instructions While Waiting:</p>
          <ul className="list-disc list-inside space-y-1 text-slate-400 leading-relaxed">
            <li>Keep the patient calm and comfortable. Do not move anyone with suspected neck or back injuries.</li>
            <li>Ensure someone stands near the main road or landmark to flag down the incoming ambulance unit.</li>
            <li>Keep this browser window open; ETA and vehicle position refresh automatically every few seconds.</li>
          </ul>
        </div>
      </main>
    </div>
  );
};

export default PublicTrackingPage;
