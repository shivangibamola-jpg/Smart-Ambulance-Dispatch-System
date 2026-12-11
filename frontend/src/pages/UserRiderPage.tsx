import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { getWebSocketUrl } from '../services/ws';
import { useAuth } from '../context/AuthContext';
import { LiveMap } from '../maps/LiveMap';
import { ShareTrackingModal } from '../components/ShareTrackingModal';
import { GeocodeResultItem } from '../types';
import {
  MapPin,
  Search,
  Navigation,
  Phone,
  LogOut,
  Share2,
  Radio,
  Building2,
  Plus
} from 'lucide-react';

export const UserRiderPage: React.FC = () => {
  const { user, logout } = useAuth();
  const [view, setView] = useState<'book' | 'rides'>('book');
  const [pickupQuery, setPickupQuery] = useState('');
  const [geoResults, setGeoResults] = useState<GeocodeResultItem[]>([]);
  const [pickupLat, setPickupLat] = useState(28.5600);
  const [pickupLon, setPickupLon] = useState(77.3750);
  const [pickupAddress, setPickupAddress] = useState('Sector 128, Noida-Greater Noida Expressway, UP');
  const [emergencyType, setEmergencyType] = useState('Cardiac Arrest');
  const [severity, setSeverity] = useState<'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'>('HIGH');
  const [contactNumber, setContactNumber] = useState(user?.phone_number || '+91-98110-55501');

  const [nearbyAmbs, setNearbyAmbs] = useState<any[]>([]);
  const [nearbyHospitals, setNearbyHospitals] = useState<any[]>([]);
  const [myRides, setMyRides] = useState<any[]>([]);
  const [activeRide, setActiveRide] = useState<any | null>(null);
  const [activeRoute, setActiveRoute] = useState<[number, number][]>([]);
  const [routeEtaMins, setRouteEtaMins] = useState<number | null>(null);
  const [routeDistanceKm, setRouteDistanceKm] = useState<number | null>(null);
  const [booking, setBooking] = useState(false);
  const [shareRide, setShareRide] = useState<any | null>(null);

  const fetchNearby = async (lat: number, lon: number) => {
    try {
      const [ambRes, hospRes] = await Promise.all([
        api.get(`/rider/nearby-ambulances?lat=${lat}&lon=${lon}`),
        api.get('/hospitals/')
      ]);
      setNearbyAmbs(ambRes.data || []);
      setNearbyHospitals(hospRes.data || []);
    } catch {}
  };

  const fetchMyRides = async () => {
    try {
      const res = await api.get('/rider/my-rides');
      const rides = res.data || [];
      setMyRides(rides);
      const ongoing = rides.find((r: any) => r.status !== 'RESOLVED' && r.status !== 'CANCELLED');
      if (ongoing) {
        setActiveRide(ongoing);
        if (ongoing.ambulance?.id) {
          try {
            const routeRes = await api.get(`/ambulances/${ongoing.ambulance.id}/route`);
            setActiveRoute(routeRes.data.geometry || []);
            setRouteEtaMins(routeRes.data.duration_remaining_mins ?? null);
            setRouteDistanceKm(routeRes.data.distance_remaining_km ?? null);
          } catch {}
        }
      } else {
        setActiveRide(null);
      }
    } catch {}
  };

  useEffect(() => {
    fetchNearby(pickupLat, pickupLon);
    fetchMyRides();

    const ws = new WebSocket(getWebSocketUrl());
    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        if (
          msg.event === 'AMBULANCE_LOCATION_UPDATED' ||
          msg.event === 'AMBULANCE_GPS_TICK' ||
          msg.event === 'MISSION_STATUS_UPDATED' ||
          msg.event === 'EMERGENCY_STATUS_UPDATED' ||
          msg.event === 'GEOFENCE_TRIGGERED'
        ) {
          fetchMyRides();
        }
      } catch {}
    };
    return () => ws.close();
  }, []);

  const handleSearchPickup = async () => {
    if (!pickupQuery.trim()) return;
    try {
      const res = await api.get(`/routes/geocode?q=${encodeURIComponent(pickupQuery.trim())}&limit=5`);
      setGeoResults(res.data.results || []);
    } catch {}
  };

  const handleUseMyLocation = () => {
    if (!('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude, longitude } = pos.coords;
      setPickupLat(latitude);
      setPickupLon(longitude);
      fetchNearby(latitude, longitude);
      try {
        const rev = await api.get(`/routes/reverse-geocode?lat=${latitude}&lon=${longitude}`);
        if (rev.data?.address) setPickupAddress(rev.data.address);
      } catch {}
    });
  };

  const handleBookAmbulance = async (e: React.FormEvent) => {
    e.preventDefault();
    setBooking(true);
    try {
      const res = await api.post('/rider/request-ride', {
        patient_name: user?.full_name,
        contact_number: contactNumber,
        emergency_type: emergencyType,
        severity,
        patient_latitude: pickupLat,
        patient_longitude: pickupLon,
        patient_address: pickupAddress,
        number_of_patients: 1,
      });
      setActiveRide(res.data);
      fetchMyRides();
    } catch (err) {
      console.error(err);
    } finally {
      setBooking(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Compact Sub-Header Tabs */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Book Emergency Ambulance</h1>
          <p className="text-xs text-slate-500">One-tap dispatch with live ETA, nearby fleet, and hospital availability</p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => setView('book')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              view === 'book' ? 'bg-rose-600 text-white shadow-xs' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            Book Ambulance
          </button>
          <button
            onClick={() => setView('rides')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              view === 'rides' ? 'bg-rose-600 text-white shadow-xs' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            My Rides ({myRides.length})
          </button>
        </div>
      </div>

      {view === 'rides' ? (
        <main className="max-w-3xl w-full mx-auto p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900">My Emergency Bookings</h2>
          {myRides.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
              No ambulance bookings yet. Tap "Book Ambulance" to request one.
            </div>
          ) : (
            myRides.map((r) => (
              <div key={r.emergency_id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex items-center justify-between">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-mono text-xs font-bold text-blue-700">{r.emergency_code}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold">{r.status}</span>
                  </div>
                  <p className="text-xs text-slate-700 mt-1">{r.emergency_type} • {r.patient_address}</p>
                  {r.ambulance && (
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Unit: {r.ambulance.vehicle_number} ({r.ambulance.driver_name})
                    </p>
                  )}
                </div>
                {r.tracking_token && (
                  <button
                    onClick={() => setShareRide(r)}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold flex items-center space-x-1"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share</span>
                  </button>
                )}
              </div>
            ))
          )}
        </main>
      ) : (
        <main className="flex-1 max-w-5xl w-full mx-auto p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-5 gap-4">
          {/* Map Panel */}
          <div className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl p-2 shadow-xs overflow-hidden min-h-[380px]">
            <LiveMap
              ambulances={
                activeRide?.ambulance
                  ? [{
                      id: activeRide.ambulance.id,
                      vehicle_number: activeRide.ambulance.vehicle_number,
                      model: activeRide.ambulance.model,
                      ambulance_type: activeRide.ambulance.type,
                      status: 'DISPATCHED',
                      current_latitude: activeRide.ambulance.current_latitude,
                      current_longitude: activeRide.ambulance.current_longitude,
                      has_ventilator: true,
                      has_defibrillator: true,
                      has_oxygen: true,
                      has_cardiac_monitor: true,
                      fuel_level: 100,
                      is_simulated: true,
                      current_speed_kmh: activeRide.ambulance.current_speed_kmh,
                      current_heading_deg: activeRide.ambulance.current_heading_deg,
                    }]
                  : nearbyAmbs.map((a) => ({
                      ...a,
                      status: 'AVAILABLE',
                      fuel_level: 100,
                      is_simulated: true,
                      has_cardiac_monitor: true,
                    }))
              }
              emergencies={[{
                id: activeRide?.emergency_id || 0,
                emergency_code: activeRide?.emergency_code || 'PICKUP',
                contact_number: contactNumber,
                emergency_type: emergencyType,
                severity,
                status: activeRide?.status || 'PENDING',
                patient_latitude: pickupLat,
                patient_longitude: pickupLon,
                patient_address: pickupAddress,
                number_of_patients: 1,
                created_at: new Date().toISOString(),
              }]}
              hospitals={activeRide?.hospital ? [{
                id: 1,
                ...activeRide.hospital,
                contact_number: '+91-108',
                total_beds: 100,
                available_beds: 20,
                total_icu_beds: 20,
                available_icu_beds: 5,
                has_emergency_dept: true,
                has_trauma_center: true,
                has_cardiac_care: true,
                has_burn_unit: false,
                is_simulated: true,
              }] : []}
              activeRouteGeometry={activeRide ? activeRoute : []}
              center={[pickupLat, pickupLon]}
              zoom={13}
              height="440px"
              followAmbulanceId={activeRide?.ambulance?.id || null}
            />
          </div>

          {/* Right Uber-Style Booking OR Live Ride Card */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
            {activeRide ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 flex items-center space-x-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                    <span>{activeRide.status.replace(/_/g, ' ')}</span>
                  </span>
                  <span className="font-mono text-xs text-slate-500">{activeRide.emergency_code}</span>
                </div>

                {activeRide.ambulance ? (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-black text-slate-900">{activeRide.ambulance.vehicle_number}</h3>
                      <span className="text-[10px] bg-blue-600 text-white px-2 py-0.5 rounded font-bold">{activeRide.ambulance.type}</span>
                    </div>
                    <p className="text-xs text-slate-500">{activeRide.ambulance.model}</p>
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-2.5 flex items-center justify-between text-xs">
                      <span className="font-semibold text-blue-900">Estimated Arrival Time</span>
                      <span className="font-black text-blue-700">
                        {routeEtaMins !== null ? `${routeEtaMins} mins` : 'Calculating...'}
                        {routeDistanceKm !== null ? ` (${routeDistanceKm} km)` : ''}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
                      <span className="text-slate-600">Captain: <strong className="text-slate-900">{activeRide.ambulance.driver_name}</strong></span>
                      <a href={`tel:${activeRide.ambulance.driver_phone}`} className="text-emerald-700 font-bold flex items-center space-x-1">
                        <Phone className="w-3.5 h-3.5" />
                        <span>Call</span>
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800">
                    Searching for nearest available ambulance...
                  </div>
                )}

                {activeRide.hospital && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs flex items-start space-x-2">
                    <Building2 className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-slate-500 text-[10px] uppercase font-bold">Destination Hospital</p>
                      <p className="font-bold text-slate-900">{activeRide.hospital.name}</p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button
                    onClick={() => setShareRide(activeRide)}
                    className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share Live Link</span>
                  </button>
                  <a
                    href="tel:108"
                    className="py-2.5 px-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Call 108</span>
                  </a>
                </div>

                <button
                  onClick={() => setActiveRide(null)}
                  className="w-full py-2 text-xs text-slate-500 hover:text-slate-800 flex items-center justify-center space-x-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Book Another Ambulance</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleBookAmbulance} className="space-y-4">
                <div>
                  <h2 className="text-base font-black text-slate-900">Request Emergency Ambulance</h2>
                  <p className="text-[11px] text-slate-500">
                    {nearbyAmbs.length} ambulances nearby • Nearest in {nearbyAmbs[0]?.eta_mins || 4} mins
                  </p>
                </div>

                {/* Pickup Location Search */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-700">Pickup Location</label>
                    <button
                      type="button"
                      onClick={handleUseMyLocation}
                      className="text-[11px] text-blue-600 hover:underline flex items-center space-x-1 font-semibold"
                    >
                      <Navigation className="w-3 h-3" />
                      <span>Use My GPS</span>
                    </button>
                  </div>
                  <div className="flex space-x-1.5">
                    <input
                      type="text"
                      value={pickupQuery}
                      onChange={(e) => setPickupQuery(e.target.value)}
                      placeholder="Search village, city, landmark..."
                      className="flex-1 text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-300 text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={handleSearchPickup}
                      className="px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold"
                    >
                      <Search className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {geoResults.length > 0 && (
                    <div className="bg-white border border-slate-200 rounded-lg max-h-32 overflow-y-auto divide-y divide-slate-100 shadow-sm">
                      {geoResults.map((g, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setPickupLat(g.latitude);
                            setPickupLon(g.longitude);
                            setPickupAddress(g.address);
                            setGeoResults([]);
                            fetchNearby(g.latitude, g.longitude);
                          }}
                          className="w-full text-left p-2 text-[11px] hover:bg-blue-50 text-slate-800 truncate"
                        >
                          {g.address}
                        </button>
                      ))}
                    </div>
                  )}
                  <p className="text-[11px] text-emerald-700 font-medium truncate flex items-center space-x-1">
                    <MapPin className="w-3 h-3 flex-shrink-0" />
                    <span>{pickupAddress}</span>
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">Emergency</label>
                    <select
                      value={emergencyType}
                      onChange={(e) => setEmergencyType(e.target.value)}
                      className="w-full text-xs p-2 rounded-lg bg-slate-50 border border-slate-300 text-slate-900"
                    >
                      <option value="Cardiac Arrest">Cardiac</option>
                      <option value="Road Traffic Accident">Accident / Trauma</option>
                      <option value="Severe Respiratory Failure">Respiratory</option>
                      <option value="Maternal / Obstetric Emergency">Maternal</option>
                      <option value="General Acute Medical Transfer">General</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">Urgency</label>
                    <select
                      value={severity}
                      onChange={(e) => setSeverity(e.target.value as any)}
                      className="w-full text-xs p-2 rounded-lg bg-slate-50 border border-slate-300 text-rose-600 font-bold"
                    >
                      <option value="CRITICAL">Critical (ALS)</option>
                      <option value="HIGH">High</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="LOW">Low</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">Contact Number</label>
                  <input
                    type="text"
                    required
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-300 text-slate-900"
                  />
                </div>

                <button
                  type="submit"
                  disabled={booking}
                  className="w-full py-3.5 bg-rose-600 hover:bg-rose-700 text-white font-black rounded-xl text-sm shadow-md transition disabled:opacity-50"
                >
                  {booking ? 'Dispatching Nearest Ambulance...' : 'Book Ambulance Now'}
                </button>
              </form>
            )}
          </div>

          {/* Nearby Available Fleet & Nearby Hospitals Summary */}
          <div className="lg:col-span-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Available Ambulance Fleet */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Nearby Available Fleet ({nearbyAmbs.length})
                </h3>
                <span className="text-[10px] text-emerald-700 font-semibold">Live ETA</span>
              </div>
              <div className="divide-y divide-slate-100 max-h-44 overflow-y-auto">
                {nearbyAmbs.map((amb) => (
                  <div key={amb.id} className="py-2 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{amb.vehicle_number} <span className="text-[10px] font-semibold text-blue-600">({amb.ambulance_type})</span></p>
                      <p className="text-[11px] text-slate-500">{amb.model}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-black text-emerald-700">{amb.eta_mins} mins</p>
                      <p className="text-[10px] text-slate-400">{amb.distance_km} km</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Nearby Hospitals */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Nearby Hospitals ({nearbyHospitals.length})
                </h3>
                <span className="text-[10px] text-blue-600 font-semibold">24/7 Emergency</span>
              </div>
              <div className="divide-y divide-slate-100 max-h-44 overflow-y-auto">
                {nearbyHospitals.map((hosp) => (
                  <div key={hosp.id} className="py-2 flex items-center justify-between text-xs">
                    <div className="pr-2">
                      <p className="font-bold text-slate-900 line-clamp-1">{hosp.name}</p>
                      <p className="text-[11px] text-slate-500 line-clamp-1">{hosp.address}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="font-bold text-slate-800">{hosp.available_beds} Beds</p>
                      <p className="text-[10px] text-rose-600 font-semibold">{hosp.available_icu_beds} ICU</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </main>
      )}

      {shareRide && (
        <ShareTrackingModal
          emergency={{
            id: shareRide.emergency_id,
            emergency_code: shareRide.emergency_code,
            contact_number: contactNumber,
            emergency_type: shareRide.emergency_type,
            severity: shareRide.severity,
            status: shareRide.status,
            patient_latitude: shareRide.patient_latitude,
            patient_longitude: shareRide.patient_longitude,
            patient_address: shareRide.patient_address,
            number_of_patients: 1,
            tracking_token: shareRide.tracking_token,
            tracking_url: shareRide.tracking_url,
            created_at: shareRide.created_at || new Date().toISOString(),
          }}
          onClose={() => setShareRide(null)}
        />
      )}
    </div>
  );
};
