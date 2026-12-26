import axios from 'axios';
import { getAuthStorage } from '../utils/storage';

export const apiBaseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8080/api';

const api = axios.create({
  baseURL: apiBaseUrl,
  timeout: 60000,
});

api.interceptors.request.use((config) => {
  const token = getAuthStorage().getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const SILENT_TOAST_PATHS = ['/auth/refresh', '/notifications/read', '/notifications/poll', '/push/', '/community/messages/send'];

const actionMetaForRequest = (method, url, data) => {
  const path = url || '';
  if (data && typeof data === 'object' && typeof data.message === 'string' && data.message.trim()) {
    if (path.includes('/wallet/')) return { type: 'PAYMENT', title: 'Wallet Update', message: data.message };
    if (path.includes('/matches/') || path.includes('/controller/matches/')) return { type: 'MATCH', title: 'Match Update', message: data.message };
    if (path.includes('/community/')) return { type: 'MESSAGE', title: 'Community', message: data.message };
    if (path.includes('/master/') || path.includes('/admin/')) return { type: 'UPDATE', title: 'Action Completed', message: data.message };
    return { type: 'SUCCESS', title: 'Success', message: data.message };
  }
  if (path.includes('/auth/login')) return { type: 'ACCOUNT', title: 'Signed In', message: 'Welcome back to Nexus eSports!' };
  if (path.includes('/profile')) return { type: 'ACCOUNT', title: 'Profile Saved', message: 'Your profile changes have been saved.' };
  if (path.includes('/help/tickets')) return { type: 'SUPPORT', title: 'Support Ticket Created', message: 'Your request was sent to Master Controller.' };
  if (path.includes('/master/help/respond')) return { type: 'SUPPORT', title: 'Reply Sent', message: 'Support response saved for the player.' };
  if (path.includes('/master/help/updates')) return { type: 'UPDATE', title: 'Update Broadcast', message: 'Players notified with your update.' };
  if (path.includes('/matches/create')) return { type: 'MATCH', title: 'Match Created', message: 'New match is now live for players.' };
  if (path.includes('/master/qr')) return { type: 'PAYMENT', title: 'Payment QR Updated', message: 'Deposit QR updated for players.' };
  if (method === 'delete') return { type: 'SUCCESS', title: 'Deleted', message: 'Item removed successfully.' };
  return { type: 'SUCCESS', title: 'Action Completed', message: 'Changes saved successfully.' };
};

const emitActionToast = (detail) => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('app:toast', { detail }));
};

api.interceptors.response.use(
  (response) => {
    const config = response?.config || {};
    const method = (config.method || 'get').toLowerCase();
    const url = config.url || '';
    const isMutation = method === 'post' || method === 'put' || method === 'delete';
    const skip = config.silentToast || SILENT_TOAST_PATHS.some((p) => url.includes(p));

    if (isMutation && !skip) {
      const meta = actionMetaForRequest(method, url, response.data);
      emitActionToast({ ...meta, fromAction: true });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('notifications:refresh'));
      }
    }
    return response;
  },
  (error) => {
    const config = error?.config || {};
    const method = (config.method || 'get').toLowerCase();
    const url = config.url || '';
    const isMutation = method === 'post' || method === 'put' || method === 'delete';
    const skip = config.silentToast || SILENT_TOAST_PATHS.some((p) => url.includes(p));

    if (error.response) {
      const data = error.response.data;
      let message = 'Request failed';
      if (typeof data === 'string' && data.trim()) {
        message = data;
      } else if (data && typeof data === 'object') {
        message = data.error || data.message || (data.status ? `Server error (status ${data.status})` : 'Request failed');
      } else if (error.response.status) {
        message = `Server error (${error.response.status})`;
      }
      if (isMutation && !skip) {
        emitActionToast({ type: 'ERROR', title: 'Action Failed', message });
      }
      return Promise.reject(new Error(message));
    }

    if (error.request) {
      const msg = 'Cannot connect to the backend. Please check your network or server status.';
      if (isMutation && !skip) {
        emitActionToast({ type: 'ERROR', title: 'Network Error', message: msg });
      }
      return Promise.reject(new Error(msg));
    }

    const msg = error.message || 'Request failed';
    if (isMutation && !skip) {
      emitActionToast({ type: 'ERROR', title: 'Error', message: msg });
    }
    return Promise.reject(new Error(msg));
  }
);

let lastWarmupAt = 0;
const WARMUP_COOLDOWN_MS = 5 * 60 * 1000;

export const warmupBackend = () => {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  if (now - lastWarmupAt < WARMUP_COOLDOWN_MS) return;
  lastWarmupAt = now;
  try {
    const pingUrl = apiBaseUrl.replace(/\/+$/, '') + '/ping';
    fetch(pingUrl, { mode: 'cors', cache: 'no-store' }).catch(() => {
      // Non-blocking background ping to wake Render instance without touching the database
    });
  } catch {
    // Non-blocking fail-safe
  }
};

export default api;
