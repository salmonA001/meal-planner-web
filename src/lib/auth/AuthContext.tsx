'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { UserPublic } from '@/lib/types';
import { api } from '@/lib/api/client';

interface AuthContextType {
  user: UserPublic | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    try {
      const data = await api<UserPublic>('/users/me');
      setUser(data);
    } catch {
      setUser(null);
    }
  };

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    await api<{ access_token: string }>('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    await refresh();
  };

  const register = async (email: string, password: string) => {
    await api<{ access_token: string }>('/auth/register', {
      method: 'POST',
      body: { email, password },
    });
    await refresh();
  };

  const logout = async () => {
    await api('/auth/logout', { method: 'POST' });
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}