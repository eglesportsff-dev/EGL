import { useEffect, useState } from 'react';
import { CheckCircle2, Crown, Eye, Image as ImageIcon, Medal, Trophy, XCircle } from 'lucide-react';
import Alert from '../components/Alert';
import StatCard from '../components/StatCard';
import {
  approveMasterLeaderboardClaim,
  getMasterLeaderboardClaims,
  getMasterReferralPlayerProfile,
  getMasterReferralPlayerScreenshot,
  rejectMasterLeaderboardClaim,
} from '../services/tournamentService';
import { money, when } from '../utils/format';

const TABS = [
  ['PENDING', 'Pending'],
  ['APPROVED', 'Approved'],
  ['REJECTED', 'Rejected'],
  ['ALL', 'All'],
];

export default function MasterLeaderboardClaims() {
  const [status, setStatus] = useState('PENDING');
  const [page, setPage] = useState(0);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Zero-egress player profile inspector
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [manualScreenshotUrl, setManualScreenshotUrl] = useState('');
  const [loadingScreenshot, setLoadingScreenshot] = useState(false);

  const loadClaims = async (nextStatus = status, nextPage = page) => {
    setLoading(true);
    setError('');
    try {
      const res = await getMasterLeaderboardClaims({ status: nextStatus, page: nextPage, size: 20 });
      setOverview(res);
    } catch (err) {
      setError(err.message || 'Unable to load leaderboard claims');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClaims(status, page);
  }, [status, page]);

  const handleApprove = async (claim) => {
    setBusyId(`approve-${claim.id}`);
    setNotice('');
    setError('');
    try {
      const res = await approveMasterLeaderboardClaim(claim.id);
      setNotice(res.message);
      await loadClaims(status, page);
    } catch (err) {
      setError(err.message || 'Unable to approve claim');
    } finally {
      setBusyId('');
    }
  };

  const handleReject = async (claim) => {
    const reason = window.prompt(
      `Optional rejection reason for ${claim.username} (Rank #${claim.claimedRank} · ₹${claim.rewardAmount}):`,
      'Leaderboard verification criteria not met'
    );
    if (reason === null) return;
    setBusyId(`reject-${claim.id}`);
    setNotice('');
    setError('');
    try {
      const res = await rejectMasterLeaderboardClaim(claim.id, reason);
      setNotice(res.message);
      await loadClaims(status, page);
    } catch (err) {
      setError(err.message || 'Unable to reject claim');
    } finally {
      setBusyId('');
    }
  };

  const openProfile = async (userId) => {
    setSelectedProfile(null);
    setManualScreenshotUrl('');
    setLoadingProfile(true);
    try {
      const profile = await getMasterReferralPlayerProfile(userId);
      setSelectedProfile(profile);
    } catch (err) {
      setError(err.message || 'Unable to load profile');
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

  const rows = overview?.rows?.items || [];
  const totalPages = Math.max(overview?.rows?.totalPages || 0, 1);

  return (
    <div className="space-y-5">
      <section className="panel bg-[#101624]">
        <p className="text-sm font-bold text-amber-300">Master · Leaderboard Prize Claims</p>
        <h1 className="mt-2 text-2xl sm:text-3xl font-black text-white">Approve 10-Day Cycle Rewards</h1>
        <p className="mt-1 text-xs sm:text-sm text-secondary">
          Top Rank #1 (₹500) and Rank #2 (₹350) players who reach 1,500+ points in a 10-day cycle submit claim requests here. Approving credits their wallet immediately.
        </p>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Pending Claims" value={overview?.pendingCount || 0} accent={(overview?.pendingCount || 0) > 0} />
        <StatCard label="Approved Claims" value={overview?.approvedCount || 0} />
        <StatCard label="Rejected Claims" value={overview?.rejectedCount || 0} />
      </section>

      <Alert>{notice}</Alert>
      <Alert type="error">{error}</Alert>

      <section className="panel space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-xl font-black text-white">
            <Trophy className="h-5 w-5 text-amber-300" />
            <span>Claim Requests ({overview?.rows?.totalElements || 0})</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            {TABS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={status === key ? 'btn-primary px-3.5 py-1.5 text-xs' : 'btn-ghost px-3.5 py-1.5 text-xs'}
                onClick={() => {
                  setStatus(key);
                  setPage(0);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0B0F19]">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Player</th>
                <th className="px-4 py-3">10-Day Cycle</th>
                <th className="px-4 py-3">Rank &amp; Prize</th>
                <th className="px-4 py-3">Cycle / Total Pts</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-secondary">Loading claims...</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-secondary">No claim requests in this filter.</td>
                </tr>
              ) : (
                rows.map((claim) => (
                  <tr key={claim.id} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-3">
                      <p className="font-bold text-white">{claim.username}</p>
                      <p className="font-mono text-xs text-emerald-300">{claim.uid}</p>
                      <p className="font-mono text-[11px] text-secondary">FF: {claim.gameUid || '-'}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-semibold text-white">{claim.cycleLabel}</p>
                      <p className="text-[11px] text-secondary">Requested {when(claim.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        claim.claimedRank === 1 ? 'bg-amber-400/15 text-amber-200' : 'bg-slate-300/15 text-slate-200'
                      }`}>
                        {claim.claimedRank === 1 ? <Crown className="h-3 w-3" /> : <Medal className="h-3 w-3" />}
                        #{claim.claimedRank} · {money(claim.rewardAmount)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-mono font-bold text-amber-200">Cycle: {Number(claim.currentCyclePoints || 0).toFixed(0)} pts</p>
                      <p className="font-mono text-slate-400">Total: {Number(claim.totalWinningPoints || 0).toFixed(0)} pts</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        claim.status === 'APPROVED'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : claim.status === 'REJECTED'
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'bg-amber-500/15 text-amber-200'
                      }`}>
                        {claim.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          className="btn-ghost inline-flex items-center gap-1 px-2.5 py-1.5 text-xs"
                          onClick={() => openProfile(claim.userId)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Profile</span>
                        </button>
                        {claim.status === 'PENDING' && (
                          <>
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-black text-bg hover:bg-emerald-400 disabled:opacity-60"
                              disabled={busyId === `approve-${claim.id}`}
                              onClick={() => handleApprove(claim)}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>{busyId === `approve-${claim.id}` ? 'Approving...' : `Approve ${money(claim.rewardAmount)}`}</span>
                            </button>
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25 disabled:opacity-60"
                              disabled={busyId === `reject-${claim.id}`}
                              onClick={() => handleReject(claim)}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Reject</span>
                            </button>
                          </>
                        )}
                      </div>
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

      {(loadingProfile || selectedProfile) && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 px-3 py-5">
          <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-[#101624] p-5 text-white shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-amber-200">Player Inspection</p>
                <h2 className="mt-1 text-2xl font-black">{loadingProfile ? 'Loading...' : selectedProfile?.username}</h2>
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
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  {[
                    ['Username', selectedProfile.username],
                    ['App UID', selectedProfile.uid],
                    ['Gaming UID', selectedProfile.gameUid],
                    ['Wallet', money(selectedProfile.walletBalance)],
                    ['Total Points', `${Number(selectedProfile.winningPoints || 0).toFixed(0)} pts`],
                    ['Email', selectedProfile.email],
                  ].map(([label, val]) => (
                    <div key={label} className="rounded-xl border border-white/10 bg-[#0B0F19] p-3">
                      <p className="text-[10px] uppercase tracking-wide text-secondary">{label}</p>
                      <p className="mt-0.5 break-words font-semibold text-white">{val || '-'}</p>
                    </div>
                  ))}
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#0B0F19] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-white flex items-center gap-1.5">
                      <ImageIcon className="h-4 w-4 text-amber-300" />
                      <span>Game Profile Screenshot</span>
                    </p>
                    {selectedProfile.hasScreenshot ? (
                      <button
                        type="button"
                        className="btn-primary px-3 py-1 text-xs"
                        disabled={loadingScreenshot || Boolean(manualScreenshotUrl)}
                        onClick={loadScreenshot}
                      >
                        {loadingScreenshot ? 'Loading...' : manualScreenshotUrl ? 'Loaded' : 'Load Image'}
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">No screenshot stored</span>
                    )}
                  </div>
                  {manualScreenshotUrl && (
                    <img
                      src={manualScreenshotUrl}
                      alt={selectedProfile.username}
                      className="max-h-64 w-full rounded-xl border border-white/10 bg-black/50 object-contain"
                    />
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
