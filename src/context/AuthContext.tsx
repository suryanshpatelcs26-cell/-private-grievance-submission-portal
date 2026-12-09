import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setApiAuthToken } from '../services/api';
import type { UserProfile } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  needsAdminSetup: boolean;
  refreshUser: () => Promise<void>;
  refreshSetupStatus: () => Promise<void>;
  setSession: (user: UserProfile, token: string) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);

  const refreshSetupStatus = useCallback(async () => {
    try {
      const data = await apiRequest<{ needsAdminSetup: boolean }>('/api/auth/setup-status');
      setNeedsAdminSetup(data.needsAdminSetup);
    } catch {
      // ignore
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: UserProfile }>('/api/auth/me');
      setUser(data.user);
    } catch {
      setUser(null);
      setApiAuthToken(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await Promise.all([refreshUser(), refreshSetupStatus()]);
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [refreshUser, refreshSetupStatus]);

  const setSession = useCallback((nextUser: UserProfile, token: string) => {
    setApiAuthToken(token);
    setUser(nextUser);
    setNeedsAdminSetup(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // clear client state regardless
    }
    setApiAuthToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        needsAdminSetup,
        refreshUser,
        refreshSetupStatus,
        setSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
