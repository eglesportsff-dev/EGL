import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  Flame,
  Gamepad2,
  Gift,
  Hourglass,
  Star,
  Zap,
} from 'lucide-react';
import Alert from '../components/Alert';
import DailySpinWheel, { formatCountdown } from '../components/DailySpinWheel';
import useAsync from '../hooks/useAsync';
import {
  claimDailyReward,
  getDailyRewards,
  getRewardWheelState,
} from '../services/tournamentService';
import { money } from '../utils/format';

export default function ActivityRewards() {
  const navigate = useNavigate();
  const { data, loading, error, refresh } = useAsync(getDailyRewards, [], {
    cacheKey: 'daily-rewards',
    persist: true,
  });
  const {
    data: wheelData,
    refresh: refreshWheel,
  } = useAsync(getRewardWheelState, [], {
    cacheKey: 'reward-wheel',
    persist: true,
  });

  const [secondsLeft, setSecondsLeft] = useState(0);
  const [claimingKey, setClaimingKey] = useState('');
  const [notice, setNotice] = useState('');
  const [claimError, setClaimError] = useState('');

  useEffect(() => {
    const resetTarget = data?.resetAt || wheelData?.nextResetAt;
    if (!resetTarget) return undefined;
    const syncRemaining = () => {
      const diff = Math.max(0, Math.floor((new Date(resetTarget).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
      if (diff === 0) {
        refresh();
        refreshWheel();
      }
    };
    syncRemaining();
    const timer = window.setInterval(syncRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [data?.resetAt, wheelData?.nextResetAt, refresh, refreshWheel]);

  const handleClaim = async (taskKey) => {
    setClaimingKey(taskKey);
    setNotice('');
    setClaimError('');
    try {
      const res = await claimDailyReward(taskKey);
      setNotice(res.message || 'Reward added directly to your wallet!');
      await refresh();
    } catch (err) {
      setClaimError(err.message || 'Unable to claim reward');
    } finally {
      setClaimingKey('');
    }
  };

  if (loading && !data) {
    return (
      <div className="screen-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-fire-500 border-t-transparent" />
          <p className="text-sm font-bold tracking-wider text-fire-400 uppercase">Loading Daily Rewards...</p>
        </div>
      </div>
    );
  }

  const tasks = Array.isArray(data?.tasks) ? data.tasks : [];
  const starsPerRupee = Number(wheelData?.starsPerRupee || 10);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 pb-8 rounded-3xl bg-[radial-gradient(ellipse_at_top,_rgba(217,101,26,0.14),_transparent_52%),radial-gradient(ellipse_at_bottom_right,_rgba(245,158,11,0.08),_transparent_50%)] p-0.5 sm:p-1">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 px-0.5 pt-1">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-[#101624] text-slate-200 transition hover:border-white/30 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">Activity Rewards</h1>
              <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-black text-amber-300">
                <Flame className="h-3 w-3 text-[#EA7121]" />
                <span>₹75/Day</span>
              </span>
            </div>
            <p className="text-[11px] text-slate-400">Daily bonus missions · Instant credit to wallet</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-black text-amber-300 shadow-[0_0_16px_rgba(245,158,11,0.18)]">
          <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
          <span>Daily</span>
        </span>
      </div>

      {/* Highlighted Hero Reset & Timer Card */}
      <section className="relative overflow-hidden rounded-2xl border border-amber-400/30 bg-gradient-to-br from-[#181F30] via-[#101624] to-[#0B0F19] p-4 shadow-[0_0_24px_rgba(217,101,26,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-amber-400/35 bg-amber-500/15 text-amber-300 shadow-[0_0_14px_rgba(245,158,11,0.2)]">
              <Hourglass className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-white">
                Tasks reset daily at <span className="text-amber-300">12:00 AM IST</span>
              </p>
              <p className="mt-0.5 text-[11px] sm:text-xs text-slate-300">
                Complete matches (with results declared) &amp; deposits to claim up to <strong className="text-amber-300">₹75</strong> everyday.
              </p>
            </div>
          </div>

          <div className="ml-auto inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-[#0B0F19]/90 px-3.5 py-1.5 shadow-inner">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">RESETS IN</span>
            <span className="font-mono text-sm sm:text-base font-black text-amber-300">
              {formatCountdown(secondsLeft)}
            </span>
            <Clock className="h-3.5 w-3.5 text-amber-300" />
          </div>
        </div>

        {/* Today's Live Progress Summary */}
        <div className="mt-3.5 grid grid-cols-3 gap-2 pt-3 border-t border-white/10">
          <div className="rounded-xl border border-white/10 bg-[#0B0F19]/80 px-2.5 py-2 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Completed Today</p>
            <p className="mt-0.5 font-mono text-base sm:text-lg font-black text-white">
              {data?.paidMatchesJoinedToday ?? 0}
            </p>
            {Number(data?.pendingPaidMatchesToday || 0) > 0 && (
              <p className="mt-0.5 text-[9px] font-semibold text-amber-300">
                {data.pendingPaidMatchesToday} awaiting result
              </p>
            )}
          </div>
          <div className="rounded-xl border border-white/10 bg-[#0B0F19]/80 px-2.5 py-2 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Deposits Today</p>
            <p className="mt-0.5 font-mono text-base sm:text-lg font-black text-emerald-300">
              {money(data?.approvedDepositsToday ?? 0)}
            </p>
          </div>
          <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-2.5 py-2 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-200">Claimed Today</p>
            <p className="mt-0.5 font-mono text-base sm:text-lg font-black text-amber-300">
              {money(data?.claimedTodayAmount ?? 0)}
            </p>
          </div>
        </div>
      </section>

      {/* SIMPLE CLEAN DAILY REWARD WHEEL */}
      <section className="rounded-2xl border border-white/10 bg-[#101624]/95 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-amber-300">Daily Spin Wheel</p>
            <h2 className="mt-0.5 text-base sm:text-lg font-black text-white">
              Spin Once Daily for Bonus Stars
            </h2>
          </div>
          <span className="rounded-full border border-white/15 bg-[#0B0F19] px-3 py-1 text-[11px] font-bold text-slate-300">
            {starsPerRupee} Stars = ₹1
          </span>
        </div>

        <DailySpinWheel
          wheelData={wheelData}
          secondsLeft={secondsLeft}
          onRefresh={() => refreshWheel(true)}
        />
      </section>

      {error && <Alert type="error">{error}</Alert>}
      {claimError && <Alert type="error">{claimError}</Alert>}
      {notice && <Alert>{notice}</Alert>}

      {/* DAILY TASKS HEADER */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 px-1">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-300">DAILY TASKS</p>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/10 px-3 py-1 text-[11px] font-bold text-cyan-200">
            <Zap className="h-3 w-3 text-cyan-300" />
            <span>Instant Wallet Credit</span>
          </span>
        </div>

        {/* TASK CARDS */}
        <div className="space-y-3">
          {tasks.map((task) => {
            const isMatch = task.category === 'MATCH';
            const isClaimed = Boolean(task.claimed);
            const isClaimable = Boolean(task.claimable);
            const busy = claimingKey === task.taskKey;
            const currentText = isMatch ? `${task.current} / ${task.target}` : `₹${task.current} / ₹${task.target}`;

            return (
              <section
                key={task.taskKey}
                className={`rounded-2xl border p-4 transition-all ${isClaimed
                  ? 'border-emerald-400/40 bg-gradient-to-br from-emerald-950/35 via-[#101624] to-[#0B0F19]'
                  : isClaimable
                    ? 'border-amber-400/60 bg-gradient-to-br from-amber-500/15 via-[#131A2C] to-[#0B0F19] shadow-[0_0_24px_rgba(245,158,11,0.16)]'
                    : 'border-white/10 bg-[#101624]/95 hover:border-white/20'
                  }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border ${isMatch
                        ? 'border-[#EA7121]/40 bg-[#D9651A]/15 text-[#EA7121] shadow-[0_0_12px_rgba(217,101,26,0.2)]'
                        : 'border-amber-400/35 bg-amber-500/15 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.18)]'
                        }`}
                    >
                      {isMatch ? <Gamepad2 className="h-5 w-5" /> : <CreditCard className="h-5 w-5" />}
                    </div>
                    <div className="min-w-0 pt-0.5">
                      <h2 className="text-sm sm:text-base font-black text-white leading-snug">{task.title}</h2>
                      <p className="mt-0.5 text-[11px] sm:text-xs text-slate-400">{task.subtitle}</p>
                    </div>
                  </div>

                  <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 font-mono text-xs font-black text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.14)]">
                    <Gift className="h-3.5 w-3.5" />
                    <span>+₹{Number(task.rewardAmount || 0)}</span>
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="mt-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className="text-slate-400">Progress</span>
                    <span className="font-mono text-slate-200">
                      {currentText} ({task.percent}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full border border-white/10 bg-[#0B0F19]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${isClaimed || isClaimable
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-400 shadow-[0_0_10px_rgba(16,185,129,0.5)]'
                        : 'bg-gradient-to-r from-[#D9651A] to-amber-400'
                        }`}
                      style={{ width: `${Math.min(100, Math.max(0, Number(task.percent || 0)))}%` }}
                    />
                  </div>
                </div>

                {/* Remaining hint + Action Pill */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5">
                  <p
                    className={`text-xs font-semibold ${isClaimed
                      ? 'text-emerald-300'
                      : isClaimable
                        ? 'text-amber-300'
                        : 'text-slate-300'
                      }`}
                  >
                    {task.progressHint}
                  </p>

                  {isClaimed ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/45 bg-emerald-500/15 px-4 py-1.5 text-xs font-black text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Claimed</span>
                    </span>
                  ) : isClaimable ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleClaim(task.taskKey)}
                      className="rounded-full bg-gradient-to-r from-emerald-400 to-teal-400 px-5 py-2 text-xs font-black text-slate-950 shadow-[0_0_16px_rgba(16,185,129,0.4)] transition hover:brightness-110 active:scale-95 disabled:opacity-60"
                    >
                      {busy ? 'Claiming...' : `Claim ₹${Number(task.rewardAmount || 0)}`}
                    </button>
                  ) : isMatch ? (
                    <Link
                      to="/matches"
                      className="rounded-full border border-amber-400/35 bg-amber-500/10 px-4 py-1.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/20"
                    >
                      In Progress
                    </Link>
                  ) : (
                    <Link
                      to="/wallet"
                      className="rounded-full border border-amber-400/40 bg-amber-500/15 px-4 py-1.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25"
                    >
                      Deposit
                    </Link>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
