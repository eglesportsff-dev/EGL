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
    <article className="h-full overflow-hidden rounded-2xl border border-white/10 bg-[#101624] p-0 group hover:border-white/25 transition-all duration-200 flex flex-col justify-between shadow-md">
      {/* FULL-FIT HD MODE BANNER - GROWS ON TALL PHONES, NO DOUBLE ICONS */}
      <div className="relative flex-1 min-h-[112px] sm:min-h-[168px] w-full overflow-hidden bg-black/60">
        <img
          src={matchImage}
          alt={`${gameTypeLabel} - ${match.title}`}
          className="h-full w-full object-cover object-center transition duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#101624] via-black/30 to-transparent" />

        {/* Single Mode Badge & Live/Slots Indicator */}
        <div className="absolute top-2 inset-x-2 sm:top-2.5 sm:inset-x-2.5 flex items-center justify-between gap-1">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/75 backdrop-blur-sm px-2 py-0.5 sm:px-2.5 sm:py-1 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-amber-200 border border-white/15 max-w-[60%]">
            <Flame className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-[#EA7121] shrink-0" />
            <span className="truncate">{gameTypeLabel}</span>
          </span>

          <div className="flex items-center gap-1 shrink-0">
            {isLive && (
              <span className="flex items-center gap-1 rounded-full bg-rose-600/90 px-1.5 py-0.5 sm:px-2 text-[8px] sm:text-[10px] font-bold uppercase text-white">
                <span className="h-1 w-1 rounded-full bg-white" />
                LIVE
              </span>
            )}
            <span className="rounded-full bg-black/75 backdrop-blur-sm px-1.5 py-0.5 sm:px-2 text-[8px] sm:text-[10px] font-semibold text-slate-200 border border-white/15">
              {match.roomSize} SLOTS
            </span>
          </div>
        </div>

        {/* Bottom Overlay on Image: Clean Variant Tag */}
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
      <div className="shrink-0 p-2.5 sm:p-3.5 space-y-2 sm:space-y-2.5">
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
          <div className="rounded-xl bg-[#0B0F19] border border-white/10 px-2 py-1.5 sm:p-2.5 flex flex-col justify-between">
            <span className="text-[9px] sm:text-[10px] uppercase font-semibold text-slate-300 flex items-center gap-1">
              <Trophy className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-amber-300 shrink-0" />
              <span className="truncate">{usesWinnerOnly ? 'Prize' : '1st'}</span>
            </span>
            <span className="font-mono font-bold text-xs sm:text-sm text-white">{money(match.firstReward)}</span>
          </div>
          {!usesWinnerOnly && (
            <div className="col-span-2 rounded-lg bg-[#0B0F19] border border-white/5 px-2 py-1 flex items-center justify-between gap-1 text-[9px] sm:text-[11px] text-slate-300 truncate">
              <span>2nd: <b className="font-mono text-white">{money(match.secondReward)}</b></span>
              <span>3rd: <b className="font-mono text-white">{money(match.thirdReward)}</b></span>
              {Number(match.fourthReward || 0) > 0 && (
                <span className="hidden sm:inline">4th: <b className="font-mono text-white">{money(match.fourthReward)}</b></span>
              )}
            </div>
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