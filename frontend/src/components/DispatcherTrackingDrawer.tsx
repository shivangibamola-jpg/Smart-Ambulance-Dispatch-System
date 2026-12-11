import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { Ambulance, NavigationRouteResponse } from '../types';
import {
  Navigation,
  Clock,
  MapPin,
  Compass,
  AlertTriangle,
  ExternalLink,
  X,
  Radio,
  ArrowRight,
  ShieldCheck,
  Building2,
  RefreshCw
} from 'lucide-react';

interface Props {
  ambulance: Ambulance;
  onClose: () => void;
  onSimulateTick?: (id: number) => void;
}

export const DispatcherTrackingDrawer: React.FC<Props> = ({
  ambulance,
  onClose,
  onSimulateTick,
}) => {
  const [routeInfo, setRouteInfo] = useState<NavigationRouteResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchRoute = async () => {
    try {
      const res = await api.get(`/ambulances/${ambulance.id}/route`);
      setRouteInfo(res.data);
    } catch (err) {
      console.error('Error fetching route', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoute();
    const interval = setInterval(fetchRoute, 5000);
    return () => clearInterval(interval);
  }, [ambulance.id, ambulance.current_latitude, ambulance.current_longitude]);

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-white shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden animate-in slide-in-from-right duration-200">
      {/* Drawer Header */}
      <div className="px-5 py-4 bg-navy-900 text-white flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center font-bold">
            <Navigation className="w-5 h-5 text-white animate-pulse" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-sm font-bold text-white">{ambulance.vehicle_number}</h2>
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                ambulance.status === 'AVAILABLE' ? 'bg-emerald-600' :
                ambulance.status === 'DISPATCHED' ? 'bg-rose-600' : 'bg-slate-700'
              }`}>
                {ambulance.status}
              </span>
            </div>
            <p className="text-[11px] text-slate-300">
              Driver: {ambulance.driver_name || 'Paramedic Unit'}
            </p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-navy-800 transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Mode & Stale Banner */}
      <div className="px-5 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-xs">
        <div className="flex items-center space-x-2">
          <span className={`w-2 h-2 rounded-full ${ambulance.is_simulated ? 'bg-amber-500' : 'bg-emerald-500'}`}></span>
          <span className="font-semibold text-slate-700">
            {ambulance.is_simulated ? 'Demo Simulation Mode' : 'Real Mobile GPS Mode'}
          </span>
        </div>
        {ambulance.is_gps_stale && (
          <span className="text-[10px] bg-amber-100 text-amber-800 border border-amber-300 px-2 py-0.5 rounded font-bold">
            Signal Stale (&gt;30s)
          </span>
        )}
      </div>

      {/* Drawer Scrollable Body */}
      <div className="p-5 flex-1 overflow-y-auto space-y-4">
        {/* Real-time Telemetry Grid */}
        <div className="grid grid-cols-3 gap-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
          <div className="text-center">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Speed</span>
            <span className="text-lg font-black text-slate-800">{ambulance.current_speed_kmh || 0}</span>
            <span className="text-[10px] text-slate-500 ml-0.5">km/h</span>
          </div>

          <div className="text-center border-x border-slate-200">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Heading</span>
            <span className="text-lg font-black text-slate-800">{ambulance.current_heading_deg || 0}°</span>
            <span className="text-[10px] text-slate-500 ml-0.5">N</span>
          </div>

          <div className="text-center">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Accuracy</span>
            <span className="text-lg font-black text-emerald-700">±{ambulance.gps_accuracy_m || 5}</span>
            <span className="text-[10px] text-slate-500 ml-0.5">m</span>
          </div>
        </div>

        {/* Live Navigation Card */}
        {routeInfo && (
          <div className="bg-blue-50/60 rounded-xl border border-blue-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-blue-900 uppercase tracking-wider flex items-center">
                <Navigation className="w-3.5 h-3.5 mr-1 text-blue-600" />
                Active Navigation
              </span>
              <span className="text-[10px] bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full font-mono font-medium">
                {routeInfo.destination_type}
              </span>
            </div>

            <div className="flex items-baseline justify-between pt-1">
              <div>
                <span className="text-3xl font-black text-blue-900">{routeInfo.duration_remaining_mins}</span>
                <span className="text-xs text-blue-700 font-bold ml-1">mins</span>
                <p className="text-[11px] text-slate-500">ETA {routeInfo.estimated_arrival_time}</p>
              </div>

              <div className="text-right">
                <span className="text-xl font-bold text-slate-800">{routeInfo.distance_remaining_km}</span>
                <span className="text-xs text-slate-500 ml-1">km</span>
                <p className="text-[10px] text-slate-400">{routeInfo.provider_name || routeInfo.traffic_provider}</p>
                {routeInfo.fallback_used && (
                  <p className="text-[10px] text-amber-600 font-semibold">Fallback Active</p>
                )}
              </div>
            </div>

            {routeInfo.alternative_routes && routeInfo.alternative_routes.length > 0 && (
              <div className="pt-2 border-t border-blue-100 space-y-1">
                <span className="text-[10px] font-bold text-blue-800 uppercase tracking-wider">
                  Alternative Routes ({routeInfo.alternative_routes.length})
                </span>
                {routeInfo.alternative_routes.map((alt) => (
                  <div key={alt.route_index} className="text-[11px] flex items-center justify-between text-slate-600 bg-white/80 px-2 py-1 rounded border border-blue-100">
                    <span className="truncate pr-2">{alt.summary}</span>
                    <span className="font-mono font-semibold flex-shrink-0">{alt.distance_km} km • {alt.duration_mins}m</span>
                  </div>
                ))}
              </div>
            )}

            {/* Destination summary */}
            <div className="pt-2 border-t border-blue-100 text-xs text-slate-700 flex items-start space-x-2">
              <MapPin className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-slate-900">Destination:</span>
                <p className="mt-0.5 text-[11px] leading-snug">{routeInfo.destination_name}</p>
              </div>
            </div>

            {routeInfo.route_deviation_warning && (
              <div className="p-2 bg-rose-50 border border-rose-200 rounded text-[11px] text-rose-700 font-medium flex items-center space-x-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
                <span>Vehicle deviated from planned road route. Recalculating...</span>
              </div>
            )}
          </div>
        )}

        {/* Turn-by-Turn Maneuver List */}
        {routeInfo && routeInfo.instructions.length > 0 && (
          <div>
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Turn-by-Turn Route Guidance</h3>
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {routeInfo.instructions.map((step) => (
                <div key={step.step_number} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 font-bold text-[10px] flex items-center justify-center flex-shrink-0">
                      {step.step_number}
                    </span>
                    <span className="font-medium text-slate-800">{step.instruction}</span>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono flex-shrink-0">
                    {step.distance_m > 1000 ? `${(step.distance_m / 1000).toFixed(1)} km` : `${step.distance_m} m`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Deep Links for Native Apps */}
        {routeInfo && (
          <div className="pt-2 border-t border-slate-200">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">
              Open Native Navigation
            </span>
            <div className="grid grid-cols-2 gap-2">
              <a
                href={routeInfo.google_maps_deeplink}
                target="_blank"
                rel="noreferrer"
                className="p-2 bg-white border border-slate-300 hover:border-blue-500 rounded-lg text-xs font-semibold text-slate-700 hover:text-blue-600 flex items-center justify-center space-x-1.5 shadow-2xs transition"
              >
                <span>Google Maps</span>
                <ExternalLink className="w-3 h-3" />
              </a>

              <a
                href={routeInfo.apple_maps_deeplink}
                target="_blank"
                rel="noreferrer"
                className="p-2 bg-white border border-slate-300 hover:border-blue-500 rounded-lg text-xs font-semibold text-slate-700 hover:text-blue-600 flex items-center justify-center space-x-1.5 shadow-2xs transition"
              >
                <span>Apple Maps</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        )}

        {/* Demo Simulation Trigger */}
        {onSimulateTick && (
          <div className="pt-2">
            <button
              onClick={() => onSimulateTick(ambulance.id)}
              className="w-full py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-lg text-xs flex items-center justify-center space-x-1.5 transition"
            >
              <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
              <span>Step Simulated GPS Telemetry</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
