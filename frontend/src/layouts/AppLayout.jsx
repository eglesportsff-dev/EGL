import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { getRewardWheelState, prefetchPlayerCore } from '../services/tournamentService';
import DailySpinWheel from '../components/DailySpinWheel';
import { APK_DOWNLOAD_URL, getAuthStorage, isNativeApp, isOutdatedNativeApk } from '../utils/storage';
import logo from '../assets/nexus-logo.jpg';
import {
  LayoutDashboard,
  Swords,
  Calendar,
  Users,
  MessageSquare,
  Radio,
  Wallet,
  Trophy,
  User as UserIcon,
  HelpCircle,
  Shield,
  CheckSquare,
  CheckCircle2,
  FileText,
  Download,
  Gift,
  LogOut,
} from 'lucide-react';

const nav = [
  ['Dashboard', '/dashboard'],
  ['Matches', '/matches'],
  ['Activity Rewards', '/rewards'],
  ['Upcoming Matches', '/upcoming-matches'],
  ['Community Chat', '/community-chat'],
  ['Active Players', '/active-players'],
  ['Wallet', '/wallet'],
  ['Refer & Earn', '/refer'],
  ['Leaderboard', '/leaderboard'],
  ['Profile', '/profile'],
  ['Help Centre', '/help'],
];

const iconMap = {
  Dashboard: LayoutDashboard,
  Matches: Swords,
  'Upcoming Matches': Calendar,
  'Community Chat': MessageSquare,
  'Active Players': Radio,
  Wallet: Wallet,
  'Refer & Earn': Gift,
  'Activity Rewards': Gift,
  Leaderboard: Trophy,
  Profile: UserIcon,
  'Help Centre': HelpCircle,
  Players: Users,
  Controllers: Shield,
  'Master Controllers': Trophy,
  Admin: Shield,
  Master: Shield,
  'Collab & Referrals': Users,
  'Player Referrals': Gift,
  'Leaderboard Claims': Trophy,
  'Collab Analytics': Trophy,
  Control: Swords,
  'Pending Deposits': Wallet,
  'Pending Withdraws': Wallet,
  'Pending Review': CheckSquare,
  "Today's Reviewed": CheckCircle2,
  'Total Reviews': FileText,
};

function BellIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M15 17H9m9-1.5c-1.2-1.1-1.8-2.5-1.8-4.2V9a4.2 4.2 0 0 0-8.4 0v2.3c0 1.7-.6 3.1-1.8 4.2-.5.5-.2 1.5.6 1.5h10.8c.8 0 1.1-1 .6-1.5ZM10.4 20a1.8 1.8 0 0 0 3.2 0"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { unreadCount, notifyToast, phonePermission, enablePhoneNotifications } = useNotifications();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [promptDismissed, setPromptDismissed] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [wheelState, setWheelState] = useState(null);
  const [spinPopupOpen, setSpinPopupOpen] = useState(false);
  const [popupSecondsLeft, setPopupSecondsLeft] = useState(0);

  const getDismissStorageKey = (wheel) => {
    if (!wheel?.todayDate || !user) return '';
    return `nexus_spin_popup_dismissed_${wheel.todayDate}_${user.uid || user.id || 'player'}`;
  };

  const refreshWheelForPopup = async (force = false) => {
    try {
      const state = await getRewardWheelState(force);
      setWheelState(state);
      return state;
    } catch {
      return null;
    }
  };

  const dismissSpinPopup = () => {
    try {
      const key = getDismissStorageKey(wheelState);
      if (key) {
        window.localStorage.setItem(key, '1');
      }
    } catch {
      // Ignore storage failures
    }
    setSpinPopupOpen(false);
  };

  useEffect(() => {
    if (user?.role === 'USER') {
      prefetchPlayerCore();
      refreshWheelForPopup(false).then((state) => {
        if (!state?.canSpinToday) return;
        try {
          const key = `nexus_spin_popup_dismissed_${state.todayDate}_${user.uid || user.id || 'player'}`;
          if (!window.localStorage.getItem(key)) {
            setSpinPopupOpen(true);
          }
        } catch {
          setSpinPopupOpen(true);
        }
      });
    } else {
      setWheelState(null);
      setSpinPopupOpen(false);
    }
  }, [user?.role, user?.uid, user?.id]);

  useEffect(() => {
    if (!spinPopupOpen || !wheelState?.nextResetAt) return undefined;
    const syncPopupTimer = () => {
      const diff = Math.max(0, Math.floor((new Date(wheelState.nextResetAt).getTime() - Date.now()) / 1000));
      setPopupSecondsLeft(diff);
    };
    syncPopupTimer();
    const timer = window.setInterval(syncPopupTimer, 1000);
    return () => window.clearInterval(timer);
  }, [spinPopupOpen, wheelState?.nextResetAt]);

  useEffect(() => {
    const isInputTarget = (el) =>
      el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT');
    const onFocusIn = (e) => {
      if (isInputTarget(e.target)) setKeyboardOpen(true);
    };
    const onFocusOut = () => {
      window.setTimeout(() => {
        if (!isInputTarget(document.activeElement)) {
          setKeyboardOpen(false);
        }
      }, 120);
    };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);
  const visibleNav = user?.role === 'INFLUENCER'
    ? [['Collab Analytics', '/collab']]
    : user?.role === 'ADMIN'
      ? [['Players', '/admin/players'], ['Controllers', '/admin/controllers'], ['Master Controllers', '/admin/masters'], ['Community Chat', '/community-chat'], ['Admin', '/admin']]
      : user?.role === 'MASTER_CONTROLLER'
        ? [['Players', '/master/players'], ['Controllers', '/master/controllers'], ['Collab & Referrals', '/master/collabs'], ['Player Referrals', '/master/referrals'], ['Leaderboard Claims', '/master/leaderboard-claims'], ['Matches', '/master/matches'], ['Pending Deposits', '/master/deposits'], ['Pending Withdraws', '/master/withdraws'], ['Community Chat', '/community-chat'], ['Help Centre', '/master/help'], ['Master', '/master']]
        : user?.role === 'CONTROLLER'
          ? [['Matches', '/matches'], ['Control', '/controller'], ['Pending Review', '/controller/reviews/pending'], ["Today's Reviewed", '/controller/reviews/today'], ['Total Reviews', '/controller/reviews/total'], ['Community Chat', '/community-chat']]
          : nav;

  useEffect(() => {
    if (user?.role !== 'USER') return;

    const updateActivity = () => {
      getAuthStorage().setItem('lastActivity', new Date().toISOString());
    };

    const interval = setInterval(updateActivity, 30000);
    window.addEventListener('mousemove', updateActivity);
    window.addEventListener('keypress', updateActivity);

    return () => {
      clearInterval(interval);
      window.removeEventListener('mousemove', updateActivity);
      window.removeEventListener('keypress', updateActivity);
    };
  }, [user?.role]);

  const signOut = () => {
    setSidebarOpen(false);
    logout();
    notifyToast({ type: 'INFO', title: 'Signed Out', message: 'You have been logged out cleanly.' });
    navigate('/login');
  };

  const navContent = (
    <>
      <NavLink to="/" className="group flex items-center gap-3 px-2 py-1 font-black text-white" onClick={() => setSidebarOpen(false)}>
        <div className="relative">
          <img className="h-11 w-11 rounded-xl object-cover ring-2 ring-fire-500/50 shadow-glow-fire transition group-hover:scale-105" src={logo} alt="Nexus eSports" />
          <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-fire-500 text-[9px] text-white">🔥</span>
        </div>
        <div>
          <div className="flex items-center gap-1.5 leading-none">
            <span className="text-base tracking-tight font-black">Nexus</span>
            <span className="text-base font-black text-fire-500">eSports</span>
          </div>
          <span className="mt-1 block text-[10px] font-bold uppercase tracking-widest text-amber-400/90">Free Fire Arena</span>
        </div>
      </NavLink>

      <div className="mt-6 mb-2 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
        Tournament Menu
      </div>

      <nav className="grid gap-1.5 text-sm">
        {visibleNav.map(([label, to], index) => {
          const Icon = iconMap[label] || LayoutDashboard;
          return (
            <NavLink
              key={`${label}-${index}`}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 font-semibold transition-all duration-200 ${isActive
                ? 'bg-gradient-to-r from-fire-500/25 via-amber-500/15 to-transparent text-white border-l-[3px] border-fire-500 shadow-glow-fire pl-3'
                : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                }`}
            >
              {({ isActive }) => (
                <>
                  <Icon className={`h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${isActive ? 'text-fire-400' : 'text-slate-400'}`} />
                  <span className="truncate">{label}</span>
                  {isActive && (
                    <span className="ml-auto h-1.5 w-1.5 rounded-full bg-fire-400 shadow-[0_0_8px_#ff5e14]" />
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
    </>
  );

  const logoutButton = (
    <button
      type="button"
      onClick={signOut}
      className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm font-bold text-red-400 transition hover:border-red-500/50 hover:bg-red-500/20 hover:text-red-300 active:scale-[0.98]"
    >
      <LogOut className="h-4 w-4 shrink-0" />
      <span>Logout</span>
    </button>
  );

  return (
    <div className="app-shell-root bg-[#080B14] lg:min-h-screen lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="sticky top-0 hidden h-screen overflow-hidden border-r border-white/10 bg-[#080B14] px-4 py-5 lg:block">
        <div className="flex h-full flex-col">
          <div className="flex-1 min-h-0 overflow-y-auto pr-1">{navContent}</div>
          <div className="mt-3 shrink-0 border-t border-white/10 pt-3">
            {logoutButton}
          </div>
        </div>
      </aside>

      <div className={`mobile-sidebar-shell lg:hidden ${sidebarOpen ? 'is-open' : ''}`} aria-hidden={!sidebarOpen}>
        <button
          className="mobile-sidebar-overlay"
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setSidebarOpen(false)}
        />
        <aside className="mobile-sidebar-drawer relative flex h-full flex-col border-r border-white/10 bg-[#080B14] px-4 py-5 shadow-2xl">
          <div className="shrink-0 flex items-center justify-between gap-3">
            <span className="text-xs font-bold uppercase tracking-[0.18em] text-secondary">Free Fire Menu</span>
            <button className="btn-ghost h-10 w-10 p-0" type="button" aria-label="Close navigation menu" onClick={() => setSidebarOpen(false)}>
              <CloseIcon />
            </button>
          </div>
          <div className="mt-4 flex-1 min-h-0 overflow-y-auto pr-1">{navContent}</div>
          <div className="mt-3 shrink-0 border-t border-white/10 pt-3 pb-[env(safe-area-inset-bottom)]">
            {logoutButton}
          </div>
        </aside>
      </div>

      <div className="min-w-0 flex-1 min-h-0 flex flex-col overflow-hidden lg:block lg:overflow-visible">
        <header className="shrink-0 sticky top-0 z-20 border-b border-white/10 bg-[#0B0F19]">
          <div className="flex items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3">
            <button className="btn-ghost h-9 w-9 p-0 lg:hidden" type="button" aria-label="Open navigation menu" onClick={() => setSidebarOpen(true)}>
              <MenuIcon />
            </button>
            <div className="flex min-w-0 flex-1 items-center gap-2 font-black text-white lg:hidden">
              <img className="h-7 w-7 rounded-lg object-cover ring-1 ring-white/20" src={logo} alt="Nexus eSports" />
              <span className="truncate text-sm">Nexus <span className="text-[#EA7121]">eSports</span></span>
            </div>

            {/* Desktop Center Live Badge */}
            <div className="hidden lg:flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1 text-xs font-bold text-slate-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span className="tracking-wide">FREE FIRE eSPORTS CIRCUIT</span>
              <span className="text-[#EA7121] font-black">• LIVE</span>
            </div>

            <div className="flex flex-1 items-center justify-end gap-2 sm:gap-3 text-xs text-slate-300">
              {!isNativeApp() && user?.role === 'USER' && (
                <a
                  href={APK_DOWNLOAD_URL}
                  download="Nexus-eSports.apk"
                  title="Download Nexus eSports Android App"
                  className="btn-app gap-1.5 px-2.5 py-1.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5 stroke-[2.5]" />
                  <span className="hidden md:inline">Download App</span>
                  <span className="md:hidden">App</span>
                </a>
              )}
              <div className="hidden sm:flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#D9651A] text-[10px] font-black text-white">
                  {user?.username?.charAt(0)?.toUpperCase() || 'P'}
                </span>
                <span className="font-bold text-white">{user?.username}</span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-slate-200 border border-white/10">
                  {user?.role || 'PLAYER'}
                </span>
              </div>

              {user?.role === 'USER' && (
                <NavLink
                  to="/notifications"
                  aria-label="Notification centre"
                  title="Notification centre"
                  className={({ isActive }) => `relative inline-flex h-9 w-9 items-center justify-center rounded-xl border transition ${isActive
                    ? 'border-white/30 bg-white/15 text-white'
                    : 'border-white/10 bg-white/5 text-slate-200 hover:border-white/25'
                    }`}
                >
                  <BellIcon />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-[#D9651A] px-1 text-center text-[9px] font-black leading-4 text-white">
                      {unreadCount > 25 ? '25+' : unreadCount}
                    </span>
                  )}
                </NavLink>
              )}
            </div>
          </div>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col lg:block lg:overflow-visible">
          <main className="hero-grid mx-auto flex-1 flex flex-col w-full max-w-[96rem] px-2.5 py-3 sm:px-6 sm:py-5 lg:min-h-[calc(100vh-64px)]">
            {isOutdatedNativeApk() && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs">
                <div className="text-amber-100">
                  <strong className="text-white">App Update Available (v1.3):</strong> Update to the latest APK so Android status-bar notifications work properly.
                </div>
                <a
                  href={APK_DOWNLOAD_URL}
                  download="Nexus-eSports-v1.3.apk"
                  className="btn-app px-3 py-1.5 text-xs"
                >
                  Download v1.3 APK
                </a>
              </div>
            )}
            {user?.role === 'USER' && !isOutdatedNativeApk() && (phonePermission === 'default' || phonePermission === 'prompt') && !promptDismissed && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#111827] px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2 text-slate-200">
                  <span>🔔</span>
                  <span>
                    <strong className="text-white">Turn on phone alerts</strong> for match schedules, Room IDs &amp; updates.
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={enablePhoneNotifications}
                    className="btn-fire px-3 py-1 text-xs"
                  >
                    Turn On
                  </button>
                  <button
                    type="button"
                    onClick={() => setPromptDismissed(true)}
                    className="rounded-lg px-2 py-1 text-slate-400 hover:bg-white/10 hover:text-white"
                    aria-label="Dismiss alert prompt"
                  >
                    Later
                  </button>
                </div>
              </div>
            )}
            <Outlet />
          </main>
        </div>

        {user?.role === 'USER' && !keyboardOpen && (
          <nav
            aria-label="Mobile quick navigation"
            className="shrink-0 z-30 border-t border-white/10 bg-[#0B0F19] pb-[max(0.25rem,env(safe-area-inset-bottom))] lg:hidden"
          >
            <div className="grid grid-cols-5">
              {[
                ['Dashboard', '/dashboard', LayoutDashboard],
                ['Matches', '/matches', Swords],
                ['Wallet', '/wallet', Wallet],
                ['Leaderboard', '/leaderboard', Trophy],
                ['Rewards', '/rewards', Gift],
              ].map(([label, to, TabIcon]) => {
                const isRewardsTab = to === '/rewards';
                return (
                  <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }) =>
                      `flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-bold transition ${isActive
                        ? 'border-t-2 border-[#EA7121] bg-white/5 text-[#EA7121]'
                        : isRewardsTab
                          ? 'border-t-2 border-transparent text-amber-300 hover:text-amber-200'
                          : 'border-t-2 border-transparent text-slate-400 hover:text-slate-200'
                      }`
                    }
                  >
                    <TabIcon className={`h-4 w-4 shrink-0 ${isRewardsTab ? 'drop-shadow-[0_0_6px_rgba(251,191,36,0.5)]' : ''}`} />
                    <span className="truncate">{label}</span>
                  </NavLink>
                );
              })}
            </div>
          </nav>
        )}
      </div>

      {user?.role === 'USER' && spinPopupOpen && location.pathname !== '/rewards' && wheelState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 px-3 py-4 sm:px-4">
          <div className="max-h-[calc(100vh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl border border-amber-400/35 bg-[#101624] p-4 sm:p-5 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.18em] text-amber-300">
                  Daily Reward Wheel
                </p>
                <h2 className="mt-0.5 text-lg font-black text-white">
                  Spin &amp; Win Bonus Stars
                </h2>
                <p className="text-[11px] text-slate-400">
                  1 free daily spin · {wheelState.starsPerRupee || 10} Stars = ₹1 wallet cash
                </p>
              </div>
              <button
                type="button"
                aria-label="Close daily spin popup"
                onClick={dismissSpinPopup}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 transition hover:border-white/30 hover:bg-white/10 hover:text-white"
              >
                <CloseIcon />
              </button>
            </div>

            <div className="mt-4">
              <DailySpinWheel
                compact
                wheelData={wheelState}
                secondsLeft={popupSecondsLeft}
                onRefresh={() => refreshWheelForPopup(true)}
              />
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() => {
                  dismissSpinPopup();
                  navigate('/rewards');
                }}
                className="text-xs font-bold text-amber-300 hover:text-amber-200 transition"
              >
                Open Rewards Page →
              </button>
              <button
                type="button"
                onClick={dismissSpinPopup}
                className="btn-ghost px-4 py-1.5 text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
