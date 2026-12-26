import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, X } from 'lucide-react';
import { useAuth } from './AuthContext';
import { apiBaseUrl } from '../services/api';
import { getNotifications, markNotificationsRead, pollNotifications } from '../services/tournamentService';
import { getNotificationMeta, getNotificationRoute } from '../utils/notificationRoute';
import {
  getWebPushPermission,
  sendTestPhoneNotification,
  subscribeToPushNotifications,
} from '../utils/pushNotifications';
import { getAuthStorage, isNativeApp } from '../utils/storage';

const NotificationContext = createContext(null);
const POLL_INTERVAL_MS = 45000;
const HIDDEN_NATIVE_POLL_MS = 90000;
const SOUND_MUTE_KEY = 'nexus_notification_sound_muted';
const MAX_VISIBLE_TOASTS = 4;

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [unreadCount, setUnreadCount] = useState(0);
  const [recentNotifications, setRecentNotifications] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [phonePermission, setPhonePermission] = useState(() => getWebPushPermission());
  const [soundMuted, setSoundMuted] = useState(() => {
    try {
      return window.localStorage.getItem(SOUND_MUTE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const lastSeenIdRef = useRef(null);
  const initializedRef = useRef(false);
  const userInteractedRef = useRef(false);
  const recentActionTitlesRef = useRef(new Map());
  const toastCounterRef = useRef(0);
  const androidPermissionAskedRef = useRef(false);
  const lastPollAtRef = useRef(0);

  const refreshPhonePermission = useCallback(() => {
    if (isNativeApp() && window.NexusAndroid?.getPermissionStatus) {
      setPhonePermission(window.NexusAndroid.getPermissionStatus());
    } else {
      setPhonePermission(getWebPushPermission());
    }
  }, []);

  // Expose SPA navigator for tapped Android notification intents
  useEffect(() => {
    window.__nexusNavigate = (route) => {
      if (route && typeof route === 'string') {
        navigate(route);
      }
    };
    if (window.__nexusPendingRoute) {
      const pending = window.__nexusPendingRoute;
      delete window.__nexusPendingRoute;
      navigate(pending);
    }
    window.addEventListener('nexus:android-permission', refreshPhonePermission);
    return () => {
      window.removeEventListener('nexus:android-permission', refreshPhonePermission);
      if (window.__nexusNavigate) delete window.__nexusNavigate;
    };
  }, [navigate, refreshPhonePermission]);

  // Track first user interaction so subtle Web Audio chime never triggers autoplay warnings
  useEffect(() => {
    const unlock = () => {
      userInteractedRef.current = true;
    };
    window.addEventListener('pointerdown', unlock, { passive: true, once: true });
    window.addEventListener('keydown', unlock, { passive: true, once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const syncAndroidBridge = useCallback(
    (latestIdValue = 0) => {
      if (!isNativeApp() || !window.NexusAndroid?.syncAuth) return;
      const token = getAuthStorage().getItem('token') || '';
      const role = user?.role || '';
      window.NexusAndroid.syncAuth(token, role, apiBaseUrl, Number(latestIdValue || 0));
      refreshPhonePermission();

      if (token && role === 'USER' && !androidPermissionAskedRef.current) {
        const status = window.NexusAndroid.getPermissionStatus?.() || 'prompt';
        if (status !== 'granted' && window.NexusAndroid.requestPermission) {
          androidPermissionAskedRef.current = true;
          window.NexusAndroid.requestPermission();
        }
      }
    },
    [user?.role, refreshPhonePermission]
  );

  const playChime = useCallback(() => {
    if (soundMuted || !userInteractedRef.current || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(740, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(988, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.24);
      osc.onended = () => ctx.close().catch(() => {});
    } catch {
      // Audio unavailable
    }
  }, [soundMuted]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notifyToast = useCallback(
    ({ type = 'INFO', title = 'Notification', message = '', route = null, duration = 4500, fromAction = false, withSound = false }) => {
      const cleanTitle = String(title || 'Notification').trim();
      const cleanMessage = String(message || '').trim();
      if (!cleanMessage && !cleanTitle) return;

      if (fromAction) {
        const key = `${cleanTitle.toLowerCase()}::${cleanMessage.toLowerCase()}`;
        recentActionTitlesRef.current.set(key, Date.now());
      }

      const id = `toast-${++toastCounterRef.current}`;
      const entry = { id, type, title: cleanTitle, message: cleanMessage, route };
      setToasts((prev) => [entry, ...prev].slice(0, MAX_VISIBLE_TOASTS));

      if (withSound) {
        playChime();
      }

      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, duration);
    },
    [playChime]
  );

  const isDuplicateOfRecentAction = useCallback((item) => {
    const now = Date.now();
    for (const [key, ts] of recentActionTitlesRef.current.entries()) {
      if (now - ts > 6000) recentActionTitlesRef.current.delete(key);
    }
    const itemTitle = (item?.title || '').toLowerCase();
    const itemMessage = (item?.message || '').toLowerCase();
    for (const key of recentActionTitlesRef.current.keys()) {
      const [actionTitle, actionMsg] = key.split('::');
      if (
        (actionMsg && itemTitle && actionMsg.includes(itemTitle)) ||
        (actionTitle && itemMessage && actionTitle === itemMessage) ||
        (actionMsg && itemMessage && actionMsg === itemMessage)
      ) {
        return true;
      }
    }
    return false;
  }, []);

  const syncFullCenter = useCallback(async () => {
    if (user?.role !== 'USER') {
      setUnreadCount(0);
      setRecentNotifications([]);
      lastSeenIdRef.current = null;
      initializedRef.current = false;
      syncAndroidBridge(0);
      return;
    }

    try {
      const data = await getNotifications();
      const list = Array.isArray(data?.notifications) ? data.notifications : [];
      const count = Number(data?.unreadCount || 0);
      setRecentNotifications(list);
      setUnreadCount(count);
      const topId = list.length > 0 ? Number(list[0].id || 0) : 0;
      const prevSessionKey = user?.id ? `nexus_last_notif_${user.id}` : null;
      let storedHandledId = 0;
      if (prevSessionKey && isNativeApp()) {
        try {
          storedHandledId = Number(window.localStorage.getItem(prevSessionKey) || 0);
        } catch {
          storedHandledId = 0;
        }
      }

      lastSeenIdRef.current = Math.max(lastSeenIdRef.current || 0, topId);
      initializedRef.current = true;
      syncAndroidBridge(storedHandledId > 0 ? storedHandledId : lastSeenIdRef.current);

      if (isNativeApp() && prevSessionKey) {
        if (storedHandledId > 0 && topId > storedHandledId && window.NexusAndroid?.showNotification) {
          const missed = list
            .filter((n) => !n.seen && Number(n.id || 0) > storedHandledId)
            .slice(0, 3)
            .reverse();
          missed.forEach((item) => {
            window.NexusAndroid.showNotification(
              Number(item.id || 0),
              item.title,
              item.message,
              getNotificationRoute(item)
            );
          });
        }
        try {
          if (topId > 0) window.localStorage.setItem(prevSessionKey, String(topId));
        } catch {
          // ignore storage errors
        }
      }
      refreshPhonePermission();
    } catch {
      // Non-fatal background sync error
    }
  }, [user?.role, user?.id, syncAndroidBridge, refreshPhonePermission]);

  const pollUpdates = useCallback(async () => {
    if (user?.role !== 'USER') return;
    const isHidden = typeof document !== 'undefined' && document.visibilityState !== 'visible';
    const nativeApp = isNativeApp();
    if (!nativeApp && isHidden) return;
    if (nativeApp && isHidden && Date.now() - lastPollAtRef.current < HIDDEN_NATIVE_POLL_MS) {
      return;
    }

    if (!initializedRef.current || lastSeenIdRef.current === null) {
      await syncFullCenter();
      return;
    }

    lastPollAtRef.current = Date.now();
    try {
      let res = null;
      try {
        res = await pollNotifications(lastSeenIdRef.current);
      } catch {
        // Fallback to /notifications when backend /poll isn't deployed yet
        const centerData = await getNotifications();
        const list = Array.isArray(centerData?.notifications) ? centerData.notifications : [];
        const prevSeen = Number(lastSeenIdRef.current || 0);
        const incomingDesc = list.filter((n) => Number(n.id || 0) > prevSeen);
        const topId = list.length > 0 ? Number(list[0].id || 0) : prevSeen;
        res = {
          unreadCount: Number(centerData?.unreadCount || 0),
          latestId: topId,
          newNotifications: [...incomingDesc].reverse(),
        };
      }
      if (!res) return;

      setUnreadCount(Number(res.unreadCount || 0));
      const incoming = Array.isArray(res.newNotifications) ? res.newNotifications : [];
      if (incoming.length > 0) {
        setRecentNotifications((prev) => {
          const existingIds = new Set(prev.map((n) => n.id));
          const freshOnes = incoming.filter((n) => !existingIds.has(n.id)).reverse();
          return [...freshOnes, ...prev].slice(0, 25);
        });

        let shouldSound = false;
        incoming.slice(-5).forEach((item) => {
          if (!isDuplicateOfRecentAction(item)) {
            shouldSound = true;
            const route = getNotificationRoute(item);
            notifyToast({
              type: item.type || 'UPDATE',
              title: item.title,
              message: item.message,
              route,
              duration: 5500,
              withSound: false,
            });
            if (nativeApp && window.NexusAndroid?.showNotification) {
              window.NexusAndroid.showNotification(Number(item.id || 0), item.title, item.message, route);
            }
          }
        });
        if (shouldSound) {
          playChime();
          if (typeof navigator !== 'undefined' && navigator.vibrate) {
            try {
              navigator.vibrate([40, 30, 40]);
            } catch {
              // Ignore vibration restrictions
            }
          }
        }
        window.dispatchEvent(new CustomEvent('notifications:incoming', { detail: incoming }));
      }

      if (res.latestId) {
        lastSeenIdRef.current = Math.max(lastSeenIdRef.current || 0, Number(res.latestId));
        if (nativeApp && window.NexusAndroid?.updateLastSeenId) {
          window.NexusAndroid.updateLastSeenId(lastSeenIdRef.current);
        }
        if (nativeApp && user?.id) {
          try {
            window.localStorage.setItem(`nexus_last_notif_${user.id}`, String(lastSeenIdRef.current));
          } catch {
            // ignore storage errors
          }
        }
      }
    } catch {
      // Silent background polling failure
    }
  }, [user?.role, syncFullCenter, isDuplicateOfRecentAction, notifyToast, playChime]);

  const markAllRead = useCallback(async () => {
    if (user?.role !== 'USER') return;
    try {
      await markNotificationsRead();
      setUnreadCount(0);
      setRecentNotifications((prev) => prev.map((item) => ({ ...item, seen: true })));
      window.dispatchEvent(new Event('notifications:read'));
    } catch {
      // Ignore read errors
    }
  }, [user?.role]);

  const toggleSound = useCallback(() => {
    setSoundMuted((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SOUND_MUTE_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const enablePhoneNotifications = useCallback(async () => {
    const result = await subscribeToPushNotifications(true);
    refreshPhonePermission();
    if (result?.status === 'granted') {
      notifyToast({
        type: 'SUCCESS',
        title: 'Phone Alerts Enabled',
        message: 'You will now receive phone status-bar notifications with update previews.',
      });
    } else if (result?.message) {
      notifyToast({
        type: result.status === 'denied' ? 'ERROR' : 'INFO',
        title: 'Phone Notifications',
        message: result.message,
      });
    }
    return result;
  }, [refreshPhonePermission, notifyToast]);

  const sendTestAlert = useCallback(async () => {
    try {
      const data = await sendTestPhoneNotification();
      notifyToast({
        type: 'SUCCESS',
        title: 'Test Sent',
        message: data?.message || 'Check your phone notification shade!',
      });
    } catch (err) {
      notifyToast({
        type: 'ERROR',
        title: 'Test Failed',
        message: err?.message || 'Unable to send test notification.',
      });
    }
  }, [notifyToast]);

  // Listen for app-wide toast and refresh events
  useEffect(() => {
    const onToast = (event) => {
      if (event?.detail) {
        notifyToast(event.detail);
      }
    };
    const onRefresh = () => {
      pollUpdates();
    };
    const onRead = () => {
      setUnreadCount(0);
      setRecentNotifications((prev) => prev.map((item) => ({ ...item, seen: true })));
    };

    window.addEventListener('app:toast', onToast);
    window.addEventListener('notifications:refresh', onRefresh);
    window.addEventListener('notifications:read', onRead);
    return () => {
      window.removeEventListener('app:toast', onToast);
      window.removeEventListener('notifications:refresh', onRefresh);
      window.removeEventListener('notifications:read', onRead);
    };
  }, [notifyToast, pollUpdates]);

  // Initial sync + visibility-aware live polling (Players only)
  useEffect(() => {
    if (user?.role !== 'USER') {
      setUnreadCount(0);
      setRecentNotifications([]);
      lastSeenIdRef.current = null;
      initializedRef.current = false;
      androidPermissionAskedRef.current = false;
      syncAndroidBridge(0);
      return;
    }

    initializedRef.current = false;
    lastSeenIdRef.current = null;
    syncFullCenter();

    const interval = window.setInterval(pollUpdates, POLL_INTERVAL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        pollUpdates();
        refreshPhonePermission();
      }
    };
    const onOnline = () => pollUpdates();

    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [user?.id, user?.role, syncFullCenter, pollUpdates, syncAndroidBridge, refreshPhonePermission]);

  const value = useMemo(
    () => ({
      unreadCount,
      recentNotifications,
      soundMuted,
      phonePermission,
      toggleSound,
      notifyToast,
      syncFullCenter,
      markAllRead,
      enablePhoneNotifications,
      sendTestAlert,
    }),
    [
      unreadCount,
      recentNotifications,
      soundMuted,
      phonePermission,
      toggleSound,
      notifyToast,
      syncFullCenter,
      markAllRead,
      enablePhoneNotifications,
      sendTestAlert,
    ]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}

      {/* Global Floating In-App Notification Popups */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-3 top-3 z-50 flex flex-col gap-2 sm:inset-x-auto sm:right-4 sm:top-4 sm:w-96"
        >
          {toasts.map((toast) => {
            const meta = getNotificationMeta(toast.type);
            const handleOpen = () => {
              dismissToast(toast.id);
              if (toast.route) {
                navigate(toast.route);
              }
            };

            return (
              <div
                key={toast.id}
                role={toast.route ? 'button' : 'status'}
                tabIndex={toast.route ? 0 : -1}
                onClick={toast.route ? handleOpen : undefined}
                onKeyDown={toast.route ? (e) => e.key === 'Enter' && handleOpen() : undefined}
                className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 shadow-2xl backdrop-blur-md transition duration-200 ${meta.toastClass} ${
                  toast.route ? 'cursor-pointer hover:brightness-110 active:scale-[0.99]' : ''
                }`}
              >
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10">
                  <Bell className={`h-4 w-4 ${meta.accentText}`} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-xs font-black uppercase tracking-wide text-white">
                      {toast.title}
                    </p>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.chip}`}>
                      {meta.label}
                    </span>
                  </div>
                  {toast.message && (
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-200">
                      {toast.message}
                    </p>
                  )}
                  {toast.route && (
                    <p className={`mt-1 text-[10px] font-bold uppercase tracking-wider ${meta.accentText}`}>
                      Tap to open →
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  aria-label="Close popup"
                  onClick={(e) => {
                    e.stopPropagation();
                    dismissToast(toast.id);
                  }}
                  className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </NotificationContext.Provider>
  );
}

export const useNotifications = () => useContext(NotificationContext);
