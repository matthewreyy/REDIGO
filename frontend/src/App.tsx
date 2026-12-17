import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ROLE_ROUTES } from './data/mock';
import { LoginPage } from './pages/LoginPage';
import { WorkspacePlaceholderPage } from './pages/WorkspacePlaceholderPage';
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
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PublicLoginRoute />} />
          <Route
            path="/player"
            element={
              <ProtectedRoleRoute role="player">
                <WorkspacePlaceholderPage expectedRole="player" />
              </ProtectedRoleRoute>
            }
          />
          <Route
            path="/host"
            element={
              <ProtectedRoleRoute role="host">
                <WorkspacePlaceholderPage expectedRole="host" />
              </ProtectedRoleRoute>
            }
          />
          <Route
            path="/gor"
            element={
              <ProtectedRoleRoute role="gor_manager">
                <WorkspacePlaceholderPage expectedRole="gor_manager" />
              </ProtectedRoleRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoleRoute role="admin">
                <WorkspacePlaceholderPage expectedRole="admin" />
              </ProtectedRoleRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
