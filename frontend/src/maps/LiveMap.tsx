import React, { useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Ambulance, EmergencyRequest, Hospital } from '../types';

// Fix standard Leaflet default icon bug
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Component to dynamically re-center map smoothly when target changes
const MapRecenter: React.FC<{ center: [number, number]; zoom?: number }> = ({ center, zoom }) => {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom || map.getZoom(), { animate: true });
  }, [center, zoom, map]);
  return null;
};

// Google Maps / Apple Maps style vehicle navigation marker with rotation arrow & pulse
const createRotatedVehicleIcon = (
  heading: number = 0,
  status: string = 'AVAILABLE',
  isStale: boolean = false,
  isSimulated: boolean = false
) => {
  let primaryColor = '#10b981'; // Available - Emerald Green
  if (status === 'DISPATCHED' || status === 'BUSY') primaryColor = '#ef4444'; // Dispatched/Busy - Emergency Red
  if (status === 'MAINTENANCE') primaryColor = '#64748b'; // Maintenance - Slate
  if (isStale) primaryColor = '#f59e0b'; // Stale GPS - Amber warning

  return L.divIcon({
    className: 'google-maps-vehicle-marker',
    html: `
      <div style="position: relative; width: 44px; height: 44px; display: flex; items-center; justify-content: center;">
        <!-- Accuracy / GPS Pulsing Ring -->
        <div style="
          position: absolute;
          inset: 0;
          border-radius: 50%;
          background-color: ${primaryColor}25;
          border: 1px solid ${primaryColor}60;
          ${status === 'DISPATCHED' && !isStale ? 'animation: ping 1.8s cubic-bezier(0, 0, 0.2, 1) infinite;' : ''}
        "></div>

        <!-- Rotated Directional Vehicle Puck -->
        <div style="
          position: relative;
          width: 32px;
          height: 32px;
          margin-top: 6px;
          margin-left: 6px;
          border-radius: 50%;
          background: ${primaryColor};
          border: 2.5px solid white;
          box-shadow: 0 4px 10px rgba(0,0,0,0.35);
          display: flex;
          align-items: center;
          justify-content: center;
          transform: rotate(${heading}deg);
          transition: transform 0.4s ease-out;
        ">
          <!-- Forward Navigation Arrow Pointer -->
          <svg width="18" height="18" viewBox="0 0 24 24" fill="white" style="margin-bottom: 2px;">
            <path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z"/>
          </svg>
        </div>

        <!-- Mode Flag Badge -->
        <div style="
          position: absolute;
          bottom: -4px;
          font-size: 8px;
          font-weight: 800;
          padding: 1px 4px;
          border-radius: 4px;
          background: ${isSimulated ? '#475569' : '#059669'};
          color: white;
          border: 1px solid white;
          letter-spacing: 0.5px;
          text-transform: uppercase;
        ">
          ${isStale ? 'STALE' : isSimulated ? 'DEMO' : 'GPS'}
        </div>
      </div>
    `,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });
};

