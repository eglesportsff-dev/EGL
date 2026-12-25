import { money, when } from '../utils/format';
import ffBrMode from '../assets/ff-br-mode.jpg';
import ffCsMode from '../assets/ff-cs-mode.jpg';
import ff1vs1 from '../assets/ff-1vs1.jpg';
import { Trophy, Users, Clock, Flame } from 'lucide-react';

export default function MatchCard({
  match,
  onJoin,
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
  const actionText = actionLabel || (match.registrationOpen ? (match.teamOnly ? 'JOIN WITH TEAM' : 'JOIN MATCH') : 'Registration Closed');
  const seatsFull = Number(match.seatsLeft || 0) <= 0;
  const disabled = actionDisabled ?? (!match.registrationOpen || seatsFull);
  const usesWinnerOnly = match.gameType === 'CLASH_SQUAD' || match.gameType === 'LONE_WOLF';
  const isLive = match.active && match.matchTime && new Date(match.matchTime) <= new Date();

  const matchImage = match.gameType === 'BATTLE_ROYALE'
    ? ffBrMode
    : match.gameType === 'CLASH_SQUAD'
      ? ffCsMode
      : ff1vs1;

  const variantLabel = match.variant ? match.variant.replaceAll('_', ' ') : '';
  const gameTypeLabel = match.gameType === 'BATTLE_ROYALE'
    ? 'BR FULL MAP'
    : match.gameType
      ? match.gameType.replaceAll('_', ' ')
      : 'MATCH';

  return (
    <article className="panel-esports overflow-hidden p-0 group border border-white/10 hover:border-fire-500/40 transition-all duration-300 flex flex-col justify-between">
      <div>
        {/* COMPACT 2x2 MODE IMAGE BANNER */}
        <div className="relative h-20 sm:h-36 w-full overflow-hidden bg-black/70">
          <img
            src={matchImage}
            alt={`${gameTypeLabel} - ${match.title}`}
            className="h-full w-full object-cover object-center transition duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0C1120] via-black/35 to-transparent" />

          {/* Mode Badge (Single text+flame badge) & Live/Slots Indicator */}
          <div className="absolute top-1.5 inset-x-1.5 sm:top-2.5 sm:inset-x-2.5 flex items-center justify-between gap-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/80 backdrop-blur-md px-1.5 py-0.5 sm:px-2.5 sm:py-1 text-[8px] sm:text-[10px] font-black uppercase tracking-wider text-amber-300 border border-fire-500/40 shadow-md max-w-[58%]">
              <Flame className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-fire-400 shrink-0" />
              <span className="truncate">{gameTypeLabel}</span>
            </span>

            <div className="flex items-center gap-1 shrink-0">
              {isLive && (
                <span className="flex items-center gap-0.5 rounded-full bg-red-600 px-1.5 py-0.5 sm:px-2 text-[8px] sm:text-[10px] font-black uppercase text-white shadow-[0_0_10px_rgba(239,68,68,0.7)] animate-pulse">
                  <span className="h-1 w-1 rounded-full bg-white" />
                  LIVE
                </span>
              )}
              <span className="rounded-full bg-black/80 backdrop-blur-md px-1.5 py-0.5 sm:px-2 text-[8px] sm:text-[10px] font-bold text-slate-200 border border-white/10">
                {match.roomSize} SLOTS
              </span>
            </div>
          </div>

          {/* Bottom Overlay on Image: Variant & Registration Queue */}
          <div className="absolute bottom-1.5 inset-x-1.5 sm:bottom-2 sm:inset-x-2.5 flex items-center justify-between gap-1 text-[8px] sm:text-[10px] font-bold">
            <span className="rounded bg-fire-500/95 text-white px-1.5 py-0.5 sm:px-2 font-black tracking-wide shadow-sm truncate">
              {variantLabel}
            </span>
            <span className="hidden sm:inline text-slate-300 drop-shadow-md uppercase tracking-wider truncate">
              {match.teamOnly ? 'Team Invite' : 'Open Registration'}
            </span>
          </div>
        </div>

        {/* COMPACT CARD BODY FOR 2x2 VIEW */}
        <div className="p-2 sm:p-3.5 space-y-1.5 sm:space-y-2.5">
          <div>
            <h3 className="text-[11px] sm:text-sm font-black text-white tracking-tight leading-tight line-clamp-1">{match.title}</h3>
            <div className="mt-0.5 flex items-center gap-1 text-[9px] sm:text-xs text-slate-400">
              <Clock className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5 text-fire-400 shrink-0" />
              <span className="truncate">{when(match.matchTime)}</span>
            </div>
          </div>

          {/* PRIZE POOL & ENTRY FEE GRID */}
          <div className="grid grid-cols-2 gap-1 sm:gap-2 text-[9px] sm:text-xs">
            <div className="rounded-lg sm:rounded-xl bg-[#080D1A] border border-white/5 px-1.5 py-1 sm:p-2.5 flex flex-col justify-between">
              <span className="text-[8px] sm:text-[10px] uppercase font-bold text-slate-400">Entry</span>
              <span className="font-mono font-black text-[11px] sm:text-sm text-amber-400">{money(match.entryFee)}</span>
            </div>
            <div className="rounded-lg sm:rounded-xl bg-[#080D1A] border border-fire-500/20 px-1.5 py-1 sm:p-2.5 flex flex-col justify-between">
              <span className="text-[8px] sm:text-[10px] uppercase font-bold text-fire-400 flex items-center gap-0.5">
                <Trophy className="h-2.5 w-2.5 sm:h-3 sm:w-3 shrink-0" />
                <span className="truncate">{usesWinnerOnly ? 'Prize' : '1st'}</span>
              </span>
              <span className="font-mono font-black text-[11px] sm:text-sm text-white">{money(match.firstReward)}</span>
            </div>
            {!usesWinnerOnly && (
              <div className="col-span-2 rounded-lg bg-[#080D1A] border border-white/5 px-2 py-1 flex items-center justify-between gap-1 text-[9px] sm:text-[11px] text-slate-300 truncate">
                <span>2nd: <b className="font-mono text-white">{money(match.secondReward)}</b></span>
                <span>3rd: <b className="font-mono text-white">{money(match.thirdReward)}</b></span>
                {Number(match.fourthReward || 0) > 0 && (
                  <span className="hidden sm:inline">4th: <b className="font-mono text-white">{money(match.fourthReward)}</b></span>
                )}
              </div>
            )}
          </div>

          {/* COMPACT SLOTS PROGRESS BAR */}
          <div
            className={`rounded-lg sm:rounded-xl bg-[#080D1A] border border-white/5 px-2 py-1.5 sm:p-2.5 text-[9px] sm:text-xs text-slate-300 ${onProgressClick ? 'cursor-pointer transition hover:border-fire-500/30' : ''}`}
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
            <div className="flex items-center justify-between font-bold">
              <span className="flex items-center gap-1 text-slate-400">
                <Users className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5 text-fire-400" />
                <span className="font-mono text-white">{match.currentParticipants || 0}/{match.roomSize}</span>
              </span>
              <span className={seatsFull ? 'text-red-400 font-bold' : 'text-emerald-400 font-bold'}>
                {seatsFull ? 'Full' : `${match.seatsLeft || 0} left`}
              </span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 via-fire-500 to-red-500 transition-all duration-500"
                style={{
                  width: `${match.roomSize ? Math.min(100, ((match.currentParticipants || 0) * 100) / match.roomSize).toFixed(0) : 0}%`,
                }}
              />
            </div>
          </div>

          {/* REGISTRATION DEADLINE */}
          <div className="flex items-center justify-between gap-1 px-0.5 text-[9px] sm:text-[11px] text-slate-400">
            <span className="shrink-0">Closes:</span>
            <b className="text-slate-300 truncate">{when(match.registerBefore)}</b>
          </div>

          {detailsContent}
        </div>
      </div>

      <div className="px-2 pb-2 sm:px-3.5 sm:pb-3.5">
        {footerContent || (
          <div>
            <button
              className={`w-full py-1.5 sm:py-2.5 text-[10px] sm:text-xs font-black tracking-wide rounded-xl transition ${disabled
                  ? 'bg-white/10 text-slate-400 cursor-not-allowed'
                  : 'btn-fire shadow-glow-fire hover:brightness-110 active:scale-95'
                }`}
              disabled={disabled}
              onClick={() => (onAction ? onAction(match) : onJoin?.(match.id))}
            >
              {seatsFull ? 'SEATS FULL' : actionText}
            </button>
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