import api from '../services/api';
import { isNativeApp } from './storage';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function getWebPushPermission() {
  if (typeof window === 'undefined') return 'unsupported';
  if (isNativeApp()) return 'native';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function subscribeToPushNotifications(interactive = false) {
  if (isNativeApp()) {
    if (window.NexusAndroid?.getPermissionStatus) {
      if (interactive && window.NexusAndroid.requestPermission) {
        window.NexusAndroid.requestPermission();
      }
      return { status: window.NexusAndroid.getPermissionStatus() };
    }
    return { status: 'native' };
  }

  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window) || typeof Notification === 'undefined') {
    return { status: 'unsupported', message: 'Push notifications are not supported on this browser.' };
  }

  try {
    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }
    if (permission !== 'granted') {
      return {
        status: permission,
        message: permission === 'denied'
          ? 'Notifications are blocked in browser site settings. Enable them to get phone alerts.'
          : 'Allow notifications when prompted to receive phone alerts.',
      };
    }

    const registration = await navigator.serviceWorker.ready;
    const vapidKeyRes = await api.get('/push/vapid-public-key');
    const vapidPublicKey = vapidKeyRes.data?.publicKey;
    if (!vapidPublicKey) {
      throw new Error('VAPID public key not found on backend');
    }

    const convertedVapidKey = urlBase64ToUint8Array(vapidPublicKey);
    let subscription = await registration.pushManager.getSubscription();
    if (subscription?.options?.applicationServerKey) {
      const existingBytes = new Uint8Array(subscription.options.applicationServerKey);
      const mismatch =
        existingBytes.length !== convertedVapidKey.length ||
        existingBytes.some((byte, idx) => byte !== convertedVapidKey[idx]);
      if (mismatch) {
        await subscription.unsubscribe().catch(() => {});
        subscription = null;
      }
    }

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: convertedVapidKey,
      });
    }

    const subJson = subscription.toJSON();
    await api.post(
      '/push/subscribe',
      {
        endpoint: subJson.endpoint,
        p256dh: subJson.keys?.p256dh,
        auth: subJson.keys?.auth,
      },
      { silentToast: !interactive }
    );

    return { status: 'granted', message: 'Phone notifications enabled!' };
  } catch (error) {
    console.warn('Web push subscription warning:', error?.message || error);
    return { status: 'error', message: error?.message || 'Unable to enable phone notifications right now.' };
  }
}

export async function sendTestPhoneNotification() {
  if (isNativeApp() && window.NexusAndroid?.showNotification) {
    window.NexusAndroid.showNotification(
      Date.now(),
      'Nexus eSports · Phone Alerts Active',
      'Preview works! New match schedules, Room IDs, wallet updates, and chat alerts will show right here.',
      '/upcoming-matches'
    );
    return { message: 'Test notification shown on your phone status bar.' };
  }
  const res = await api.post('/push/test');
  return res.data;
}
