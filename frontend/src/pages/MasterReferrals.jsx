import { useEffect, useState } from 'react';
import Alert from '../components/Alert';
import StatCard from '../components/StatCard';
import {
  getMasterPlayerReferrals,
  getMasterReferralPlayerProfile,
  getMasterReferralPlayerScreenshot,
} from '../services/tournamentService';
import { money, when } from '../utils/format';

const STATUS_TABS = [
  { key: 'ALL', label: 'All' },
  { key: 'READY', label: 'Ready (₹8)' },
  { key: 'WAITING', label: 'Waiting Login' },
  { key: 'COLLECTED', label: 'Collected' },
];

export default function MasterReferrals() {
  const [overview, setOverview] = useState(null);
  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Zero-egress player profile modal state (image is never auto-downloaded!)
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [manualScreenshotUrl, setManualScreenshotUrl] = useState('');
  const [loadingScreenshot, setLoadingScreenshot] = useState(false);
  const [screenshotRequested, setScreenshotRequested] = useState(false);

  const loadSheet = async (nextStatus = status, nextSearch = search, nextPage = page) => {
    setLoading(true);
    setError('');
    try {
      const res = await getMasterPlayerReferrals({
        status: nextStatus,
        q: nextSearch,
        page: nextPage,
        size: 20,
      });
      setOverview(res);
    } catch (err) {
      setError(err.message || 'Unable to load referral data sheet');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSheet(status, search, page);
  }, [status, search, page]);

  const openPlayerProfile = async (userId) => {
    if (!userId) return;
    setSelectedProfile(null);
    setManualScreenshotUrl('');
    setScreenshotRequested(false);
    setProfileError('');
    setLoadingProfile(true);
    try {
      const res = await getMasterReferralPlayerProfile(userId);
      setSelectedProfile(res);
    } catch (err) {
      setProfileError(err.message || 'Unable to load player details');
    } finally {
      setLoadingProfile(false);
    }
  };

  const closeProfile = () => {
    setSelectedProfile(null);
    setManualScreenshotUrl('');
    setScreenshotRequested(false);
    setProfileError('');
    setLoadingProfile(false);
    setLoadingScreenshot(false);
  };

  const loadScreenshotOnDemand = async () => {
    if (!selectedProfile?.id || loadingScreenshot) return;
    setLoadingScreenshot(true);
    setScreenshotRequested(true);
    try {
      const url = await getMasterReferralPlayerScreenshot(selectedProfile.id);
      setManualScreenshotUrl(url || '');
    } catch (err) {
      setProfileError(err.message || 'Unable to load screenshot');
    } finally {
      setLoadingScreenshot(false);
    }
  };

  const rows = overview?.rows?.items || [];
  const totalPages = Math.max(overview?.rows?.totalPages || 0, 1);

  return (
    <div className="space-y-5">
      <section className="panel bg-gradient-to-r from-primary/20 via-card to-bg">
        <p className="text-sm font-bold text-gold">Master - Player Referral Sheet</p>
        <h1 className="mt-2 text-3xl font-black">Who Referred Whom &amp; Profile Inspector</h1>
        <p className="mt-2 text-sm text-secondary">
          Complete player-to-player referral database. Optimized for minimal Supabase egress — images are never preloaded or auto-downloaded when viewing profiles.
        </p>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Player Referrals" value={overview?.totalReferrals || 0} accent />
        <StatCard label="Logged In (₹8 Unlocked)" value={overview?.loggedInUnlocked || 0} />
        <StatCard label="₹8 Rewards Collected" value={overview?.referrerCollectedCount || 0} />
        <StatCard label="₹5 Welcome Claimed" value={overview?.refereeClaimedCount || 0} />
      </section>

      <Alert type="error">{error}</Alert>

      <section className="panel space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black">Referral Data Sheet ({overview?.rows?.totalElements || 0})</h2>
            <p className="text-xs text-secondary">Click any Referrer or Referred Player to inspect their profile.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={status === tab.key ? 'btn-primary px-3 py-1.5 text-xs' : 'btn-ghost px-3 py-1.5 text-xs'}
                onClick={() => {
                  setStatus(tab.key);
                  setPage(0);
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <input
          className="input"
          type="search"
          placeholder="Search by Referrer or Referred Name, User ID (EGL-...), or Gaming UID"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />

        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-bg/70">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Referred By (Referrer)</th>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Referred Player</th>
                <th className="px-4 py-3">₹5 Claim</th>
                <th className="px-4 py-3">₹8 Reward</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-secondary">
                    Loading referral data sheet...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-secondary">
                    No player referrals match this filter.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="hover:bg-white/5">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        className="text-left hover:underline"
                        onClick={() => openPlayerProfile(row.referrerId)}
                      >
                        <p className="font-bold text-white">{row.referrerUsername}</p>
                        <p className="font-mono text-xs text-slate-300">{row.referrerUid}</p>
                      </button>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-gold">{row.referralCodeUsed}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        className="text-left hover:underline"
                        onClick={() => openPlayerProfile(row.referredId)}
                      >
                        <p className="font-bold text-white">{row.referredUsername}</p>
                        <p className="font-mono text-xs text-emerald-300">{row.referredUid}</p>
                        <p className="font-mono text-[11px] text-secondary">UID: {row.referredGameUid || '-'}</p>
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                          row.refereeClaimed
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {row.refereeClaimed ? 'Claimed ₹5' : 'Unclaimed ₹5'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                          row.referrerCollected
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : row.referrerCollectAvailable
                              ? 'bg-gold/20 text-gold'
                              : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {row.referrerCollected
                          ? 'Collected ₹8'
                          : row.referrerCollectAvailable
                            ? 'Ready (₹8)'
                            : 'Waiting Login'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-secondary">{when(row.registeredAt)}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        className="btn-ghost px-3 py-1.5 text-xs"
                        onClick={() => openPlayerProfile(row.referredId)}
                      >
                        View Profile
                      </button>
                    </td>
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

      {/* ZERO-EGRESS PLAYER PROFILE MODAL */}
      {(loadingProfile || selectedProfile || profileError) && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/75 px-3 py-5">
          <div className="w-full max-w-xl rounded-3xl border border-white/10 bg-card p-5 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gold">Player Profile (Zero Auto-Image)</p>
                <h2 className="mt-1 text-2xl font-black">
                  {loadingProfile ? 'Loading...' : selectedProfile?.username || 'Player Details'}
                </h2>
              </div>
              <button className="btn-ghost px-3 py-1.5 text-xs" type="button" onClick={closeProfile}>
                Close
              </button>
            </div>

            {profileError && <div className="mt-4"><Alert type="error">{profileError}</Alert></div>}

            {selectedProfile && (
              <div className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 text-sm">
                  {[
                    ['Username', selectedProfile.username],
                    ['User ID', selectedProfile.uid],
                    ['Gaming UID', selectedProfile.gameUid],
                    ['Email', selectedProfile.email],
                    ['UPI ID', selectedProfile.upiId],
                    ['Wallet Balance', money(selectedProfile.walletBalance)],
                    ['Winning Points', money(selectedProfile.winningPoints)],
                    ['Login Status', selectedProfile.loggedInOnce ? 'Logged In' : 'Not Logged In Yet'],
                    ['Referred By', selectedProfile.referredByUsername ? `${selectedProfile.referredByUsername} (${selectedProfile.referredByUid})` : 'Direct / Promo'],
                    ['Registered At', when(selectedProfile.createdAt)],
                  ].map(([label, val]) => (
                    <div key={label} className="rounded-xl border border-white/10 bg-bg/70 p-3">
                      <p className="text-xs uppercase tracking-wide text-secondary">{label}</p>
                      <p className="mt-1 break-words font-semibold text-white">{val || '-'}</p>
                    </div>
                  ))}
                </div>

                {/* MANUAL-ONLY SCREENSHOT LOADER TO SAVE SUPABASE EGRESS */}
                <div className="rounded-2xl border border-white/10 bg-bg/70 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-white">Game Profile Screenshot</p>
                      <p className="text-xs text-secondary">Not downloaded automatically to save Supabase egress.</p>
                    </div>
                    {selectedProfile.hasScreenshot ? (
                      <button
                        type="button"
                        className="btn-primary px-3 py-1.5 text-xs"
                        disabled={loadingScreenshot || Boolean(manualScreenshotUrl)}
                        onClick={loadScreenshotOnDemand}
                      >
                        {loadingScreenshot
                          ? 'Loading...'
                          : manualScreenshotUrl
                            ? 'Screenshot Loaded'
                            : 'Load Profile Screenshot'}
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">No screenshot stored</span>
                    )}
                  </div>

                  {manualScreenshotUrl && (
                    <img
                      src={manualScreenshotUrl}
                      alt={selectedProfile.username}
                      className="max-h-72 w-full rounded-xl border border-white/10 object-contain bg-black/40"
                    />
                  )}
                  {screenshotRequested && !loadingScreenshot && !manualScreenshotUrl && (
                    <p className="text-xs text-slate-400">No screenshot image found.</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
