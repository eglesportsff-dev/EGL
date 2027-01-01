import { useEffect, useRef, useState } from 'react';
import { Star } from 'lucide-react';
import Alert from './Alert';
import { convertRewardStars, spinRewardWheel } from '../services/tournamentService';

const DEFAULT_SEGMENTS = [1, 2, 5, 8, 15, 50, 100];
const SLICE_FILLS = ['#151F33', '#1D2940', '#162238', '#1F2C44', '#151F33', '#1D2940', '#19253B'];

export function formatCountdown(totalSeconds) {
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

export default function DailySpinWheel({ wheelData, secondsLeft = 0, onRefresh, compact = false }) {
  const [wheelRotation, setWheelRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [converting, setConverting] = useState(false);
  const [wheelNotice, setWheelNotice] = useState('');
  const [wheelError, setWheelError] = useState('');
  const spinTimerRef = useRef(null);

  useEffect(() => () => {
    if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
  }, []);

  const segments = Array.isArray(wheelData?.segments) && wheelData.segments.length
    ? wheelData.segments
    : DEFAULT_SEGMENTS;
  const sliceDeg = 360 / segments.length;
  const starBalance = Number(wheelData?.starBalance || 0);
  const starsPerRupee = Number(wheelData?.starsPerRupee || 10);
  const convertibleRupees = Math.floor(starBalance / starsPerRupee);
  const nextRupeeProgress = starBalance % starsPerRupee;
  const canSpinToday = Boolean(wheelData?.canSpinToday);

  const handleSpin = async () => {
    if (spinning || !canSpinToday) return;
    setSpinning(true);
    setWheelNotice('');
    setWheelError('');
    try {
      const res = await spinRewardWheel();
      const idx = Math.max(0, Math.min(segments.length - 1, Number(res.segmentIndex ?? segments.indexOf(res.starsWon))));
      const targetMod = (360 - idx * sliceDeg + 360) % 360;

      setWheelRotation((prev) => {
        const currentMod = ((prev % 360) + 360) % 360;
        const delta = (targetMod - currentMod + 360) % 360;
        return prev + 360 * 5 + delta;
      });

      spinTimerRef.current = window.setTimeout(async () => {
        setSpinning(false);
        setWheelNotice(res.message || `You won ${res.starsWon} stars!`);
        await onRefresh?.();
      }, 4100);
    } catch (err) {
      setSpinning(false);
      setWheelError(err.message || 'Unable to spin right now.');
      onRefresh?.();
    }
  };

  const handleConvertStars = async () => {
    if (converting || starBalance < starsPerRupee) return;
    setConverting(true);
    setWheelNotice('');
    setWheelError('');
    try {
      const res = await convertRewardStars();
      setWheelNotice(res.message || 'Stars converted to wallet cash!');
      await onRefresh?.();
    } catch (err) {
      setWheelError(err.message || 'Unable to convert stars');
    } finally {
      setConverting(false);
    }
  };

  return (
    <div className={compact ? 'space-y-4' : 'grid items-center gap-5 sm:grid-cols-[240px_1fr]'}>
      {/* Simple Minimal SVG Wheel with Center Spin Button */}
      <div className={`relative mx-auto flex items-center justify-center ${compact ? 'h-52 w-52' : 'h-56 w-56'}`}>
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
  );
}
