import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { ROLE_LABELS } from '../data/mock';
import {
  ApiError,
  api,
  clearAuthToken,
  getAuthToken,
  setAuthToken,
} from '../lib/api';
import type { AuthSession, RoleName } from '../types/redigo';
import { useRedigo } from './RedigoContext';

const SESSION_STORAGE_KEY = 'redigo_mock_session';

const ROLE_PRIORITY: RoleName[] = ['admin', 'gor_manager', 'host', 'player'];

interface ApiAuthUser {
  user_id: number;
  name: string;
  email: string;
  phone_number?: string;
  roles: RoleName[];
}

interface ApiAuthResponse {
  token: string;
  user: ApiAuthUser;
}

interface ApiMeResponse {
  user: ApiAuthUser;
}

interface LoginResult {
  ok: boolean;
  error?: string;
  session?: AuthSession;
}

interface AuthContextValue {
  session: AuthSession | null;
  wasLoggedOut: boolean;
  clearLoggedOutFlag: () => void;
  loginByEmail: (email: string, password: string) => Promise<LoginResult>;
  registerAndLogin: (payload: {
    name: string;
    email: string;
    password: string;
    as_host?: boolean;
    host_reason?: string;
  }) => Promise<LoginResult>;
  loginWithRole: (email: string, role: RoleName) => LoginResult;
  switchActiveRole: (role: RoleName) => boolean;
  switchDemoAccount: (email: string) => Promise<LoginResult>;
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

function notifyAuthChanged(): void {
  window.dispatchEvent(new Event('redigo:auth-changed'));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { users, roles: allRoles, userRoles } = useRedigo();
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

  // Restore / validate session from GET /api/auth/me when a JWT token exists
  useEffect(() => {
    const token = getAuthToken();
    if (!token) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await api.get<ApiMeResponse>('/api/auth/me');
        if (cancelled || !res?.user) return;
        const apiRoles: RoleName[] =
          Array.isArray(res.user.roles) && res.user.roles.length > 0
            ? res.user.roles
            : ['player'];
        setSession((prev) => {
          const preferred =
            prev && apiRoles.includes(prev.active_role)
              ? prev.active_role
              : resolveDefaultRole(apiRoles);
          return {
            user_id: Number(res.user.user_id),
            name: res.user.name,
            email: res.user.email,
            active_role: preferred,
            roles: apiRoles,
          };
        });
        notifyAuthChanged();
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          clearAuthToken();
          setSession(null);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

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
    async (email: string, password: string): Promise<LoginResult> => {
      const normalized = email.trim().toLowerCase();
      if (!normalized) {
        return { ok: false, error: 'Masukkan alamat email terlebih dahulu.' };
      }
      if (!password.trim()) {
        return { ok: false, error: 'Masukkan password terlebih dahulu.' };
      }

      try {
        const res = await api.post<ApiAuthResponse>('/api/auth/login', {
          email: normalized,
          password,
        });
        const ownedRoles: RoleName[] =
          Array.isArray(res.user.roles) && res.user.roles.length > 0
            ? res.user.roles
            : ['player'];
        const nextSession: AuthSession = {
          user_id: Number(res.user.user_id),
          name: res.user.name,
          email: res.user.email,
          active_role: resolveDefaultRole(ownedRoles),
          roles: ownedRoles,
        };
        setAuthToken(res.token);
        setWasLoggedOut(false);
        setSession(nextSession);
        notifyAuthChanged();
        return { ok: true, session: nextSession };
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : 'Gagal terhubung ke server backend. Pastikan backend berjalan.';
        return { ok: false, error: message };
      }
    },
    [],
  );

  const registerAndLogin = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      as_host?: boolean;
      host_reason?: string;
    }): Promise<LoginResult> => {
      if (payload.password.length < 6) {
        return {
          ok: false,
          error: 'Password minimal harus terdiri dari 6 karakter.',
        };
      }

      try {
        const res = await api.post<ApiAuthResponse>('/api/auth/register', {
          name: payload.name,
          email: payload.email,
          password: payload.password,
          as_host: Boolean(payload.as_host),
          host_reason: payload.as_host ? payload.host_reason?.trim() || undefined : undefined,
        });
        const ownedRoles: RoleName[] =
          Array.isArray(res.user.roles) && res.user.roles.length > 0
            ? res.user.roles
            : ['player'];
        const nextSession: AuthSession = {
          user_id: Number(res.user.user_id),
          name: res.user.name,
          email: res.user.email,
          active_role: resolveDefaultRole(ownedRoles),
          roles: ownedRoles,
        };
        setAuthToken(res.token);
        setWasLoggedOut(false);
        setSession(nextSession);
        notifyAuthChanged();
        return { ok: true, session: nextSession };
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : 'Gagal terhubung ke server backend. Pastikan backend berjalan.';
        return { ok: false, error: message };
      }
    },
    [],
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

  const switchDemoAccount = useCallback(
    async (email: string): Promise<LoginResult> => {
      const normalized = email.trim().toLowerCase();
      try {
        const res = await api.post<ApiAuthResponse>('/api/auth/login', {
          email: normalized,
          password: '',
        });
        const ownedRoles: RoleName[] =
          Array.isArray(res.user.roles) && res.user.roles.length > 0
            ? res.user.roles
            : ['player'];
        const nextSession: AuthSession = {
          user_id: Number(res.user.user_id),
          name: res.user.name,
          email: res.user.email,
          active_role: resolveDefaultRole(ownedRoles),
          roles: ownedRoles,
        };
        setAuthToken(res.token);
        setWasLoggedOut(false);
        setSession(nextSession);
        notifyAuthChanged();
        return { ok: true, session: nextSession };
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : 'Gagal terhubung ke server backend. Pastikan backend berjalan.';
        return { ok: false, error: message };
      }
    },
    [],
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
    clearAuthToken();
    setWasLoggedOut(true);
    setSession(null);
    notifyAuthChanged();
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
        switchDemoAccount,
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
