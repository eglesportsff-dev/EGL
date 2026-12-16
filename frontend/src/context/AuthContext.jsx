import { createContext, useContext, useMemo, useRef, useState, useEffect } from 'react';
import * as authService from '../services/authService';
import { subscribeToPushNotifications } from '../utils/pushNotifications';

const AuthContext = createContext(null);
const REFRESH_INTERVAL_MS = 60 * 60 * 1000;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const raw = sessionStorage.getItem('user');
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      sessionStorage.removeItem('user');
      sessionStorage.removeItem('token');
      return null;
    }
  });
  const lastRefreshAtRef = useRef(0);

  useEffect(() => {
    if (user?.id) {
      subscribeToPushNotifications().catch(err => console.warn(err));
    }
  }, [user?.id]);

  // Keep the open-tab session fresh automatically without ever forcing logout
  useEffect(() => {
    const token = sessionStorage.getItem('token');
    if (!user?.id || !token) return;

    let cancelled = false;
    const silentRefresh = () => {
      const currentToken = sessionStorage.getItem('token');
      if (!currentToken) return;
      if (Date.now() - lastRefreshAtRef.current < REFRESH_INTERVAL_MS) return;

      lastRefreshAtRef.current = Date.now();
      authService.refreshSession()
        .then((data) => {
          if (cancelled || !data?.token || !sessionStorage.getItem('token')) return;
          sessionStorage.setItem('token', data.token);
          sessionStorage.setItem('user', JSON.stringify(data));
          setUser((prev) => {
            if (!prev) return data;
            const changed =
              prev.username !== data.username ||
              prev.upiId !== data.upiId ||
              prev.role !== data.role ||
              prev.gameUid !== data.gameUid ||
              prev.email !== data.email;
            return changed ? data : prev;
          });
        })
        .catch(() => {
          // Never auto-logout the user; user stays logged in until closing the tab or clicking Logout
        });
    };

    silentRefresh();
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        silentRefresh();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user?.id]);

  const signIn = async (payload) => {
    const data = await authService.login(payload);
    lastRefreshAtRef.current = Date.now();
    sessionStorage.setItem('token', data.token);
    sessionStorage.setItem('user', JSON.stringify(data));
    setUser(data);
    return data;
  };

  const logout = () => {
    lastRefreshAtRef.current = 0;
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');
    setUser(null);
  };

  const updateUser = (updatedFields) => {
    setUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...updatedFields };
      sessionStorage.setItem('user', JSON.stringify(updated));
      return updated;
    });
  };

  const value = useMemo(() => ({ user, signIn, logout, updateUser, isAuthed: Boolean(user) }), [user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
