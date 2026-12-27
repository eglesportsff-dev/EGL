import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '../components/Alert';
import useAsync from '../hooks/useAsync';
import {
  claimWelcomeReferralBonus,
  collectAllReferralRewards,
  getDailyRewards,
  getDashboard,
  getMyReferrals,
} from '../services/tournamentService';
import { money, when } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import { getCachedEntry } from '../utils/clientCache';
import {
  Swords,
  Trophy,
  Wallet,
  MessageSquare,
  ArrowUpRight,
  ArrowDownLeft,
  Clock,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Gift,
  Lock,
  BellRing,
} from 'lucide-react';

const WHATSAPP_CHANNEL_URL = 'https://whatsapp.com/channel/0029VbBYbezGU3BKFDbuSk2j';
const INSTAGRAM_URL = 'https://www.instagram.com/nexus.live_?avpt=MWRsbTFzdnNtMDM1NQ==';

export default function Dashboard() {
  const { user } = useAuth();
  const { data, loading, error, refresh } = useAsync(getDashboard, [], { cacheKey: 'dashboard', persist: true });
  const [referralInfo, setReferralInfo] = useState(() => getCachedEntry('referrals', { persist: true })?.data || null);
  const [dailyInfo, setDailyInfo] = useState(() => getCachedEntry('daily-rewards', { persist: true })?.data || null);
  const [claimingWelcome, setClaimingWelcome] = useState(false);
  const [collectingReferrals, setCollectingReferrals] = useState(false);
  const [referralNotice, setReferralNotice] = useState('');

  useEffect(() => {
    if (user?.role === 'USER') {
      getMyReferrals().then((res) => setReferralInfo(res)).catch(() => { });
      getDailyRewards().then((res) => setDailyInfo(res)).catch(() => { });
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

  return (
    <div className="space-y-4 pb-8">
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

      {/* 1. 2x2 QUICK NAVIGATION GRID */}
      <section className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
        <Link
          to="/matches"
          className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#101624] p-3.5 sm:p-4 transition hover:border-white/25 active:scale-[0.98]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#D9651A]/15">
            <Swords className="h-5 w-5 text-[#EA7121]" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-white">Matches</p>
            <p className="truncate text-[11px] text-slate-400">Join &amp; Play</p>
          </div>
        </Link>

        <Link
          to="/leaderboard"
          className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#101624] p-3.5 sm:p-4 transition hover:border-white/25 active:scale-[0.98]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/20 bg-amber-400/10">
            <Trophy className="h-5 w-5 text-amber-300" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-white">Leaderboard</p>
            <p className="truncate text-[11px] text-slate-400">
              {data.teamRank ? `Rank #${data.teamRank}` : 'Top Standings'}
            </p>
          </div>
        </Link>

        <Link
          to="/community-chat"
          className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#101624] p-3.5 sm:p-4 transition hover:border-white/25 active:scale-[0.98]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/20 bg-emerald-400/10">
            <MessageSquare className="h-5 w-5 text-emerald-300" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-white">Community Chat</p>
            <p className="truncate text-[11px] text-slate-400">Squad &amp; Live Polls</p>
          </div>
        </Link>

        <Link
          to="/refer"
          className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#101624] p-3.5 sm:p-4 transition hover:border-white/25 active:scale-[0.98]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/20 bg-amber-400/10">
            <Gift className="h-5 w-5 text-amber-300" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-white">Refer &amp; Earn</p>
            <p className="truncate text-[11px] text-slate-400">Win ₹5 – ₹500</p>
          </div>
        </Link>
      </section>

      {/* 2. MY WALLET & WINNINGS PANEL */}
      <section className="rounded-3xl border border-white/10 bg-[#101624] p-4 sm:p-5 space-y-3">
        <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
          My Wallet &amp; Winnings
        </p>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
          {/* Wallet Balance Sub-card */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-[#0B0F19] p-3 sm:p-4">
            <div>
              <p className="text-[11px] sm:text-xs font-bold text-slate-300">Wallet Balance</p>
              <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-black tracking-tight text-amber-300">
                {money(data.wallet.walletBalance)}
              </p>
              <p className="mt-1 text-[10px] sm:text-xs text-slate-400 leading-snug">
                Usable for matches &amp; wallet withdraw
              </p>
            </div>
            <Link
              to="/wallet"
              className="inline-flex w-full items-center justify-center gap-1 rounded-xl bg-[#D9651A] hover:bg-[#E56E22] px-2.5 py-2 text-[11px] sm:text-xs font-bold text-white shadow-sm transition active:scale-95"
            >
              <span>+ Add Cash</span>
            </Link>
          </div>

          {/* Total Winning Points Sub-card */}
          <div className="relative flex flex-col justify-between gap-3 rounded-2xl border border-amber-400/25 bg-[#121723] p-3 sm:p-4">
            <span className="hidden sm:flex absolute right-3 top-3 h-8 w-8 items-center justify-center rounded-full border border-amber-400/25 bg-amber-400/10 text-[10px] font-black text-amber-200">
              PTS
            </span>
            <div>
              <p className="text-[11px] sm:text-xs font-bold text-slate-300">Total Winning Points</p>
              <p className="mt-1.5 flex items-center gap-1.5 font-mono text-xl sm:text-3xl font-black tracking-tight text-amber-200">
                <Trophy className="h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-amber-300" />
                <span>{Math.round(Number(data.wallet.winningPoints || 0))} PTS</span>
              </p>
              <p className="mt-1 text-[10px] sm:text-xs text-slate-400 leading-snug">
                Lifetime Booyah! &amp; kills points
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Championship Status Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/20 bg-[#0A1118] px-3.5 py-2.5 text-xs">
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

      {/* DAILY ACTIVITY REWARDS ENTRY BANNER */}
      <Link
        to="/rewards"
        className="relative overflow-hidden flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/55 bg-gradient-to-r from-[#D9651A]/25 via-amber-500/15 to-[#0B0F19] p-4 shadow-[0_0_24px_rgba(245,158,11,0.18)] transition hover:border-amber-300/80 active:scale-[0.99]"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-amber-400/45 bg-amber-500/20 text-amber-300 shadow-[0_0_14px_rgba(245,158,11,0.25)]">
            <Gift className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm sm:text-base font-black text-white">Daily Activity Rewards</p>
              <span className="rounded-full border border-amber-400/40 bg-amber-500/20 px-2 py-0.5 text-[10px] font-black text-amber-200">
                ⚡ Up to ₹140/Day
              </span>
              {Number(dailyInfo?.claimableCount || 0) > 0 && (
                <span className="rounded-full bg-emerald-400 px-2.5 py-0.5 text-[10px] font-black text-slate-950 shadow">
                  {dailyInfo.claimableCount} Ready to Claim!
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-200">
              Complete daily match &amp; deposit tasks for instant wallet cash (resets 12:00 AM IST).
            </p>
          </div>
        </div>
        <span className="rounded-full bg-gradient-to-r from-[#D9651A] to-amber-500 px-4 py-2 text-xs font-black text-white shadow shrink-0">
          Open Rewards →
        </span>
      </Link>

      {/* 3. HIGHLIGHTED MANDATORY WHATSAPP CHANNEL BANNER */}
      <section className="relative overflow-hidden rounded-3xl border-2 border-emerald-400/70 bg-gradient-to-br from-emerald-500/20 via-[#0E221D] to-[#091219] p-4 sm:p-5 shadow-[0_0_28px_rgba(16,185,129,0.22)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/50 bg-emerald-500/25 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.3)]">
              <svg className="h-6 w-6 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.79 14.12c-.24.68-1.42 1.3-1.97 1.38-.52.08-1.18.11-1.9-.12-.44-.14-1-.33-1.72-.64-3.03-1.31-5.01-4.37-5.16-4.57-.15-.2-1.23-1.64-1.23-3.13s.78-2.22 1.06-2.52c.28-.3.61-.38.81-.38h.58c.19 0 .44-.07.69.53.25.61.85 2.09.92 2.24.08.15.13.33.02.53-.1.2-.15.33-.3.5-.15.18-.32.4-.45.54-.15.15-.31.32-.13.62.18.3.79 1.3 1.7 2.1 1.17 1.04 2.15 1.37 2.45 1.52.3.15.48.13.66-.08.18-.2.76-.88.96-1.18.2-.3.41-.25.69-.15.28.1 1.77.84 2.07.99.3.15.51.23.58.35.08.13.08.73-.16 1.41z" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-200">
                  <BellRing className="h-3 w-3 text-emerald-300" />
                  <span>Mandatory For Updates</span>
                </span>
              </div>
              <h2 className="mt-1.5 text-base sm:text-lg font-black text-white leading-snug">
                Join Official WhatsApp Channel
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
                Joining our WhatsApp Channel is <b className="text-white">mandatory</b> for upcoming match notifications, Room ID &amp; Password drops, and schedule updates.
              </p>
            </div>
          </div>

          <a
            href={WHATSAPP_CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-5 py-3 text-xs sm:text-sm font-black text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.45)] transition active:scale-95"
          >
            <span>Join WhatsApp Channel</span>
            <ExternalLink className="h-4 w-4 shrink-0" />
          </a>
        </div>
      </section>

      {/* 4. LAST WALLET ACTIVITY */}
      <section className="panel-esports">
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
      </section>

      {/* 5. RECENT DEPOSIT & WITHDRAWAL REQUESTS */}
      <section className="panel-esports">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-cyan-400" />
            <h2 className="font-black text-white text-base">Recent Deposit &amp; Withdrawal Requests</h2>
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

      {/* 6. SUBTLE INSTAGRAM FOOTER MENTION AT VERY BOTTOM */}
      <footer className="flex items-center justify-center pt-1">
        <a
          href={INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B0F19] px-4 py-2 text-xs font-medium text-slate-400 transition hover:border-white/25 hover:text-slate-200"
        >
          <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
            <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
            <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
          </svg>
          <span>Follow us on Instagram (@nexus.live_)</span>
          <ExternalLink className="h-3 w-3 shrink-0" />
        </a>
      </footer>
    </div>
  );
}
