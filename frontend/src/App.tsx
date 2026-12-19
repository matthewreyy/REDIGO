import { useEffect, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ROLE_ROUTES } from './constants/roles';
import { AuthProvider, useAuth } from './context/AuthContext';
import { RedigoProvider } from './context/RedigoContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { FindEventsPage } from './pages/FindEventsPage';
import { GorManagementPage } from './pages/GorManagementPage';
import { HostDashboardPage } from './pages/HostDashboardPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { MyActivitiesPage } from './pages/MyActivitiesPage';
import { PlayerHomePage } from './pages/PlayerHomePage';
import { PlayerRankingsPage } from './pages/PlayerRankingsPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { RegistrationPaymentPage } from './pages/RegistrationPaymentPage';
import type { RoleName } from './types/redigo';

function ProtectedRoleRoute({
  role,
  children,
}: {
  role: RoleName;
  children: ReactNode;
}) {
  const { session, authLoading, wasLoggedOut } = useAuth();
  if (authLoading && !session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8F6] text-sm text-zinc-500">
        Memuat sesi akun...
      </div>
    );
  }
  if (!session) {
    return <Navigate to={wasLoggedOut ? '/' : '/login'} replace />;
  }
  if (!session.roles.includes(role)) {
    return <Navigate to={ROLE_ROUTES[session.active_role]} replace />;
  }
  return <>{children}</>;
}

function PublicLandingRoute() {
  const { session, wasLoggedOut, clearLoggedOutFlag } = useAuth();

  useEffect(() => {
    if (wasLoggedOut) {
      clearLoggedOutFlag();
    }
  }, [clearLoggedOutFlag, wasLoggedOut]);

  if (session) {
    return <Navigate to={ROLE_ROUTES[session.active_role]} replace />;
  }
  return <LandingPage />;
}

function PublicLoginRoute() {
  const { session } = useAuth();
  if (session) {
    return <Navigate to={ROLE_ROUTES[session.active_role]} replace />;
  }
  return <LoginPage />;
}

function PublicRegisterRoute() {
  const { session } = useAuth();
  if (session) {
    return <Navigate to={ROLE_ROUTES[session.active_role]} replace />;
  }
  return <RegisterPage />;
}

export function App() {
  return (
    <AuthProvider>
      <RedigoProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Landing Page, Login & Register */}
            <Route path="/" element={<PublicLandingRoute />} />
            <Route path="/login" element={<PublicLoginRoute />} />
            <Route path="/register" element={<PublicRegisterRoute />} />

            {/* Player Routes */}
            <Route
              path="/player"
              element={
                <ProtectedRoleRoute role="player">
                  <PlayerHomePage />
                </ProtectedRoleRoute>
              }
            />
            <Route
              path="/player/events"
              element={
                <ProtectedRoleRoute role="player">
                  <FindEventsPage />
                </ProtectedRoleRoute>
              }
            />
            <Route
              path="/player/rankings"
              element={
                <ProtectedRoleRoute role="player">
                  <PlayerRankingsPage />
                </ProtectedRoleRoute>
              }
            />
            <Route
              path="/player/activities"
              element={
                <ProtectedRoleRoute role="player">
                  <MyActivitiesPage />
                </ProtectedRoleRoute>
              }
            />
            <Route
              path="/player/profile"
              element={
                <ProtectedRoleRoute role="player">
                  <ProfilePage />
                </ProtectedRoleRoute>
              }
            />
            <Route
              path="/player/checkout/:registrationId"
              element={
                <ProtectedRoleRoute role="player">
                  <RegistrationPaymentPage />
                </ProtectedRoleRoute>
              }
            />
            <Route
              path="/player/checkout/event/:eventId"
              element={
                <ProtectedRoleRoute role="player">
                  <RegistrationPaymentPage />
                </ProtectedRoleRoute>
              }
            />

            {/* Host / GOR Manager / Admin Workspace Routes */}
            <Route
              path="/host"
              element={
                <ProtectedRoleRoute role="host">
                  <HostDashboardPage />
                </ProtectedRoleRoute>
              }
            />
            <Route
              path="/gor"
              element={
                <ProtectedRoleRoute role="gor_manager">
                  <GorManagementPage />
                </ProtectedRoleRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoleRoute role="admin">
                  <AdminDashboardPage />
                </ProtectedRoleRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </RedigoProvider>
    </AuthProvider>
  );
}

export default App;
