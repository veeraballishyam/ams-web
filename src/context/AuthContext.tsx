import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { amsService } from '../api/amsService';
import { registerUnauthorizedHandler } from '../api/client';
import { clearSession, getCurrentMockSession } from '../api/mockDb';
import type { AuthSession, User } from '../types/ams';
import { useToast } from './ToastContext';

interface AuthContextValue {
  user: User | null;
  session: AuthSession | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshKey: number;
  bumpRefresh: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => getCurrentMockSession());
  const [isLoading, setIsLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const navigate = useNavigate();
  const toast = useToast();

  const bumpRefresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    registerUnauthorizedHandler((reason) => {
      clearSession();
      setSession(null);
      toast.error('Session expired (401)', reason);
      navigate('/login?reason=expired', { replace: true });
    });
    return () => registerUnauthorizedHandler(null);
  }, [navigate, toast]);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    setIsLoading(true);
    try {
      const nextSession = (await amsService.login(email, password)) as AuthSession;
      setSession(nextSession);
      return nextSession.user;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await amsService.logout();
    clearSession();
    setSession(null);
    navigate('/login', { replace: true });
  }, [navigate]);

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        session,
        isAuthenticated: Boolean(session?.user),
        isLoading,
        login,
        logout,
        refreshKey,
        bumpRefresh,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
