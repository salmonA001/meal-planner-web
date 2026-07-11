'use client';

import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { authApi } from '@/lib/api/client';
import { UserPublic } from '@/lib/types';

interface AuthContextType {
  user: UserPublic | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  updateProfile: (profile: any) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await authApi.me();
      setUser(data);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const signIn = async (email: string, password: string) => {
    await authApi.login(email, password);
    await refresh();
  };

  const signUp = async (email: string, password: string) => {
    await authApi.register(email, password);
    await refresh();
  };

  const signOut = async () => {
    await authApi.logout();
    setUser(null);
  };

  const updateProfile = async (profile: any) => {
    const data = await authApi.updateProfile(profile);
    setUser(data);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut, refresh, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}