import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { Hospital } from '../types';
import { Building2, HeartPulse, Bed, ShieldCheck, Phone, MapPin } from 'lucide-react';

export const HospitalsPage: React.FC = () => {
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [editingHospital, setEditingHospital] = useState<Hospital | null>(null);

  const fetchHospitals = async () => {
    try {
      const res = await api.get('/hospitals/');
      setHospitals(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchHospitals();
  }, []);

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
      <div>
        <h1 className="text-xl font-bold text-slate-900">Hospital Network & Real-time Triage Capacity</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Emergency bed availability, ICU surge capacity, and specialized care units across rural referral corridors
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {hospitals.map((hosp) => (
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
