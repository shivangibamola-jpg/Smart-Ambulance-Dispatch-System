import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { Hospital, GeocodeResultItem } from '../types';
import { AlertTriangle, MapPin, Send, ArrowLeft, Search, Globe, Navigation } from 'lucide-react';

export const NewEmergencyPage: React.FC = () => {
  const navigate = useNavigate();
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Global Geocoding Search State
  const [geoQuery, setGeoQuery] = useState('');
  const [geoResults, setGeoResults] = useState<GeocodeResultItem[]>([]);
  const [geoProviderUsed, setGeoProviderUsed] = useState<string | null>(null);
  const [isSearchingGeo, setIsSearchingGeo] = useState(false);

  const [formData, setFormData] = useState({
    patient_name: '',
    contact_number: '',
    emergency_type: 'Cardiac Arrest',
    severity: 'CRITICAL',
    patient_address: '',
    patient_latitude: 28.5600,
    patient_longitude: 77.3750,
    landmark: '',
    number_of_patients: 1,
    medical_notes: '',
    destination_hospital_id: ''
  });

  useEffect(() => {
    api.get('/hospitals/').then(res => setHospitals(res.data)).catch(console.error);
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const setPresetLocation = (_name: string, lat: number, lon: number, addr: string) => {
    setFormData(prev => ({
      ...prev,
      patient_latitude: lat,
      patient_longitude: lon,
      patient_address: addr
    }));
  };

  const handleGlobalSearch = async () => {
    if (!geoQuery.trim() || geoQuery.trim().length < 2) return;
    setIsSearchingGeo(true);
    try {
      const res = await api.get(`/routes/geocode?q=${encodeURIComponent(geoQuery.trim())}&limit=5`);
      setGeoResults(res.data.results || []);
      setGeoProviderUsed(res.data.provider_name || null);
    } catch (err) {
      console.error('Geocode search failed', err);
    } finally {
      setIsSearchingGeo(false);
    }
  };

  const handleSelectGeoResult = (item: GeocodeResultItem) => {
    setFormData(prev => ({
      ...prev,
      patient_latitude: parseFloat(item.latitude.toFixed(6)),
      patient_longitude: parseFloat(item.longitude.toFixed(6)),
      patient_address: item.address
    }));
    setGeoResults([]);
  };

  const handleReverseGeocode = async () => {
    try {
      const res = await api.get(
        `/routes/reverse-geocode?lat=${formData.patient_latitude}&lon=${formData.patient_longitude}`
      );
      if (res.data?.address) {
        setFormData(prev => ({ ...prev, patient_address: res.data.address }));
        setGeoProviderUsed(res.data.provider_name || null);
      }
    } catch (err) {
      console.error('Reverse geocode error', err);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    try {
      const payload: any = {
        ...formData,
        patient_latitude: parseFloat(formData.patient_latitude as any),
        patient_longitude: parseFloat(formData.patient_longitude as any),
        number_of_patients: parseInt(formData.number_of_patients as any, 10),
        destination_hospital_id: formData.destination_hospital_id ? parseInt(formData.destination_hospital_id, 10) : null
      };

      const res = await api.post('/emergencies/', payload);
      navigate('/');
    } catch (err: any) {
      setFormError(err.response?.data?.detail || 'Failed to submit emergency request');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/')}
          className="flex items-center text-xs font-semibold text-slate-600 hover:text-slate-900 transition"
        >
          <ArrowLeft className="w-4 h-4 mr-1" /> Back to Command Center
        </button>
        <span className="text-xs bg-rose-100 text-rose-800 font-bold px-2.5 py-1 rounded-full border border-rose-300">
          Emergency Call Intake
        </span>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        <div className="border-b border-slate-200 pb-4 mb-6">
          <h1 className="text-xl font-bold text-slate-900">Initiate Emergency Dispatch Request</h1>
          <p className="text-xs text-slate-500 mt-1">
            Capture caller distress information, triage severity, and trigger intelligent ambulance allocation.
          </p>
        </div>

        {formError && (
          <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: Patient & Call Details */}
          <div>
            <h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">1. Patient & Caller Details</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Patient Name (Optional)</label>
                <input
                  type="text"
                  name="patient_name"
                  value={formData.patient_name}
                  onChange={handleChange}
                  placeholder="e.g. Rajeshwar Prasad"
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contact Phone Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  name="contact_number"
                  value={formData.contact_number}
                  onChange={handleChange}
                  placeholder="+91-98765-43210"
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Number of Patients</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  name="number_of_patients"
                  value={formData.number_of_patients}
                  onChange={handleChange}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Clinical Triage & Severity */}
          <div>
            <h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">2. Clinical Triage & Emergency Severity</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Emergency Category <span className="text-rose-500">*</span>
                </label>
                <select
                  name="emergency_type"
                  value={formData.emergency_type}
                  onChange={handleChange}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-white focus:ring-1 focus:ring-blue-600 focus:outline-none"
                >
                  <option value="Cardiac Arrest">Cardiac Arrest (Requires ALS + Defibrillator)</option>
                  <option value="Road Traffic Accident">Road Traffic Accident / Severe Trauma</option>
                  <option value="Severe Respiratory Failure">Severe Respiratory Failure (Ventilator Required)</option>
                  <option value="Maternal / Obstetric Emergency">Maternal / Obstetric Emergency</option>
                  <option value="Stroke / Neurological Collapse">Stroke / Neurological Collapse</option>
                  <option value="Severe Burn Trauma">Severe Burn Trauma</option>
                  <option value="General Acute Medical Transfer">General Acute Medical Transfer</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Emergency Severity Level <span className="text-rose-500">*</span>
                </label>
                <select
                  name="severity"
                  value={formData.severity}
                  onChange={handleChange}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-white font-bold text-rose-700 focus:ring-1 focus:ring-blue-600 focus:outline-none"
                >
                  <option value="CRITICAL">Level 1 - CRITICAL (Immediate Life Threat)</option>
                  <option value="HIGH">Level 2 - HIGH (Urgent Resuscitation)</option>
                  <option value="MEDIUM">Level 3 - MEDIUM (Acute Condition)</option>
                  <option value="LOW">Level 4 - LOW (Stable Patient Transport)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 3: Geospatial & Rural Incident Location */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider">3. Rural Patient Location & Coordinates</h2>
              <div className="flex space-x-2 text-[11px]">
                <span className="text-slate-400">Quick Fill Hotspots:</span>
                <button
                  type="button"
                  onClick={() => setPresetLocation('Canal Sector', 28.5700, 77.3820, 'Village Canal Bridge Milestone 4')}
                  className="text-blue-600 hover:underline"
                >
                  Canal Bridge
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => setPresetLocation('Highway Junction', 28.6120, 77.3600, 'Rural Highway Mile 18, Bypass Outskirts')}
                  className="text-blue-600 hover:underline"
                >
                  Highway 18
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {/* Global Address / Village / City Search Bar */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 flex items-center space-x-1.5">
                    <Globe className="w-3.5 h-3.5 text-blue-600" />
                    <span>Global Location Search (Any Indian State, Village, Town, or International City)</span>
                  </label>
                  {geoProviderUsed && (
                    <span className="text-[10px] font-mono bg-blue-100 text-blue-800 px-2 py-0.5 rounded">
                      {geoProviderUsed}
                    </span>
                  )}
                </div>
                <div className="flex space-x-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={geoQuery}
                      onChange={(e) => setGeoQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleGlobalSearch();
                        }
                      }}
                      placeholder="Search e.g. 'Almora, Uttarakhand', 'Kochi, Kerala', 'London, UK'..."
                      className="w-full pl-8 pr-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-1 focus:ring-blue-600 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleGlobalSearch}
                    disabled={isSearchingGeo}
                    className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition disabled:opacity-50"
                  >
                    {isSearchingGeo ? 'Searching...' : 'Find Coordinates'}
                  </button>
                  <button
                    type="button"
                    onClick={handleReverseGeocode}
                    title="Resolve address from current lat/lon coordinates"
                    className="px-3 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg flex items-center space-x-1 transition"
                  >
                    <Navigation className="w-3.5 h-3.5 text-blue-600" />
                    <span>Lookup Coords</span>
                  </button>
                </div>

                {geoResults.length > 0 && (
                  <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-44 overflow-y-auto shadow-sm">
                    {geoResults.map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelectGeoResult(item)}
                        className="w-full text-left px-3 py-2 hover:bg-blue-50 transition flex items-center justify-between text-xs"
                      >
                        <div className="pr-3">
                          <p className="font-semibold text-slate-800 line-clamp-1">{item.address}</p>
                          <p className="text-[10px] text-slate-500">
                            {[item.city, item.state, item.country].filter(Boolean).join(', ')}
                          </p>
                        </div>
                        <span className="font-mono text-[10px] text-blue-700 flex-shrink-0">
                          {item.latitude.toFixed(4)}, {item.longitude.toFixed(4)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Patient Location / Street Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  name="patient_address"
                  value={formData.patient_address}
                  onChange={handleChange}
                  placeholder="e.g. Near Village Sub-Health Post, Gali No. 3"
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Landmark (Crucial for Rural Areas)</label>
                  <input
                    type="text"
                    name="landmark"
                    value={formData.landmark}
                    onChange={handleChange}
                    placeholder="Near Banyan Tree / Brick Kiln"
                    className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Latitude <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    name="patient_latitude"
                    value={formData.patient_latitude}
                    onChange={handleChange}
                    className="w-full text-xs p-2.5 border border-slate-300 rounded-lg font-mono focus:ring-1 focus:ring-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Longitude <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    name="patient_longitude"
                    value={formData.patient_longitude}
                    onChange={handleChange}
                    className="w-full text-xs p-2.5 border border-slate-300 rounded-lg font-mono focus:ring-1 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 4: Destination Hospital & Notes */}
          <div>
            <h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">4. Hospital Destination & Clinical Notes</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pre-selected Receiving Hospital (Optional)</label>
                <select
                  name="destination_hospital_id"
                  value={formData.destination_hospital_id}
                  onChange={handleChange}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-white focus:ring-1 focus:ring-blue-600 focus:outline-none"
                >
                  <option value="">-- Let Triage Engine Auto-Recommend --</option>
                  {hospitals.map(h => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.available_beds} beds, {h.available_icu_beds} ICU open)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Additional Symptoms / Medical Notes</label>
                <textarea
                  name="medical_notes"
                  rows={2}
                  value={formData.medical_notes}
                  onChange={handleChange}
                  placeholder="Patient unconscious, shallow breathing..."
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Submit Action */}
          <div className="pt-4 border-t border-slate-200 flex justify-end space-x-3">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center space-x-2 px-6 py-2.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-md transition disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{isSubmitting ? 'Logging Call...' : 'Create Call & Trigger Dispatch'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
