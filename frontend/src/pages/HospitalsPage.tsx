import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { Hospital } from '../types';
import { Building2, HeartPulse, Bed, ShieldCheck, Phone, MapPin, PhoneCall, Radio } from 'lucide-react';

const AREA_HOSPITALS: Record<string, Hospital[]> = {
  Noida: [
    {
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
    {
      id: 102,
      name: 'Fortis Hospital Noida',
      address: 'B-22, Sector 62, Noida, UP 201301',
      contact_number: '+91-120-4300222',
      latitude: 28.6184,
      longitude: 77.3726,
      total_beds: 280,
      available_beds: 31,
      total_icu_beds: 54,
      available_icu_beds: 7,
      has_emergency_dept: true,
      has_trauma_center: true,
      has_cardiac_care: true,
      has_burn_unit: false,
      is_simulated: false,
    },
    {
      id: 103,
      name: 'Jaypee Hospital',
      address: 'Sector 128, Noida-Greater Noida Expy, UP 201304',
      contact_number: '+91-120-4122222',
      latitude: 28.5152,
      longitude: 77.3712,
      total_beds: 500,
      available_beds: 68,
      total_icu_beds: 80,
      available_icu_beds: 14,
      has_emergency_dept: true,
      has_trauma_center: true,
      has_cardiac_care: true,
      has_burn_unit: false,
      is_simulated: false,
    },
    {
      id: 104,
      name: 'Max Multi Speciality Centre Noida',
      address: 'A-364, Sector 19, Noida, UP 201301',
      contact_number: '+91-120-6629999',
      latitude: 28.5795,
      longitude: 77.3210,
      total_beds: 180,
      available_beds: 24,
      total_icu_beds: 30,
      available_icu_beds: 6,
      has_emergency_dept: true,
      has_trauma_center: true,
      has_cardiac_care: true,
      has_burn_unit: false,
      is_simulated: false,
    },
    {
      id: 105,
      name: 'Yatharth Super Speciality Hospital',
      address: 'Plot HO-01, Sector 110, Noida, UP 201304',
      contact_number: '+91-120-2460000',
      latitude: 28.5326,
      longitude: 77.3886,
      total_beds: 300,
      available_beds: 39,
      total_icu_beds: 45,
      available_icu_beds: 11,
      has_emergency_dept: true,
      has_trauma_center: true,
      has_cardiac_care: true,
      has_burn_unit: false,
      is_simulated: false,
    },
    {
      id: 106,
      name: 'Felix Hospital Noida',
      address: 'NH-01, Sector 137, Noida, UP 201305',
      contact_number: '+91-120-4629200',
      latitude: 28.5089,
      longitude: 77.4106,
      total_beds: 200,
      available_beds: 27,
      total_icu_beds: 32,
      available_icu_beds: 8,
      has_emergency_dept: true,
      has_trauma_center: true,
      has_cardiac_care: true,
      has_burn_unit: false,
      is_simulated: false,
    },
  ],
  Delhi: [
    {
      id: 201,
      name: 'AIIMS Trauma Centre',
      address: 'Ansari Nagar East, New Delhi 110029',
      contact_number: '+91-11-26588500',
      latitude: 28.5672,
      longitude: 77.2100,
      total_beds: 650,
      available_beds: 54,
      total_icu_beds: 110,
      available_icu_beds: 12,
      has_emergency_dept: true,
      has_trauma_center: true,
      has_cardiac_care: true,
      has_burn_unit: false,
      is_simulated: false,
    },
    {
      id: 202,
      name: 'Safdarjung Hospital',
      address: 'Ring Rd, Ansari Nagar West, New Delhi 110029',
      contact_number: '+91-11-26707444',
      latitude: 28.5681,
      longitude: 77.2063,
      total_beds: 550,
      available_beds: 48,
      total_icu_beds: 85,
      available_icu_beds: 10,
      has_emergency_dept: true,
      has_trauma_center: true,
      has_cardiac_care: true,
      has_burn_unit: false,
      is_simulated: false,
    },
    {
      id: 203,
      name: 'Sir Ganga Ram Hospital',
      address: 'Rajinder Nagar, New Delhi 110060',
      contact_number: '+91-11-25750000',
      latitude: 28.6386,
      longitude: 77.1895,
      total_beds: 675,
      available_beds: 52,
      total_icu_beds: 95,
      available_icu_beds: 14,
      has_emergency_dept: true,
      has_trauma_center: true,
      has_cardiac_care: true,
      has_burn_unit: false,
      is_simulated: false,
    },
    {
      id: 204,
      name: 'Max Super Speciality Hospital Saket',
      address: '1, 2, Press Enclave Marg, Saket, New Delhi 110017',
      contact_number: '+91-11-26515050',
      latitude: 28.5276,
      longitude: 77.2116,
      total_beds: 500,
      available_beds: 41,
      total_icu_beds: 90,
      available_icu_beds: 11,
      has_emergency_dept: true,
      has_trauma_center: true,
      has_cardiac_care: true,
      has_burn_unit: false,
      is_simulated: false,
    },
    {
      id: 205,
      name: 'Indraprastha Apollo Hospital',
      address: 'Sarita Vihar, Delhi Mathura Rd, New Delhi 110076',
      contact_number: '+91-11-71791090',
      latitude: 28.5413,
      longitude: 77.2836,
      total_beds: 710,
      available_beds: 64,
      total_icu_beds: 130,
      available_icu_beds: 18,
      has_emergency_dept: true,
      has_trauma_center: true,
      has_cardiac_care: true,
      has_burn_unit: false,
      is_simulated: false,
    },
    {
      id: 206,
      name: 'Fortis Escorts Heart Institute',
      address: 'Okhla Rd, New Friends Colony, New Delhi 110025',
      contact_number: '+91-11-47135000',
      latitude: 28.5604,
      longitude: 77.2740,
      total_beds: 310,
      available_beds: 29,
      total_icu_beds: 75,
      available_icu_beds: 9,
      has_emergency_dept: true,
      has_trauma_center: true,
      has_cardiac_care: true,
      has_burn_unit: false,
      is_simulated: false,
    },
  ],
  Gurugram: [
    {
      id: 301,
      name: 'Medanta - The Medicity',
      address: 'CH Baktawar Singh Rd, Sector 38, Gurugram 122001',
      contact_number: '+91-124-4141414',
      latitude: 28.4396,
      longitude: 77.0407,
      total_beds: 600,
      available_beds: 72,
      total_icu_beds: 120,
      available_icu_beds: 19,
      has_emergency_dept: true,
      has_trauma_center: true,
      has_cardiac_care: true,
      has_burn_unit: false,
      is_simulated: false,
    },
  ],
};

export const HospitalsPage: React.FC = () => {
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [editingHospital, setEditingHospital] = useState<Hospital | null>(null);
  const [selectedArea, setSelectedArea] = useState<string>('Noida');
  const [connectedHospital, setConnectedHospital] = useState<Hospital | null>(null);

  const fetchHospitals = async () => {
    try {
      const res = await api.get('/hospitals/');
      if (Array.isArray(res.data) && res.data.length > 0) {
        setHospitals(res.data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchHospitals();
  }, []);

  const displayedHospitals =
    selectedArea === 'All Areas'
      ? [...(AREA_HOSPITALS.Noida || []), ...(AREA_HOSPITALS.Delhi || []), ...(AREA_HOSPITALS.Gurugram || []), ...hospitals]
      : AREA_HOSPITALS[selectedArea] || hospitals;

  const handleSaveCapacity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHospital) return;
    try {
      await api.patch(
        `/hospitals/${editingHospital.id}/capacity?available_beds=${editingHospital.available_beds}&available_icu_beds=${editingHospital.available_icu_beds}`
      );
      setEditingHospital(null);
      fetchHospitals();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Hospital Network & Real-time Triage Capacity</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Emergency bed availability, ICU surge capacity, and direct Driver-to-Hospital triage line
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <label className="text-xs font-semibold text-slate-600">Area:</label>
          <select
            value={selectedArea}
            onChange={(e) => setSelectedArea(e.target.value)}
            className="text-xs bg-white border border-slate-300 rounded-lg px-3 py-1.5 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emergency-teal"
          >
            <option value="Noida">Noida</option>
            <option value="Delhi">Delhi</option>
            <option value="Gurugram">Gurugram</option>
            <option value="All Areas">All Areas</option>
          </select>
        </div>
      </div>

      {connectedHospital && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center space-x-3">
            <span className="w-3 h-3 rounded-full bg-emerald-500 animate-ping" />
            <div>
              <p className="text-sm font-bold text-emerald-900">
                Driver-Hospital Triage Line Connected: {connectedHospital.name}
              </p>
              <p className="text-xs text-emerald-700">
                Direct Hotline: {connectedHospital.contact_number} • ER &amp; Trauma Bay Notified
              </p>
            </div>
          </div>
          <button
            onClick={() => setConnectedHospital(null)}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 transition"
          >
            Disconnect Line
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {displayedHospitals.map((hosp) => (
          <div key={hosp.id} className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-bold text-base text-slate-900">{hosp.name}</h3>
                  <div className="flex items-center text-xs text-slate-500 mt-1">
                    <MapPin className="w-3.5 h-3.5 mr-1 text-slate-400" />
                    <span>{hosp.address}</span>
                  </div>
                  <div className="flex items-center text-xs text-slate-500 mt-0.5">
                    <Phone className="w-3.5 h-3.5 mr-1 text-slate-400" />
                    <span>{hosp.contact_number}</span>
                  </div>
                </div>

                <span className="text-[10px] font-bold bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full border border-blue-200">
                  {hosp.is_simulated ? 'Simulated Telemetry' : 'Verified'}
                </span>
              </div>

              {/* Bed and ICU Capacity Indicator */}
              <div className="mt-4 grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-100">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Available Beds</span>
                  <div className="flex items-baseline space-x-1 mt-0.5">
                    <span className="text-xl font-black text-slate-800">{hosp.available_beds}</span>
                    <span className="text-xs text-slate-400">/ {hosp.total_beds}</span>
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Available ICU Beds</span>
                  <div className="flex items-baseline space-x-1 mt-0.5">
                    <span className="text-xl font-black text-rose-600">{hosp.available_icu_beds}</span>
                    <span className="text-xs text-slate-400">/ {hosp.total_icu_beds}</span>
                  </div>
                </div>
              </div>

              {/* Special Facilities */}
              <div className="mt-4">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Clinical Capabilities</p>
                <div className="flex flex-wrap gap-1.5">
                  {hosp.has_emergency_dept && (
                    <span className="text-[11px] bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded font-medium">
                      ✓ 24/7 Emergency Dept
                    </span>
                  )}
                  {hosp.has_trauma_center && (
                    <span className="text-[11px] bg-blue-50 text-blue-800 border border-blue-200 px-2 py-0.5 rounded font-medium">
                      ✓ Level 1 Trauma Center
                    </span>
                  )}
                  {hosp.has_cardiac_care && (
                    <span className="text-[11px] bg-rose-50 text-rose-800 border border-rose-200 px-2 py-0.5 rounded font-medium">
                      ✓ Cath Lab / Cardiac Care
                    </span>
                  )}
                  {hosp.has_burn_unit && (
                    <span className="text-[11px] bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded font-medium">
                      ✓ Burn ICU
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  onClick={() => setConnectedHospital(hosp)}
                  className={`flex items-center space-x-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition ${
                    connectedHospital?.id === hosp.id
                      ? 'bg-emerald-600 text-white'
                      : 'bg-navy-900 text-white hover:bg-navy-800'
                  }`}
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>{connectedHospital?.id === hosp.id ? 'Hospital Line Connected' : 'Connect Hospital Line'}</span>
                </button>
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setEditingHospital(hosp)}
                className="text-xs font-bold text-blue-600 hover:text-blue-800 px-3 py-1.5 rounded-lg hover:bg-blue-50 transition"
              >
                Update Bed Availability
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Modal for editing capacity */}
      {editingHospital && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200">
            <h2 className="text-base font-bold text-slate-900 mb-1">Update Capacity: {editingHospital.name}</h2>
            <p className="text-xs text-slate-500 mb-4">Live triage updates adjust the intelligent hospital recommendation score.</p>

            <form onSubmit={handleSaveCapacity} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Available General Beds</label>
                <input
                  type="number"
                  min="0"
                  max={editingHospital.total_beds}
                  value={editingHospital.available_beds}
                  onChange={(e) => setEditingHospital({ ...editingHospital, available_beds: parseInt(e.target.value, 10) || 0 })}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Available ICU Beds</label>
                <input
                  type="number"
                  min="0"
                  max={editingHospital.total_icu_beds}
                  value={editingHospital.available_icu_beds}
                  onChange={(e) => setEditingHospital({ ...editingHospital, available_icu_beds: parseInt(e.target.value, 10) || 0 })}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setEditingHospital(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
