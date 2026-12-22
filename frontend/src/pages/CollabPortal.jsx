import { useEffect, useState } from 'react';
import Alert from '../components/Alert';
import StatCard from '../components/StatCard';
import { getCollabDashboard } from '../services/tournamentService';
import { when } from '../utils/format';

const RANGE_OPTIONS = [
  { key: '1d', label: '1 Day' },
  { key: '7d', label: '7 Days' },
  { key: '30d', label: '1 Month' },
  { key: 'all', label: 'All Time' },
];

export default function CollabPortal() {
  const [data, setData] = useState(null);
  const [range, setRange] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.nexusesport.live';

  const loadDashboard = async (nextRange = range, nextSearch = search, nextPage = page) => {
    setLoading(true);
    setError('');
    try {
      const res = await getCollabDashboard({
        range: nextRange,
        q: nextSearch,
        page: nextPage,
        size: 20,
      });
      setData(res);
    } catch (err) {
      setError(err.message || 'Unable to load referral analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard(range, search, page);
  }, [range, search, page]);

  const inviteUrl = data?.referralCode ? `${origin}/register?ref=${data.referralCode}` : '';

  const copyInvite = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setNotice('Referral invite link copied!');
    } catch {
      setNotice(inviteUrl);
    }
  };

  const rows = data?.users?.items || [];
  const totalPages = Math.max(data?.users?.totalPages || 0, 1);

  return (
    <div className="space-y-5">
      <section className="panel bg-gradient-to-r from-primary/20 via-card to-bg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-gold">Collab Partner Portal</p>
            <h1 className="mt-2 text-3xl font-black">
              {data?.influencerName || 'Partner'} · Code{' '}
              <span className="font-mono text-gold">{data?.referralCode || '...'}</span>
            </h1>
            <p className="mt-2 text-sm text-secondary">
              Track players who registered and logged in using your referral code.
            </p>
          </div>
          {inviteUrl && (
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary text-xs" type="button" onClick={copyInvite}>
                Copy Registration Link
              </button>
              <button className="btn-ghost text-xs" type="button" onClick={() => loadDashboard(range, search, page)}>
                Refresh
              </button>
            </div>
          )}
        </div>
      </section>

      <Alert>{notice}</Alert>
      <Alert type="error">{error}</Alert>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Total Registered" value={data?.totalUsers || 0} accent />
        <StatCard label="Logged-In Users" value={data?.loggedInUsers || 0} />
        <StatCard label="Last 1 Day" value={data?.last1DayUsers || 0} />
        <StatCard label="Last 7 Days" value={data?.last7DaysUsers || 0} />
        <StatCard label="Last 1 Month" value={data?.last30DaysUsers || 0} />
      </section>

      <section className="panel space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black">Referred Users ({data?.filteredCount || 0})</h2>
            <p className="text-xs text-secondary">User ID and Gaming UID of players registered through your code.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={range === opt.key ? 'btn-primary px-3 py-1.5 text-xs' : 'btn-ghost px-3 py-1.5 text-xs'}
                onClick={() => {
                  setRange(opt.key);
                  setPage(0);
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <input
          className="input"
          type="search"
          placeholder="Search by Name, User ID (EGL-...), or Gaming UID"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />

        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-bg/70">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Player Name</th>
                <th className="px-4 py-3">User ID</th>
                <th className="px-4 py-3">Gaming UID</th>
                <th className="px-4 py-3">Login Status</th>
                <th className="px-4 py-3">Registered At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-secondary">
                    Loading your referral stats...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-secondary">
                    No players registered with code {data?.referralCode || ''} in this period yet.
                  </td>
                </tr>
              ) : (
                rows.map((player) => (
                  <tr key={player.id} className="hover:bg-white/5">
                    <td className="px-4 py-3 font-bold text-white">{player.username}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-200">{player.uid}</td>
                    <td className="px-4 py-3 font-mono text-xs text-gold">{player.gameUid || '-'}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                          player.loggedInOnce
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {player.loggedInOnce ? 'Logged In' : 'Registered Only'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-secondary">{when(player.registeredAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-secondary">
          <button
            className="btn-ghost px-3 py-1.5"
            type="button"
            disabled={page <= 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            Prev
          </button>
          <span>Page {page + 1} / {totalPages}</span>
          <button
            className="btn-ghost px-3 py-1.5"
            type="button"
            disabled={page + 1 >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      </section>
    </div>
  );
}
