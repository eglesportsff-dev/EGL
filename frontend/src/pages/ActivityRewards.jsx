import { useEffect, useRef, useState } from 'react';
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
import useAsync from '../hooks/useAsync';
import {
  claimDailyReward,
  convertRewardStars,
  getDailyRewards,
  getRewardWheelState,
  spinRewardWheel,
} from '../services/tournamentService';
import { money } from '../utils/format';

const DEFAULT_SEGMENTS = [1, 2, 5, 8, 15, 50, 100];
const SLICE_FILLS = ['#151F33', '#1D2940', '#162238', '#1F2C44', '#151F33', '#1D2940', '#19253B'];

function formatCountdown(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hours = String(Math.floor(safe / 3600)).padStart(2, '0');
  const mins = String(Math.floor((safe % 3600) / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${hours}:${mins}:${secs}`;
}

function polarToCartesian(cx, cy, radius, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function slicePath(cx, cy, radius, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, radius, endAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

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

  const [wheelRotation, setWheelRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [converting, setConverting] = useState(false);
  const [wheelNotice, setWheelNotice] = useState('');
  const [wheelError, setWheelError] = useState('');
  const spinTimerRef = useRef(null);

  useEffect(() => () => {
    if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
  }, []);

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

  const handleSpin = async () => {
    if (spinning || !wheelData?.canSpinToday) return;
    setSpinning(true);
    setWheelNotice('');
    setWheelError('');
    try {
      const res = await spinRewardWheel();
      const segs = Array.isArray(wheelData?.segments) && wheelData.segments.length ? wheelData.segments : DEFAULT_SEGMENTS;
      const sliceAngle = 360 / segs.length;
      const idx = Math.max(0, Math.min(segs.length - 1, Number(res.segmentIndex ?? segs.indexOf(res.starsWon))));
      const targetMod = (360 - idx * sliceAngle + 360) % 360;

      setWheelRotation((prev) => {
        const currentMod = ((prev % 360) + 360) % 360;
        const delta = (targetMod - currentMod + 360) % 360;
        return prev + 360 * 5 + delta;
      });

      spinTimerRef.current = window.setTimeout(async () => {
        setSpinning(false);
        setWheelNotice(res.message || `You won ${res.starsWon} stars!`);
        await refreshWheel();
      }, 4100);
    } catch (err) {
      setSpinning(false);
      setWheelError(err.message || 'Unable to spin right now.');
      refreshWheel();
    }
  };

  const handleConvertStars = async () => {
    if (converting || Number(wheelData?.starBalance || 0) < 10) return;
    setConverting(true);
    setWheelNotice('');
    setWheelError('');
    try {
      const res = await convertRewardStars();
      setWheelNotice(res.message || 'Stars converted to wallet cash!');
      await refreshWheel();
    } catch (err) {
      setWheelError(err.message || 'Unable to convert stars');
    } finally {
      setConverting(false);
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
  const segments = Array.isArray(wheelData?.segments) && wheelData.segments.length ? wheelData.segments : DEFAULT_SEGMENTS;
  const sliceDeg = 360 / segments.length;
  const starBalance = Number(wheelData?.starBalance || 0);
  const starsPerRupee = Number(wheelData?.starsPerRupee || 10);
  const convertibleRupees = Math.floor(starBalance / starsPerRupee);
  const nextRupeeProgress = starBalance % starsPerRupee;
  const canSpinToday = Boolean(wheelData?.canSpinToday);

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

        <div className="grid items-center gap-5 sm:grid-cols-[240px_1fr]">
          {/* Simple Minimal SVG Wheel with Center Spin Button */}
          <div className="relative mx-auto flex h-56 w-56 items-center justify-center">
            {/* Top Indicator Arrow */}
            <div className="absolute -top-1.5 z-20 flex flex-col items-center pointer-events-none">
              <div className="h-0 w-0 border-x-[9px] border-t-[14px] border-x-transparent border-t-amber-400 drop-shadow" />
            </div>

            <svg
              viewBox="0 0 300 300"
              className="h-full w-full rounded-full border-2 border-slate-700/80 shadow-lg"
              style={{
                transform: `rotate(${wheelRotation}deg)`,
                transition: spinning ? 'transform 4s cubic-bezier(0.15, 0.85, 0.25, 1)' : 'none',
              }}
            >
              {segments.map((stars, index) => {
                const startAngle = index * sliceDeg - sliceDeg / 2;
                const endAngle = startAngle + sliceDeg;
                const labelPos = polarToCartesian(150, 150, 102, index * sliceDeg);
                const midAngle = index * sliceDeg;
                return (
                  <g key={`${stars}-${index}`}>
                    <path
                      d={slicePath(150, 150, 148, startAngle, endAngle)}
                      fill={SLICE_FILLS[index % SLICE_FILLS.length]}
                      stroke="#2D3B55"
                      strokeWidth="1.5"
                    />
                    <g transform={`translate(${labelPos.x}, ${labelPos.y}) rotate(${midAngle})`}>
                      <text
                        x="0"
                        y="0"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill="#F8FAFC"
                        fontSize="16"
                        fontWeight="800"
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                      >
                        {stars}★
                      </text>
                    </g>
                  </g>
                );
              })}
              <circle cx="150" cy="150" r="44" fill="#0B0F19" stroke="#334155" strokeWidth="2" />
            </svg>

            {/* Center Spin Trigger */}
            <button
              type="button"
              disabled={spinning || !canSpinToday}
              onClick={handleSpin}
              className={`absolute z-10 flex h-[74px] w-[74px] flex-col items-center justify-center rounded-full border-2 font-black tracking-wide transition ${spinning
                ? 'border-amber-400/70 bg-[#0B0F19] text-amber-300 cursor-wait'
                : canSpinToday
                  ? 'border-amber-400 bg-[#0B0F19] text-amber-300 hover:bg-amber-500/15 active:scale-95 shadow-[0_0_14px_rgba(245,158,11,0.22)]'
                  : 'border-slate-700 bg-[#0B0F19] text-slate-400 cursor-not-allowed'
                }`}
            >
              <span className="text-xs uppercase">
                {spinning ? '...' : canSpinToday ? 'SPIN' : 'DONE'}
              </span>
              {!canSpinToday && !spinning && wheelData?.todaysStarsWon != null && (
                <span className="text-[10px] font-bold text-emerald-300">+{wheelData.todaysStarsWon}★</span>
              )}
            </button>
          </div>

          {/* Star Balance & Wallet Conversion Controls */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-white/10 bg-[#0B0F19] p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Your Stars</p>
                <p className="mt-1 flex items-center gap-1.5 font-mono text-xl font-black text-amber-300">
                  <Star className="h-4 w-4 fill-amber-300 text-amber-300 shrink-0" />
                  <span>{starBalance}</span>
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#0B0F19] p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Redeemable</p>
                <p className="mt-1 font-mono text-xl font-black text-emerald-300">
                  ₹{convertibleRupees}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0B0F19] p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span className="text-slate-400">
                  {convertibleRupees > 0
                    ? `${convertibleRupees * starsPerRupee} stars ready to convert`
                    : `Next ₹1 progress (${nextRupeeProgress}/${starsPerRupee} ★)`}
                </span>
                <span className="font-mono text-amber-300">
                  {convertibleRupees > 0 ? `+₹${convertibleRupees}` : `${starsPerRupee - nextRupeeProgress} ★ left`}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/5">
                <div
                  className="h-full rounded-full bg-amber-400 transition-all duration-300"
                  style={{
                    width: `${convertibleRupees > 0 ? 100 : Math.min(100, (nextRupeeProgress * 100) / starsPerRupee)}%`,
                  }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-400">
                {canSpinToday
                  ? '1 free daily spin available'
                  : `Next spin in ${formatCountdown(secondsLeft)}`}
              </span>
              <button
                type="button"
                disabled={converting || convertibleRupees <= 0}
                onClick={handleConvertStars}
                className={`rounded-full px-4 py-2 text-xs font-black transition ${convertibleRupees > 0
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 active:scale-95 disabled:opacity-60'
                  : 'border border-white/10 bg-white/5 text-slate-400 cursor-not-allowed'
                  }`}
              >
                {converting
                  ? 'Converting...'
                  : convertibleRupees > 0
                    ? `Convert to ₹${convertibleRupees}`
                    : `Need ${starsPerRupee} ★ to Convert`}
              </button>
            </div>

            {wheelError && <Alert type="error">{wheelError}</Alert>}
            {wheelNotice && <Alert>{wheelNotice}</Alert>}
          </div>
        </div>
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
