import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await api.get('/auth/me');
      setUser(data.authenticated ? data.user : null);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => { refresh().finally(() => setIsLoading(false)); }, [refresh]);

  const login = useCallback(async (mobileNo, role = 'customer') => {
    const data = await api.post('/auth/login', { mobileNo, role });
    setUser(data.user);
    return data;
  }, []);

  const logout = useCallback(async () => {
    try { await api.post('/auth/logout'); } catch { /* cookie may already be gone */ }
    setUser(null);
  }, []);

  const value = useMemo(() => ({
    user, isAuthenticated: Boolean(user), isLoading, login, logout, updateUser: setUser, refresh,
  }), [user, isLoading, login, logout, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
