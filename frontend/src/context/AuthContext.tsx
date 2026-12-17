import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { findUserByEmail, getUserRoles, ROLE_LABELS } from '../data/mock';
import type { AuthSession, RoleName } from '../types/redigo';

const SESSION_STORAGE_KEY = 'redigo_mock_session';

interface LoginResult {
  ok: boolean;
  error?: string;
  session?: AuthSession;
}

interface AuthContextValue {
  session: AuthSession | null;
  loginWithRole: (email: string, role: RoleName) => LoginResult;
  switchActiveRole: (role: RoleName) => boolean;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function loadStoredSession(): AuthSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (
      typeof parsed?.user_id === 'number' &&
      typeof parsed?.email === 'string' &&
      typeof parsed?.active_role === 'string' &&
      Array.isArray(parsed?.roles)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() =>
    loadStoredSession(),
  );

  useEffect(() => {
    if (session) {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }, [session]);

  const loginWithRole = useCallback(
    (email: string, role: RoleName): LoginResult => {
      const user = findUserByEmail(email);
      if (!user) {
        return {
          ok: false,
          error: `Akun dengan email "${email.trim()}" tidak ditemukan di data REDIGO.`,
        };
      }

      const roles = getUserRoles(user.user_id);
      if (!roles.includes(role)) {
        const ownedLabels = roles.map((r) => ROLE_LABELS[r]).join(', ');
        return {
          ok: false,
          error: `${user.name} tidak memiliki role ${ROLE_LABELS[role]}. Role terdaftar: ${ownedLabels}.`,
        };
      }

      const nextSession: AuthSession = {
        user_id: user.user_id,
        name: user.name,
        email: user.email,
        active_role: role,
        roles,
      };
      setSession(nextSession);
      return { ok: true, session: nextSession };
    },
    [],
  );

  const switchActiveRole = useCallback(
    (role: RoleName): boolean => {
      if (!session || !session.roles.includes(role)) return false;
      setSession({ ...session, active_role: role });
      return true;
    },
    [session],
  );

  const logout = useCallback(() => {
    setSession(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ session, loginWithRole, switchActiveRole, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
