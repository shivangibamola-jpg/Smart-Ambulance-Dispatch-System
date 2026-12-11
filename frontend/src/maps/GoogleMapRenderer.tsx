import React, { useEffect, useRef, useState } from 'react';
import { Ambulance, EmergencyRequest, Hospital, AlternativeRouteItem } from '../types';

interface GoogleMapRendererProps {
  apiKey: string;
  ambulances: Ambulance[];
  emergencies: EmergencyRequest[];
  hospitals: Hospital[];
  activeRouteGeometry: [number, number][];
  alternativeRoutes?: AlternativeRouteItem[];
  center: [number, number];
  zoom: number;
  height: string;
  mapType: 'roadmap' | 'satellite' | 'dark';
  showTraffic?: boolean;
  onSelectAmbulance?: (amb: Ambulance) => void;
  onSelectEmergency?: (emg: EmergencyRequest) => void;
  onFallbackTriggered: (reason: string) => void;
}

declare global {
  interface Window {
    google?: any;
    gm_authFailure?: () => void;
  }
}

export const GoogleMapRenderer: React.FC<GoogleMapRendererProps> = ({
  apiKey,
  ambulances,
  emergencies,
  hospitals,
  activeRouteGeometry,
  alternativeRoutes = [],
  center,
  zoom,
  height,
  mapType,
  showTraffic = true,
  onSelectAmbulance,
  onSelectEmergency,
  onFallbackTriggered,
}) => {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const gMapInstance = useRef<any>(null);
  const overlaysRef = useRef<any[]>([]);
  const trafficLayerRef = useRef<any>(null);
  const [scriptLoaded, setScriptLoaded] = useState(!!window.google?.maps);

  useEffect(() => {
    window.gm_authFailure = () => {
      onFallbackTriggered('Google Maps JavaScript API authentication failed. Falling back to OpenStreetMap.');
    };

    if (window.google?.maps) {
      setScriptLoaded(true);
      return;
    }

    const existingScript = document.getElementById('reads-google-maps-js');
    if (existingScript) {
      existingScript.addEventListener('load', () => setScriptLoaded(true));
      return;
    }

    const script = document.createElement('script');
    script.id = 'reads-google-maps-js';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.maps) {
        setScriptLoaded(true);
      } else {
        onFallbackTriggered('Google Maps JS failed to initialize.');
      }
    };
    script.onerror = () => {
      onFallbackTriggered('Could not load Google Maps JS script.');
    };
    document.head.appendChild(script);
  }, [apiKey]);

  // Initialize Google Map instance
  useEffect(() => {
    if (!scriptLoaded || !mapRef.current || !window.google?.maps) return;
    if (!gMapInstance.current) {
      gMapInstance.current = new window.google.maps.Map(mapRef.current, {
        center: { lat: center[0], lng: center[1] },
        zoom,
        mapTypeId: mapType === 'satellite' ? 'hybrid' : 'roadmap',
        streetViewControl: false,
        fullscreenControl: true,
      });
    }
  }, [scriptLoaded]);

  // Update center, zoom, mapType, traffic layer
  useEffect(() => {
    if (!gMapInstance.current || !window.google?.maps) return;
    gMapInstance.current.setCenter({ lat: center[0], lng: center[1] });
    gMapInstance.current.setZoom(zoom);
    gMapInstance.current.setMapTypeId(mapType === 'satellite' ? 'hybrid' : 'roadmap');

    if (showTraffic) {
      if (!trafficLayerRef.current) {
        trafficLayerRef.current = new window.google.maps.TrafficLayer();
      }
      trafficLayerRef.current.setMap(gMapInstance.current);
    } else if (trafficLayerRef.current) {
      trafficLayerRef.current.setMap(null);
    }
  }, [center, zoom, mapType, showTraffic, scriptLoaded]);

  // Update markers and routes
  useEffect(() => {
    if (!gMapInstance.current || !window.google?.maps) return;

    // Clear old overlays
    overlaysRef.current.forEach((ov) => ov.setMap(null));
    overlaysRef.current = [];

    const google = window.google;

    // Alternative Routes
    alternativeRoutes.forEach((alt) => {
      if (alt.geometry && alt.geometry.length > 1) {
        const poly = new google.maps.Polyline({
          path: alt.geometry.map(([lat, lng]) => ({ lat, lng })),
          geodesic: true,
          strokeColor: '#64748b',
          strokeOpacity: 0.65,
          strokeWeight: 4,
          map: gMapInstance.current,
        });
        overlaysRef.current.push(poly);
      }
    });

    // Primary Route
    if (activeRouteGeometry && activeRouteGeometry.length > 1) {
      const poly = new google.maps.Polyline({
        path: activeRouteGeometry.map(([lat, lng]) => ({ lat, lng })),
        geodesic: true,
        strokeColor: '#2563eb',
        strokeOpacity: 0.95,
        strokeWeight: 6,
        map: gMapInstance.current,
      });
      overlaysRef.current.push(poly);
    }

    // Ambulances
    ambulances.forEach((amb) => {
      const color =
        amb.status === 'AVAILABLE'
          ? '#10b981'
          : amb.status === 'DISPATCHED' || amb.status === 'BUSY'
          ? '#ef4444'
          : '#64748b';
      const marker = new google.maps.Marker({
        position: { lat: amb.current_latitude, lng: amb.current_longitude },
        map: gMapInstance.current,
        title: `${amb.vehicle_number} (${amb.status})`,
        icon: {
          path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
          scale: 6,
          fillColor: color,
          fillOpacity: 1,
          strokeWeight: 2,
          strokeColor: '#ffffff',
          rotation: amb.current_heading_deg || 0,
        },
      });
      marker.addListener('click', () => onSelectAmbulance && onSelectAmbulance(amb));
      overlaysRef.current.push(marker);
    });

    // Emergencies
    emergencies.forEach((emg) => {
      const marker = new google.maps.Marker({
        position: { lat: emg.patient_latitude, lng: emg.patient_longitude },
        map: gMapInstance.current,
        title: `${emg.emergency_code} (${emg.severity})`,
        label: { text: '!', color: 'white', fontWeight: 'bold' },
      });
      marker.addListener('click', () => onSelectEmergency && onSelectEmergency(emg));
      overlaysRef.current.push(marker);
    });

    // Hospitals
    hospitals.forEach((hosp) => {
      const marker = new google.maps.Marker({
        position: { lat: hosp.latitude, lng: hosp.longitude },
        map: gMapInstance.current,
        title: hosp.name,
        label: { text: 'H', color: 'white', fontWeight: 'bold' },
      });
      overlaysRef.current.push(marker);
    });
  }, [ambulances, emergencies, hospitals, activeRouteGeometry, alternativeRoutes, scriptLoaded]);

  return (
    <div style={{ height, width: '100%' }} className="relative">
      <div ref={mapRef} style={{ height: '100%', width: '100%' }} />
      {!scriptLoaded && (
        <div className="absolute inset-0 bg-slate-100 flex items-center justify-center text-xs text-slate-600">
          Loading Google Maps Platform...
        </div>
      )}
    </div>
  );
};
