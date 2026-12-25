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
        {/* SINGLE CLEAN HIGH-RES MODE BANNER - ZERO DOUBLE ICONS */}
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-black/70">
          <img
            src={matchImage}
            alt={`${gameTypeLabel} - ${match.title}`}
            className="h-full w-full object-cover object-center transition duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0C1120] via-black/35 to-transparent" />

          {/* Mode Badge (Single text+flame badge) & Live/Slots Indicator */}
          <div className="absolute top-2 inset-x-2 sm:top-3 sm:inset-x-3 flex items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/80 backdrop-blur-md px-2 py-0.5 sm:px-2.5 sm:py-1 text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-amber-300 border border-fire-500/40 shadow-md">
              <Flame className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-fire-400 shrink-0" />
              <span className="truncate">{gameTypeLabel}</span>
            </span>

            <div className="flex items-center gap-1 shrink-0">
              {isLive && (
                <span className="flex items-center gap-1 rounded-full bg-red-600 px-1.5 py-0.5 sm:px-2 sm:py-1 text-[9px] sm:text-[10px] font-black uppercase text-white shadow-[0_0_12px_rgba(239,68,68,0.7)] animate-pulse">
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                  LIVE
                </span>
              )}
              <span className="rounded-full bg-black/80 backdrop-blur-md px-2 py-0.5 sm:px-2.5 sm:py-1 text-[9px] sm:text-[10px] font-bold text-slate-200 border border-white/10">
                {match.roomSize} SLOTS
              </span>
            </div>
          </div>

          {/* Bottom Overlay on Image: Variant & Registration Queue */}
          <div className="absolute bottom-2 inset-x-2 sm:bottom-2.5 sm:inset-x-3 flex items-center justify-between gap-1 text-[9px] sm:text-[10px] font-bold">
            <span className="rounded bg-fire-500/95 text-white px-1.5 py-0.5 sm:px-2 font-black tracking-wide shadow-sm truncate">
              {variantLabel}
            </span>
            <span className="text-slate-300 drop-shadow-md uppercase tracking-wider truncate">
              {match.teamOnly ? 'Team Invite' : 'Open Registration'}
            </span>
          </div>
        </div>

        {/* CARD BODY */}
        <div className="p-2.5 sm:p-4 space-y-2 sm:space-y-3">
          <div>
            <h3 className="text-xs sm:text-base font-black text-white tracking-tight leading-snug line-clamp-1">{match.title}</h3>
            <div className="mt-1 flex items-center gap-1 text-[10px] sm:text-xs text-slate-400">
              <Clock className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-fire-400 shrink-0" />
              <span className="truncate">{when(match.matchTime)}</span>
            </div>
          </div>

          {/* PRIZE POOL & ENTRY FEE GRID */}
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2 text-[10px] sm:text-xs">
            <div className="rounded-xl bg-[#080D1A] border border-white/5 p-2 sm:p-2.5 flex flex-col justify-between">
              <span className="text-[9px] sm:text-[10px] uppercase font-bold text-slate-400">Entry Fee</span>
              <span className="mt-0.5 font-mono font-black text-xs sm:text-sm text-amber-400">{money(match.entryFee)}</span>
            </div>
            <div className="rounded-xl bg-[#080D1A] border border-fire-500/20 p-2 sm:p-2.5 flex flex-col justify-between">
              <span className="text-[9px] sm:text-[10px] uppercase font-bold text-fire-400 flex items-center gap-1">
                <Trophy className="h-2.5 w-2.5 sm:h-3 sm:w-3 shrink-0" />
                <span className="truncate">{usesWinnerOnly ? 'Winner Prize' : '1st Booyah!'}</span>
              </span>
              <span className="mt-0.5 font-mono font-black text-xs sm:text-sm text-white">{money(match.firstReward)}</span>
            </div>
            {!usesWinnerOnly && (
              <>
                <div className="rounded-xl bg-[#080D1A] border border-white/5 px-2 py-1.5 flex items-center justify-between text-[10px] sm:text-[11px]">
                  <span className="text-slate-400">2nd:</span>
                  <b className="font-mono text-slate-200">{money(match.secondReward)}</b>
                </div>
                <div className="rounded-xl bg-[#080D1A] border border-white/5 px-2 py-1.5 flex items-center justify-between text-[10px] sm:text-[11px]">
                  <span className="text-slate-400">3rd:</span>
                  <b className="font-mono text-slate-200">{money(match.thirdReward)}</b>
                </div>
                {Number(match.fourthReward || 0) > 0 && (
                  <div className="rounded-xl bg-[#080D1A] border border-white/5 px-2 py-1.5 flex items-center justify-between text-[10px] sm:text-[11px]">
                    <span className="text-slate-400">4th:</span>
                    <b className="font-mono text-slate-200">{money(match.fourthReward)}</b>
                  </div>
                )}
                {Number(match.fifthReward || 0) > 0 && (
                  <div className="rounded-xl bg-[#080D1A] border border-white/5 px-2 py-1.5 flex items-center justify-between text-[10px] sm:text-[11px]">
                    <span className="text-slate-400">5th:</span>
                    <b className="font-mono text-slate-200">{money(match.fifthReward)}</b>
                  </div>
                )}
              </>
            )}
          </div>

          {/* JOINED PROGRESS BAR */}
          <div
            className={`rounded-xl sm:rounded-2xl bg-[#080D1A] border border-white/5 p-2 sm:p-3 text-[10px] sm:text-xs text-slate-300 ${onProgressClick ? 'cursor-pointer transition hover:border-fire-500/30' : ''}`}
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
                <Users className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-fire-400" />
                <span>Slots Filled</span>
              </span>
              <span className="font-mono text-white">{match.currentParticipants || 0} / {match.roomSize}</span>
            </div>
            <div className="mt-1.5 h-1.5 sm:h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 via-fire-500 to-red-500 transition-all duration-500"
                style={{
                  width: `${match.roomSize ? Math.min(100, ((match.currentParticipants || 0) * 100) / match.roomSize).toFixed(0) : 0}%`,
                }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[10px] sm:text-[11px] text-slate-500">
              <span className={seatsFull ? 'text-red-400 font-bold' : 'text-emerald-400 font-bold'}>
                {seatsFull ? 'House Full' : `${match.seatsLeft || 0} slots remaining`}
              </span>
              {match.pendingInvites > 0 && <span className="text-amber-400">{match.pendingInvites} pending</span>}
            </div>
          </div>

          {/* REGISTRATION DEADLINE */}
          <div className="rounded-lg sm:rounded-xl bg-[#080D1A]/60 border border-white/5 px-2.5 py-1 flex items-center justify-between gap-1 text-[9px] sm:text-[11px] text-slate-400">
            <span className="shrink-0">Reg Closes:</span>
            <b className="text-slate-300 truncate">{when(match.registerBefore)}</b>
          </div>

          {detailsContent}
        </div>
      </div>

      <div className="px-2.5 pb-2.5 sm:px-4 sm:pb-4">
        {footerContent || (
          <div>
            <button
              className={`w-full py-2 sm:py-2.5 text-[11px] sm:text-sm font-black tracking-wide rounded-xl transition ${disabled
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