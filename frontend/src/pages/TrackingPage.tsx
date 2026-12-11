import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { getWebSocketUrl } from '../services/ws';
import { LiveMap } from '../maps/LiveMap';
import { DispatcherTrackingDrawer } from '../components/DispatcherTrackingDrawer';
import { Ambulance, EmergencyRequest, Hospital, AlternativeRouteItem } from '../types';
import { RefreshCw, Play, ShieldAlert, Navigation, Radio, Compass } from 'lucide-react';

export const TrackingPage: React.FC = () => {
  const [ambulances, setAmbulances] = useState<Ambulance[]>([]);
  const [emergencies, setEmergencies] = useState<EmergencyRequest[]>([]);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [selectedAmbulance, setSelectedAmbulance] = useState<Ambulance | null>(null);
  const [activeRoute, setActiveRoute] = useState<[number, number][]>([]);
  const [alternativeRoutes, setAlternativeRoutes] = useState<AlternativeRouteItem[]>([]);
  const [isAutoSimulating, setIsAutoSimulating] = useState(false);

  const fetchData = async () => {
    try {
      const [ambRes, emgRes, hospRes] = await Promise.all([
        api.get('/ambulances/'),
        api.get('/emergencies/'),
        api.get('/hospitals/')
      ]);
      setAmbulances(ambRes.data);
      setEmergencies(emgRes.data);
      setHospitals(hospRes.data);

      if (selectedAmbulance) {
        const updated = ambRes.data.find((a: Ambulance) => a.id === selectedAmbulance.id);
        if (updated) setSelectedAmbulance(updated);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchData();

    // WebSocket real-time updates
    const wsUrl = getWebSocketUrl();
    let ws: WebSocket;

    try {
      ws = new WebSocket(wsUrl);
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.event === 'AMBULANCE_LOCATION_UPDATED' || data.event === 'AMBULANCE_GPS_TICK') {
            setAmbulances(prev => prev.map(a => a.id === data.ambulance_id ? {
              ...a,
              current_latitude: data.latitude,
              current_longitude: data.longitude,
              current_speed_kmh: data.speed_kmh,
              current_heading_deg: data.heading_deg,
              gps_accuracy_m: data.accuracy_m,
              is_simulated: data.is_simulated,
              last_gps_timestamp: data.last_gps_timestamp,
              is_gps_stale: false
            } : a));

            setSelectedAmbulance(curr => {
              if (curr && curr.id === data.ambulance_id) {
                return {
                  ...curr,
                  current_latitude: data.latitude,
                  current_longitude: data.longitude,
                  current_speed_kmh: data.speed_kmh,
                  current_heading_deg: data.heading_deg,
                  gps_accuracy_m: data.accuracy_m,
                  is_simulated: data.is_simulated,
                  last_gps_timestamp: data.last_gps_timestamp,
                  is_gps_stale: false
                };
              }
              return curr;
            });
          }
        } catch (err) {
          console.error(err);
        }
      };
    } catch (err) {
      console.error(err);
    }

    return () => {
      if (ws) ws.close();
    };
  }, []);

  const handleSelectAmbulance = async (amb: Ambulance) => {
    setSelectedAmbulance(amb);
    try {
      const rRes = await api.get(`/ambulances/${amb.id}/route`);
      setActiveRoute(rRes.data.geometry || []);
      setAlternativeRoutes(rRes.data.alternative_routes || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSimulateStep = async (ambId: number) => {
    try {
      const res = await api.post(`/routes/simulate-step/${ambId}`);
      if (res.data.current_latitude) {
        setAmbulances(prev => prev.map(a => a.id === ambId ? {
          ...a,
          current_latitude: res.data.current_latitude,
          current_longitude: res.data.current_longitude,
          current_speed_kmh: res.data.speed_kmh,
          current_heading_deg: res.data.heading_deg,
          last_gps_timestamp: res.data.last_gps_timestamp
        } : a));
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    let interval: any;
    if (isAutoSimulating) {
      interval = setInterval(() => {
        const dispatched = ambulances.filter(a => a.status === 'DISPATCHED' || a.status === 'BUSY' || a.is_simulated);
        dispatched.forEach(amb => handleSimulateStep(amb.id));
      }, 3000);
    }
    return () => clearInterval(interval);
  }, [isAutoSimulating, ambulances]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Live GPS Ambulance & Navigation Command</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real smartphone GPS stream & demo road-geometry simulation with OSRM turn-by-turn routing
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => setIsAutoSimulating(!isAutoSimulating)}
            className={`flex items-center space-x-1.5 px-3 py-2 text-xs font-bold rounded-lg transition ${
              isAutoSimulating
                ? 'bg-amber-500 hover:bg-amber-600 text-white animate-pulse'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            <Play className="w-3.5 h-3.5" />
            <span>{isAutoSimulating ? 'Pause GPS Auto-Stream' : 'Start Live GPS Simulation'}</span>
          </button>

          <button
            onClick={fetchData}
            className="p-2 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition"
            title="Refresh Map"
          >
            <RefreshCw className="w-4 h-4 text-slate-600" />
          </button>
        </div>
      </div>

      {/* Main Map & Fleet Control */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Fleet Sidebar */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 flex flex-col space-y-3">
          <h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Fleet GPS Transponders</h2>

          <div className="space-y-2 flex-1 overflow-y-auto max-h-[520px]">
            {ambulances.map(amb => {
              const isSelected = selectedAmbulance?.id === amb.id;
              return (
                <div
                  key={amb.id}
                  onClick={() => handleSelectAmbulance(amb)}
                  className={`p-3 rounded-lg border cursor-pointer transition ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-500'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-slate-900">{amb.vehicle_number}</span>
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      amb.status === 'AVAILABLE' ? 'bg-emerald-100 text-emerald-800' :
                      amb.status === 'DISPATCHED' ? 'bg-rose-100 text-rose-800 animate-pulse' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {amb.status}
                    </span>
                  </div>

                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-600 font-semibold">
                    <span>{amb.current_speed_kmh || 0} km/h • {amb.current_heading_deg || 0}°</span>
                    <span className={amb.is_simulated ? 'text-slate-500' : 'text-emerald-700'}>
                      {amb.is_simulated ? 'Demo GPS' : 'Real Mobile'}
                    </span>
                  </div>

                  <div className="mt-1 text-[10px] text-slate-400 font-mono truncate">
                    {amb.current_latitude.toFixed(4)}, {amb.current_longitude.toFixed(4)}
                  </div>

                  <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-blue-600 font-bold">
                    <span>Open Navigation Panel</span>
                    <Navigation className="w-3.5 h-3.5" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Map Panel */}
        <div className="lg:col-span-3 bg-white rounded-xl border border-slate-200 shadow-xs p-4 flex flex-col">
          <div className="flex-1 min-h-[500px]">
            <LiveMap
              ambulances={ambulances}
              emergencies={emergencies.filter(e => e.status !== 'RESOLVED' && e.status !== 'CANCELLED')}
              hospitals={hospitals}
              activeRouteGeometry={activeRoute}
              alternativeRoutes={alternativeRoutes}
              height="530px"
              onSelectAmbulance={handleSelectAmbulance}
              onSimulateTick={handleSimulateStep}
              followAmbulanceId={selectedAmbulance?.id}
            />
          </div>

          <div className="mt-3 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between text-xs text-slate-500 gap-2">
            <div className="flex items-center space-x-2">
              <ShieldAlert className="w-4 h-4 text-emerald-600" />
              <span>Rotated vehicle marker follows live heading. Click any unit to view Google/Apple Maps turn-by-turn route.</span>
            </div>
            <div className="font-mono text-[11px] text-slate-400">
              Live WebSocket Stream Connected
            </div>
          </div>
        </div>
      </div>

      {/* Dispatcher Tracking Drawer */}
      {selectedAmbulance && (
        <DispatcherTrackingDrawer
          ambulance={selectedAmbulance}
          onClose={() => {
            setSelectedAmbulance(null);
            setActiveRoute([]);
            setAlternativeRoutes([]);
          }}
          onSimulateTick={handleSimulateStep}
        />
      )}
    </div>
  );
};
