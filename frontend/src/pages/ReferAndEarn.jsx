import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import Alert from '../components/Alert';
import StatCard from '../components/StatCard';
import {
  claimWelcomeReferralBonus,
  collectAllReferralRewards,
  collectReferralReward,
  getMyReferrals,
} from '../services/tournamentService';
import { money, when } from '../utils/format';

export default function ReferAndEarn() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.nexusesport.live';

  const loadData = async () => {
    setError('');
    try {
      const res = await getMyReferrals();
      setData(res);
    } catch (err) {
      setError(err.message || 'Unable to load referral details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const referralCode = data?.myReferralCode || '';
  const shareUrl = data?.sharePath ? `${origin}${data.sharePath}` : '';

  const copyValue = async (value, label) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setMessage(`${label} copied to clipboard!`);
      setError('');
    } catch {
      setMessage(value);
    }
  };

  const shareWhatsApp = () => {
    if (!shareUrl) return;
    const text = `Join Nexus eSports Free Fire tournaments with my referral code ${referralCode} and claim ₹5 welcome bonus! Register here: ${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const handleClaimWelcome = async () => {
    setBusyId('welcome');
    setError('');
    setMessage('');
    try {
      const res = await claimWelcomeReferralBonus();
      setMessage(res.message);
      await loadData();
    } catch (err) {
      setError(err.message || 'Unable to claim welcome bonus');
    } finally {
      setBusyId('');
    }
  };

  const handleCollect = async (id) => {
    setBusyId(String(id));
    setError('');
    setMessage('');
    try {
      const res = await collectReferralReward(id);
      setMessage(res.message);
      await loadData();
    } catch (err) {
      setError(err.message || 'Unable to collect reward');
    } finally {
      setBusyId('');
    }
  };

  const handleCollectAll = async () => {
    setBusyId('all');
    setError('');
    setMessage('');
    try {
      const res = await collectAllReferralRewards();
      setMessage(res.message);
      await loadData();
    } catch (err) {
      setError(err.message || 'Unable to collect rewards');
    } finally {
      setBusyId('');
    }
  };

  const referrals = Array.isArray(data?.referrals) ? data.referrals : [];

  return (
    <div className="space-y-5">
      {/* HERO BONUS PROMOTION */}
      <section className="panel relative overflow-hidden border border-gold/30 bg-gradient-to-r from-fire-500/20 via-card to-bg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <span className="inline-block rounded-full border border-gold/40 bg-gold/15 px-3 py-1 text-xs font-black uppercase tracking-wider text-gold">
              Refer &amp; Earn Program
            </span>
            <h1 className="mt-3 text-3xl font-black text-white sm:text-4xl">
              Win <span className="text-gold">₹5 up to ₹500</span> Referral Bonus!
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Share your referral code with friends who have not registered yet. Your friend gets a <b className="text-emerald-300">₹5 welcome bonus</b> right after logging in, and your <b className="text-gold">₹8 referral reward</b> unlocks as soon as the Master Controller confirms their referral!
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {Number(data?.collectableAmount || 0) > 0 && (
              <button
                type="button"
                className="btn-primary px-5 py-3 font-black"
                disabled={busyId === 'all'}
                onClick={handleCollectAll}
              >
                {busyId === 'all' ? 'Collecting...' : `Collect All (${money(data.collectableAmount)})`}
              </button>
            )}
            {Number(data?.collectableAmount || 0) === 0 && Number(data?.lockedAmount || 0) > 0 && (
              <button
                type="button"
                disabled
                className="inline-flex cursor-not-allowed items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-3 text-xs font-black text-amber-200 opacity-90"
              >
                <Lock className="h-4 w-4 text-amber-300" />
                <span>Locked ({money(data.lockedAmount)}) · Awaiting Master Approval</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* WELCOME ₹5 CLAIM FOR REFERRED NEW PLAYER */}
      {data?.hasWelcomeClaimAvailable && (
        <section className="panel flex flex-wrap items-center justify-between gap-4 border border-emerald-400/50 bg-gradient-to-r from-emerald-500/20 via-teal-500/10 to-bg">
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-emerald-300">Welcome Referral Reward</p>
            <h2 className="mt-1 text-xl font-black text-white">
              Claim Your ₹5 Wallet Bonus!
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Invited by <b className="text-white">{data.referredByUsername || 'a friend'}</b>. Tap Claim to add ₹5.00 directly into your wallet balance.
            </p>
          </div>
          <button
            type="button"
            className="rounded-xl bg-emerald-500 px-5 py-3 text-sm font-black text-bg shadow-lg transition hover:bg-emerald-400 active:scale-95 disabled:opacity-60"
            disabled={busyId === 'welcome'}
            onClick={handleClaimWelcome}
          >
            {busyId === 'welcome' ? 'Claiming...' : 'Claim ₹5 Now'}
          </button>
        </section>
      )}

      <Alert>{message}</Alert>
      <Alert type="error">{error}</Alert>

      {/* MASTER CONFIRMATION LOCK NOTICE FOR REFERRER */}
      {(Number(data?.pendingApprovalCount || 0) > 0 || Number(data?.pendingLoginCount || 0) > 0) && (
        <section className="panel flex flex-wrap items-center justify-between gap-3 border border-amber-400/40 bg-gradient-to-r from-amber-500/15 via-card to-bg">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/20">
              <Lock className="h-4 w-4 text-amber-300" />
            </div>
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-amber-300">
                Referral Collect Locked ({money(data?.lockedAmount || 0)})
              </p>
              <p className="mt-1 text-sm text-slate-200">
                {Number(data?.pendingApprovalCount || 0) > 0
                  ? `${data.pendingApprovalCount} referral reward${data.pendingApprovalCount === 1 ? ' is' : 's are'} waiting for confirmation from the Master Controller side before you can collect.`
                  : `${data.pendingLoginCount} invited friend${data.pendingLoginCount === 1 ? ' has' : 's have'} not logged in yet. Collect unlocks after friend login and Master Controller confirmation.`}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-black text-amber-200">
            <Lock className="h-3.5 w-3.5" />
            Waiting Master Confirmation
          </span>
        </section>
      )}

      {/* SHARE CODE + LINK */}
      <section className="panel grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-secondary">Your Unique Referral Code &amp; Link</p>
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-xl border border-gold/40 bg-bg/90 px-4 py-2 font-mono text-xl font-black tracking-wider text-gold">
              {referralCode || '...'}
            </span>
            <button
              type="button"
              className="btn-ghost px-3 py-2 text-xs font-bold"
              disabled={!referralCode}
              onClick={() => copyValue(referralCode, 'Referral code')}
            >
              Copy Code
            </button>
            <button
              type="button"
              className="btn-ghost px-3 py-2 text-xs font-bold"
              disabled={!shareUrl}
              onClick={() => copyValue(shareUrl, 'Referral invite link')}
            >
              Copy Invite Link
            </button>
          </div>
          {shareUrl && <p className="break-all text-xs text-slate-400">{shareUrl}</p>}
        </div>
        <button
          type="button"
          className="btn-primary px-5 py-3 text-sm font-black"
          disabled={!shareUrl}
          onClick={shareWhatsApp}
        >
          Share on WhatsApp
        </button>
      </section>

      {/* STATS */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Referred" value={data?.totalReferred || 0} accent />
        <StatCard label="Unlocked to Collect" value={money(data?.collectableAmount || 0)} />
        <StatCard label="Locked (Master Review)" value={money(data?.lockedAmount || 0)} />
        <StatCard label="Total Earned" value={money(data?.totalEarned || 0)} />
      </section>

      {/* REFERRED FRIENDS LIST */}
      <section className="panel space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-black">Your Referred Friends ({referrals.length})</h2>
            <p className="text-xs text-secondary">
              Once a referred friend logs in and Master Controller confirms the referral, ₹8 unlocks to collect directly to your wallet.
            </p>
          </div>
        </div>

        {loading ? (
          <p className="py-6 text-center text-sm text-secondary">Loading referrals...</p>
        ) : referrals.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-bg/60 p-6 text-center text-sm text-secondary">
            No friends joined using your referral code yet. Share your code above to start earning!
          </div>
        ) : (
          <div className="space-y-3">
            {referrals.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-bg/70 p-4"
              >
                <div>
                  <p className="text-base font-black text-white">{item.referredUsername}</p>
                  <p className="mt-0.5 text-xs text-secondary">
                    User ID: <span className="font-mono text-slate-200">{item.referredUid}</span> · Joined {when(item.registeredAt)}
                  </p>
                </div>

                <div>
                  {item.status === 'COLLECTED' && (
                    <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-black text-emerald-300">
                      Collected {money(item.rewardAmount)}
                    </span>
                  )}
                  {item.status === 'READY_TO_COLLECT' && (
                    <button
                      type="button"
                      className="rounded-xl bg-gold px-4 py-2 text-xs font-black text-bg shadow-lg transition hover:bg-amber-300 active:scale-95 disabled:opacity-60"
                      disabled={busyId === String(item.id) || busyId === 'all'}
                      onClick={() => handleCollect(item.id)}
                    >
                      {busyId === String(item.id) ? 'Collecting...' : `Collect ${money(item.rewardAmount)}`}
                    </button>
                  )}
                  {item.status === 'LOCKED_APPROVAL' && (
                    <button
                      type="button"
                      disabled
                      title="Waiting for confirmation from Master Controller side"
                      className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-black text-amber-200 opacity-90"
                    >
                      <Lock className="h-3.5 w-3.5 text-amber-300" />
                      <span>Locked · Waiting Master Confirmation</span>
                    </button>
                  )}
                  {item.status === 'PENDING_LOGIN' && (
                    <button
                      type="button"
                      disabled
                      className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold text-slate-300 opacity-85"
                    >
                      <Lock className="h-3.5 w-3.5 text-slate-400" />
                      <span>Locked · Waiting Friend Login</span>
                    </button>
                  )}
                  {item.status === 'REJECTED' && (
                    <span className="inline-flex items-center rounded-full border border-rose-500/35 bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-300">
                      Not Approved by Master
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

