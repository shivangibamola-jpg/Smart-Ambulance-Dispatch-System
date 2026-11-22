import React, { useState, useEffect, useRef } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { EmergencyStatus, NavigationRouteResponse } from '../types';
import { LiveMap } from '../maps/LiveMap';
import {
  Navigation,
  Compass,
  MapPin,
  Clock,
  Radio,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  Play,
  Square,
  RefreshCw,
  Building2,
  CheckCircle2,
  ArrowRight
} from 'lucide-react';

export const DriverPage: React.FC = () => {
  const { user } = useAuth();
  const [missionData, setMissionData] = useState<any>(null);
  const [routeInfo, setRouteInfo] = useState<NavigationRouteResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);

  // Real smartphone GPS streaming states
  const [isRealGpsActive, setIsRealGpsActive] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [lastCoords, setLastCoords] = useState<{ lat: number; lon: number; acc: number | null; speed: number | null; heading: number | null } | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const fetchMission = async () => {
    try {
      const driverUserId = user?.id || 3;
      const res = await api.get(`/driver/assigned-mission/${driverUserId}`);
      setMissionData(res.data);

      if (res.data?.ambulance?.id) {
        const routeRes = await api.get(`/ambulances/${res.data.ambulance.id}/route`);
        setRouteInfo(routeRes.data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMission();
    const interval = setInterval(fetchMission, 6000);
    return () => clearInterval(interval);
  }, [user]);

  // Real Smartphone Geolocation Streamer
  const toggleRealGps = () => {
    if (isRealGpsActive) {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setIsRealGpsActive(false);
      return;
    }

    if (!('geolocation' in navigator)) {
      setGpsError('Geolocation is not supported by your mobile browser');
      return;
    }

    setGpsError(null);
    setIsRealGpsActive(true);

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const { latitude, longitude, accuracy, speed, heading } = pos.coords;
        const speedKmh = speed !== null ? Math.round(speed * 3.6 * 10) / 10 : 0.0;
        const headingDeg = heading !== null ? Math.round(heading) : 0.0;

        setLastCoords({
          lat: latitude,
          lon: longitude,
          acc: Math.round(accuracy),
          speed: speedKmh,
          heading: headingDeg
        });

        // Transmit coordinates to backend
        if (missionData?.ambulance?.id) {
          try {
            await api.post(`/ambulances/${missionData.ambulance.id}/location`, {
              latitude,
              longitude,
              speed_kmh: speedKmh,
              heading_deg: headingDeg,
              accuracy_m: accuracy,
              is_simulated: false
            });
            // Update route
            const rRes = await api.get(`/ambulances/${missionData.ambulance.id}/route`);
            setRouteInfo(rRes.data);
          } catch (err) {
            console.error('GPS telemetry sync error', err);
          }
        }
      },
      (err) => {
        console.warn('Geolocation watch error', err);
        setGpsError(`GPS Access: ${err.message}`);
        setIsRealGpsActive(false);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 10000
      }
    );
  };

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const handleUpdateStatus = async (newStatus: EmergencyStatus) => {
    if (!missionData?.emergency?.id) return;
    setIsUpdating(true);
    try {
      await api.post(`/driver/update-status/${missionData.emergency.id}?new_status=${newStatus}`);
      await fetchMission();
    } catch (err) {
      console.error(err);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSimulateGPS = async () => {
    if (!missionData?.ambulance?.id) return;
    try {
      await api.post(`/routes/simulate-step/${missionData.ambulance.id}`);
      await fetchMission();
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleNavigation = async (start: boolean) => {
    if (!missionData?.ambulance?.id) return;
    try {
      if (start) {
        const stage = missionData?.emergency?.status === 'PATIENT_ONBOARD' ? 'TO_HOSPITAL' : 'TO_PATIENT';
        await api.post(`/ambulances/${missionData.ambulance.id}/navigation/start?stage=${stage}`);
      } else {
        await api.post(`/ambulances/${missionData.ambulance.id}/navigation/stop`);
      }
      await fetchMission();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-xs text-slate-500">Checking active paramedic mission & GPS...</div>;
  }

  if (!missionData?.has_active_mission) {
    return (
      <div className="max-w-xl mx-auto mt-12 bg-white rounded-xl border border-slate-200 shadow-sm p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center font-bold">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <h2 className="text-base font-bold text-slate-900">Vehicle on Standby</h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          Ambulance <strong className="text-slate-800">{missionData?.ambulance?.vehicle_number || 'Unit'}</strong> is currently available.
          When an emergency call is assigned, full-screen turn-by-turn road navigation will activate automatically.
        </p>
      </div>
    );
  }

  const emg = missionData.emergency;
  const amb = missionData.ambulance;
  const hosp = missionData.hospital;
  const status: EmergencyStatus = emg.status;

  const currentAmbulancePos: [number, number] = [amb.latitude, amb.longitude];

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Driver Header & GPS Mode Controls */}
      <div className="bg-navy-900 text-white rounded-xl p-5 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
            <span className="text-xs text-emerald-400 font-bold uppercase tracking-wider">
              {status} Mission Active
            </span>
          </div>
          <h1 className="text-lg font-black text-white mt-1">
            {amb.vehicle_number} Mobile GPS Navigation
          </h1>
          <p className="text-xs text-slate-300">
            Emergency: <span className="font-mono text-emerald-300 font-semibold">{emg.code}</span> ({emg.emergency_type})
          </p>
        </div>

        {/* GPS Mode Toggle Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={toggleRealGps}
            className={`flex items-center space-x-1.5 px-3.5 py-2 text-xs font-bold rounded-lg transition shadow-xs ${
              isRealGpsActive
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white ring-2 ring-emerald-400'
                : 'bg-white hover:bg-slate-100 text-slate-800'
            }`}
          >
            <Radio className={`w-4 h-4 ${isRealGpsActive ? 'text-white animate-pulse' : 'text-slate-500'}`} />
            <span>{isRealGpsActive ? 'Streaming Real GPS' : 'Enable Phone GPS'}</span>
          </button>

          <button
            onClick={handleSimulateGPS}
            className="flex items-center space-x-1.5 px-3 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-lg shadow-xs transition"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Demo Step Move</span>
          </button>
        </div>
      </div>

      {gpsError && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs flex items-center space-x-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>{gpsError}</span>
        </div>
      )}

      {/* Google Maps / Apple Maps Style Turn-by-Turn Heads Up Display (HUD) */}
      {routeInfo && (
        <div className="bg-slate-900 text-white rounded-xl shadow-md p-4 border border-slate-800 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center font-black text-lg shadow-inner">
              <Compass className="w-7 h-7" />
            </div>
            <div>
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">
                {routeInfo.destination_type === 'HOSPITAL' ? 'Navigating to Hospital' : 'Navigating to Patient Scene'}
              </p>
              <h2 className="text-base font-bold text-white line-clamp-1">{routeInfo.destination_name}</h2>
              {routeInfo.instructions.length > 0 && (
                <p className="text-xs text-emerald-400 font-semibold mt-0.5">
                  Next: {routeInfo.instructions[0].instruction}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-baseline space-x-6 border-t md:border-t-0 md:border-l border-slate-800 pt-3 md:pt-0 md:pl-6">
            <div>
              <span className="text-2xl font-black text-white">{routeInfo.duration_remaining_mins}</span>
              <span className="text-xs text-slate-400 ml-1">mins</span>
              <p className="text-[11px] text-slate-400">ETA {routeInfo.estimated_arrival_time}</p>
            </div>
            <div>
              <span className="text-2xl font-black text-white">{routeInfo.distance_remaining_km}</span>
              <span className="text-xs text-slate-400 ml-1">km</span>
              <p className="text-[11px] text-slate-400">Remaining</p>
            </div>
            <div>
              <span className="text-2xl font-black text-emerald-400">{amb.speed_kmh || routeInfo.current_speed_kmh || 0}</span>
              <span className="text-xs text-slate-400 ml-1">km/h</span>
              <p className="text-[11px] text-slate-400">Speed</p>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Road Navigation Map with Active Polyline */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
        <div className="flex items-center justify-between mb-3 text-xs">
          <div className="flex items-center space-x-2">
            <span className="font-bold text-slate-800">Turn-by-Turn Road Guidance</span>
            <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono">
              {routeInfo?.traffic_provider || 'OSRM Road Network'}
            </span>
          </div>

          {/* Native Deep Links */}
          {routeInfo && (
            <div className="flex space-x-2">
              <a
                href={routeInfo.google_maps_deeplink}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold px-2.5 py-1 rounded flex items-center space-x-1"
              >
                <span>Google Maps</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={routeInfo.apple_maps_deeplink}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold px-2.5 py-1 rounded flex items-center space-x-1"
              >
                <span>Apple Maps</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>

        <div className="min-h-[400px]">
          <LiveMap
            ambulances={[{
              id: amb.id,
              vehicle_number: amb.vehicle_number,
              model: 'Sprinter 4x4',
              ambulance_type: 'ALS',
              status: amb.status,
              current_latitude: amb.latitude,
              current_longitude: amb.longitude,
              fuel_level: 95,
              is_simulated: amb.is_simulated ?? true,
              has_ventilator: true,
              has_defibrillator: true,
              has_oxygen: true,
              has_cardiac_monitor: true,
              current_speed_kmh: amb.speed_kmh,
              current_heading_deg: amb.heading_deg,
              gps_accuracy_m: amb.accuracy_m
            }]}
            emergencies={[emg]}
            hospitals={hosp ? [hosp] : []}
            activeRouteGeometry={routeInfo?.geometry || []}
            center={currentAmbulancePos}
            zoom={14}
            height="420px"
            followAmbulanceId={amb.id}
          />
        </div>
      </div>

      {/* Driver Milestone Progression Actions */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
        <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
          Stage Milestones & Patient Handover
        </h3>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <button
            disabled={isUpdating || status !== 'DISPATCHED'}
            onClick={() => handleUpdateStatus('EN_ROUTE')}
            className={`py-3 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center space-x-1.5 ${
              status === 'DISPATCHED'
                ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm ring-2 ring-blue-300'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
          >
            <span>1. En-Route</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            disabled={isUpdating || status !== 'EN_ROUTE'}
            onClick={() => handleUpdateStatus('ARRIVED_SCENE')}
            className={`py-3 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center space-x-1.5 ${
              status === 'EN_ROUTE'
                ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm ring-2 ring-blue-300'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
          >
            <span>2. Arrived Scene</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            disabled={isUpdating || status !== 'ARRIVED_SCENE'}
            onClick={() => handleUpdateStatus('PATIENT_ONBOARD')}
            className={`py-3 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center space-x-1.5 ${
              status === 'ARRIVED_SCENE'
                ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm ring-2 ring-blue-300'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
          >
            <span>3. Patient Onboard</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            disabled={isUpdating || (status !== 'PATIENT_ONBOARD' && status !== 'ARRIVED_HOSPITAL')}
            onClick={() => handleUpdateStatus('RESOLVED')}
            className={`py-3 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center space-x-1.5 ${
              status === 'PATIENT_ONBOARD' || status === 'ARRIVED_HOSPITAL'
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm ring-2 ring-emerald-300'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>4. Complete & Handover</span>
          </button>
        </div>
      </div>
    </div>
  );
};
