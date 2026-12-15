import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { User } from '../types';
import { apiFetch } from '../utils/api';

type Credentials = { email: string; password: string };
type SignupInput = Credentials & { name: string };

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (input: Credentials) => Promise<void>;
  signup: (input: SignupInput) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function authRequest(path: string, body?: Record<string, string>) {
  const response = await apiFetch(path, {
    method: body ? 'POST' : 'GET',
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json();
  if (!response.ok || !payload.success) throw new Error(payload.message || 'Authentication request failed.');
  return payload;
}

export const AuthProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authRequest('/api/auth/me').then((payload) => setUser(payload.user)).catch(() => setUser(null)).finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (input: Credentials) => {
    const payload = await authRequest('/api/auth/login', input);
    setUser(payload.user);
  }, []);
  const signup = useCallback(async (input: SignupInput) => {
    const payload = await authRequest('/api/auth/signup', input);
    setUser(payload.user);
  }, []);
  const logout = useCallback(async () => {
    await authRequest('/api/auth/logout', {});
    setUser(null);
  }, []);

  return <AuthContext.Provider value={{ user, loading, login, signup, logout }}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
};
