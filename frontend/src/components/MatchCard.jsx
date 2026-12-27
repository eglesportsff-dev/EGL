import { money, when } from '../utils/format';
import ffBrMode from '../assets/ff-br-mode.jpg';
import ffCsMode from '../assets/ff-cs-mode.jpg';
import ff1vs1 from '../assets/ff-1vs1.jpg';
import { Trophy, Users, Clock } from 'lucide-react';

export default function MatchCard({
  match,
  onJoin,
  onDetails,
  actionLabel,
  onAction,
  actionDisabled,
  secondaryActionLabel,
  onSecondaryAction,
  secondaryActionDisabled,
  detailsContent,
  footerContent,
  onProgressClick,
}) {
  const registrationStillOpen = Boolean(match.registrationOpen)
    && (!match.registerBefore || new Date(match.registerBefore).getTime() > Date.now());
  const actionText = actionLabel || (registrationStillOpen ? (match.teamOnly ? 'JOIN WITH TEAM' : 'JOIN MATCH') : 'Registration Closed');
  const seatsFull = Number(match.seatsLeft || 0) <= 0;
  const disabled = actionDisabled ?? (!registrationStillOpen || seatsFull);
  const usesWinnerOnly = match.gameType === 'CLASH_SQUAD' || match.gameType === 'LONE_WOLF';
  const isBattleRoyale = match.gameType === 'BATTLE_ROYALE';
  const isLive = match.active && match.matchTime && new Date(match.matchTime) <= new Date();

  const matchImage = match.gameType === 'BATTLE_ROYALE'
    ? ffBrMode
    : match.gameType === 'CLASH_SQUAD'
      ? ffCsMode
      : ff1vs1;

  const variantLabel = match.variant ? String(match.variant).replace(/_/g, ' ') : '';

  return (
    <article className="h-full overflow-hidden rounded-2xl border border-white/10 bg-[#101624] p-0 flex flex-col justify-between shadow-md">
      {/* CLEAN FIXED-PROPORTION MODE BANNER (CONSISTENT FOR 1, 2, 3, OR 4 MATCHES) */}
      <div className="relative h-24 sm:h-36 w-full shrink-0 overflow-hidden bg-black/60">
        <img
          src={matchImage}
          alt={`${variantLabel || 'Match'} - ${match.title}`}
          decoding="async"
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#101624] via-black/25 to-transparent" />

        {isLive && (
          <span className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 flex items-center gap-1 rounded-full bg-rose-600/90 px-2 py-0.5 text-[8px] sm:text-[10px] font-bold uppercase text-white">
            <span className="h-1 w-1 rounded-full bg-white" />
            LIVE
          </span>
        )}

        {/* Single Clean Mode/Variant Label */}
        <div className="absolute bottom-2 inset-x-2 sm:bottom-2.5 sm:inset-x-2.5 flex items-center justify-between gap-1 text-[8px] sm:text-[10px] font-bold">
          <span className="rounded-md bg-[#D9651A]/90 text-white px-2 py-0.5 font-bold tracking-wide truncate">
            {variantLabel}
          </span>
          <span className="hidden sm:inline text-slate-300 uppercase tracking-wider truncate">
            {match.teamOnly ? 'Team Invite' : 'Open Registration'}
          </span>
        </div>
      </div>

      {/* COMPACT CARD BODY & CTA */}
      <div className="flex-1 flex flex-col justify-between p-2.5 sm:p-3.5 space-y-1.5 sm:space-y-2">
        <div>
          <h3 className="text-xs sm:text-sm font-black text-white tracking-tight leading-snug line-clamp-1">{match.title}</h3>
          <div className="mt-0.5 flex items-center gap-1 text-[10px] sm:text-xs text-slate-400">
            <Clock className="h-3 w-3 text-slate-400 shrink-0" />
            <span className="truncate">{when(match.matchTime)}</span>
          </div>
        </div>

        {/* PRIZE POOL & ENTRY FEE GRID */}
        <div className="grid grid-cols-2 gap-1.5 sm:gap-2 text-[10px] sm:text-xs">
          <div className="rounded-xl bg-[#0B0F19] border border-white/10 px-2 py-1.5 sm:p-2.5 flex flex-col justify-between">
            <span className="text-[9px] sm:text-[10px] uppercase font-semibold text-slate-400">Entry</span>
            <span className="font-mono font-bold text-xs sm:text-sm text-amber-300">{money(match.entryFee)}</span>
          </div>
          {isBattleRoyale ? (
            <>
              <div className="rounded-xl bg-[#0B0F19] border border-white/10 px-2 py-1.5 sm:p-2.5 flex flex-col justify-between">
                <span className="text-[9px] sm:text-[10px] uppercase font-semibold text-slate-300 flex items-center gap-1">
                  <Trophy className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-amber-300 shrink-0" />
                  <span className="truncate">Per Kill</span>
                </span>
                <span className="font-mono font-bold text-xs sm:text-sm text-emerald-300">{money(match.perKillReward)}</span>
              </div>
              <div className="col-span-2 rounded-lg bg-[#0B0F19] border border-white/5 px-2 py-1.5 flex items-center justify-between gap-2 text-[9px] sm:text-[11px] text-slate-300">
                <span className="truncate">If Booyah:</span>
                <b className="font-mono text-amber-300 shrink-0">+ {money(match.firstReward)}</b>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-xl bg-[#0B0F19] border border-white/10 px-2 py-1.5 sm:p-2.5 flex flex-col justify-between">
                <span className="text-[9px] sm:text-[10px] uppercase font-semibold text-slate-300 flex items-center gap-1">
                  <Trophy className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-amber-300 shrink-0" />
                  <span className="truncate">{usesWinnerOnly ? 'Prize' : '1st'}</span>
                </span>
                <span className="font-mono font-bold text-xs sm:text-sm text-white">{money(match.firstReward)}</span>
              </div>
              {!usesWinnerOnly && (
                <div className="col-span-2 rounded-lg bg-[#0B0F19] border border-white/5 px-2 py-1.5 grid grid-cols-2 gap-x-2 gap-y-0.5 text-[9px] sm:text-[11px] text-slate-300">
                  <span className="truncate">2nd: <b className="font-mono text-white">{money(match.secondReward)}</b></span>
                  <span className="truncate">3rd: <b className="font-mono text-white">{money(match.thirdReward)}</b></span>
                  {(Number(match.fourthReward || 0) > 0 || Number(match.fifthReward || 0) > 0) && (
                    <>
                      <span className="truncate">4th: <b className="font-mono text-white">{money(match.fourthReward)}</b></span>
                      <span className="truncate">5th: <b className="font-mono text-white">{money(match.fifthReward)}</b></span>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* SLOTS PROGRESS BAR */}
        <div
          className={`rounded-xl bg-[#0B0F19] border border-white/5 px-2.5 py-1.5 sm:p-2 text-[10px] sm:text-xs text-slate-300 ${onProgressClick ? 'cursor-pointer transition hover:border-white/20' : ''}`}
          onClick={() => onProgressClick?.(match)}
          role={onProgressClick ? 'button' : undefined}
          tabIndex={onProgressClick ? 0 : undefined}
          onKeyDown={(event) => {
            if (onProgressClick && (event.key === 'Enter' || event.key === ' ')) {
              event.preventDefault();
              onProgressClick(match);
            }
          }}
        >
          <div className="flex items-center justify-between font-semibold">
            <span className="flex items-center gap-1 text-slate-400">
              <Users className="h-3 w-3 text-slate-400" />
              <span className="font-mono text-white">{match.currentParticipants || 0}/{match.roomSize}</span>
            </span>
            <span className={seatsFull ? 'text-rose-400 font-semibold' : 'text-emerald-400 font-semibold'}>
              {seatsFull ? 'Full' : `${match.seatsLeft || 0} left`}
            </span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[#D9651A] transition-all duration-500"
              style={{
                width: `${match.roomSize ? Math.min(100, ((match.currentParticipants || 0) * 100) / match.roomSize).toFixed(0) : 0}%`,
              }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-1 px-0.5 text-[9px] sm:text-[11px] text-slate-400">
          <span className="shrink-0">Closes:</span>
          <b className="text-slate-300 truncate">{when(match.registerBefore)}</b>
        </div>

        {detailsContent}

        {footerContent || (
          <div className="pt-0.5">
            {isBattleRoyale && onDetails ? (
              <div className="flex items-center gap-1.5">
                <button
                  className={`flex-1 min-w-0 truncate px-2 py-2 sm:py-2.5 text-[10px] sm:text-xs font-bold tracking-wide rounded-xl transition ${disabled
                    ? 'bg-white/10 text-slate-400 cursor-not-allowed'
                    : 'bg-[#D9651A] hover:bg-[#E56E22] active:bg-[#C25713] text-white active:scale-[0.98]'
                    }`}
                  disabled={disabled}
                  onClick={() => (onAction ? onAction(match) : onJoin?.(match.id))}
                >
                  {seatsFull ? 'SEATS FULL' : actionText}
                </button>
                <button
                  type="button"
                  onClick={() => onDetails(match)}
                  className="shrink-0 rounded-xl border border-amber-400/40 bg-amber-500/15 px-2.5 sm:px-3 py-2 sm:py-2.5 text-[10px] sm:text-xs font-bold text-amber-200 hover:bg-amber-500/25 active:scale-[0.98] transition"
                >
                  Details
                </button>
              </div>
            ) : (
              <button
                className={`w-full py-2 sm:py-2.5 text-[11px] sm:text-xs font-bold tracking-wide rounded-xl transition ${disabled
                  ? 'bg-white/10 text-slate-400 cursor-not-allowed'
                  : 'bg-[#D9651A] hover:bg-[#E56E22] active:bg-[#C25713] text-white active:scale-[0.98]'
                  }`}
                disabled={disabled}
                onClick={() => (onAction ? onAction(match) : onJoin?.(match.id))}
              >
                {seatsFull ? 'SEATS FULL' : actionText}
              </button>
            )}
            {secondaryActionLabel && (
              <button className="btn-ghost w-full mt-2 text-xs" disabled={secondaryActionDisabled} onClick={() => onSecondaryAction?.(match)}>
                {secondaryActionLabel}
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}