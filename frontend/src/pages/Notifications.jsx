import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Volume2, VolumeX, RefreshCw, ExternalLink, BellRing, Send } from 'lucide-react';
import Alert from '../components/Alert';
import { useNotifications } from '../context/NotificationContext';
import { acceptTeamInvite, getNotifications, markNotificationsRead } from '../services/tournamentService';
import { when } from '../utils/format';
import { getNotificationMeta, getNotificationRoute } from '../utils/notificationRoute';
import { APK_DOWNLOAD_URL, isOutdatedNativeApk } from '../utils/storage';

const FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'MATCH', label: 'Matches' },
  { key: 'PAYMENT', label: 'Wallet' },
  { key: 'MESSAGE', label: 'Chat' },
  { key: 'SUPPORT', label: 'Support' },
  { key: 'UPDATE', label: 'Updates' },
  { key: 'ACCOUNT', label: 'Account' },
];

export default function Notifications() {
  const {
    soundMuted,
    toggleSound,
    syncFullCenter,
    phonePermission,
    enablePhoneNotifications,
    sendTestAlert,
  } = useNotifications();
  const [center, setCenter] = useState({ notifications: [], unreadCount: 0 });
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [acceptingId, setAcceptingId] = useState(null);
  const [acceptedMatches, setAcceptedMatches] = useState([]);

  const load = useCallback(async (markRead = true) => {
    try {
      const data = await getNotifications();
      const notifications = Array.isArray(data?.notifications) ? data.notifications : [];
      const unreadCount = Number(data?.unreadCount || 0);
      setCenter({ notifications, unreadCount });
      setError('');

      if (markRead && unreadCount > 0) {
        markNotificationsRead()
          .then(() => window.dispatchEvent(new Event('notifications:read')))
          .catch(() => {});
      }
      syncFullCenter?.();
    } catch (err) {
      setError(err.message || 'Unable to load notifications');
    } finally {
      setLoading(false);
    }
  }, [syncFullCenter]);

  useEffect(() => {
    load(true);
    const onIncoming = () => {
      load(true);
    };
    window.addEventListener('notifications:incoming', onIncoming);
    return () => window.removeEventListener('notifications:incoming', onIncoming);
  }, [load]);

  const acceptInvite = async (matchId) => {
    setError('');
    setAcceptingId(matchId);

    try {
      await acceptTeamInvite({ matchId });
      setAcceptedMatches((current) => [...current, matchId]);
      load(false);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Unable to accept invite');
    } finally {
      setAcceptingId(null);
    }
  };

  const notifications = center.notifications;
  const visibleUnreadCount = notifications.filter((item) => !item.seen).length;

  const filtered = useMemo(() => {
    if (filter === 'ALL') return notifications;
    return notifications.filter((item) => item.type === filter);
  }, [notifications, filter]);

  return (
    <div className="space-y-5">
      <section className="panel bg-gradient-to-r from-primary/20 via-card to-bg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-gold">Notification Centre</p>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black">All in-app alerts & updates</h1>
            <p className="mt-2 text-sm text-secondary">
              Matches, room IDs, wallet updates, community chat, polls, support replies, and account actions appear here live.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {visibleUnreadCount > 0 && (
              <span className="rounded-full bg-gold px-3 py-1 text-xs font-black text-bg">
                {visibleUnreadCount} new
              </span>
            )}
            <button
              type="button"
              onClick={toggleSound}
              className="btn-ghost gap-1.5 px-3 py-1.5 text-xs"
              title={soundMuted ? 'Unmute alert chime' : 'Mute alert chime'}
            >
              {soundMuted ? <VolumeX className="h-3.5 w-3.5 text-slate-400" /> : <Volume2 className="h-3.5 w-3.5 text-fire-400" />}
              <span>{soundMuted ? 'Muted' : 'Sound On'}</span>
            </button>
            <button
              type="button"
              onClick={() => load(true)}
              className="btn-ghost gap-1.5 px-3 py-1.5 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {FILTERS.map((f) => {
            const count = f.key === 'ALL'
              ? notifications.length
              : notifications.filter((item) => item.type === f.key).length;
            const active = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                  active
                    ? 'bg-fire-500 text-white shadow-glow-fire'
                    : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                {f.label} ({count})
              </button>
            );
          })}
        </div>
      </section>

      {/* Phone Notification Status & Test Bar */}
      {isOutdatedNativeApk() ? (
        <section className="panel flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border border-amber-500/45 bg-amber-500/10">
          <div>
            <p className="text-sm font-black text-white">App Update Required for Phone Notifications</p>
            <p className="mt-1 text-xs text-slate-300">
              You are running the old v1.0 APK without Android notification permissions. Uninstall this old app once and install v1.2 APK.
            </p>
          </div>
          <a
            href={APK_DOWNLOAD_URL}
            download="Nexus-eSports-v1.2.apk"
            className="btn-app shrink-0 px-4 py-2 text-xs"
          >
            Download v1.2 APK
          </a>
        </section>
      ) : phonePermission !== 'unsupported' && (
        <section className={`panel flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border ${
          phonePermission === 'granted'
            ? 'border-emerald-500/35 bg-emerald-500/10'
            : 'border-fire-500/40 bg-fire-500/10'
        }`}>
          <div className="flex items-start gap-3">
            <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              phonePermission === 'granted' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-fire-500/20 text-fire-300'
            }`}>
              <BellRing className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-black text-white">
                {phonePermission === 'granted'
                  ? 'Phone Notifications Active'
                  : phonePermission === 'denied'
                  ? 'Phone Notifications Blocked'
                  : 'Turn On Phone Notifications'}
              </p>
              <p className="mt-0.5 text-xs text-slate-300">
                {phonePermission === 'granted'
                  ? 'Match schedules, Room IDs, wallet approvals, support replies & chat previews will alert right on your phone.'
                  : phonePermission === 'denied'
                  ? 'Allow notifications for this site/app in your phone browser or Android Settings to get schedule & update alerts.'
                  : 'Enable alerts so you know right on your phone whenever a match schedule or any arena update drops.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {phonePermission === 'granted' ? (
              <button
                type="button"
                onClick={sendTestAlert}
                className="btn-booyah gap-1.5 px-3.5 py-2 text-xs"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Send Test Alert</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={enablePhoneNotifications}
                className="btn-fire gap-1.5 px-4 py-2 text-xs"
              >
                <BellRing className="h-3.5 w-3.5" />
                <span>Turn On Phone Alerts</span>
              </button>
            )}
          </div>
        </section>
      )}

      <Alert type="error">{error}</Alert>

      {loading ? (
        <section className="panel text-center text-secondary">Loading notifications...</section>
      ) : (
        <section className="space-y-3">
          {filtered.map((item) => {
            const styles = getNotificationMeta(item.type);
            const targetRoute = getNotificationRoute(item);
            return (
              <article className="panel p-0" key={item.id}>
                <div className="flex gap-3 p-4">
                  <span className={`mt-1 h-3 w-3 shrink-0 rounded-full ${item.seen ? 'bg-white/20' : styles.marker}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <h2 className="truncate text-base font-black">{item.title}</h2>
                        {!item.seen && <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white">New</span>}
                      </div>
                      <span className={`rounded-full px-2 py-1 text-xs font-bold ${styles.chip}`}>{styles.label}</span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-slate-300">{item.message}</p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-slate-500">{when(item.createdAt)}</p>
                      {targetRoute && targetRoute !== '/notifications' && (
                        <Link
                          to={targetRoute}
                          className="inline-flex items-center gap-1 text-xs font-bold text-fire-400 hover:text-fire-300 transition"
                        >
                          <span>Open</span>
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                    {item.referenceId && item.title?.toLowerCase().includes('invite') && (
                      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <span className="text-xs text-slate-400">Team invite can be accepted to complete registration.</span>
                        <button
                          type="button"
                          disabled={acceptedMatches.includes(item.referenceId) || acceptingId === item.referenceId}
                          onClick={() => acceptInvite(item.referenceId)}
                          className="rounded-full bg-gold px-4 py-2 text-xs font-bold text-bg transition hover:bg-gold/90 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {acceptedMatches.includes(item.referenceId)
                            ? 'Accepted'
                            : acceptingId === item.referenceId
                            ? 'Accepting...'
                            : 'Accept Invite'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
          {!filtered.length && (
            <section className="panel text-center">
              <h2 className="text-lg font-black">No notifications in this category</h2>
              <p className="mt-2 text-sm text-secondary">
                New wallet updates, match room details, support replies, and community chat alerts will appear here automatically.
              </p>
            </section>
          )}
        </section>
      )}
    </div>
  );
}
