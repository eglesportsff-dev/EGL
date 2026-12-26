import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, Clock, Crown, Eye, Medal, Trophy } from 'lucide-react';
import Alert from '../components/Alert';
import { useAuth } from '../context/AuthContext';
import {
  claimLeaderboardReward,
  getLeaderboardPlayerProfile,
  getLeaderboardState,
} from '../services/tournamentService';
import { getCachedEntry } from '../utils/clientCache';

const pts = (value) => Number(value || 0).toFixed(0);

export default function Leaderboard() {
  const { user } = useAuth();
  const initialBoard = getCachedEntry('leaderboard-state', { persist: true })?.data || null;
  const [state, setState] = useState(initialBoard);
  const [loading, setLoading] = useState(!initialBoard);
  const [claiming, setClaiming] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Top #1 / #2 Player Profile Modal
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');

  const loadLeaderboard = async (force = false) => {
    setError('');
    try {
      const res = await getLeaderboardState(force);
      setState(res);
    } catch (err) {
      if (!state) setError(err.message || 'Unable to load leaderboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaderboard();
  }, []);

  const openTopProfile = async (row) => {
    if (!row?.playerId || (row.rank !== 1 && row.rank !== 2)) return;
    setSelectedProfile(null);
    setProfileError('');
    setLoadingProfile(true);
    try {
      const res = await getLeaderboardPlayerProfile(row.playerId);
      setSelectedProfile(res);
    } catch (err) {
      setProfileError(err.message || 'Unable to load player profile');
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleClaim = async () => {
    setClaiming(true);
    setNotice('');
    setError('');
    try {
      const res = await claimLeaderboardReward();
      setNotice(res.message);
      await loadLeaderboard(true);
    } catch (err) {
      setError(err.message || 'Unable to submit claim');
    } finally {
      setClaiming(false);
    }
  };

  if (loading) return <div className="screen-center">Loading leaderboard...</div>;
  if (error && !state) return <Alert type="error">{error}</Alert>;

  const players = Array.isArray(state?.players) ? state.players : [];
  const targetPoints = Number(state?.targetPoints || 1500);
  const myCyclePoints = Number(state?.myCyclePoints || 0);
  const progressPct = Math.min(100, Math.round((myCyclePoints / targetPoints) * 100));

  return (
    <div className="space-y-4">
      {/* 10-DAY CYCLE & REWARDS HEADER */}
      <section className="rounded-2xl border border-white/10 bg-[#101624] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-200">
              <Calendar className="h-3.5 w-3.5 text-[#D9651A]" />
              <span>10-Day Automatic Cycle · {state?.cyclePeriodLabel}</span>
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-black text-white">Player Leaderboard</h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-300">
              Cycle ends on <b className="text-white">{state?.cycleEndsLabel}</b> ({state?.daysRemaining} day{state?.daysRemaining === 1 ? '' : 's'} left). Next cycle ends <b className="text-slate-200">{state?.nextCycleEndsLabel}</b>.
            </p>
          </div>
          <Link className="btn-ghost px-3.5 py-2 text-xs" to="/point-table">
            Point Table
          </Link>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-400/25 bg-amber-500/[0.06] px-3.5 py-2.5">
            <div className="flex items-center gap-2.5">
              <Crown className="h-4 w-4 text-amber-300 shrink-0" />
              <div>
                <p className="font-bold text-white">Rank #1 Reward</p>
                <p className="text-[11px] text-slate-300">Reach 1,500+ points in this 10-day cycle</p>
              </div>
            </div>
            <span className="font-mono text-base font-black text-amber-300">₹500</span>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-300/20 bg-slate-300/[0.05] px-3.5 py-2.5">
            <div className="flex items-center gap-2.5">
              <Medal className="h-4 w-4 text-slate-200 shrink-0" />
              <div>
                <p className="font-bold text-white">Rank #2 Reward</p>
                <p className="text-[11px] text-slate-300">Reach 1,500+ points in this 10-day cycle</p>
              </div>
            </div>
            <span className="font-mono text-base font-black text-slate-100">₹350</span>
          </div>
        </div>
      </section>

      <Alert>{notice}</Alert>
      <Alert type="error">{error}</Alert>

      {/* LOGGED-IN PLAYER CYCLE PROGRESS & DIRECT CLAIM */}
      {user?.role === 'USER' && state && (
        <section className="rounded-2xl border border-white/10 bg-[#101624] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Your Cycle Progress</p>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <p className="text-lg sm:text-xl font-black text-white">
                  Current Cycle: <span className="text-amber-300 font-mono">{pts(myCyclePoints)} / 1,500 pts</span>
                </p>
                <p className="text-xs font-semibold text-slate-300">
                  Total Profile Points: <b className="text-white font-mono">{pts(state.myTotalWinningPoints)} pts</b>
                </p>
                {state.myRank && (
                  <p className="text-xs font-bold text-emerald-300">Current Rank: #{state.myRank}</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {state.canClaim && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={handleClaim}
                  className="rounded-xl bg-[#D9651A] hover:bg-[#E56E22] px-4 py-2.5 text-xs font-black text-white shadow-sm transition active:scale-95 disabled:opacity-60"
                >
                  {claiming ? 'Submitting Claim...' : `Claim ₹${pts(state.claimableAmount)} (Rank #${state.claimableRank})`}
                </button>
              )}
              {state.myClaimStatus === 'PENDING' && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200">
                  <Clock className="h-3.5 w-3.5" />
                  Claim ₹{pts(state.myClaimAmount)} · Waiting Master Approval
                </span>
              )}
              {state.myClaimStatus === 'APPROVED' && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  ₹{pts(state.myClaimAmount)} Approved &amp; Credited
                </span>
              )}
              {state.myClaimStatus === 'REJECTED' && (
                <span className="inline-flex items-center rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2 text-xs font-bold text-rose-200">
                  Claim Not Approved{state.myClaimRejectionReason ? `: ${state.myClaimRejectionReason}` : ''}
                </span>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-[#D9651A] transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-xs text-slate-400">
              {myCyclePoints >= targetPoints
                ? (state.myRank === 1 || state.myRank === 2
                    ? 'You have 1,500+ points in this cycle! Submit your claim above for Master Controller approval.'
                    : 'You reached 1,500+ cycle points! Finish in Rank #1 (₹500) or Rank #2 (₹350) to claim.')
                : `You have ${state.daysRemaining} day${state.daysRemaining === 1 ? '' : 's'} left in this 10-day cycle to reach 1,500 points (total points stay saved on your profile).`}
            </p>
          </div>
        </section>
      )}

      {/* LEADERBOARD TABLE (TOP #1 & #2 SUBTLY HIGHLIGHTED & CLICKABLE, NO STATUS COLUMN) */}
      <section className="rounded-2xl border border-white/10 bg-[#101624] p-4 overflow-x-auto">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-300" />
              <span>Current Cycle Rankings</span>
            </h2>
            <p className="text-xs text-slate-400">
              Click Rank #1 or Rank #2 player to view their profile, photo, and total winning points collected till now.
            </p>
          </div>
        </div>

        {players.length === 0 ? (
          <div className="rounded-xl bg-[#0B0F19] p-5 text-sm text-slate-400">
            No players have points in the current 10-day cycle yet. Win matches to climb to #1 or #2!
          </div>
        ) : (
          <table className="w-full min-w-[500px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-3 py-2.5">Rank</th>
                <th className="px-3 py-2.5">Player</th>
                <th className="px-3 py-2.5">Gaming UID</th>
                <th className="px-3 py-2.5 text-right">Cycle Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {players.map((row) => {
                const isFirst = row.rank === 1;
                const isSecond = row.rank === 2;
                const isTopTwo = isFirst || isSecond;

                const rowClass = isFirst
                  ? 'border-l-2 border-amber-400/75 bg-amber-500/[0.06] hover:bg-amber-500/[0.11] cursor-pointer transition'
                  : isSecond
                    ? 'border-l-2 border-slate-300/65 bg-slate-300/[0.05] hover:bg-slate-300/[0.10] cursor-pointer transition'
                    : 'hover:bg-white/[0.02]';

                return (
                  <tr
                    key={row.playerId || row.rank}
                    className={rowClass}
                    onClick={isTopTwo ? () => openTopProfile(row) : undefined}
                  >
                    <td className="px-3 py-3 font-black">
                      {isFirst ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/15 px-2.5 py-0.5 text-xs text-amber-200">
                          <Crown className="h-3 w-3 text-amber-300" /> #1
                        </span>
                      ) : isSecond ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-slate-300/30 bg-slate-300/10 px-2.5 py-0.5 text-xs text-slate-200">
                          <Medal className="h-3 w-3 text-slate-200" /> #2
                        </span>
                      ) : (
                        <span className="text-slate-400">#{row.rank}</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={isTopTwo ? 'font-bold text-white' : 'font-medium text-slate-200'}>
                          {row.playerName || row.teamName}
                        </span>
                        {isTopTwo && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
                            <Eye className="h-3 w-3 text-amber-300" />
                            View Profile
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-slate-300">
                      {row.gameUid || row.playerUid || '-'}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span
                        className={`inline-block rounded-full px-3 py-1 font-mono text-xs font-bold ${
                          isFirst
                            ? 'bg-amber-400/15 text-amber-200'
                            : isSecond
                              ? 'bg-slate-300/10 text-slate-200'
                              : 'bg-white/5 text-slate-300'
                        }`}
                      >
                        {pts(row.cyclePoints ?? row.totalWinningPoints)} pts
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {/* TOP PLAYER (#1 / #2) PROFILE MODAL */}
      {(loadingProfile || selectedProfile || profileError) && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 px-3 py-5">
          <div className="w-full max-w-lg rounded-3xl border border-white/15 bg-[#101624] p-5 text-white shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-amber-200">
                  {loadingProfile ? 'Top Player Profile' : `Rank #${selectedProfile?.rank} Player Profile`}
                </p>
                <h2 className="mt-1 text-2xl font-black">
                  {loadingProfile ? 'Loading...' : selectedProfile?.username || 'Player'}
                </h2>
              </div>
              <button
                type="button"
                className="btn-ghost px-3 py-1.5 text-xs"
                onClick={() => {
                  setSelectedProfile(null);
                  setProfileError('');
                  setLoadingProfile(false);
                }}
              >
                Close
              </button>
            </div>

            {profileError && <Alert type="error">{profileError}</Alert>}

            {selectedProfile && (
              <div className="space-y-4">
                {selectedProfile.profileScreenshotUrl ? (
                  <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/50 p-1">
                    <img
                      src={selectedProfile.profileScreenshotUrl}
                      alt={selectedProfile.username}
                      className="max-h-64 w-full rounded-xl object-contain"
                    />
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-white/15 bg-[#0B0F19] p-6 text-center text-xs text-slate-400">
                    No game profile image uploaded.
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5 text-sm">
                  <div className="rounded-xl border border-white/10 bg-[#0B0F19] p-3">
                    <p className="text-[11px] uppercase tracking-wide text-slate-400">Gaming Username</p>
                    <p className="mt-1 font-bold text-white break-words">{selectedProfile.username}</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0B0F19] p-3">
                    <p className="text-[11px] uppercase tracking-wide text-slate-400">Gaming UID</p>
                    <p className="mt-1 font-mono font-bold text-amber-200 break-words">{selectedProfile.gameUid || '-'}</p>
                  </div>
                  <div className="rounded-xl border border-amber-400/25 bg-amber-500/[0.06] p-3">
                    <p className="text-[11px] uppercase tracking-wide text-amber-200">Current Cycle Points</p>
                    <p className="mt-1 font-mono text-lg font-black text-white">{pts(selectedProfile.cyclePoints)} pts</p>
                    <p className="text-[10px] text-slate-400">{selectedProfile.cyclePeriodLabel}</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0B0F19] p-3">
                    <p className="text-[11px] uppercase tracking-wide text-slate-400">Total Winning Points</p>
                    <p className="mt-1 font-mono text-lg font-black text-emerald-300">{pts(selectedProfile.totalWinningPoints)} pts</p>
                    <p className="text-[10px] text-slate-400">Collected till now</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
