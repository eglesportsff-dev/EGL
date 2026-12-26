import { createContext, useContext, useMemo, useRef, useState, useEffect } from 'react';
import * as authService from '../services/authService';
import { subscribeToPushNotifications } from '../utils/pushNotifications';
import { clearClientCache } from '../utils/clientCache';
import { getAuthStorage, isNativeApp } from '../utils/storage';

const AuthContext = createContext(null);
const REFRESH_INTERVAL_MS = 60 * 60 * 1000;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const storage = getAuthStorage();
    const raw = storage.getItem('user');
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      storage.removeItem('user');
      storage.removeItem('token');
      return null;
    }
  });
  const lastRefreshAtRef = useRef(0);

  useEffect(() => {
    if (user?.id && user?.role === 'USER' && !isNativeApp()) {
      subscribeToPushNotifications(false).catch((err) => console.warn(err));
    }
  }, [user?.id, user?.role]);

  // Keep the open-tab / app session fresh automatically without ever forcing logout
  useEffect(() => {
    const storage = getAuthStorage();
    const token = storage.getItem('token');
    if (!user?.id || !token) return;

    let cancelled = false;
    const silentRefresh = () => {
      const currentStorage = getAuthStorage();
      const currentToken = currentStorage.getItem('token');
      if (!currentToken) return;
      if (Date.now() - lastRefreshAtRef.current < REFRESH_INTERVAL_MS) return;

      lastRefreshAtRef.current = Date.now();
      authService.refreshSession()
        .then((data) => {
          if (cancelled || !data?.token || !currentStorage.getItem('token')) return;
          currentStorage.setItem('token', data.token);
          currentStorage.setItem('user', JSON.stringify(data));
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
    clearClientCache();
    const data = await authService.login(payload);
    const storage = getAuthStorage();
    lastRefreshAtRef.current = Date.now();
    storage.setItem('token', data.token);
    storage.setItem('user', JSON.stringify(data));
    setUser(data);
    return data;
  };

  const logout = () => {
    clearClientCache();
    const storage = getAuthStorage();
    lastRefreshAtRef.current = 0;
    storage.removeItem('token');
    storage.removeItem('user');
    setUser(null);
  };

  const updateUser = (updatedFields) => {
    setUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...updatedFields };
      getAuthStorage().setItem('user', JSON.stringify(updated));
      return updated;
    });
  };

  const value = useMemo(() => ({ user, signIn, logout, updateUser, isAuthed: Boolean(user) }), [user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
