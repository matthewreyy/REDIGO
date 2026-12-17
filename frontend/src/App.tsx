import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { RedigoProvider } from './context/RedigoContext';
import { ROLE_ROUTES } from './data/mock';
import { FindEventsPage } from './pages/FindEventsPage';
import { LoginPage } from './pages/LoginPage';
import { MyActivitiesPage } from './pages/MyActivitiesPage';
import {
  PlayerPlaceholderPage,
  RoleWorkspacePlaceholderPage,
} from './pages/PlaceholderPages';
import { PlayerHomePage } from './pages/PlayerHomePage';
import { PlayerRankingsPage } from './pages/PlayerRankingsPage';
import { RegistrationPaymentPage } from './pages/RegistrationPaymentPage';
import type { RoleName } from './types/redigo';

function ProtectedRoleRoute({
  role,
  children,
}: {
  role: RoleName;
  children: ReactNode;
}) {
  const { session } = useAuth();
  if (!session) {
    return <Navigate to="/" replace />;
  }
  if (!session.roles.includes(role)) {
    return <Navigate to={ROLE_ROUTES[session.active_role]} replace />;
  }
  return <>{children}</>;
}

function PublicLoginRoute() {
  const { session } = useAuth();
  if (session) {
    return <Navigate to={ROLE_ROUTES[session.active_role]} replace />;
  }
  return <LoginPage />;
}

export function App() {
  return (
    <RedigoProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Frameless Login & Role Selection */}
            <Route path="/" element={<PublicLoginRoute />} />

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
                  <PlayerPlaceholderPage
                    title="Profile"
                    subtitle="Identitas akun, level pemain, dan riwayat rating dari rekan main."
                  />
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
                  <RoleWorkspacePlaceholderPage role="host" />
                </ProtectedRoleRoute>
              }
            />
            <Route
              path="/gor"
              element={
                <ProtectedRoleRoute role="gor_manager">
                  <RoleWorkspacePlaceholderPage role="gor_manager" />
                </ProtectedRoleRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoleRoute role="admin">
                  <RoleWorkspacePlaceholderPage role="admin" />
                </ProtectedRoleRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </RedigoProvider>
  );
}

export default App;
