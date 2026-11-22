import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AppLayout } from './layouts/AppLayout';
import { DashboardPage } from './pages/DashboardPage';
import { NewEmergencyPage } from './pages/NewEmergencyPage';
import { EmergenciesPage } from './pages/EmergenciesPage';
import { TrackingPage } from './pages/TrackingPage';
import { FleetPage } from './pages/FleetPage';
import { HospitalsPage } from './pages/HospitalsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { DriverPage } from './pages/DriverPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppLayout>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/new-emergency" element={<NewEmergencyPage />} />
            <Route path="/emergencies" element={<EmergenciesPage />} />
            <Route path="/tracking" element={<TrackingPage />} />
            <Route path="/fleet" element={<FleetPage />} />
            <Route path="/hospitals" element={<HospitalsPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/driver" element={<DriverPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppLayout>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
