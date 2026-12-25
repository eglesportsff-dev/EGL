import { useEffect, useState } from 'react';
import { Database, Image as ImageIcon, Trash2, Users } from 'lucide-react';
import Alert from '../components/Alert';
import StatCard from '../components/StatCard';
import {
  bulkDeleteMasterPlayers,
  cleanupMasterPendingSignups,
  deleteMasterPlayer,
  getMasterPlayers,
  getMasterReferralPlayerProfile,
  getMasterReferralPlayerScreenshot,
} from '../services/tournamentService';
import { money, when } from '../utils/format';

const FILTER_TABS = [
  { key: 'ALL', label: 'All Players' },
  { key: 'INACTIVE_7D', label: 'Inactive 7+ Days' },
  { key: 'INACTIVE_15D', label: 'Inactive 15+ Days' },
  { key: 'INACTIVE_30D', label: 'Inactive 30+ Days' },
  { key: 'NEVER_LOGGED_IN', label: 'Never Logged In' },
  { key: 'ACTIVE', label: 'Active (7d)' },
];

function ActivityBadge({ player }) {
  if (player.activityStatus === 'ACTIVE') {
    return (
      <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
        Active · {player.inactiveDays}d ago
      </span>
    );
  }
  if (player.activityStatus === 'NEVER_LOGGED_IN') {
    return (
      <span className="inline-flex items-center rounded-full border border-slate-500/40 bg-white/10 px-2.5 py-0.5 text-xs font-bold text-slate-300">
        Never Logged In · {player.inactiveDays}d
      </span>
    );
  }
  if (player.activityStatus === 'INACTIVE') {
    return (
      <span className="inline-flex items-center rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 text-xs font-bold text-rose-300">
        Inactive · {player.inactiveDays}d
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-300">
      Inactive · {player.inactiveDays}d
    </span>
  );
}

export default function MasterPlayers() {
  const [overview, setOverview] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Optional zero-egress profile inspector modal
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [manualScreenshotUrl, setManualScreenshotUrl] = useState('');
  const [loadingScreenshot, setLoadingScreenshot] = useState(false);

  const loadPlayers = async (nextFilter = filter, nextSearch = search, nextPage = page) => {
    setLoading(true);
    setError('');
    try {
      const res = await getMasterPlayers({
        filter: nextFilter,
        q: nextSearch,
        page: nextPage,
        size: 20,
      });
      setOverview(res);
      setSelectedIds([]);
    } catch (err) {
      setError(err.message || 'Unable to load players');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlayers(filter, search, page);
  }, [filter, search, page]);

  const rows = overview?.players?.items || [];
  const totalPages = Math.max(overview?.players?.totalPages || 0, 1);
  const allVisibleSelected = rows.length > 0 && rows.every((r) => selectedIds.includes(r.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(rows.map((r) => r.id));
    }
  };

  const toggleOne = (id) => {
    setSelectedIds((curr) => (curr.includes(id) ? curr.filter((item) => item !== id) : [...curr, id]));
  };

  const selectedRows = rows.filter((r) => selectedIds.includes(r.id));
  const selectedScreenshotKb = selectedRows.reduce((sum, r) => sum + Number(r.screenshotKb || 0), 0);

  const handleDeleteOne = async (player) => {
    const walletWarning = Number(player.walletBalance || 0) > 0
      ? `\n\nWARNING: This player still has ₹${Number(player.walletBalance).toFixed(2)} wallet balance.`
      : '';
    if (!window.confirm(
      `Permanently delete inactive player "${player.username}" (${player.uid}) and ALL their screenshots, notifications, referrals, chat messages, transactions, and match records? This saves database storage and cannot be undone.${walletWarning}`
    )) {
      return;
    }
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const res = await deleteMasterPlayer(player.id);
      setNotice(res.message);
      await loadPlayers(filter, search, page);
    } catch (err) {
      setError(err.message || 'Unable to delete player');
    } finally {
      setBusy(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const fundedCount = selectedRows.filter((r) => Number(r.walletBalance || 0) > 0).length;
    const walletNote = fundedCount > 0
      ? `\n\nWARNING: ${fundedCount} selected player(s) still have wallet balance > ₹0.`
      : '';
    if (!window.confirm(
      `Permanently delete ${selectedIds.length} selected player(s) and all their database records (reclaiming ~${selectedScreenshotKb} KB of stored screenshots plus notifications/transactions)? Cannot be undone.${walletNote}`
    )) {
      return;
    }
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const res = await bulkDeleteMasterPlayers(selectedIds);
      setNotice(res.message);
      await loadPlayers(filter, search, page);
    } catch (err) {
      setError(err.message || 'Unable to delete selected players');
    } finally {
      setBusy(false);
    }
  };

  const handleCleanupPending = async () => {
    if (!window.confirm(`Delete ${overview?.unverifiedPendingCount || 0} expired unverified registration records (including abandoned signup screenshots)?`)) {
      return;
    }
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const res = await cleanupMasterPendingSignups();
      setNotice(res.message);
      await loadPlayers(filter, search, page);
    } catch (err) {
      setError(err.message || 'Unable to clean expired unverified signups');
    } finally {
      setBusy(false);
    }
  };

  const openProfile = async (userId) => {
    setSelectedProfile(null);
    setManualScreenshotUrl('');
    setLoadingProfile(true);
    setError('');
    try {
      const profile = await getMasterReferralPlayerProfile(userId);
      setSelectedProfile(profile);
    } catch (err) {
      setError(err.message || 'Unable to load player details');
    } finally {
      setLoadingProfile(false);
    }
  };

  const loadScreenshot = async () => {
    if (!selectedProfile?.id || loadingScreenshot) return;
    setLoadingScreenshot(true);
    try {
      const url = await getMasterReferralPlayerScreenshot(selectedProfile.id);
      setManualScreenshotUrl(url || '');
    } catch (err) {
      setError(err.message || 'Unable to load screenshot');
    } finally {
      setLoadingScreenshot(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="panel bg-gradient-to-r from-primary/20 via-card to-bg">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-gold">Master · Player &amp; Storage Cleanup</p>
            <h1 className="mt-2 text-3xl font-black">Manage Players &amp; Delete Inactive Data</h1>
            <p className="mt-2 max-w-3xl text-sm text-secondary">
              Monitor player activity, identify inactive or never-logged-in accounts, and permanently erase their account records, screenshots, notifications, and logs to keep your PostgreSQL database small.
            </p>
          </div>
          {Number(overview?.unverifiedPendingCount || 0) > 0 && (
            <button
              type="button"
              className="btn-ghost inline-flex items-center gap-2 border-amber-400/40 bg-amber-500/10 px-4 py-2.5 text-xs font-black text-amber-200 hover:bg-amber-500/20"
              disabled={busy}
              onClick={handleCleanupPending}
            >
              <Database className="h-4 w-4 text-amber-300" />
              <span>Clear Expired Unverified Signups ({overview.unverifiedPendingCount})</span>
            </button>
          )}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <StatCard label="Total Players" value={overview?.totalPlayers || 0} accent />
        <StatCard label="Active (7d)" value={overview?.active7dCount || 0} />
        <StatCard label="Inactive 7+ Days" value={overview?.inactive7dCount || 0} />
        <StatCard label="Inactive 15+ Days" value={overview?.inactive15dCount || 0} />
        <StatCard
          label="Inactive 30+ Days"
          value={overview?.inactive30dCount || 0}
          accent={(overview?.inactive30dCount || 0) > 0}
        />
        <StatCard label="Never Logged In" value={overview?.neverLoggedInCount || 0} />
      </section>

      <Alert>{notice}</Alert>
      <Alert type="error">{error}</Alert>

      <section className="panel space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-black">
              <Users className="h-5 w-5 text-gold" />
              <span>Players List ({overview?.players?.totalElements || 0})</span>
            </h2>
            <p className="text-xs text-secondary">
              Inactive tabs sort the oldest-inactive accounts first. Images stay un-downloaded to save egress.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={filter === tab.key ? 'btn-primary px-3 py-1.5 text-xs' : 'btn-ghost px-3 py-1.5 text-xs'}
                onClick={() => {
                  setFilter(tab.key);
                  setPage(0);
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-center">
          <input
            className="input"
            type="search"
            placeholder="Search by Username, App UID (FF...), Gaming UID, or Email"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
          {selectedIds.length > 0 && (
            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-black text-white shadow-lg transition hover:bg-rose-400 disabled:opacity-60"
              disabled={busy}
              onClick={handleBulkDelete}
            >
              <Trash2 className="h-4 w-4" />
              <span>
                Delete Selected ({selectedIds.length}) · ~{selectedScreenshotKb} KB
              </span>
            </button>
          )}
        </div>

        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-bg/70">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all players on page"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th className="px-4 py-3">Player</th>
                <th className="px-4 py-3">Gaming UID</th>
                <th className="px-4 py-3">Activity Status</th>
                <th className="px-4 py-3">Wallet / Points</th>
                <th className="px-4 py-3">DB Storage</th>
                <th className="px-4 py-3 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-secondary">
                    Loading players...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-secondary">
                    No players match this filter.
                  </td>
                </tr>
              ) : (
                rows.map((player) => {
                  const checked = selectedIds.includes(player.id);
                  return (
                    <tr key={player.id} className={checked ? 'bg-rose-500/10' : 'hover:bg-white/5'}>
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label={`Select ${player.username}`}
                          checked={checked}
                          onChange={() => toggleOne(player.id)}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-white">{player.username}</p>
                        <p className="font-mono text-xs text-emerald-300">{player.uid}</p>
                        <p className="text-[11px] text-secondary">{player.email}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-200">{player.gameUid || '-'}</td>
                      <td className="px-4 py-3 space-y-1">
                        <div><ActivityBadge player={player} /></div>
                        <p className="text-[11px] text-secondary">
                          Last seen: {when(player.lastActivityAt || player.lastLoginAt || player.createdAt)}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-bold text-gold">{money(player.walletBalance)}</p>
                        <p className="text-secondary">{Number(player.winningPoints || 0)} pts</p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {player.hasScreenshot ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 font-bold text-primary-200">
                            <ImageIcon className="h-3 w-3 text-gold" />
                            <span>~{player.screenshotKb} KB img</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">Text only</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            className="btn-ghost px-2.5 py-1.5 text-xs"
                            onClick={() => openProfile(player.id)}
                          >
                            View
                          </button>
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/30 disabled:opacity-60"
                            disabled={busy}
                            onClick={() => handleDeleteOne(player)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete Data</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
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

      {(loadingProfile || selectedProfile) && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/75 px-3 py-5">
          <div className="w-full max-w-xl rounded-3xl border border-white/10 bg-card p-5 text-white shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gold">Player Details</p>
                <h2 className="mt-1 text-2xl font-black">
                  {loadingProfile ? 'Loading...' : selectedProfile?.username}
                </h2>
              </div>
              <button
                className="btn-ghost px-3 py-1.5 text-xs"
                type="button"
                onClick={() => {
                  setSelectedProfile(null);
                  setManualScreenshotUrl('');
                }}
              >
                Close
              </button>
            </div>

            {selectedProfile && (
              <>
                <div className="grid gap-3 sm:grid-cols-2 text-sm">
                  {[
                    ['Username', selectedProfile.username],
                    ['App UID', selectedProfile.uid],
                    ['Gaming UID', selectedProfile.gameUid],
                    ['Email', selectedProfile.email],
                    ['UPI ID', selectedProfile.upiId],
                    ['Wallet Balance', money(selectedProfile.walletBalance)],
                    ['Winning Points', money(selectedProfile.winningPoints)],
                    ['Last Login', selectedProfile.lastLoginAt ? when(selectedProfile.lastLoginAt) : 'Never'],
                  ].map(([label, val]) => (
                    <div key={label} className="rounded-xl border border-white/10 bg-bg/70 p-3">
                      <p className="text-xs uppercase tracking-wide text-secondary">{label}</p>
                      <p className="mt-1 break-words font-semibold text-white">{val || '-'}</p>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl border border-white/10 bg-bg/70 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-white">Game Profile Screenshot</p>
                    {selectedProfile.hasScreenshot ? (
                      <button
                        type="button"
                        className="btn-primary px-3 py-1.5 text-xs"
                        disabled={loadingScreenshot || Boolean(manualScreenshotUrl)}
                        onClick={loadScreenshot}
                      >
                        {loadingScreenshot ? 'Loading...' : manualScreenshotUrl ? 'Loaded' : 'Load Screenshot'}
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">No screenshot stored</span>
                    )}
                  </div>
                  {manualScreenshotUrl && (
                    <img
                      src={manualScreenshotUrl}
                      alt={selectedProfile.username}
                      className="max-h-72 w-full rounded-xl border border-white/10 bg-black/40 object-contain"
                    />
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
