import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { ROLE_LABELS } from '../data/mock';
import type { AuthSession, RoleName } from '../types/redigo';
import { useRedigo } from './RedigoContext';

const SESSION_STORAGE_KEY = 'redigo_mock_session';

const ROLE_PRIORITY: RoleName[] = ['admin', 'gor_manager', 'host', 'player'];

interface LoginResult {
  ok: boolean;
  error?: string;
  session?: AuthSession;
}

interface AuthContextValue {
  session: AuthSession | null;
  wasLoggedOut: boolean;
  clearLoggedOutFlag: () => void;
  loginByEmail: (email: string, password: string) => LoginResult;
  registerAndLogin: (payload: {
    name: string;
    email: string;
    password: string;
  }) => LoginResult;
  loginWithRole: (email: string, role: RoleName) => LoginResult;
  switchActiveRole: (role: RoleName) => boolean;
  switchDemoUser: (
    userId: number,
    preferredRole?: RoleName,
  ) => AuthSession | null;
  syncSessionName: (name: string) => void;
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

function resolveDefaultRole(roles: RoleName[]): RoleName {
  for (const candidate of ROLE_PRIORITY) {
    if (roles.includes(candidate)) return candidate;
  }
  return roles[0] ?? 'player';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { users, roles: allRoles, userRoles, registerAccount } = useRedigo();
  const [session, setSession] = useState<AuthSession | null>(() =>
    loadStoredSession(),
  );
  const [wasLoggedOut, setWasLoggedOut] = useState(false);

  useEffect(() => {
    if (session) {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }, [session]);

  const clearLoggedOutFlag = useCallback(() => {
    setWasLoggedOut(false);
  }, []);

  const getRolesForUser = useCallback(
    (userId: number): RoleName[] => {
      const roleIds = userRoles
        .filter((ur) => ur.user_id === userId)
        .map((ur) => ur.role_id);
      return allRoles
        .filter((r) => roleIds.includes(r.role_id))
        .map((r) => r.role_name);
    },
    [allRoles, userRoles],
  );

  const loginByEmail = useCallback(
    (email: string, password: string): LoginResult => {
      const normalized = email.trim().toLowerCase();
      if (!normalized) {
        return { ok: false, error: 'Masukkan alamat email terlebih dahulu.' };
      }

      // TODO: Verifikasi hash password menggunakan bcrypt pada backend API
      if (!password.trim()) {
        return { ok: false, error: 'Masukkan password terlebih dahulu.' };
      }

      const user = users.find((u) => u.email.toLowerCase() === normalized);
      if (!user) {
        return {
          ok: false,
          error:
            'Email tidak ditemukan. Periksa kembali alamat email yang terdaftar.',
        };
      }

      const ownedRoles = getRolesForUser(user.user_id);
      if (ownedRoles.length === 0) {
        return {
          ok: false,
          error: 'Akun ini belum memiliki peran aktif di sistem.',
        };
      }

      const activeRole = resolveDefaultRole(ownedRoles);
      const nextSession: AuthSession = {
        user_id: user.user_id,
        name: user.name,
        email: user.email,
        active_role: activeRole,
        roles: ownedRoles,
      };
      setWasLoggedOut(false);
      setSession(nextSession);
      return { ok: true, session: nextSession };
    },
    [getRolesForUser, users],
  );

  const registerAndLogin = useCallback(
    (payload: { name: string; email: string; password: string }): LoginResult => {
      const res = registerAccount(payload);
      if (!res.ok || !res.data) {
        return { ok: false, error: res.error ?? 'Gagal membuat akun baru.' };
      }

      const nextSession: AuthSession = {
        user_id: res.data.user_id,
        name: res.data.name,
        email: res.data.email,
        active_role: 'player',
        roles: ['player'],
      };
      setWasLoggedOut(false);
      setSession(nextSession);
      return { ok: true, session: nextSession };
    },
    [registerAccount],
  );

  const loginWithRole = useCallback(
    (email: string, role: RoleName): LoginResult => {
      const normalized = email.trim().toLowerCase();
      const user = users.find((u) => u.email.toLowerCase() === normalized);
      if (!user) {
        return {
          ok: false,
          error: `Akun dengan email "${email.trim()}" tidak ditemukan.`,
        };
      }

      const ownedRoles = getRolesForUser(user.user_id);
      if (!ownedRoles.includes(role)) {
        const ownedLabels = ownedRoles.map((r) => ROLE_LABELS[r]).join(', ');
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
        roles: ownedRoles,
      };
      setSession(nextSession);
      return { ok: true, session: nextSession };
    },
    [getRolesForUser, users],
  );

  const switchActiveRole = useCallback(
    (role: RoleName): boolean => {
      if (!session || !session.roles.includes(role)) return false;
      setSession({ ...session, active_role: role });
      return true;
    },
    [session],
  );

  const switchDemoUser = useCallback(
    (userId: number, preferredRole?: RoleName): AuthSession | null => {
      const user = users.find((u) => u.user_id === userId);
      if (!user) return null;
      const ownedRoles = getRolesForUser(user.user_id);
      if (ownedRoles.length === 0) return null;
      const activeRole =
        preferredRole && ownedRoles.includes(preferredRole)
          ? preferredRole
          : resolveDefaultRole(ownedRoles);

      const nextSession: AuthSession = {
        user_id: user.user_id,
        name: user.name,
        email: user.email,
        active_role: activeRole,
        roles: ownedRoles,
      };
      setSession(nextSession);
      return nextSession;
    },
    [getRolesForUser, users],
  );

  const syncSessionName = useCallback((name: string) => {
    setSession((prev) => (prev ? { ...prev, name } : prev));
  }, []);

  const logout = useCallback(() => {
    setWasLoggedOut(true);
    setSession(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        wasLoggedOut,
        clearLoggedOutFlag,
        loginByEmail,
        registerAndLogin,
        loginWithRole,
        switchActiveRole,
        switchDemoUser,
        syncSessionName,
        logout,
      }}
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