const createCustomSvgIcon = (bgColor: string, text: string, pulse = false) => {
  return L.divIcon({
    className: 'custom-map-marker',
    html: `
      <div style="
        background-color: ${bgColor};
        color: white;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        font-size: 13px;
        border: 2px solid white;
        box-shadow: 0 4px 6px -1px rgba(0,0,0,0.3);
        ${pulse ? 'animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;' : ''}
      ">
        ${text}
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
};

const emergencyIcon = (severity: string) => {
  let color = '#e63946';
  if (severity === 'HIGH') color = '#f97316';
  if (severity === 'MEDIUM') color = '#eab308';
  if (severity === 'LOW') color = '#3b82f6';
  return createCustomSvgIcon(color, '🚨', severity === 'CRITICAL');
};

const hospitalIcon = () => createCustomSvgIcon('#1d4ed8', '🏥');

interface MapProps {
  ambulances?: Ambulance[];
  emergencies?: EmergencyRequest[];
  hospitals?: Hospital[];
  activeRouteGeometry?: [number, number][];
  center?: [number, number];
  zoom?: number;
  height?: string;
  onSelectEmergency?: (emg: EmergencyRequest) => void;
  onSelectAmbulance?: (amb: Ambulance) => void;
  onSimulateTick?: (ambId: number) => void;
  followAmbulanceId?: number | null;
}

export const LiveMap: React.FC<MapProps> = ({
  ambulances = [],
  emergencies = [],
  hospitals = [],
  activeRouteGeometry = [],
  center = [28.5800, 77.2500],
  zoom = 11,
  height = '500px',
  onSelectEmergency,
  onSelectAmbulance,
  onSimulateTick,
  followAmbulanceId = null
}) => {
  // If following an ambulance, center on it
  const followedAmb = followAmbulanceId ? ambulances.find(a => a.id === followAmbulanceId) : null;
  const effectiveCenter: [number, number] = followedAmb
    ? [followedAmb.current_latitude, followedAmb.current_longitude]
    : center;

  return (
    <div style={{ height, width: '100%', borderRadius: '0.75rem', overflow: 'hidden' }} className="shadow-inner border border-slate-200 relative">
      <MapContainer
        center={effectiveCenter}
        zoom={zoom}
        style={{ height: '100%', width: '100%' }}
        scrollWheelZoom={true}
      >
        <MapRecenter center={effectiveCenter} zoom={followedAmb ? 14 : zoom} />

        {/* Clean Carto / OpenStreetMap Base Map */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Google Maps / Apple Maps Style Active Navigation Polyline */}
        {activeRouteGeometry && activeRouteGeometry.length > 0 && (
          <>
            {/* Outer Route Border (Glow / Shadow) */}
            <Polyline
              positions={activeRouteGeometry}
              color="#1e3a8a"
              weight={8}
              opacity={0.4}
            />
            {/* Inner High-Visibility Navigation Route Line */}
            <Polyline
              positions={activeRouteGeometry}
              color="#2563eb"
              weight={5}
              opacity={0.95}
            />
          </>
        )}

        {/* Ambulances with smooth heading rotation and live telemetry */}
        {ambulances.map((amb) => (
          <Marker
            key={`amb-${amb.id}`}
            position={[amb.current_latitude, amb.current_longitude]}
            icon={createRotatedVehicleIcon(
              amb.current_heading_deg || 0,
              amb.status,
              amb.is_gps_stale || false,
              amb.is_simulated
            )}
            eventHandlers={{
              click: () => onSelectAmbulance && onSelectAmbulance(amb)
            }}
          >
            <Popup>
              <div className="p-1 space-y-1 text-xs">
                <div className="flex items-center justify-between border-b pb-1 font-bold">
                  <span className="text-slate-900">{amb.vehicle_number}</span>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] text-white ${
                    amb.status === 'AVAILABLE' ? 'bg-emerald-600' :
                    amb.status === 'DISPATCHED' ? 'bg-rose-600' : 'bg-slate-600'
                  }`}>
                    {amb.status}
                  </span>
                </div>

                {/* Live Speed & Signal Freshenss */}
                <div className="bg-slate-50 p-2 rounded border border-slate-100 my-1 text-[11px] space-y-0.5">
                  <div className="flex justify-between font-semibold">
                    <span>Speed: <strong className="text-slate-800">{amb.current_speed_kmh || 0} km/h</strong></span>
                    <span>Heading: <strong className="text-slate-800">{amb.current_heading_deg || 0}°</strong></span>
                  </div>
                  <div className="flex justify-between text-slate-500 text-[10px]">
                    <span>Source: <strong className={amb.is_simulated ? 'text-slate-700' : 'text-emerald-700 font-bold'}>
                      {amb.is_simulated ? 'Simulated Demo' : 'Real Mobile GPS'}
                    </strong></span>
                    <span>Acc: ±{amb.gps_accuracy_m ? `${amb.gps_accuracy_m}m` : 'N/A'}</span>
                  </div>
                  {amb.is_gps_stale && (
                    <div className="text-[10px] text-amber-700 font-bold bg-amber-50 px-1 py-0.5 rounded">
                      ⚠️ Stale Signal (&gt;30s without update)
                    </div>
                  )}
                </div>

                <p><span className="text-slate-500">Tier:</span> {amb.ambulance_type} ({amb.model})</p>
                <p><span className="text-slate-500">Driver:</span> {amb.driver_name || 'Standby Crew'}</p>

                <div className="pt-2 flex flex-col space-y-1">
                  {onSelectAmbulance && (
                    <button
                      onClick={() => onSelectAmbulance(amb)}
                      className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold py-1 px-2 rounded text-[11px]"
                    >
                      Open Live GPS Navigation
                    </button>
                  )}

                  {onSimulateTick && (amb.status === 'DISPATCHED' || amb.is_simulated) && (
                    <button
                      onClick={() => onSimulateTick(amb.id)}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-1 px-2 rounded text-[11px]"
                    >
                      Step Simulated GPS Move
                    </button>
                  )}
                </div>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Emergencies */}
        {emergencies.map((emg) => (
          <Marker
            key={`emg-${emg.id}`}
            position={[emg.patient_latitude, emg.patient_longitude]}
            icon={emergencyIcon(emg.severity)}
          >
            <Popup>
              <div className="p-1 space-y-1 text-xs">
                <div className="font-bold border-b pb-1 flex justify-between">
                  <span className="text-rose-600">{emg.emergency_code}</span>
                  <span className="font-semibold">{emg.severity}</span>
                </div>
                <p><span className="text-slate-500">Type:</span> {emg.emergency_type}</p>
                <p><span className="text-slate-500">Address:</span> {emg.patient_address}</p>
                <p><span className="text-slate-500">Status:</span> {emg.status}</p>
                {onSelectEmergency && emg.status === 'PENDING' && (
                  <button
                    onClick={() => onSelectEmergency(emg)}
                    className="w-full mt-2 bg-rose-600 hover:bg-rose-700 text-white font-medium py-1 px-2 rounded text-[11px]"
                  >
                    Manage & Dispatch
                  </button>
                )}
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Hospitals */}
        {hospitals.map((hosp) => (
          <Marker
            key={`hosp-${hosp.id}`}
            position={[hosp.latitude, hosp.longitude]}
            icon={hospitalIcon()}
          >
            <Popup>
              <div className="p-1 space-y-1 text-xs">
                <div className="font-bold border-b pb-1 text-blue-700">{hosp.name}</div>
                <p><span className="text-slate-500">Available Beds:</span> {hosp.available_beds} / {hosp.total_beds}</p>
                <p><span className="text-slate-500">ICU Capacity:</span> {hosp.available_icu_beds} / {hosp.total_icu_beds}</p>
                <p><span className="text-slate-500">Trauma Unit:</span> {hosp.has_trauma_center ? 'Yes' : 'No'}</p>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
};
