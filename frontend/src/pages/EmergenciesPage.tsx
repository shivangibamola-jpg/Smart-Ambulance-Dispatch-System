import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { EmergencyRequest, DispatchRecommendationResponse } from '../types';
import { DispatchModal } from '../components/DispatchModal';
import { ShareTrackingModal } from '../components/ShareTrackingModal';
import { AlertCircle, Clock, CheckCircle2, XCircle, Search, Filter, Share2 } from 'lucide-react';

export const EmergenciesPage: React.FC = () => {
  const [emergencies, setEmergencies] = useState<EmergencyRequest[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecommendation, setSelectedRecommendation] = useState<DispatchRecommendationResponse | null>(null);
  const [sharingEmergency, setSharingEmergency] = useState<EmergencyRequest | null>(null);

  const fetchEmergencies = async () => {
    try {
      const res = await api.get('/emergencies/');
      setEmergencies(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchEmergencies();
  }, []);

  const handleOpenDispatch = async (emg: EmergencyRequest) => {
    try {
      const res = await api.get(`/dispatch/recommend/${emg.id}`);
      setSelectedRecommendation(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCancelEmergency = async (id: number) => {
    if (!confirm('Are you sure you want to cancel this emergency call?')) return;
    try {
      await api.patch(`/emergencies/${id}/cancel`);
      fetchEmergencies();
    } catch (e) {
      console.error(e);
    }
  };

  const filtered = emergencies.filter(e => {
    const matchesStatus = statusFilter === 'ALL' || e.status === statusFilter;
    const matchesSearch = 
      e.emergency_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.patient_address.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.emergency_type.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (e.patient_name && e.patient_name.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Emergency Call Queue & Triage Log</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time emergency requests across rural distress corridors
          </p>
        </div>

        {/* Filters */}
        <div className="flex items-center space-x-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search code, address, type..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs py-2 px-3 border border-slate-300 rounded-lg bg-white font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-600"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending Standby</option>
            <option value="DISPATCHED">Dispatched</option>
            <option value="RESOLVED">Resolved</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Emergency Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Emergency Code</th>
                <th className="py-3 px-4">Severity / Category</th>
                <th className="py-3 px-4">Caller / Location</th>
                <th className="py-3 px-4">Assigned Unit</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No emergency requests match filter criteria
                  </td>
                </tr>
              ) : (
                filtered.map((emg) => (
                  <tr key={emg.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                      {emg.emergency_code}
                      <p className="text-[10px] text-slate-400 font-normal">
                        {new Date(emg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center space-x-2">
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                          emg.severity === 'CRITICAL' ? 'bg-rose-600 text-white' :
                          emg.severity === 'HIGH' ? 'bg-orange-500 text-white' :
                          emg.severity === 'MEDIUM' ? 'bg-amber-400 text-slate-900' : 'bg-blue-500 text-white'
                        }`}>
                          {emg.severity}
                        </span>
                        <span className="font-semibold text-slate-800">{emg.emergency_type}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">Patients: {emg.number_of_patients}</p>
                    </td>

                    <td className="py-3.5 px-4 max-w-xs">
                      <p className="font-medium text-slate-800 truncate">{emg.patient_address}</p>
                      <p className="text-[11px] text-slate-500">Contact: {emg.contact_number}</p>
                    </td>

                    <td className="py-3.5 px-4 font-medium">
                      {emg.assigned_ambulance_vehicle ? (
                        <span className="text-blue-700 font-bold bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                          {emg.assigned_ambulance_vehicle}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">Unassigned</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                        emg.status === 'PENDING' ? 'bg-rose-100 text-rose-700 border border-rose-300 animate-pulse' :
                        emg.status === 'DISPATCHED' ? 'bg-blue-100 text-blue-800' :
                        emg.status === 'RESOLVED' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {emg.status}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        onClick={() => setSharingEmergency(emg)}
                        title="Share live tracking link with caller via SMS / WhatsApp"
                        className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300 font-semibold px-2 py-1 rounded text-xs transition inline-flex items-center space-x-1"
                      >
                        <Share2 className="w-3 h-3" />
                        <span>Share Link</span>
                      </button>

                      {emg.status === 'PENDING' && (
                        <button
                          onClick={() => handleOpenDispatch(emg)}
                          className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-2.5 py-1 rounded text-xs transition inline-flex items-center"
                        >
                          Dispatch
                        </button>
                      )}
                      {emg.status !== 'RESOLVED' && emg.status !== 'CANCELLED' && (
                        <button
                          onClick={() => handleCancelEmergency(emg.id)}
                          className="text-rose-600 hover:text-rose-800 font-medium text-xs px-2 py-1 rounded hover:bg-rose-50 transition inline-flex items-center"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedRecommendation && (
        <DispatchModal
          recommendationData={selectedRecommendation}
          onClose={() => setSelectedRecommendation(null)}
          onAssignedSuccess={fetchEmergencies}
        />
      )}

      {sharingEmergency && (
        <ShareTrackingModal
          emergency={sharingEmergency}
          onClose={() => setSharingEmergency(null)}
        />
      )}
    </div>
  );
};
