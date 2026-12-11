import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppLayout } from './layouts/AppLayout';
import { TrackingPage } from './pages/TrackingPage';
import { FleetPage } from './pages/FleetPage';
import { HospitalsPage } from './pages/HospitalsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { DashboardPage } from './pages/DashboardPage';
import { NewEmergencyPage } from './pages/NewEmergencyPage';
import { EmergenciesPage } from './pages/EmergenciesPage';
import { DriverPage } from './pages/DriverPage';
import { PublicTrackingPage } from './pages/PublicTrackingPage';
import { UserRiderPage } from './pages/UserRiderPage';
import { SettingsPage } from './pages/SettingsPage';

const RoleRoutes: React.FC = () => {
  const { user } = useAuth();
  const isDriver = user?.role === 'DRIVER';

  return (
    <AppLayout>
      <Routes>
        {isDriver ? (
          <>
            <Route path="/driver" element={<DriverPage />} />
            <Route path="/fleet" element={<FleetPage />} />
            <Route path="/tracking" element={<TrackingPage />} />
            <Route path="/hospitals" element={<HospitalsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/driver" replace />} />
          </>
        ) : (
          <>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/new-emergency" element={<NewEmergencyPage />} />
            <Route path="/book" element={<UserRiderPage />} />
            <Route path="/emergencies" element={<EmergenciesPage />} />
            <Route path="/tracking" element={<TrackingPage />} />
            <Route path="/fleet" element={<FleetPage />} />
            <Route path="/hospitals" element={<HospitalsPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </>
        )}
      </Routes>
    </AppLayout>
  );
};

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/track/:token" element={<PublicTrackingPage />} />
          <Route path="/*" element={<RoleRoutes />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
