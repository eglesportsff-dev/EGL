import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '../components/Alert';
import useAsync from '../hooks/useAsync';
import {
  claimWelcomeReferralBonus,
  collectAllReferralRewards,
  getDashboard,
  getMyReferrals,
} from '../services/tournamentService';
import { money, when } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import ffBannerBadge from '../assets/ff-banner-badge.svg';
import ffBrMode from '../assets/ff-br-mode.jpg';
import ffCsMode from '../assets/ff-cs-mode.jpg';
import ff1vs1 from '../assets/ff-1vs1.jpg';
import ffChampions from '../assets/ff-champions.jpg';
import ffGameplay from '../assets/ff-gameplay.jpg';
import ffTrophy from '../assets/ff-trophy.svg';
import ffTelegramBadge from '../assets/ff-telegram-badge.svg';
import telegramQr from '../assets/telegram-qr.png';
import {
  Swords,
  Trophy,
  Wallet,
  Calendar,
  MessageSquare,
  Flame,
  Shield,
  ArrowUpRight,
  ArrowDownLeft,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ExternalLink,
  Copy,
  Check,
  ChevronRight,
  Play,
  Sparkles,
  Zap,
  Send,
  QrCode,
  Headphones,
  Gift,
  Lock,
} from 'lucide-react';

const WHATSAPP_CHANNEL_URL = 'https://whatsapp.com/channel/0029VbBYbezGU3BKFDbuSk2j';
const INSTAGRAM_URL = 'https://www.instagram.com/nexus.live_?avpt=MWRsbTFzdnNtMDM1NQ==';
const TELEGRAM_URL = 'https://t.me/EliteGrindeSports';

const miniGameModes = [
  {
    label: 'BR FULL MAP',
    image: ffBrMode,
    alt: 'Free Fire Battle Royale Full Map',
    hoverClass: 'hover:border-fire-500/60 hover:shadow-glow-fire',
  },
  {
    label: 'CLASH SQUAD',
    image: ffCsMode,
    alt: 'Free Fire Clash Squad Mode',
    hoverClass: 'hover:border-cyan-500/60 hover:shadow-glow-cyber',
  },
  {
    label: 'LONE WOLF',
    image: ff1vs1,
    alt: 'Free Fire Lone Wolf Mode',
    hoverClass: 'hover:border-yellow-500/60 hover:shadow-glow-booyah',
  },
];

