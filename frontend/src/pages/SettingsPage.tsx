import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { MapSettingsConfig } from '../types';
import {
  Settings,
  Map,
  Key,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Activity,
  Globe,
  Navigation,
  Layers,
  Trash2,
  Save,
  Lock
} from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const { user, switchDemoRole } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [config, setConfig] = useState<MapSettingsConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Editable form state
  const [defaultProvider, setDefaultProvider] = useState<'osm_osrm' | 'mapbox' | 'google'>('osm_osrm');
  const [fallbackProvider, setFallbackProvider] = useState<'osm_osrm' | 'mapbox' | 'google'>('osm_osrm');
  const [routingEngine, setRoutingEngine] = useState<'auto' | 'osrm' | 'mapbox' | 'google'>('auto');
  const [mapboxStyle, setMapboxStyle] = useState('streets-v12');
  const [enableTraffic, setEnableTraffic] = useState(true);
  const [enableAlternatives, setEnableAlternatives] = useState(true);
  const [osrmUrl, setOsrmUrl] = useState('https://router.project-osrm.org');
  const [googleKeyInput, setGoogleKeyInput] = useState('');
  const [mapboxTokenInput, setMapboxTokenInput] = useState('');

  // Provider test diagnostics state
  const [testProvider, setTestProvider] = useState<'osm_osrm' | 'mapbox' | 'google'>('osm_osrm');
  const [testQuery, setTestQuery] = useState('AIIMS New Delhi, India');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);

  const loadSettings = async () => {
    try {
      const res = await api.get<MapSettingsConfig>('/settings/maps');
      const data = res.data;
      setConfig(data);
      setDefaultProvider(data.default_provider);
      setFallbackProvider(data.fallback_provider);
      setRoutingEngine(data.routing_engine);
      setMapboxStyle(data.mapbox_style);
      setEnableTraffic(data.enable_traffic);
      setEnableAlternatives(data.enable_alternatives);
      setOsrmUrl(data.osrm_url);
      setTestProvider(data.default_provider);
    } catch (err) {
      console.error('Failed to load map settings', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      setSaveMessage({ type: 'error', text: 'Switch to Administrator role to save system map settings.' });
      return;
    }
    setSaving(true);
    setSaveMessage(null);
    try {
      const payload: any = {
        default_provider: defaultProvider,
        fallback_provider: fallbackProvider,
        routing_engine: routingEngine,
        mapbox_style: mapboxStyle,
        enable_traffic: enableTraffic,
        enable_alternatives: enableAlternatives,
        osrm_url: osrmUrl,
      };
      if (googleKeyInput.trim()) payload.google_maps_api_key = googleKeyInput.trim();
      if (mapboxTokenInput.trim()) payload.mapbox_access_token = mapboxTokenInput.trim();

      const res = await api.put<MapSettingsConfig>('/settings/maps', payload);
      setConfig(res.data);
      setGoogleKeyInput('');
      setMapboxTokenInput('');
      setSaveMessage({
        type: 'success',
        text: `Map & Navigation settings updated! Active provider: ${res.data.default_provider.toUpperCase()}`
      });
    } catch (err: any) {
      setSaveMessage({
        type: 'error',
        text: err.response?.data?.detail || 'Failed to save settings'
      });
    } finally {
      setSaving(false);
    }
  };

  const handleClearKey = async (keyType: 'google' | 'mapbox') => {
    if (!isAdmin) return;
    setSaving(true);
    try {
      const payload: any = {
        default_provider: defaultProvider,
        fallback_provider: fallbackProvider,
        routing_engine: routingEngine,
        mapbox_style: mapboxStyle,
        enable_traffic: enableTraffic,
        enable_alternatives: enableAlternatives,
        osrm_url: osrmUrl,
        clear_google_key: keyType === 'google',
        clear_mapbox_token: keyType === 'mapbox',
      };
      const res = await api.put<MapSettingsConfig>('/settings/maps', payload);
      setConfig(res.data);
      setSaveMessage({ type: 'success', text: `Cleared ${keyType === 'google' ? 'Google Maps API key' : 'Mapbox access token'}.` });
    } catch (err: any) {
      setSaveMessage({ type: 'error', text: err.response?.data?.detail || 'Failed to clear key' });
    } finally {
      setSaving(false);
    }
  };

  const handleTestProvider = async () => {
    if (!isAdmin) {
      setSaveMessage({ type: 'error', text: 'Administrator access is required to test provider keys.' });
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const res = await api.post('/settings/maps/test', {
        provider: testProvider,
        query: testQuery
      });
      setTestResult(res.data);
    } catch (err: any) {
      setTestResult({
        success: false,
        provider_id: testProvider,
        message: err.response?.data?.detail || 'Provider test request failed'
      });
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-xs text-slate-500">Loading Multi-Provider Map & Navigation settings...</div>;
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center space-x-2">
            <Settings className="w-5 h-5 text-blue-600" />
            <span>Map, Geocoding & Navigation Provider Settings</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure Google Maps Platform, Mapbox, OpenStreetMap, and OSRM routing with automated fallback across global regions.
          </p>
        </div>

        <div className="flex items-center space-x-2 text-xs">
          <span className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-mono font-semibold flex items-center space-x-1.5">
            <Globe className="w-3.5 h-3.5 text-emerald-400" />
            <span>Active: {config?.default_provider === 'google' ? 'Google Maps' : config?.default_provider === 'mapbox' ? 'Mapbox' : 'OSM + OSRM'}</span>
          </span>
        </div>
      </div>

      {/* Role Warning Banner for Demo / Non-Admin */}
      {!isAdmin && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start space-x-3">
            <Lock className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-amber-900">Administrator Privileges Required to Modify Settings</p>
              <p className="text-[11px] text-amber-700 mt-0.5">
                Current role: <strong className="font-mono">{user?.role || 'GUEST / DISPATCHER'}</strong>. Only Administrators can switch active map providers or update API credentials.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => switchDemoRole('ADMIN')}
            className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg shadow-xs transition whitespace-nowrap"
          >
            Switch to Admin (Demo)
          </button>
        </div>
      )}

      {saveMessage && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center space-x-2 font-medium ${
            saveMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {saveMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          )}
          <span>{saveMessage.text}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Card 1: Provider & Fallback Architecture */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-5">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
            <Map className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm font-bold text-slate-900">1. Primary Map & Routing Provider Selection</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Option A: OSM + OSRM */}
            <label
              className={`p-4 rounded-xl border-2 cursor-pointer transition flex flex-col justify-between ${
                defaultProvider === 'osm_osrm'
                  ? 'border-blue-600 bg-blue-50/50'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <input
                    type="radio"
                    name="defaultProvider"
                    checked={defaultProvider === 'osm_osrm'}
                    onChange={() => setDefaultProvider('osm_osrm')}
                    disabled={!isAdmin}
                    className="accent-blue-600"
                  />
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                    NO KEY REQUIRED
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900 mt-2">OpenStreetMap + OSRM</h3>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  Real global road data (Nominatim geocoding + OSRM road network routing with alternative routes). Ideal for rural & zero-cost deployments.
                </p>
              </div>
            </label>

            {/* Option B: Mapbox */}
            <label
              className={`p-4 rounded-xl border-2 cursor-pointer transition flex flex-col justify-between ${
                defaultProvider === 'mapbox'
                  ? 'border-blue-600 bg-blue-50/50'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <input
                    type="radio"
                    name="defaultProvider"
                    checked={defaultProvider === 'mapbox'}
                    onChange={() => setDefaultProvider('mapbox')}
                    disabled={!isAdmin}
                    className="accent-blue-600"
                  />
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                    config?.has_mapbox_token ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                  }`}>
                    {config?.has_mapbox_token ? 'TOKEN READY' : 'TOKEN NEEDED'}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900 mt-2">Mapbox Platform</h3>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  High-DPI custom vector styles, global Mapbox Geocoding v5, and live traffic-aware driving-traffic Directions API with alternatives.
                </p>
              </div>
            </label>

            {/* Option C: Google Maps */}
            <label
              className={`p-4 rounded-xl border-2 cursor-pointer transition flex flex-col justify-between ${
                defaultProvider === 'google'
                  ? 'border-blue-600 bg-blue-50/50'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <input
                    type="radio"
                    name="defaultProvider"
                    checked={defaultProvider === 'google'}
                    onChange={() => setDefaultProvider('google')}
                    disabled={!isAdmin}
                    className="accent-blue-600"
                  />
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                    config?.has_google_key ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                  }`}>
                    {config?.has_google_key ? 'KEY READY' : 'KEY NEEDED'}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900 mt-2">Google Maps Platform</h3>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  Google Maps interactive renderer, global Places/Geocoding, and live traffic-adjusted Directions API (duration_in_traffic).
                </p>
              </div>
            </label>
          </div>

          {/* Fallback & Routing Engine Matrix */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Automatic Fallback Provider
              </label>
              <select
                value={fallbackProvider}
                onChange={(e) => setFallbackProvider(e.target.value as any)}
                disabled={!isAdmin}
                className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-white"
              >
                <option value="osm_osrm">OpenStreetMap + OSRM (Recommended)</option>
                <option value="mapbox">Mapbox Platform</option>
                <option value="google">Google Maps Platform</option>
              </select>
              <p className="text-[10px] text-slate-400 mt-1">
                Used automatically if primary provider fails or lacks credentials.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Routing Engine Mode
              </label>
              <select
                value={routingEngine}
                onChange={(e) => setRoutingEngine(e.target.value as any)}
                disabled={!isAdmin}
                className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-white"
              >
                <option value="auto">Match Active Provider (Auto)</option>
                <option value="osrm">OSRM Road Network (Overlay on Active Map)</option>
                <option value="mapbox">Mapbox Directions API</option>
                <option value="google">Google Directions API</option>
              </select>
              <p className="text-[10px] text-slate-400 mt-1">
                OSRM can calculate routes and render them over any selected map.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mapbox Style Preset
              </label>
              <select
                value={mapboxStyle}
                onChange={(e) => setMapboxStyle(e.target.value)}
                disabled={!isAdmin}
                className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-white"
              >
                <option value="streets-v12">Mapbox Streets v12</option>
                <option value="satellite-streets-v12">Mapbox Satellite Streets</option>
                <option value="navigation-day-v1">Mapbox Navigation Day</option>
                <option value="navigation-night-v1">Mapbox Navigation Night</option>
                <option value="dark-v11">Mapbox Dark v11</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-2 border-t border-slate-100 text-xs">
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={enableTraffic}
                onChange={(e) => setEnableTraffic(e.target.checked)}
                disabled={!isAdmin}
                className="rounded accent-blue-600"
              />
              <span className="font-semibold text-slate-700">Enable Traffic-Aware ETA (when supported by provider)</span>
            </label>

            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={enableAlternatives}
                onChange={(e) => setEnableAlternatives(e.target.checked)}
                disabled={!isAdmin}
                className="rounded accent-blue-600"
              />
              <span className="font-semibold text-slate-700">Calculate & Visualize Alternative Routes</span>
            </label>
          </div>
        </div>

        {/* Card 2: API Keys & OSRM Endpoint */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
            <Key className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm font-bold text-slate-900">2. API Keys & Self-Hosted Routing Endpoints</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Google Maps Key */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800">Google Maps Platform API Key</label>
                {config?.has_google_key ? (
                  <span className="text-[10px] font-mono bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                    Saved: {config.google_api_key_masked}
                  </span>
                ) : (
                  <span className="text-[10px] font-mono bg-slate-200 text-slate-600 px-2 py-0.5 rounded">Not Set</span>
                )}
              </div>
              <div className="flex space-x-2">
                <input
                  type="password"
                  placeholder={config?.has_google_key ? 'Enter new key to replace existing...' : 'AIzaSy...'}
                  value={googleKeyInput}
                  onChange={(e) => setGoogleKeyInput(e.target.value)}
                  disabled={!isAdmin}
                  className="flex-1 text-xs p-2 border border-slate-300 rounded-lg bg-white font-mono"
                />
                {config?.has_google_key && isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleClearKey('google')}
                    className="p-2 text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg"
                    title="Clear saved key"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <p className="text-[10px] text-slate-500">
                Stored securely in backend configuration. Never hardcoded in frontend source files.
              </p>
            </div>

            {/* Mapbox Token */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800">Mapbox Access Token</label>
                {config?.has_mapbox_token ? (
                  <span className="text-[10px] font-mono bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                    Saved: {config.mapbox_token_masked}
                  </span>
                ) : (
                  <span className="text-[10px] font-mono bg-slate-200 text-slate-600 px-2 py-0.5 rounded">Not Set</span>
                )}
              </div>
              <div className="flex space-x-2">
                <input
                  type="password"
                  placeholder={config?.has_mapbox_token ? 'Enter new token to replace existing...' : 'pk.eyJ1Ijoi...'}
                  value={mapboxTokenInput}
                  onChange={(e) => setMapboxTokenInput(e.target.value)}
                  disabled={!isAdmin}
                  className="flex-1 text-xs p-2 border border-slate-300 rounded-lg bg-white font-mono"
                />
                {config?.has_mapbox_token && isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleClearKey('mapbox')}
                    className="p-2 text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg"
                    title="Clear saved token"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <p className="text-[10px] text-slate-500">
                Enables Mapbox vector map tiles, Geocoding v5, and live driving-traffic Directions.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">OSRM Server URL</label>
            <input
              type="url"
              value={osrmUrl}
              onChange={(e) => setOsrmUrl(e.target.value)}
              disabled={!isAdmin}
              className="w-full md:w-1/2 text-xs p-2.5 border border-slate-300 rounded-lg font-mono bg-white"
            />
            <p className="text-[10px] text-slate-400 mt-1">
              Default public endpoint: https://router.project-osrm.org (can point to your own regional OSRM Docker instance).
            </p>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={!isAdmin || saving}
              className="flex items-center space-x-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm disabled:opacity-50 transition"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Applying Settings...' : 'Save & Activate Provider Configuration'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Card 3: Live Multi-Provider Diagnostics */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
        <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
          <Activity className="w-4 h-4 text-emerald-600" />
          <h2 className="text-sm font-bold text-slate-900">3. Live Provider Connectivity & Standardized Output Test</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Provider to Test</label>
            <select
              value={testProvider}
              onChange={(e) => setTestProvider(e.target.value as any)}
              className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-white"
            >
              <option value="osm_osrm">OpenStreetMap + OSRM</option>
              <option value="mapbox">Mapbox Platform</option>
              <option value="google">Google Maps Platform</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Global Address Test Query</label>
            <input
              type="text"
              value={testQuery}
              onChange={(e) => setTestQuery(e.target.value)}
              placeholder="e.g. Shimla, Himachal Pradesh, India"
              className="w-full text-xs p-2.5 border border-slate-300 rounded-lg"
            />
          </div>

          <button
            type="button"
            onClick={handleTestProvider}
            disabled={!isAdmin || testing}
            className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg flex items-center justify-center space-x-2 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
            <span>{testing ? 'Testing API...' : 'Run Live Diagnostic'}</span>
          </button>
        </div>

        {testResult && (
          <div
            className={`p-4 rounded-xl border text-xs space-y-2 ${
              testResult.success
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <div className="flex items-center justify-between font-bold">
              <span>{testResult.provider_name || testResult.provider_id}</span>
              <span>{testResult.latency_ms ? `${testResult.latency_ms} ms` : ''}</span>
            </div>
            <p>{testResult.message}</p>
            {testResult.geocode_sample && (
              <div className="bg-white/80 p-2.5 rounded-lg border border-emerald-200 font-mono text-[11px]">
                <strong>Geocode:</strong> {testResult.geocode_sample.address} ({testResult.geocode_sample.latitude.toFixed(4)}, {testResult.geocode_sample.longitude.toFixed(4)})
              </div>
            )}
            {testResult.route_sample && (
              <div className="bg-white/80 p-2.5 rounded-lg border border-emerald-200 font-mono text-[11px]">
                <strong>Route:</strong> {testResult.route_sample.distance_km} km • {testResult.route_sample.duration_mins} mins • Alternatives: {testResult.route_sample.alternatives_count} • Traffic Adjusted: {String(testResult.route_sample.traffic_adjusted)}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
