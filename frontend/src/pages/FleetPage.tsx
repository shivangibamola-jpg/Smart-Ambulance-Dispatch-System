import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { Ambulance, AmbulanceStatus } from '../types';
import { Truck, CheckCircle2, AlertOctagon, Wrench, Shield, BatteryMedium } from 'lucide-react';

const FALLBACK_FLEET: Ambulance[] = [
  {
    id: 1,
    vehicle_number: 'DL-1C-AMB-101',
    ambulance_type: 'ALS',
    status: 'AVAILABLE',
    driver_name: 'Vikram Singh',
    is_simulated: false,
  },
  {
    id: 2,
    vehicle_number: 'UP-16-AMB-204',
    ambulance_type: 'ALS',
    status: 'DISPATCHED',
    driver_name: 'Rajesh Kumar',
    is_simulated: false,
  },
  {
    id: 3,
    vehicle_number: 'DL-1C-AMB-309',
    ambulance_type: 'BLS',
    status: 'AVAILABLE',
    driver_name: 'Amit Sharma',
    is_simulated: false,
  },
  {
    id: 4,
    vehicle_number: 'UP-16-AMB-412',
    ambulance_type: 'ALS',
    status: 'BUSY',
    driver_name: 'Suresh Yadav',
    is_simulated: false,
  },
  {
    id: 5,
    vehicle_number: 'DL-1C-AMB-515',
    ambulance_type: 'BLS',
    status: 'MAINTENANCE',
    driver_name: 'Manoj Verma',
    is_simulated: false,
  },
] as unknown as Ambulance[];

export const FleetPage: React.FC = () => {
  const [ambulances, setAmbulances] = useState<Ambulance[]>(FALLBACK_FLEET);
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');

  const fetchFleet = async () => {
    try {
      const res = await api.get('/ambulances/');
      if (Array.isArray(res.data) && res.data.length > 0) {
        setAmbulances(res.data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchFleet();
  }, []);

  const handleUpdateStatus = async (id: number, status: AmbulanceStatus) => {
    setAmbulances(prev => prev.map(a => (a.id === id ? { ...a, status } : a)));
    try {
      await api.patch(`/ambulances/${id}/status?status=${status}`);
      fetchFleet();
    } catch (e) {
      console.error(e);
    }
  };

  const filtered = ambulances.filter(a => selectedStatus === 'ALL' || a.status === selectedStatus);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Ambulance Fleet Management</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure emergency vehicles, life support inventory, and operational status
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="text-xs py-2 px-3 border border-slate-300 rounded-lg bg-white font-medium text-slate-700 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="AVAILABLE">Available for Dispatch</option>
            <option value="DISPATCHED">Dispatched / En-route</option>
            <option value="BUSY">Busy</option>
            <option value="MAINTENANCE">Maintenance</option>
          </select>
        </div>
      </div>

      {/* Fleet Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((amb) => (
          <div
            key={amb.id}
            className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 flex flex-col justify-between space-y-4"
          >
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center font-bold">
                    <Truck className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">{amb.vehicle_number}</h3>
                    <p className="text-[11px] text-slate-500">{amb.model}</p>
                  </div>
                </div>

                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  amb.status === 'AVAILABLE' ? 'bg-emerald-100 text-emerald-800' :
                  amb.status === 'DISPATCHED' ? 'bg-rose-100 text-rose-800' :
                  amb.status === 'MAINTENANCE' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                }`}>
                  {amb.status}
                </span>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px]">Tier & Spec</span>
                  <span className="font-bold text-slate-800">{amb.ambulance_type} Tier</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Base Outpost</span>
                  <span className="font-medium text-slate-700 truncate block">{amb.base_station || 'Depot Alpha'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Assigned Driver</span>
                  <span className="font-medium text-slate-700">{amb.driver_name || 'Driver Standby'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Fuel Level</span>
                  <span className="font-bold text-slate-800">{amb.fuel_level}%</span>
                </div>
              </div>

              {/* Equipment Inventory */}
              <div className="mt-4 pt-3 border-t border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Life Support Inventory</p>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <span className={`flex items-center ${amb.has_ventilator ? 'text-emerald-700 font-semibold' : 'text-slate-400'}`}>
                    <span className="mr-1">{amb.has_ventilator ? '✓' : '✗'}</span> Ventilator
                  </span>
                  <span className={`flex items-center ${amb.has_defibrillator ? 'text-emerald-700 font-semibold' : 'text-slate-400'}`}>
                    <span className="mr-1">{amb.has_defibrillator ? '✓' : '✗'}</span> Defibrillator
                  </span>
                  <span className={`flex items-center ${amb.has_oxygen ? 'text-emerald-700 font-semibold' : 'text-slate-400'}`}>
                    <span className="mr-1">{amb.has_oxygen ? '✓' : '✗'}</span> Oxygen Supply
                  </span>
                  <span className={`flex items-center ${amb.has_cardiac_monitor ? 'text-emerald-700 font-semibold' : 'text-slate-400'}`}>
                    <span className="mr-1">{amb.has_cardiac_monitor ? '✓' : '✗'}</span> Cardiac Monitor
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Status Control */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-400 text-[11px]">Toggle Readiness:</span>
              <div className="flex space-x-1.5">
                {amb.status !== 'AVAILABLE' && (
                  <button
                    onClick={() => handleUpdateStatus(amb.id, 'AVAILABLE')}
                    className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold rounded text-[11px] transition"
                  >
                    Set Available
                  </button>
                )}
                {amb.status !== 'MAINTENANCE' && (
                  <button
                    onClick={() => handleUpdateStatus(amb.id, 'MAINTENANCE')}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded text-[11px] transition"
                  >
                    Maintenance
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
