export const APK_DOWNLOAD_URL =
  'https://github.com/eglesportsff-dev/EGL/releases/download/app-latest/Nexus-eSports.apk?v=1.3';

export const isNativeApp = () => {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.Capacitor?.isNativePlatform?.() ||
      window.navigator?.userAgent?.includes('NexusEsportsApp')
  );
};

export const isOutdatedNativeApk = () => {
  if (typeof window === 'undefined') return false;
  if (!isNativeApp()) return false;
  if (!window.NexusAndroid?.getVersion) return true;
  return window.NexusAndroid.getVersion() !== '1.3';
};

// Keep browser tabs on sessionStorage (logout on tab close), while installed Android APK stays logged in via localStorage until manual Logout
export const getAuthStorage = () => {
  if (typeof window === 'undefined') {
    return {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    };
  }
  return isNativeApp() ? window.localStorage : window.sessionStorage;
};
