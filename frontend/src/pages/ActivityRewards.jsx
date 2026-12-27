import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Gamepad2,
  Gift,
  Hourglass,
  Star,
} from 'lucide-react';
import Alert from '../components/Alert';
import useAsync from '../hooks/useAsync';
import { claimDailyReward, getDailyRewards } from '../services/tournamentService';
import { money } from '../utils/format';

function formatCountdown(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hours = String(Math.floor(safe / 3600)).padStart(2, '0');
  const mins = String(Math.floor((safe % 3600) / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${hours}:${mins}:${secs}`;
}

export default function ActivityRewards() {
  const navigate = useNavigate();
  const { data, loading, error, refresh } = useAsync(getDailyRewards, [], {
    cacheKey: 'daily-rewards',
    persist: true,
  });
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [claimingKey, setClaimingKey] = useState('');
  const [notice, setNotice] = useState('');
  const [claimError, setClaimError] = useState('');

  useEffect(() => {
    if (!data?.resetAt) return undefined;
    const syncRemaining = () => {
      const diff = Math.max(0, Math.floor((new Date(data.resetAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
      if (diff === 0) {
        refresh();
      }
    };
    syncRemaining();
    const timer = window.setInterval(syncRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [data?.resetAt, refresh]);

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
          <p className="text-sm font-bold tracking-wider text-fire-400 uppercase">Loading Daily Tasks...</p>
        </div>
      </div>
    );
  }

  const tasks = Array.isArray(data?.tasks) ? data.tasks : [];

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 pb-8">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#101624] text-slate-200 transition hover:border-white/25 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white">Activity Rewards</h1>
            <p className="text-[11px] text-slate-400">Instant wallet bonus · No Master approval required</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 py-1.5 text-xs font-black text-amber-300">
          <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
          <span>Daily</span>
        </span>
      </div>

      {/* Reset Timer Card */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#101624] p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/25 bg-amber-500/10 text-amber-300">
            <Hourglass className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs sm:text-sm font-semibold text-slate-200">
              Tasks reset every day at <strong className="text-white">12:00 AM IST</strong>.
            </p>
            <p className="mt-0.5 text-[11px] sm:text-xs text-slate-400">
              Complete daily paid matches or approved deposits to claim up to <strong className="text-amber-300">₹140/day</strong> directly into your wallet.
            </p>
          </div>
        </div>

        <div className="ml-auto rounded-xl border border-amber-400/30 bg-[#0B0F19] px-3.5 py-2 text-right">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Resets In</p>
          <p className="font-mono text-base font-black text-amber-300">{formatCountdown(secondsLeft)}</p>
        </div>
      </section>

      {/* Today's Live Progress Summary */}
      <section className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="rounded-2xl border border-white/10 bg-[#101624] p-3 text-center">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Paid Matches</p>
          <p className="mt-1 font-mono text-lg sm:text-xl font-black text-white">{data?.paidMatchesJoinedToday ?? 0}</p>
          <Link to="/matches" className="mt-0.5 inline-block text-[10px] font-bold text-[#EA7121] hover:underline">
            Join Match →
          </Link>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#101624] p-3 text-center">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Approved Deposits</p>
          <p className="mt-1 font-mono text-lg sm:text-xl font-black text-emerald-300">
            {money(data?.approvedDepositsToday ?? 0)}
          </p>
          <Link to="/wallet" className="mt-0.5 inline-block text-[10px] font-bold text-emerald-300 hover:underline">
            Add Cash →
          </Link>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#101624] p-3 text-center">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Claimed Today</p>
          <p className="mt-1 font-mono text-lg sm:text-xl font-black text-amber-300">
            {money(data?.claimedTodayAmount ?? 0)}
          </p>
          <span className="mt-0.5 inline-block text-[10px] font-semibold text-slate-400">
            {data?.claimableCount ? `${data.claimableCount} Ready` : 'Daily Pool'}
          </span>
        </div>
      </section>

      {error && <Alert type="error">{error}</Alert>}
      {claimError && <Alert type="error">{claimError}</Alert>}
      {notice && <Alert>{notice}</Alert>}

      {/* DAILY TASKS */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">Daily Tasks</p>
          <span className="text-[11px] font-semibold text-slate-400">Instant Wallet Credit</span>
        </div>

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
                className={`rounded-2xl border p-4 transition ${isClaimed
                  ? 'border-emerald-500/35 bg-emerald-950/15'
                  : isClaimable
                    ? 'border-amber-400/50 bg-gradient-to-br from-amber-500/10 via-[#101624] to-[#0B0F19]'
                    : 'border-white/10 bg-[#101624]'
                  }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${isMatch
                        ? 'border-[#D9651A]/35 bg-[#D9651A]/15 text-[#EA7121]'
                        : 'border-amber-400/30 bg-amber-500/15 text-amber-300'
                        }`}
                    >
                      {isMatch ? <Gamepad2 className="h-5 w-5" /> : <CreditCard className="h-5 w-5" />}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm sm:text-base font-black text-white leading-snug">{task.title}</h2>
                      <p className="mt-0.5 text-[11px] text-slate-400">{task.subtitle}</p>
                    </div>
                  </div>

                  <span className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-500/15 px-2.5 py-1.5 font-mono text-xs font-black text-amber-300">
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
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0B0F19] border border-white/10">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${isClaimed || isClaimable ? 'bg-emerald-500' : 'bg-[#D9651A]'
                        }`}
                      style={{ width: `${Math.min(100, Math.max(0, Number(task.percent || 0)))}%` }}
                    />
                  </div>
                </div>

                {/* Remaining hint + Action Button */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 pt-1">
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
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-black text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Claimed</span>
                    </span>
                  ) : isClaimable ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleClaim(task.taskKey)}
                      className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 active:scale-95 disabled:opacity-60"
                    >
                      {busy ? 'Claiming...' : `Claim ₹${Number(task.rewardAmount || 0)}`}
                    </button>
                  ) : (
                    <span className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-bold text-slate-400">
                      In Progress
                    </span>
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
