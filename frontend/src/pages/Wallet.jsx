import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import Alert from '../components/Alert';
import { useAuth } from '../context/AuthContext';
import {
  claimWelcomeReferralBonus,
  collectAllReferralRewards,
  deposit,
  getDepositQr,
  getMyReferrals,
  getWalletProfile,
  withdraw,
} from '../services/tournamentService';
import { getCachedEntry } from '../utils/clientCache';
import { money } from '../utils/format';


export default function Wallet() {
  const { user } = useAuth();
  const cachedProfile = getCachedEntry('wallet-profile', { persist: true })?.data || null;
  const cachedQr = getCachedEntry('deposit-qr')?.data?.qrCodeUrl || '';
  const cachedReferrals = getCachedEntry('referrals', { persist: true })?.data || null;

  const [dep, setDep] = useState({ amount: '', utrNumber: '' });
  const [wd, setWd] = useState({
    upiId: cachedProfile?.upiId || user?.upiId || '',
    userUid: cachedProfile?.uid || user?.uid || '',
    amount: '',
  });
  const [profile, setProfile] = useState(cachedProfile);
  const [qr, setQr] = useState(cachedQr);
  const [referralInfo, setReferralInfo] = useState(cachedReferrals);
  const [claimingWelcome, setClaimingWelcome] = useState(false);
  const [collectingReferrals, setCollectingReferrals] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    getWalletProfile()
      .then((data) => {
        setProfile(data);
        setWd((current) => ({ ...current, upiId: data.upiId || current.upiId, userUid: data.uid || current.userUid }));
      })
      .catch((err) => setMessage(err.message));
    getDepositQr().then((data) => setQr(data.qrCodeUrl || '')).catch(() => { });
    getMyReferrals().then((data) => setReferralInfo(data)).catch(() => { });
  }, []);

  const claimWelcome = async () => {
    setClaimingWelcome(true);
    try {
      const res = await claimWelcomeReferralBonus();
      setMessage(res.message);
      setReferralInfo((curr) => (curr ? { ...curr, hasWelcomeClaimAvailable: false } : curr));
    } catch (err) {
      setMessage(err.message);
    } finally {
      setClaimingWelcome(false);
    }
  };

  const collectRewardsNow = async () => {
    setCollectingReferrals(true);
    try {
      const res = await collectAllReferralRewards();
      setMessage(res.message);
      setReferralInfo((curr) => (curr ? { ...curr, collectableAmount: 0 } : curr));
    } catch (err) {
      setMessage(err.message);
    } finally {
      setCollectingReferrals(false);
    }
  };

  const submitDeposit = async (event) => {
    event.preventDefault();
    try {
      const res = await deposit({ ...dep, amount: Number(dep.amount) });
      setMessage(res.message);
      setDep({ amount: '', utrNumber: '' });
    } catch (err) {
      setMessage(err.message);
    }
  };

  const submitWithdraw = async (event) => {
    event.preventDefault();
    try {
      const res = await withdraw({ ...wd, amount: Number(wd.amount) });
      setMessage(res.message);
      setWd((current) => ({ ...current, amount: '' }));
    } catch (err) {
      setMessage(err.message);
    }
  };

  return (
    <div className="space-y-4">
      {referralInfo?.hasWelcomeClaimAvailable && (
        <div className="panel flex flex-wrap items-center justify-between gap-3 border border-emerald-400/50 bg-gradient-to-r from-emerald-500/20 via-teal-500/10 to-bg">
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-emerald-300">Referral Welcome Bonus</p>
            <p className="mt-1 text-base font-black text-white">
              You have ₹5.00 ready to claim into your wallet!
            </p>
          </div>
          <button
            type="button"
            className="rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-black text-bg shadow-lg transition hover:bg-emerald-400 disabled:opacity-60"
            disabled={claimingWelcome}
            onClick={claimWelcome}
          >
            {claimingWelcome ? 'Claiming...' : 'Claim ₹5'}
          </button>
        </div>
      )}

      {Number(referralInfo?.collectableAmount || 0) > 0 && (
        <div className="panel flex flex-wrap items-center justify-between gap-3 border border-gold/40 bg-gold/10">
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-gold">Referral Rewards Ready</p>
            <p className="mt-1 text-sm font-bold text-white">
              You have {money(referralInfo.collectableAmount)} in referral rewards ready to collect.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded-xl bg-gold px-4 py-2 text-xs font-black text-bg shadow-lg transition hover:bg-amber-300 disabled:opacity-60"
              disabled={collectingReferrals}
              onClick={collectRewardsNow}
            >
              {collectingReferrals ? 'Collecting...' : `Collect ${money(referralInfo.collectableAmount)}`}
            </button>
            <Link className="btn-ghost px-4 py-2 text-xs" to="/refer">
              Open Refer &amp; Earn
            </Link>
          </div>
        </div>
      )}

      {Number(referralInfo?.lockedAmount || 0) > 0 && (
        <div className="panel flex flex-wrap items-center justify-between gap-3 border border-amber-400/35 bg-amber-500/10">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-amber-300">
                Referral Collect Locked ({money(referralInfo.lockedAmount)})
              </p>
              <p className="mt-1 text-sm text-slate-200">
                Waiting for confirmation from Master Controller side. Collect unlocks automatically once approved.
              </p>
            </div>
          </div>
          <Link className="btn-ghost inline-flex items-center gap-1.5 px-4 py-2 text-xs" to="/refer">
            <Lock className="h-3.5 w-3.5 text-amber-300" />
            <span>View Status</span>
          </Link>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <form className="panel space-y-3" onSubmit={submitDeposit}>
          <h1 className="text-xl font-black">Deposit</h1>
          {qr ? (
            <img className="mx-auto h-56 w-56 rounded-xl border border-white/10 object-cover" src={qr} alt="Deposit QR" />
          ) : (
            <div className="rounded-xl border border-dashed border-ember/50 bg-arena p-6 text-center text-sm text-slate-300">
              Payment QR will appear here after Master Controller uploads it.
            </div>
          )}
          <input className="input" type="number" min="12" max="2000" placeholder="Amount ₹12 - ₹2000" value={dep.amount} onChange={(e) => setDep({ ...dep, amount: e.target.value })} required />
          <input className="input" placeholder="UTR Number after Payment Done" value={dep.utrNumber} onChange={(e) => setDep({ ...dep, utrNumber: e.target.value })} required />
          <button className="btn-primary w-full">Payment Done</button>
        </form>
        <form className="panel space-y-3" onSubmit={submitWithdraw}>
          <h1 className="text-xl font-black">Withdraw</h1>
          <input className="input" placeholder="UPI ID" value={wd.upiId} onChange={(e) => setWd({ ...wd, upiId: e.target.value })} required />
          <input className="input" placeholder="User UID" value={wd.userUid} readOnly />
          <input className="input" value={profile?.username || user?.username || ''} readOnly />
          <input className="input" type="number" min="50" placeholder="Withdrawal amount (min ₹50)" value={wd.amount} onChange={(e) => setWd({ ...wd, amount: e.target.value })} required />
          <button className="btn-primary w-full">Submit Withdrawal</button>
        </form>
        <div className="md:col-span-2"><Alert>{message}</Alert></div>
      </div>
    </div>
  );
}
