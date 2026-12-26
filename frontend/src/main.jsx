import React, { Component, Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { NotificationProvider } from './context/NotificationContext.jsx';
import AppRoutes from './routes/AppRoutes.jsx';
import { warmupBackend } from './services/api.js';
import './styles.css';

// Clear stale chunk recovery markers after successful boot
try {
  window.sessionStorage.removeItem('nexus_preload_reload');
} catch {
  // Ignore storage errors
}

// Automatically reload once (15s cooldown) if a newly deployed build invalidates old lazy JS chunks
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event?.preventDefault?.();
    try {
      const key = 'nexus_preload_reload';
      const last = Number(window.sessionStorage.getItem(key) || 0);
      if (!last || Date.now() - last > 15000) {
        window.sessionStorage.setItem(key, String(Date.now()));
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  });
}

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected screen loading error.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="screen-center bg-[#070B1A] px-4">
          <div className="panel w-full max-w-md space-y-4 text-center">
            <h1 className="text-lg font-black text-white">Unable to open this screen cleanly</h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              A recent update or connection hiccup interrupted loading. Tap Reload to load the latest version.
            </p>
            {this.state.errorMessage && (
              <p className="rounded-lg bg-bg/80 p-2 text-[11px] font-mono text-amber-300 break-words">
                {this.state.errorMessage}
              </p>
            )}
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button
                type="button"
                className="btn-fire px-5 py-2.5 text-xs"
                onClick={() => {
                  try {
                    window.sessionStorage.removeItem('nexus_preload_reload');
                    window.sessionStorage.removeItem('nexus_chunk_reload');
                  } catch {
                    // Ignore storage errors
                  }
                  window.location.reload();
                }}
              >
                Reload App
              </button>
              <a href="/dashboard" className="btn-ghost px-4 py-2.5 text-xs">
                Dashboard
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Pre-warm backend immediately on visit without touching Supabase DB
warmupBackend();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <NotificationProvider>
          <AppErrorBoundary>
            <Suspense fallback={<div className="screen-center">Loading arena...</div>}>
              <AppRoutes />
            </Suspense>
          </AppErrorBoundary>
        </NotificationProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);

// Register service worker
if ('serviceWorker' in navigator && 'PushManager' in window) {
  navigator.serviceWorker.register('/sw.js')
    .then(reg => console.log('Service Worker registered:', reg))
    .catch(err => console.error('Service Worker registration failed:', err));
}