export default function Dashboard() {
  const { user } = useAuth();
  const { data, loading, error, refresh } = useAsync(getDashboard, []);
  const [copiedUid, setCopiedUid] = useState(false);
  const [showTelegramQr, setShowTelegramQr] = useState(false);
  const [referralInfo, setReferralInfo] = useState(null);
  const [claimingWelcome, setClaimingWelcome] = useState(false);
  const [collectingReferrals, setCollectingReferrals] = useState(false);
  const [referralNotice, setReferralNotice] = useState('');

  useEffect(() => {
    if (user?.role === 'USER') {
      getMyReferrals().then((res) => setReferralInfo(res)).catch(() => {});
    }
  }, [user?.role]);

  const handleClaimWelcomeOnDash = async () => {
    setClaimingWelcome(true);
    try {
      const res = await claimWelcomeReferralBonus();
      setReferralNotice(res.message);
      setReferralInfo((curr) => (curr ? { ...curr, hasWelcomeClaimAvailable: false } : curr));
      refresh();
    } catch (err) {
      setReferralNotice(err.message || 'Unable to claim welcome bonus');
    } finally {
      setClaimingWelcome(false);
    }
  };

  const handleCollectReferralsOnDash = async () => {
    setCollectingReferrals(true);
    try {
      const res = await collectAllReferralRewards();
      setReferralNotice(res.message);
      setReferralInfo((curr) => (curr ? { ...curr, collectableAmount: 0 } : curr));
      refresh();
    } catch (err) {
      setReferralNotice(err.message || 'Unable to collect referral rewards');
    } finally {
      setCollectingReferrals(false);
    }
  };

  if (loading) {
    return (
      <div className="screen-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-fire-500 border-t-transparent" />
          <p className="text-sm font-bold tracking-wider text-fire-400 uppercase">Entering Free Fire Arena...</p>
        </div>
      </div>
    );
  }

  if (error) return <Alert type="error">{error}</Alert>;

  const requestUpdates = Array.isArray(data.requestUpdates) ? data.requestUpdates : [];
  const playerUid = user?.gameUid || user?.uid || 'N/A';

  const copyUidToClipboard = () => {
    if (playerUid && playerUid !== 'N/A') {
      navigator.clipboard?.writeText(playerUid);
      setCopiedUid(true);
      window.dispatchEvent(
        new CustomEvent('app:toast', {
          detail: { type: 'ACCOUNT', title: 'UID Copied', message: `${playerUid} copied to clipboard.` },
        })
      );
      setTimeout(() => setCopiedUid(false), 2000);
    }
  };

  // Helper to parse links inside tournament update text
  const renderUpdateMessage = (text) => {
    if (!text) return null;
    const urlPattern = /(https?:\/\/[^\s]+)/g;
    const parts = text.split(urlPattern);

    return parts.map((part, index) => {
      if (part.match(urlPattern)) {
        const isTelegram = part.includes('t.me') || part.includes('telegram.me');
        const isWhatsApp = part.includes('whatsapp.com');
        return (
          <a
            key={index}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-0.5 text-xs font-bold transition ml-1 my-0.5 ${isTelegram
              ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 hover:bg-sky-500/30'
              : isWhatsApp
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30'
                : 'bg-fire-500/20 text-fire-300 border border-fire-500/40 hover:bg-fire-500/30'
              }`}
          >
            {isTelegram && <Send className="h-3 w-3 text-sky-400" />}
            {isWhatsApp && <span className="text-emerald-400">📱</span>}
            <span>{isTelegram ? 'Join Telegram Channel' : isWhatsApp ? 'Join WhatsApp' : 'Visit Link'}</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        );
      }
      return <span key={index}>{part}</span>;
    });
  };

  return (
    <div className="space-y-6 pb-8">
      {referralNotice && <Alert>{referralNotice}</Alert>}

      {referralInfo?.hasWelcomeClaimAvailable && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/60 bg-gradient-to-r from-emerald-500/20 via-teal-500/15 to-[#0D1222] p-4 shadow-lg">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/20">
              <Gift className="h-5 w-5 text-emerald-300" />
            </div>
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-emerald-300">
                Welcome Referral Bonus Unlocked
              </p>
              <p className="mt-0.5 text-sm font-bold text-white">
                {referralInfo.referredByUsername
                  ? `You joined using ${referralInfo.referredByUsername}'s referral code! Claim ₹5 directly into your wallet.`
                  : 'Claim your ₹5 welcome referral bonus directly into your wallet!'}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-black text-bg shadow-lg transition hover:bg-emerald-400 active:scale-95 disabled:opacity-60"
            disabled={claimingWelcome}
            onClick={handleClaimWelcomeOnDash}
          >
            {claimingWelcome ? 'Claiming...' : 'Claim ₹5 Now'}
          </button>
        </section>
      )}

      {Number(referralInfo?.collectableAmount || 0) > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/50 bg-gradient-to-r from-amber-500/15 via-[#121A2D] to-[#0D1222] p-4">
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-gold">Referral Reward Approved</p>
            <p className="mt-0.5 text-sm font-bold text-white">
              Master Controller confirmed your referral — {money(referralInfo.collectableAmount)} is ready to collect!
            </p>
          </div>
          <button
            type="button"
            className="rounded-xl bg-gold px-4 py-2 text-xs font-black text-bg shadow-lg transition hover:bg-amber-300 active:scale-95 disabled:opacity-60"
            disabled={collectingReferrals}
            onClick={handleCollectReferralsOnDash}
          >
            {collectingReferrals ? 'Collecting...' : `Collect ${money(referralInfo.collectableAmount)}`}
          </button>
        </section>
      )}

      {Number(referralInfo?.collectableAmount || 0) === 0 && Number(referralInfo?.pendingApprovalCount || 0) > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-amber-200">
            <Lock className="h-4 w-4 shrink-0 text-amber-300" />
            <span>
              <b>{money(referralInfo.lockedAmount)}</b> referral reward is locked · Waiting for confirmation from Master Controller side.
            </span>
          </div>
          <Link className="btn-ghost px-3 py-1.5 text-xs" to="/refer">
            Check Status
          </Link>
        </section>
      )}

      {/* 1. MOBILE APP STYLE ESPORTS HERO CARD */}
      <section className="relative overflow-hidden rounded-3xl border border-fire-500/35 bg-gradient-to-b from-[#170F0A] via-[#0E1322] to-[#080B14] p-4 sm:p-6 shadow-glow-fire">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-fire-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-12 -bottom-12 h-56 w-56 rounded-full bg-amber-500/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="flex-1 space-y-3.5">
            {/* Top Status Row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-fire-500/35 bg-fire-500/15 px-3 py-1 text-[10px] sm:text-xs font-black uppercase tracking-wider text-amber-300">
                <Flame className="h-3.5 w-3.5 text-fire-400" />
                <span>Free Fire MAX · Official eSports Hub</span>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span>Arena Ready</span>
              </div>
            </div>

            <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
              Ready for the next <span className="bg-gradient-to-r from-amber-400 via-fire-500 to-red-500 bg-clip-text text-transparent">BOOYAH!</span> ?
            </h1>

            {/* Compact Player Card Pill */}
            <div className="inline-flex max-w-full items-center gap-3 rounded-2xl border border-fire-500/25 bg-[#130E0E]/90 px-3.5 py-2.5 backdrop-blur-sm">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-fire-500 to-amber-400 text-sm font-black text-black ring-2 ring-fire-500/40">
                {user?.username?.charAt(0)?.toUpperCase() || 'P'}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-black text-white">{user?.username || 'Gamer'}</p>
                {playerUid && playerUid !== 'N/A' && (
                  <button
                    type="button"
                    onClick={copyUidToClipboard}
                    title="Click to copy your Free Fire Game UID"
                    className="mt-0.5 flex items-center gap-1.5 font-mono text-xs font-bold text-amber-300 transition hover:text-amber-200 active:scale-95"
                  >
                    <span className="font-sans font-normal text-slate-400">FF UID:</span>
                    <span className="truncate">{playerUid}</span>
                    {copiedUid ? <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" /> : <Copy className="h-3.5 w-3.5 text-fire-400 shrink-0" />}
                  </button>
                )}
              </div>
            </div>

            {/* Dual Primary Hero Buttons */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3 pt-1 max-w-xl">
              <Link
                to="/matches"
                className="flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#FF5514] to-[#FF7B1C] px-3.5 py-3 text-white shadow-glow-fire transition hover:brightness-110 active:scale-95"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/15">
                  <Play className="h-4 w-4 fill-current" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs sm:text-sm font-black uppercase tracking-wide">JOIN MATCHES</p>
                  <p className="truncate text-[10px] sm:text-xs font-medium text-white/85">Active tournaments</p>
                </div>
              </Link>

              <Link
                to="/upcoming-matches"
                className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-[#121829] px-3.5 py-3 text-slate-200 transition hover:border-fire-500/40 hover:bg-[#171F35] active:scale-95"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/5 border border-white/10">
                  <Calendar className="h-4 w-4 text-slate-300" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs sm:text-sm font-bold text-white">Upcoming Matches</p>
                  <p className="truncate text-[10px] sm:text-xs font-semibold text-fire-400">Room ID &amp; schedule</p>
                </div>
              </Link>
            </div>
          </div>

          {/* Desktop Emblem Thumbnail */}
          <div className="hidden lg:flex shrink-0 items-center justify-center">
            <div className="relative h-36 w-36 overflow-hidden rounded-2xl border-2 border-fire-500/50 shadow-glow-fire">
              <img
                src={ffChampions}
                alt="Free Fire Champions"
                className="h-full w-full object-cover object-top"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
              <span className="absolute bottom-2 inset-x-0 text-center text-[10px] font-black uppercase tracking-wider text-amber-300">
                TOP SURVIVOR
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. 2x2 QUICK NAVIGATION GRID */}
      <section className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
        <Link
          to="/matches"
          className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0D1322]/90 p-3.5 sm:p-4 transition hover:border-fire-500/40 hover:bg-[#11192D] active:scale-[0.98]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-fire-500/35 bg-fire-500/15">
            <Swords className="h-5 w-5 text-fire-400" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold text-white">Matches</p>
            <p className="truncate text-[11px] text-slate-400">Join &amp; Play</p>
          </div>
        </Link>

        <Link
          to="/leaderboard"
          className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0D1322]/90 p-3.5 sm:p-4 transition hover:border-yellow-400/40 hover:bg-[#11192D] active:scale-[0.98]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-yellow-400/35 bg-yellow-400/15">
            <Trophy className="h-5 w-5 text-yellow-400" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold text-white">Leaderboard</p>
            <p className="truncate text-[11px] text-slate-400">
              {data.teamRank ? `Rank #${data.teamRank}` : 'Top Standings'}
            </p>
          </div>
        </Link>

        <Link
          to="/community-chat"
          className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0D1322]/90 p-3.5 sm:p-4 transition hover:border-emerald-400/40 hover:bg-[#11192D] active:scale-[0.98]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-400/15">
            <MessageSquare className="h-5 w-5 text-emerald-400" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold text-white">Community Chat</p>
            <p className="truncate text-[11px] text-slate-400">Squad &amp; Live Polls</p>
          </div>
        </Link>

        <Link
          to="/refer"
          className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0D1322]/90 p-3.5 sm:p-4 transition hover:border-amber-400/40 hover:bg-[#11192D] active:scale-[0.98]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-400/15">
            <Gift className="h-5 w-5 text-amber-400" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold text-white">Refer &amp; Earn</p>
            <p className="truncate text-[11px] text-slate-400">Win ₹5 – ₹500</p>
          </div>
        </Link>
      </section>

      {/* 3. MY WALLET & WINNINGS UNIFIED PANEL */}
      <section className="rounded-3xl border border-white/10 bg-[#0D1322]/90 p-4 sm:p-5 space-y-3.5">
        <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
          My Wallet &amp; Winnings
        </p>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
          {/* Wallet Balance Sub-card */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-[#12192B] p-3 sm:p-4">
            <div>
              <p className="text-[11px] sm:text-xs font-bold text-slate-300">Wallet Balance</p>
              <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-black tracking-tight text-[#FF7B1C]">
                {money(data.wallet.walletBalance)}
              </p>
              <p className="mt-1 text-[10px] sm:text-xs text-slate-400 leading-snug">
                Usable for entry fees &amp; 1v1
              </p>
            </div>
            <Link
              to="/wallet"
              className="inline-flex w-full items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-[#FF5514] to-[#FF7B1C] px-2.5 py-2 text-[11px] sm:text-xs font-black text-white shadow-glow-fire transition hover:brightness-110 active:scale-95"
            >
              <span>+ Add Cash</span>
            </Link>
          </div>

          {/* Winning Points Sub-card */}
          <div className="relative flex flex-col justify-between gap-3 rounded-2xl border border-amber-400/35 bg-gradient-to-br from-[#1C1712] to-[#111524] p-3 sm:p-4">
            <span className="hidden sm:flex absolute right-3 top-3 h-8 w-8 items-center justify-center rounded-full border border-amber-400/40 bg-amber-400/20 text-[10px] font-black text-amber-300">
              PTS
            </span>
            <div>
              <p className="text-[11px] sm:text-xs font-bold text-slate-300">Winning Points</p>
              <p className="mt-1.5 flex items-center gap-1.5 font-mono text-xl sm:text-3xl font-black tracking-tight text-amber-300">
                <Trophy className="h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-amber-400" />
                <span>{Math.round(Number(data.wallet.winningPoints || 0))} PTS</span>
              </p>
              <p className="mt-1 text-[10px] sm:text-xs text-slate-400 leading-snug">
                Earned from Booyah! &amp; kills
              </p>
            </div>
            <Link
              to="/wallet"
              className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-amber-400/40 bg-amber-400/15 px-2.5 py-2 text-[11px] sm:text-xs font-bold text-amber-200 transition hover:bg-amber-400/25 active:scale-95"
            >
              <span>Redeem / Withdraw</span>
              <ArrowUpRight className="h-3 w-3 shrink-0" />
            </Link>
          </div>
        </div>

        {/* Bottom Championship Status Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/20 bg-[#081217] px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-300 font-semibold">Championship Status:</span>
            <span className={`font-black ${data.qualificationStatus === 'Q' ? 'text-amber-300' : 'text-emerald-400'}`}>
              {data.qualificationStatus === 'Q' ? 'Qualified (Q) 🏆' : 'Active'}
            </span>
          </div>
          {data.teamRank && (
            <span className="font-bold text-slate-300">Team Rank #{data.teamRank}</span>
          )}
        </div>
      </section>

      {/* 3. DEDICATED FREE FIRE GAME MODES MINI ICONS + COMMUNITY LINKS */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
              <Swords className="h-5 w-5 text-fire-400" />
              <span>E-Sports Games</span>
            </h2>
            <p className="text-xs text-slate-400">Tap any mode to join live custom rooms</p>
          </div>
          <Link
            to="/matches"
            className="inline-flex items-center gap-1 text-xs font-bold text-fire-400 hover:text-fire-300 transition"
          >
            <span>View Matches</span>
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:gap-4 max-w-xl">
          {miniGameModes.map((mode) => (
            <Link
              key={mode.label}
              to="/matches"
              className={`group flex flex-col overflow-hidden rounded-xl border border-white/15 bg-[#0C1220] transition duration-200 hover:-translate-y-0.5 ${mode.hoverClass}`}
            >
              <div className="aspect-square w-full overflow-hidden bg-[#070A12]">
                <img
                  src={mode.image}
                  alt={mode.alt}
                  className="h-full w-full object-cover object-center transition duration-300 group-hover:scale-105"
                />
              </div>
              <div className="border-t border-white/10 bg-[#0B0F1A] px-1.5 py-2 text-center">
                <p className="truncate text-[10px] sm:text-xs font-black uppercase tracking-wider text-white">
                  {mode.label}
                </p>
              </div>
            </Link>
          ))}
        </div>

        {/* Social Channels & Support */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-w-2xl pt-1">
          <a
            href={WHATSAPP_CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-3 py-2.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/20 active:scale-95"
          >
            <svg className="h-4 w-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.79 14.12c-.24.68-1.42 1.3-1.97 1.38-.52.08-1.18.11-1.9-.12-.44-.14-1-.33-1.72-.64-3.03-1.31-5.01-4.37-5.16-4.57-.15-.2-1.23-1.64-1.23-3.13s.78-2.22 1.06-2.52c.28-.3.61-.38.81-.38h.58c.19 0 .44-.07.69.53.25.61.85 2.09.92 2.24.08.15.13.33.02.53-.1.2-.15.33-.3.5-.15.18-.32.4-.45.54-.15.15-.31.32-.13.62.18.3.79 1.3 1.7 2.1 1.17 1.04 2.15 1.37 2.45 1.52.3.15.48.13.66-.08.18-.2.76-.88.96-1.18.2-.3.41-.25.69-.15.28.1 1.77.84 2.07.99.3.15.51.23.58.35.08.13.08.73-.16 1.41z" />
            </svg>
            <span>WhatsApp</span>
          </a>

          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-pink-500/50 bg-pink-500/10 px-3 py-2.5 text-xs font-bold text-pink-300 transition hover:bg-pink-500/20 active:scale-95"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
              <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
              <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
            </svg>
            <span>Instagram</span>
          </a>

          <a
            href={TELEGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-500/50 bg-sky-500/10 px-3 py-2.5 text-xs font-bold text-sky-300 transition hover:bg-sky-500/20 active:scale-95"
          >
            <Send className="h-4 w-4 shrink-0" />
            <span>Telegram</span>
          </a>

          <Link
            to="/help"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-500/50 bg-amber-500/10 px-3 py-2.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/20 active:scale-95"
          >
            <Headphones className="h-4 w-4 shrink-0" />
            <span>Support</span>
          </Link>
        </div>
      </section>

      {/* 4. OFFICIAL TELEGRAM TOURNAMENT CHANNEL HIGHLIGHT BANNER */}
      <section className="relative overflow-hidden rounded-2xl border border-sky-500/40 bg-gradient-to-r from-[#081B2B] via-[#0B1524] to-[#070D18] p-5 sm:p-6 shadow-[0_0_25px_rgba(14,165,233,0.18)]">
        <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-1/3 opacity-15 hidden md:block">
          <img src={ffGameplay} alt="Gameplay background" className="h-full w-full object-cover" />
        </div>
        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4">
            <div className="relative shrink-0">
              <img
                src={ffTelegramBadge}
                alt="Telegram"
                className="h-12 w-12 sm:h-14 sm:w-14 drop-shadow-[0_0_14px_rgba(14,165,233,0.5)]"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-sky-500/20 px-2.5 py-0.5 text-[10px] font-black tracking-wide text-sky-400 border border-sky-500/30 uppercase">
                  Official Match Alerts
                </span>
                <span className="text-xs text-slate-400">• Free Fire Updates</span>
              </div>
              <h3 className="mt-1 text-base sm:text-lg font-black text-white">
                Join the Official Nexus Free Fire Telegram Channel
              </h3>
              <p className="mt-0.5 text-xs text-slate-300 max-w-2xl">
                Get instant Room ID, Password drops, tournament schedules, and live bracket updates directly on <b className="text-sky-300 font-mono">Nexus Telegram Channel</b>!
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="https://t.me/EliteGrindeSports"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-5 py-3 text-xs sm:text-sm font-black text-white shadow-[0_0_20px_rgba(14,165,233,0.4)] transition hover:brightness-110 active:scale-95"
            >
              <Send className="h-4 w-4" />
              <span>Join Telegram Channel</span>
              <ExternalLink className="h-4 w-4" />
            </a>

            <button
              onClick={() => setShowTelegramQr(!showTelegramQr)}
              title="Show QR Code to scan on mobile"
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-3 text-xs font-bold text-sky-300 hover:bg-sky-500/20 transition active:scale-95"
            >
              <QrCode className="h-4 w-4" />
              <span className="hidden sm:inline">QR Code</span>
            </button>
          </div>
        </div>

        {/* Expandable QR Code Drawer */}
        {showTelegramQr && (
          <div className="relative mt-4 pt-4 border-t border-sky-500/20 flex flex-col sm:flex-row items-center gap-4 bg-black/40 rounded-xl p-4">
            <img
              src={telegramQr}
              alt="Scan to join @EliteGrindeSports on Telegram"
              className="h-32 w-32 rounded-xl border-2 border-sky-500/40 shadow-glow object-cover"
            />
            <div className="text-center sm:text-left space-y-1">
              <p className="text-sm font-black text-white">Scan with phone camera</p>
              <p className="text-xs text-slate-300">
                Directly opens <b>@EliteGrindeSports</b> channel on your phone Telegram app.
              </p>
              <a
                href="https://t.me/EliteGrindeSports"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-sky-400 font-mono font-bold hover:underline inline-block mt-1"
              >
                Join @EliteGrindeSports →
              </a>
            </div>
          </div>
        )}
      </section>

      {/* 5. WALLET ACTIVITY & TOURNAMENT UPDATES GRID */}
      <section className="grid gap-5 md:grid-cols-2">
        {/* Last Wallet Activity Panel */}
        <div className="panel-esports">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-fire-400" />
              <h2 className="font-black text-white text-base">Last Wallet Activity</h2>
            </div>
            <Link to="/wallet" className="text-xs font-bold text-slate-400 hover:text-white transition">
              View Wallet →
            </Link>
          </div>

          <div className="mt-3 space-y-2.5">
            {data.lastTransactions.map((tx) => {
              const isDebit = Number(tx.amount) < 0 || tx.note?.toLowerCase().includes('entry fee');
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-[#080D1A]/80 p-3 text-sm transition hover:border-white/15"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${isDebit ? 'bg-red-500/15 text-red-400' : 'bg-emerald-500/15 text-emerald-400'
                      }`}>
                      {isDebit ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-200 text-xs sm:text-sm">{tx.note}</p>
                      {tx.createdAt && (
                        <p className="text-[10px] text-slate-500">{when(tx.createdAt)}</p>
                      )}
                    </div>
                  </div>
                  <b className={`font-mono font-black text-xs sm:text-sm shrink-0 ${isDebit ? 'text-red-400' : 'text-emerald-400'
                    }`}>
                    {isDebit ? '-' : '+'}{money(Math.abs(tx.amount))}
                  </b>
                </div>
              );
            })}

            {!data.lastTransactions.length && (
              <div className="py-8 text-center text-xs text-slate-400">
                <p>No wallet activity yet.</p>
                <Link to="/matches" className="mt-2 inline-block text-fire-400 font-bold hover:underline">
                  Join a match to get started →
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Tournament Updates Panel */}
        <div className="panel-esports">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-400" />
              <h2 className="font-black text-white text-base">Tournament Live Feed</h2>
            </div>
            <span className="flex items-center gap-1.5 rounded-full bg-fire-500/15 px-2 py-0.5 text-[10px] font-black text-fire-400">
              <span className="h-1.5 w-1.5 rounded-full bg-fire-500 animate-ping" />
              LIVE
            </span>
          </div>

          <div className="mt-3 space-y-2.5">
            {data.updates.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-white/5 bg-[#080D1A]/80 p-3 text-sm space-y-1 transition hover:border-white/15"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded bg-amber-400/10 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
                    <Sparkles className="h-3 w-3 text-amber-400" />
                    {item.title}
                  </span>
                  {item.createdAt && (
                    <span className="text-[10px] text-slate-500">{when(item.createdAt)}</span>
                  )}
                </div>
                <div className="text-xs sm:text-sm text-slate-300 leading-relaxed pt-1">
                  {renderUpdateMessage(item.message)}
                </div>
              </div>
            ))}

            {!data.updates.length && (
              <div className="py-8 text-center text-xs text-slate-400">
                <p>No tournament announcements at this moment.</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 6. REQUEST UPDATES (DEPOSITS & WITHDRAWALS STATUS) */}
      <section className="panel-esports">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-cyan-400" />
            <h2 className="font-black text-white text-base">Recent Deposit & Withdrawal Requests</h2>
          </div>
          <Link to="/wallet" className="text-xs font-bold text-slate-400 hover:text-white transition">
            Wallet Portal →
          </Link>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {requestUpdates.map((item) => {
            const isApproved = item.status === 'APPROVED' || item.status === 'COMPLETED';
            const isRejected = item.status === 'REJECTED';
            const isForwarded = item.status === 'FORWARDED';

            return (
              <div
                className="rounded-xl border border-white/10 bg-[#080D1A] p-4 text-sm transition hover:border-white/20"
                key={`${item.type}-${item.id}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-black text-white text-base">{item.type}</span>
                    <span className="font-mono font-bold text-amber-400">{money(item.amount)}</span>
                  </div>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${isRejected
                    ? 'bg-red-500/15 text-red-300 border border-red-500/30'
                    : isApproved
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : isForwarded
                        ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    }`}>
                    {isApproved && <CheckCircle2 className="h-3 w-3" />}
                    {isRejected && <XCircle className="h-3 w-3" />}
                    {!isApproved && !isRejected && <Clock className="h-3 w-3" />}
                    <span>{item.status}</span>
                  </span>
                </div>

                <p className="mt-2 text-xs text-slate-300">{item.message}</p>
                <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 border-t border-white/5 pt-2">
                  <span className="font-mono truncate max-w-[200px]">Ref: {item.reference || 'N/A'}</span>
                  <span>{when(item.createdAt)}</span>
                </div>
              </div>
            );
          })}

          {!requestUpdates.length && (
            <div className="col-span-full py-8 text-center text-xs text-slate-400">
              <p>No deposit or withdrawal requests found.</p>
              <Link to="/wallet" className="mt-2 inline-block text-fire-400 font-bold hover:underline">
                Deposit cash or withdraw your winnings in the Wallet →
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* 7. TOURNAMENT APPLICATION CTA (FOR QUALIFIED PLAYERS) */}
      {data.qualificationStatus === 'Q' && (
        <section className="relative overflow-hidden rounded-2xl border-2 border-yellow-400/60 bg-gradient-to-r from-[#2B1B0A] via-[#1A1422] to-[#0A0D18] p-6 shadow-glow-booyah">
          <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-1/3 opacity-25 hidden md:block">
            <img src={ffChampions} alt="Champions Background" className="h-full w-full object-cover object-top" />
          </div>
          <div className="relative flex flex-col sm:flex-row items-center justify-between gap-5">
            <div className="flex items-center gap-4 text-center sm:text-left">
              <img src={ffTrophy} alt="Trophy" className="h-16 w-16 shrink-0 drop-shadow-[0_0_15px_rgba(255,184,0,0.5)]" />
              <div>
                <span className="inline-block rounded-full bg-yellow-400/20 px-3 py-1 text-xs font-black uppercase tracking-wider text-yellow-300 border border-yellow-400/40">
                  CHAMPIONSHIP STAGE
                </span>
                <h2 className="mt-1 text-xl sm:text-2xl font-black text-white">
                  You are Qualified for the Major Tournament!
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-slate-300 max-w-xl">
                  Congratulations! Your performance qualifies you for the official Free Fire Championship Finals. Confirm your registration now.
                </p>
              </div>
            </div>
            <button className="btn-booyah px-8 py-3.5 text-sm sm:text-base font-black shrink-0">
              Apply for Major Finals 🏆
            </button>
          </div>
        </section>
      )}
    </div>
  );
}