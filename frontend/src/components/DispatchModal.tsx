import React, { useState } from 'react';
import { DispatchRecommendationResponse, DispatchRecommendation } from '../types';
import api from '../services/api';
import { CheckCircle2, AlertTriangle, ShieldCheck, Clock, Navigation, X } from 'lucide-react';

interface Props {
  recommendationData: DispatchRecommendationResponse;
  onClose: () => void;
  onAssignedSuccess: () => void;
}

export const DispatchModal: React.FC<Props> = ({
  recommendationData,
  onClose,
  onAssignedSuccess,
}) => {
  const [selectedAmbulanceId, setSelectedAmbulanceId] = useState<number | null>(
    recommendationData.selected_recommendation?.ambulance_id || null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAssign = async () => {
    if (!selectedAmbulanceId) return;
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await api.post('/dispatch/assign', {
        emergency_id: recommendationData.emergency_id,
        ambulance_id: selectedAmbulanceId,
      });
      onAssignedSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Failed to dispatch ambulance.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between">
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs px-2 py-0.5 rounded bg-emergency-red font-bold uppercase tracking-wider">
                {recommendationData.severity}
              </span>
              <h2 className="text-lg font-bold">Intelligent Ambulance Allocation</h2>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              Target Emergency: <span className="font-mono text-emergency-teal font-semibold">{recommendationData.emergency_code}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-navy-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-4">
          {/* Explanation Banner */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 flex items-start space-x-3">
            <ShieldCheck className="w-5 h-5 text-emergency-teal flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-slate-900">Allocation Engine Assessment</p>
              <p className="mt-0.5 leading-relaxed">{recommendationData.explanation}</p>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Candidates List */}
          <div>
            <h3 className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
              Ranked Candidate Fleet (Based on OSRM ETA, Tier & Medical Load)
            </h3>

            {recommendationData.recommendations.length === 0 ? (
              <div className="p-4 text-center border-2 border-dashed border-slate-200 rounded-lg text-slate-500 text-xs">
                No available ambulances found in the region. Place on dispatch standby.
              </div>
            ) : (
              <div className="space-y-2.5">
                {recommendationData.recommendations.map((cand, idx) => {
                  const isSelected = selectedAmbulanceId === cand.ambulance_id;
                  const isTopRank = idx === 0;

                  return (
                    <div
                      key={cand.ambulance_id}
                      onClick={() => setSelectedAmbulanceId(cand.ambulance_id)}
                      className={`p-4 rounded-lg border cursor-pointer transition relative ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/60 ring-1 ring-blue-600'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      {isTopRank && (
                        <span className="absolute top-3 right-3 text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-300">
                          Top Recommendation
                        </span>
                      )}

                      <div className="flex items-start justify-between">
                        <div className="flex items-center space-x-3">
                          <input
                            type="radio"
                            name="selectedAmbulance"
                            checked={isSelected}
                            onChange={() => setSelectedAmbulanceId(cand.ambulance_id)}
                            className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                          />
                          <div>
                            <div className="flex items-center space-x-2">
                              <span className="font-bold text-slate-900 text-sm">{cand.vehicle_number}</span>
                              <span className="text-[11px] bg-slate-200 text-slate-800 px-1.5 py-0.5 rounded font-mono font-medium">
                                {cand.ambulance_type}
                              </span>
                            </div>
                            <div className="flex items-center space-x-4 mt-1 text-xs text-slate-500 font-medium">
                              <span className="flex items-center">
                                <Clock className="w-3.5 h-3.5 mr-1 text-slate-400" />
                                {cand.estimated_travel_time_mins} mins ETA
                              </span>
                              <span className="flex items-center">
                                <Navigation className="w-3.5 h-3.5 mr-1 text-slate-400" />
                                {cand.distance_km} km distance
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="text-base font-black text-blue-700">{cand.total_score}</span>
                          <span className="text-xs text-slate-400">/100</span>
                          <p className="text-[10px] text-slate-500">Composite Score</p>
                        </div>
                      </div>

                      {/* Suitability Reasons */}
                      <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap gap-1.5">
                        {cand.suitability_reasons.map((r, rIdx) => (
                          <span
                            key={rIdx}
                            className="text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium"
                          >
                            • {r}
                          </span>
                        ))}
                      </div>

                      {/* Equipment checklist pills */}
                      <div className="mt-2 flex items-center space-x-3 text-[10px] text-slate-500">
                        <span>Equipment:</span>
                        <span className={cand.equipment_match.ventilator ? 'text-emerald-600 font-bold' : 'text-slate-400'}>
                          Ventilator {cand.equipment_match.ventilator ? '✓' : '✗'}
                        </span>
                        <span className={cand.equipment_match.defibrillator ? 'text-emerald-600 font-bold' : 'text-slate-400'}>
                          Defibrillator {cand.equipment_match.defibrillator ? '✓' : '✗'}
                        </span>
                        <span className={cand.equipment_match.cardiac_monitor ? 'text-emerald-600 font-bold' : 'text-slate-400'}>
                          Cardiac Monitor {cand.equipment_match.cardiac_monitor ? '✓' : '✗'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 rounded-lg transition"
          >
            Cancel
          </button>
          <button
            disabled={!selectedAmbulanceId || isSubmitting || recommendationData.recommendations.length === 0}
            onClick={handleAssign}
            className="flex items-center space-x-2 px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm disabled:opacity-50 transition"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isSubmitting ? 'Dispatching...' : 'Confirm & Dispatch Ambulance'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
