import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  ApiError,
  api,
  clearAuthToken,
  getAuthToken,
  setAuthToken,
} from '../lib/api';
import type { ActionResult, AuthSession, RoleName } from '../types/redigo';

const SESSION_STORAGE_KEY = 'redigo_auth_session';

const ROLE_PRIORITY: RoleName[] = ['admin', 'gor_manager', 'host', 'player'];

interface ApiAuthUser {
  user_id: number | string;
  name: string;
  email: string;
  phone_number?: string;
  created_at?: string;
  roles: RoleName[];
}

interface ApiAuthResponse {
  token: string;
  user: ApiAuthUser;
}

interface ApiMeResponse {
  user: ApiAuthUser;
  message?: string;
}

interface LoginResult {
  ok: boolean;
  error?: string;
  session?: AuthSession;
}

interface AuthContextValue {
  session: AuthSession | null;
  authLoading: boolean;
  wasLoggedOut: boolean;
  clearLoggedOutFlag: () => void;
  refreshSession: () => Promise<void>;
  loginByEmail: (email: string, password: string) => Promise<LoginResult>;
  registerAndLogin: (payload: {
    name: string;
    email: string;
    password: string;
    as_host?: boolean;
    host_reason?: string;
  }) => Promise<LoginResult>;
  updateOwnProfile: (payload: {
    name: string;
    phone_number: string;
    email?: string;
  }) => Promise<ActionResult<AuthSession>>;
  switchActiveRole: (role: RoleName) => boolean;
  switchDemoAccount: (email: string) => Promise<LoginResult>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function loadStoredSession(): AuthSession | null {
  if (!getAuthToken()) return null;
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
      return {
        ...parsed,
        phone_number: parsed.phone_number ?? '',
      };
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

function mapApiUserToSession(
  user: ApiAuthUser,
  preferredRole?: RoleName,
): AuthSession {
  const apiRoles: RoleName[] =
    Array.isArray(user.roles) && user.roles.length > 0 ? user.roles : ['player'];
  const activeRole =
    preferredRole && apiRoles.includes(preferredRole)
      ? preferredRole
      : resolveDefaultRole(apiRoles);
  return {
    user_id: Number(user.user_id),
    name: user.name,
    email: user.email,
    phone_number: user.phone_number ?? '',
    created_at: user.created_at,
    active_role: activeRole,
    roles: apiRoles,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() =>
    loadStoredSession(),
  );
  const [authLoading, setAuthLoading] = useState<boolean>(() =>
    Boolean(getAuthToken()),
  );
  const [wasLoggedOut, setWasLoggedOut] = useState(false);

  useEffect(() => {
    try {
      if (session) {
        window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        window.localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [session]);

  const refreshSession = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setSession(null);
      setAuthLoading(false);
      return;
    }

    setAuthLoading(true);
    try {
      const res = await api.get<ApiMeResponse>('/api/auth/me');
      if (res?.user) {
        setSession((prev) => mapApiUserToSession(res.user, prev?.active_role));
      }
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        clearAuthToken();
        setSession(null);
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const clearLoggedOutFlag = useCallback(() => {
    setWasLoggedOut(false);
  }, []);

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
        const nextSession = mapApiUserToSession(res.user);
        setAuthToken(res.token);
        setWasLoggedOut(false);
        setSession(nextSession);
        return { ok: true, session: nextSession };
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : 'Gagal terhubung ke server backend.';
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
          host_reason: payload.as_host
            ? payload.host_reason?.trim() || undefined
            : undefined,
        });
        const nextSession = mapApiUserToSession(res.user);
        setAuthToken(res.token);
        setWasLoggedOut(false);
        setSession(nextSession);
        return { ok: true, session: nextSession };
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : 'Gagal terhubung ke server backend.';
        return { ok: false, error: message };
      }
    },
    [],
  );

  const updateOwnProfile = useCallback(
    async (payload: {
      name: string;
      phone_number: string;
      email?: string;
    }): Promise<ActionResult<AuthSession>> => {
      try {
        const res = await api.put<ApiMeResponse>('/api/auth/me', {
          name: payload.name,
          phone_number: payload.phone_number,
          email: payload.email?.trim() || undefined,
        });
        const nextSession = mapApiUserToSession(res.user, session?.active_role);
        setSession(nextSession);
        return { ok: true, data: nextSession };
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : 'Gagal menyimpan perubahan profil.';
        return { ok: false, error: message };
      }
    },
    [session?.active_role],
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
        const nextSession = mapApiUserToSession(res.user);
        setAuthToken(res.token);
        setWasLoggedOut(false);
        setSession(nextSession);
        return { ok: true, session: nextSession };
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : 'Gagal terhubung ke server backend.';
        return { ok: false, error: message };
      }
    },
    [],
  );

  const logout = useCallback(() => {
    clearAuthToken();
    setWasLoggedOut(true);
    setSession(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        authLoading,
        wasLoggedOut,
        clearLoggedOutFlag,
        refreshSession,
        loginByEmail,
        registerAndLogin,
        updateOwnProfile,
        switchActiveRole,
        switchDemoAccount,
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
