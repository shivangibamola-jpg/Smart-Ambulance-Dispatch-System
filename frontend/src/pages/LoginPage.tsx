import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { Radio, User, Navigation, Shield, ArrowRight, AlertCircle } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showOpsLogin, setShowOpsLogin] = useState(false);

  const performLogin = async (loginEmail: string, loginPass: string) => {
    setLoading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('username', loginEmail);
      formData.append('password', loginPass);
      const res = await api.post('/auth/token', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      login(res.data.access_token, res.data.user);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performLogin(email, password);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-center items-center p-4">
      <div className="max-w-3xl w-full space-y-6">
        {/* Brand */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-rose-600 text-white mx-auto flex items-center justify-center shadow-md">
            <Radio className="w-7 h-7 animate-pulse" />
          </div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">READS Emergency Mobility</h1>
          <p className="text-xs text-slate-500">
            Rural &amp; Urban Emergency Ambulance Dispatch — Choose your app experience
          </p>
        </div>

        {/* Two Primary Uber / Ola / Rapido App Portals */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* User / Rider App */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col justify-between space-y-4 hover:border-rose-400 transition">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center">
                <User className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">User App (Book Ambulance)</h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                Request an emergency ambulance in one tap, see nearby units with live ETA, track your ambulance in real time, and share your live trip link.
              </p>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => performLogin('user@reads.org', 'user123')}
              className="w-full py-3 px-4 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs flex items-center justify-center space-x-2 shadow-xs transition disabled:opacity-50"
            >
              <span>Continue as App User (Amitabh Kulkarni)</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Driver / Captain App */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col justify-between space-y-4 hover:border-emerald-400 transition">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center">
                <Navigation className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">Driver App (Captain)</h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                Accept assigned emergency rides, stream live smartphone GPS, get voice turn-by-turn road navigation, and update pickup &amp; hospital milestones.
              </p>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => performLogin('driver1@reads.org', 'driver123')}
              className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center justify-center space-x-2 shadow-xs transition disabled:opacity-50"
            >
              <span>Continue as Driver (Vikram Singh)</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Standard Email/Password Sign In + Control Center */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 flex items-center space-x-1.5">
              <Shield className="w-4 h-4 text-blue-600" />
              <span>Sign in with Account</span>
            </span>
            <button
              type="button"
              onClick={() => setShowOpsLogin(!showOpsLogin)}
              className="text-[11px] text-blue-600 hover:underline font-semibold"
            >
              {showOpsLogin ? 'Hide Control Center Quick Logins' : 'Control Center / Hospital Login'}
            </button>
          </div>

          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email (e.g. user@reads.org)"
              className="text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
            <button
              type="submit"
              disabled={loading}
              className="py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg text-xs transition disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {showOpsLogin && (
            <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => performLogin('dispatcher@reads.org', 'dispatch123')}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-[11px] font-semibold text-slate-700"
              >
                Dispatcher (Priya Nair)
              </button>
              <button
                type="button"
                onClick={() => performLogin('admin@reads.org', 'admin123')}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-[11px] font-semibold text-slate-700"
              >
                Admin (Rajesh Sharma)
              </button>
              <button
                type="button"
                onClick={() => performLogin('hospital@reads.org', 'hosp123')}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-[11px] font-semibold text-slate-700"
              >
                Hospital Triage (Dr. Kavita Rao)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
