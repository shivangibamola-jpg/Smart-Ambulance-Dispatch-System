import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { getWebSocketUrl } from '../services/ws';
import { LiveMap } from '../maps/LiveMap';
import { DispatchModal } from '../components/DispatchModal';
import { DispatcherTrackingDrawer } from '../components/DispatcherTrackingDrawer';
import { ShareTrackingModal } from '../components/ShareTrackingModal';
import {
  EmergencyRequest,
  Ambulance,
  Hospital,
  DispatchRecommendationResponse,
  AlternativeRouteItem
} from '../types';
import {
  AlertCircle,
  Truck,
  Activity,
  CheckCircle,
  Clock,
  ArrowUpRight,
  Flame,
  Radio,
  RefreshCw,
  Navigation,
  Share2,
  Bell
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [emergencies, setEmergencies] = useState<EmergencyRequest[]>([]);
  const [ambulances, setAmbulances] = useState<Ambulance[]>([]);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [activeRoute, setActiveRoute] = useState<[number, number][]>([]);
  const [alternativeRoutes, setAlternativeRoutes] = useState<AlternativeRouteItem[]>([]);
  const [selectedRecommendation, setSelectedRecommendation] = useState<DispatchRecommendationResponse | null>(null);
  const [selectedTrackingAmbulance, setSelectedTrackingAmbulance] = useState<Ambulance | null>(null);
  const [sharingEmergency, setSharingEmergency] = useState<EmergencyRequest | null>(null);
  const [geofenceAlert, setGeofenceAlert] = useState<{ message: string; timestamp: string } | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchData = async () => {
    try {
      const [emgRes, ambRes, hospRes, ovRes] = await Promise.all([
        api.get('/emergencies/'),
        api.get('/ambulances/'),
        api.get('/hospitals/'),
        api.get('/analytics/overview')
      ]);
      setEmergencies(emgRes.data);
      setAmbulances(ambRes.data);
      setHospitals(hospRes.data);
      setAnalytics(ovRes.data);

      // Keep tracking drawer ambulance in sync if open
      if (selectedTrackingAmbulance) {
        const updated = ambRes.data.find((a: Ambulance) => a.id === selectedTrackingAmbulance.id);
        if (updated) setSelectedTrackingAmbulance(updated);
      }
    } catch (e) {
      console.error('Error fetching dashboard data', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    // Setup real-time websocket
    const wsUrl = getWebSocketUrl();
    let ws: WebSocket;

    try {
      ws = new WebSocket(wsUrl);
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.event === 'GEOFENCE_TRIGGERED') {
            setGeofenceAlert({
              message: data.message,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
            });
            fetchData();
          } else if (
            data.event === 'NEW_EMERGENCY' ||
            data.event === 'DISPATCH_ASSIGNED' ||
            data.event === 'EMERGENCY_STATUS_UPDATED' ||
            data.event === 'NAVIGATION_STARTED' ||
            data.event === 'NAVIGATION_STOPPED'
          ) {
            fetchData();
          } else if (data.event === 'AMBULANCE_LOCATION_UPDATED' || data.event === 'AMBULANCE_GPS_TICK') {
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

            // If this ambulance is open in the tracking drawer, update it
            setSelectedTrackingAmbulance(current => {
              if (current && current.id === data.ambulance_id) {
                return {
                  ...current,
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
              return current;
            });
          }
        } catch (err) {
          console.error(err);
        }
      };
    } catch (err) {
      console.error('WebSocket connection error:', err);
    }

    const interval = setInterval(fetchData, 8000);
    return () => {
      clearInterval(interval);
      if (ws) ws.close();
    };
  }, []);

  const handleOpenDispatch = async (emg: EmergencyRequest) => {
    try {
      const res = await api.get(`/dispatch/recommend/${emg.id}`);
      setSelectedRecommendation(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSelectAmbulance = async (amb: Ambulance) => {
    setSelectedTrackingAmbulance(amb);
    try {
      const rRes = await api.get(`/ambulances/${amb.id}/route`);
      setActiveRoute(rRes.data.geometry || []);
      setAlternativeRoutes(rRes.data.alternative_routes || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSimulateTick = async (ambId: number) => {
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

  const kpis = analytics?.kpis || {
    total_emergencies: emergencies.length,
    active_emergencies: emergencies.filter(e => e.status !== 'RESOLVED' && e.status !== 'CANCELLED').length,
    available_ambulances: ambulances.filter(a => a.status === 'AVAILABLE').length,
    busy_ambulances: ambulances.filter(a => a.status === 'DISPATCHED' || a.status === 'BUSY').length,
    average_response_time_mins: 8.5,
    pending_requests: emergencies.filter(e => e.status === 'PENDING').length
  };

  return (
    <div className="space-y-6">
      {/* Geofence Auto-Detection Milestone Alert */}
      {geofenceAlert && (
        <div className="bg-emerald-600 text-white px-4 py-3 rounded-xl shadow-lg border border-emerald-400 flex items-center justify-between animate-pulse">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/80 flex items-center justify-center">
              <Bell className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="font-bold text-xs uppercase tracking-wider text-emerald-200">
                Geofence Arrival Triggered ({geofenceAlert.timestamp})
              </p>
              <p className="text-sm font-semibold">{geofenceAlert.message}</p>
            </div>
          </div>
          <button
            onClick={() => setGeofenceAlert(null)}
            className="text-xs bg-white/25 hover:bg-white/35 text-white px-3 py-1 rounded font-bold transition"
          >
            Acknowledge
          </button>
        </div>
      )}

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Total Emergencies</span>
            <Activity className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-800">{kpis.total_emergencies}</div>
          <span className="text-[10px] text-slate-400">Total logged calls</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Active Missions</span>
            <Flame className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-black text-rose-600">{kpis.active_emergencies}</div>
          <span className="text-[10px] text-rose-500 font-medium">In response or en-route</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Available Fleet</span>
            <Truck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-600">{kpis.available_ambulances}</div>
          <span className="text-[10px] text-emerald-600 font-medium">Ready for dispatch</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Busy / Dispatched</span>
            <Radio className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600">{kpis.busy_ambulances}</div>
          <span className="text-[10px] text-slate-400">Active assignments</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Avg Response</span>
            <Clock className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-2xl font-black text-slate-800">{kpis.average_response_time_mins}<span className="text-sm font-normal text-slate-500">m</span></div>
          <span className="text-[10px] text-teal-600 font-medium">Rural target &lt;10m</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Pending Triage</span>
            <AlertCircle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-black text-rose-600">{kpis.pending_requests}</div>
          <span className="text-[10px] text-rose-500 font-medium">Needs ambulance</span>
        </div>
      </div>

      {/* Main Command Center: Interactive Map + Realtime Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Live Geospatial Map */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-xs p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-bold text-slate-800 flex items-center space-x-2">
                <span>Google Maps Style Live Telemetry & Tracking</span>
                <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
                  Real GPS & Demo Modes
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                Click any ambulance marker or list item to open live turn-by-turn tracking, speed, and ETA.
              </p>
            </div>
            <button
              onClick={fetchData}
              className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition"
              title="Refresh Map & Queue"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 min-h-[460px]">
            <LiveMap
              ambulances={ambulances}
              emergencies={emergencies.filter(e => e.status !== 'RESOLVED' && e.status !== 'CANCELLED')}
              hospitals={hospitals}
              activeRouteGeometry={activeRoute}
              alternativeRoutes={alternativeRoutes}
              height="480px"
              onSelectEmergency={handleOpenDispatch}
              onSelectAmbulance={handleSelectAmbulance}
              onSimulateTick={handleSimulateTick}
              followAmbulanceId={selectedTrackingAmbulance?.id}
            />
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <div className="flex items-center space-x-4">
              <span className="flex items-center"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500 mr-1.5"></span> Available Amb</span>
              <span className="flex items-center"><span className="w-2.5 h-2.5 rounded-full bg-rose-500 mr-1.5"></span> Dispatched Amb</span>
              <span className="flex items-center"><span className="w-2.5 h-2.5 rounded-full bg-amber-500 mr-1.5"></span> Stale GPS</span>
            </div>
            <span className="text-[11px] text-slate-400 font-mono">Routing: OSRM Turn-by-Turn + Road Geometry</span>
          </div>
        </div>

        {/* Right Col: Active Emergency Triage List */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-2">
            <div>
              <h2 className="text-base font-bold text-slate-800">Emergency Dispatch Queue</h2>
              <p className="text-xs text-slate-500">Prioritized by severity & wait time</p>
            </div>
            <button
              onClick={() => navigate('/new-emergency')}
              className="text-xs bg-rose-600 hover:bg-rose-700 text-white font-semibold px-2.5 py-1.5 rounded-lg shadow-xs transition"
            >
              + Create Call
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2.5 max-h-[500px] pr-1">
            {emergencies.length === 0 ? (
              <div className="text-center py-10 text-slate-400 text-xs">No active emergency calls</div>
            ) : (
              emergencies.slice(0, 8).map((emg) => {
                const isPending = emg.status === 'PENDING';
                return (
                  <div
                    key={emg.id}
                    className={`p-3 rounded-lg border transition ${
                      isPending
                        ? 'border-rose-200 bg-rose-50/40 hover:bg-rose-50'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                            emg.severity === 'CRITICAL' ? 'bg-rose-600 text-white' :
                            emg.severity === 'HIGH' ? 'bg-orange-500 text-white' :
                            emg.severity === 'MEDIUM' ? 'bg-amber-400 text-slate-900' : 'bg-blue-500 text-white'
                          }`}>
                            {emg.severity}
                          </span>
                          <span className="font-bold text-xs text-slate-900">{emg.emergency_type}</span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-1 line-clamp-1">{emg.patient_address}</p>
                      </div>

                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        emg.status === 'PENDING' ? 'bg-rose-100 text-rose-700 border border-rose-300 animate-pulse' :
                        emg.status === 'DISPATCHED' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {emg.status}
                      </span>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                      <div className="flex items-center space-x-1.5">
                        <span className="font-mono text-slate-400 text-[10px]">{emg.emergency_code}</span>
                        <button
                          onClick={() => setSharingEmergency(emg)}
                          title="Share live caller tracking link"
                          className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold px-1.5 py-0.5 rounded flex items-center space-x-1"
                        >
                          <Share2 className="w-2.5 h-2.5" />
                          <span>Share</span>
                        </button>
                      </div>

                      {isPending ? (
                        <button
                          onClick={() => handleOpenDispatch(emg)}
                          className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-2.5 py-1 rounded text-[11px] shadow-xs flex items-center space-x-1"
                        >
                          <span>Intelligent Allocate</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      ) : (
                        <span className="text-slate-500 font-medium">
                          Vehicle: <strong className="text-slate-800">{emg.assigned_ambulance_vehicle || 'Assigned'}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Dispatch Modal Popup */}
      {selectedRecommendation && (
        <DispatchModal
          recommendationData={selectedRecommendation}
          onClose={() => setSelectedRecommendation(null)}
          onAssignedSuccess={() => {
            fetchData();
          }}
        />
      )}

      {/* Dispatcher Live Tracking Panel Drawer */}
      {selectedTrackingAmbulance && (
        <DispatcherTrackingDrawer
          ambulance={selectedTrackingAmbulance}
          onClose={() => {
            setSelectedTrackingAmbulance(null);
            setActiveRoute([]);
            setAlternativeRoutes([]);
          }}
          onSimulateTick={handleSimulateTick}
        />
      )}

      {/* Share Tracking Link Modal */}
      {sharingEmergency && (
        <ShareTrackingModal
          emergency={sharingEmergency}
          onClose={() => setSharingEmergency(null)}
        />
      )}
    </div>
  );
};
