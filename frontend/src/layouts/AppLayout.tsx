import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  LayoutDashboard,
  PlusCircle,
  ClipboardList,
  MapPin,
  Truck,
  Building2,
  LineChart,
  UserCheck,
  LogOut,
  Radio,
  Menu,
  X,
  Settings,
  Volume2,
  VolumeX
} from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
}

export const AppLayout: React.FC<LayoutProps> = ({ children }) => {
  const { user, logout, switchDemoRole } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeMapProvider, setActiveMapProvider] = useState<string>('osm_osrm');
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);

  useEffect(() => {
    api.get('/config/maps')
      .then(res => setActiveMapProvider(res.data?.map_provider || 'osm_osrm'))
      .catch(() => {});
  }, [location.pathname]);

  const navItems = [
    { name: 'Command Center', path: '/', icon: LayoutDashboard, roles: ['USER'] },
    { name: 'New Emergency', path: '/new-emergency', icon: PlusCircle, roles: ['USER'] },
    { name: 'Book Ambulance', path: '/book', icon: Radio, roles: ['USER'] },
    { name: 'Fleet Management', path: '/fleet', icon: Truck, roles: ['USER', 'DRIVER'] },
    { name: 'Live Tracking Map', path: '/tracking', icon: MapPin, roles: ['USER', 'DRIVER'] },
    { name: 'Hospitals & Triage', path: '/hospitals', icon: Building2, roles: ['USER', 'DRIVER'] },
    { name: 'Driver', path: '/driver', icon: UserCheck, roles: ['DRIVER'] },
  ];

  const activeRole = user?.role === 'DRIVER' ? 'DRIVER' : 'USER';

  useEffect(() => {
    if (!voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const matched = navItems.find(item => item.path === location.pathname);
    const pageLabel = matched
      ? matched.name
      : location.pathname === '/settings'
        ? 'Map Settings'
        : 'READS Dispatch';
    const announcement = `${pageLabel}`;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(announcement);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
  }, [location.pathname, activeRole, voiceEnabled]);

  const handleRoleChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    await switchDemoRole(e.target.value);
    if (e.target.value === 'DRIVER') {
      navigate('/driver');
    } else {
      navigate('/');
    }
  };

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">
      {/* Sidebar Desktop */}
      <aside className="hidden md:flex md:w-64 flex-col bg-navy-900 text-white shadow-xl">
        {/* Brand Header */}
        <div className="p-4 border-b border-navy-800 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-emergency-red flex items-center justify-center font-bold text-white shadow-md">
              <Radio className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white leading-tight">READS</h1>
              <p className="text-xs text-slate-400 font-medium">Rural Emergency Dispatch</p>
            </div>
          </div>
        </div>

        {/* Live System Indicator */}
        <div className="px-4 py-2.5 bg-navy-800/60 border-b border-navy-800 flex items-center justify-between text-xs">
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></span>
            <span className="text-emerald-400 font-medium">DISPATCH SYSTEM LIVE</span>
          </div>
        </div>

        {/* Navigation Links (only User or Driver) */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems
            .filter((item) => item.roles.includes(activeRole))
            .map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-emergency-red text-white shadow-sm'
                      : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 mr-3 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  {item.name}
                </Link>
              );
            })}
        </nav>

        {/* 2-Role Switcher: User vs Driver */}
        <div className="p-3 bg-navy-800/80 border-t border-navy-800">
          <div className="mb-2">
            <label className="text-[11px] font-semibold text-slate-400 block mb-1 uppercase tracking-wider">
              App Mode
            </label>
            <select
              value={activeRole}
              onChange={handleRoleChange}
              className="w-full text-xs bg-navy-900 border border-slate-700 rounded px-2.5 py-1.5 text-white font-medium focus:outline-none focus:ring-1 focus:ring-emergency-teal"
            >
              <option value="USER">User (Amitabh Kulkarni)</option>
              <option value="DRIVER">Driver (Vikram Singh)</option>
            </select>
          </div>
          <div className="pt-2 border-t border-navy-700/50 flex items-center justify-between">
            <div className="truncate">
              <p className="text-xs font-semibold text-white truncate">
                {activeRole === 'DRIVER' ? 'Vikram Singh' : 'Amitabh Kulkarni'}
              </p>
              <p className="text-[10px] text-emergency-teal font-mono">{activeRole}</p>
            </div>
            <button
              onClick={logout}
              title="Logout"
              className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-navy-700 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Top Navbar */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between shadow-xs">
          <div className="flex items-center space-x-3 md:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <span className="font-bold text-slate-800">READS Operations</span>
          </div>

          <div className="hidden md:flex items-center space-x-3 text-xs text-slate-600">
            <span className="font-medium text-slate-800">Operational Region:</span>
            <span className="bg-slate-100 px-2.5 py-1 rounded-full border border-slate-200 font-mono text-[11px]">
              Rural & Semi-Urban Corridor 104
            </span>
          </div>

          <div className="flex items-center space-x-4">
            <button
              onClick={() => setVoiceEnabled(v => !v)}
              title={voiceEnabled ? 'Mute Voice Assistant' : 'Enable Voice Assistant'}
              className={`flex items-center space-x-1.5 text-xs px-2.5 py-1 rounded-lg border transition ${
                voiceEnabled
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
              }`}
            >
              {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline font-medium">{voiceEnabled ? 'Voice On' : 'Voice Off'}</span>
            </button>
            <Link to="/settings" className="flex items-center space-x-2 text-xs hover:bg-slate-100 px-2 py-1 rounded-lg transition">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span className="text-slate-600 hidden sm:inline">Map Provider:</span>
              <span className="text-emerald-700 font-semibold">
                {activeMapProvider === 'google' ? 'Google Maps' : activeMapProvider === 'mapbox' ? 'Mapbox' : 'OSM + OSRM'}
              </span>
            </Link>
            <div className="text-xs bg-slate-100 px-3 py-1 rounded text-slate-700 font-mono">
              {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </div>
          </div>
        </header>

        {/* Viewport Content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 bg-slate-100/70">
          {children}
        </main>
      </div>
    </div>
  );
};
