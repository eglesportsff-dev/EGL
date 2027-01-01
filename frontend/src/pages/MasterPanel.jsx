import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '../components/Alert';
import StatCard from '../components/StatCard';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  createMasterLobbyRule,
  deleteMasterLobbyRule,
  getMasterFreeClaims,
  getMasterLeaderboardClaims,
  getMasterLobbyRules,
  getMasterPlayers,
  getMasterReferrerGroups,
  getPendingDeposits,
  getPendingWithdraws,
  getStats,
  resetSeasonData,
  toggleMasterLobbyRule,
  updateManualPoints,
  updateMasterLobbyRule,
  updatePaymentQr,
} from '../services/tournamentService';
import { money } from '../utils/format';


export default function MasterPanel() {
  const [staff, setStaff] = useState({ username: '', email: '', password: '' });
  const [qrPreview, setQrPreview] = useState('');
  const [stats, setStats] = useState({
    totalControllers: 0,
    totalDeposits: 0,
    totalWithdrawals: 0,
    pendingDeposits: 0,
    pendingWithdraws: 0,
    pendingReferrals: 0,
    pendingLeaderboardClaims: 0,
    inactivePlayers7d: 0,
    rewardDistribution: 0,
    freeClaimsDistributed: 0,
    totalStarsDistributed: 0,
  });
  const [freeClaimRange, setFreeClaimRange] = useState('TODAY');
  const [freeClaimsData, setFreeClaimsData] = useState(null);
  const [freeClaimsLoading, setFreeClaimsLoading] = useState(false);
  const [lobbyRules, setLobbyRules] = useState([]);
  const [ruleEdits, setRuleEdits] = useState({});
  const [newRule, setNewRule] = useState({ minTotalPoints: '', minEntryFee: '' });
  const [rulesSaving, setRulesSaving] = useState(false);
  const [pendingReferrers, setPendingReferrers] = useState([]);
  const [resetConfirm, setResetConfirm] = useState('');
  const [resetting, setResetting] = useState(false);
  const [manualPoints, setManualPoints] = useState({ playerUid: '', points: '' });
  const [pointsSaving, setPointsSaving] = useState(false);
  const [message, setMessage] = useState('');

  const loadFreeClaims = async (range = freeClaimRange) => {
    setFreeClaimsLoading(true);
    try {
      const res = await getMasterFreeClaims(range);
      setFreeClaimsData(res);
    } catch {
      // Keep previous summary visible if temporary network error occurs
    } finally {
      setFreeClaimsLoading(false);
    }
  };

  const loadStats = async () => {
    const [dashboard, pendingDeposits, pendingWithdraws, referralGroups, masterPlayers, lbClaims] = await Promise.all([
      getStats(),
      getPendingDeposits(0),
      getPendingWithdraws(0),
      getMasterReferrerGroups({ filter: 'PENDING_APPROVAL', page: 0, size: 5 }).catch(() => null),
      getMasterPlayers({ filter: 'INACTIVE_7D', page: 0, size: 1 }).catch(() => null),
      getMasterLeaderboardClaims({ status: 'PENDING', page: 0, size: 1 }).catch(() => null),
    ]);
    setStats({
      totalControllers: dashboard.totalControllers || 0,
      totalDeposits: dashboard.totalDeposits || 0,
      totalWithdrawals: dashboard.totalWithdrawals || 0,
      pendingDeposits: pendingDeposits.totalElements || 0,
      pendingWithdraws: pendingWithdraws.totalElements || 0,
      pendingReferrals: referralGroups?.pendingApprovalCount || 0,
      pendingLeaderboardClaims: lbClaims?.pendingCount || 0,
      inactivePlayers7d: masterPlayers?.inactive7dCount || 0,
      rewardDistribution: dashboard.rewardDistribution || 0,
      freeClaimsDistributed: dashboard.freeClaimsDistributed || 0,
      totalStarsDistributed: dashboard.totalStarsDistributed || 0,
    });
    setPendingReferrers(referralGroups?.groups?.items || []);
  };

  const syncRuleState = (list) => {
    const clean = Array.isArray(list) ? list : [];
    setLobbyRules(clean);
    const editsMap = {};
    clean.forEach((rule) => {
      editsMap[rule.id] = {
        minTotalPoints: String(rule.minTotalPoints ?? 0),
        minEntryFee: String(rule.minEntryFee ?? 0),
      };
    });
    setRuleEdits(editsMap);
  };

  const loadLobbyRules = async () => {
    try {
      const list = await getMasterLobbyRules();
      syncRuleState(list);
    } catch {
      // Keep UI usable if rules fetch fails temporarily
    }
  };

  const handleSaveRule = async (id) => {
    const edit = ruleEdits[id];
    if (!edit) return;
    setRulesSaving(true);
    try {
      const updated = await updateMasterLobbyRule(id, {
        minTotalPoints: Number(edit.minTotalPoints || 0),
        minEntryFee: Number(edit.minEntryFee || 0),
      });
      syncRuleState(updated);
      setMessage('Lobby point rule updated.');
    } catch (err) {
      setMessage(err.message || 'Unable to save lobby rule');
    } finally {
      setRulesSaving(false);
    }
  };

  const handleToggleRule = async (id) => {
    setRulesSaving(true);
    try {
      const updated = await toggleMasterLobbyRule(id);
      syncRuleState(updated);
    } catch (err) {
      setMessage(err.message || 'Unable to toggle lobby rule');
    } finally {
      setRulesSaving(false);
    }
  };

  const handleDeleteRule = async (id) => {
    setRulesSaving(true);
    try {
      const updated = await deleteMasterLobbyRule(id);
      syncRuleState(updated);
      setMessage('Lobby point rule deleted.');
    } catch (err) {
      setMessage(err.message || 'Unable to delete lobby rule');
    } finally {
      setRulesSaving(false);
    }
  };

  const handleAddRule = async (event) => {
    event.preventDefault();
    if (newRule.minTotalPoints === '' || newRule.minEntryFee === '') {
      setMessage('Enter both points limit and minimum lobby entry fee.');
      return;
    }
    setRulesSaving(true);
    try {
      const updated = await createMasterLobbyRule({
        minTotalPoints: Number(newRule.minTotalPoints),
        minEntryFee: Number(newRule.minEntryFee),
        active: true,
      });
      syncRuleState(updated);
      setNewRule({ minTotalPoints: '', minEntryFee: '' });
      setMessage('New lobby point breakdown rule added.');
    } catch (err) {
      setMessage(err.message || 'Unable to add lobby rule');
    } finally {
      setRulesSaving(false);
    }
  };

  useEffect(() => {
    loadStats().catch((err) => setMessage(err.message || 'Unable to load master stats'));
    loadFreeClaims('TODAY');
    loadLobbyRules();
  }, []);

  const createController = async (event) => {
    event.preventDefault();
    try {
      await api.post('/master/controllers', staff);
      setMessage('Controller created');
      setStaff({ username: '', email: '', password: '' });
      loadStats().catch(() => { });
    } catch (err) {
      setMessage(err.message);
    }
  };

  const handleQr = (file) => {
    if (!file) return;
    if (file.size > 900000) {
      setMessage('Please upload a QR image below 900 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setQrPreview(reader.result);
    reader.readAsDataURL(file);
  };

  const saveQr = async () => {
    try {
      const res = await updatePaymentQr({ qrCodeUrl: qrPreview });
      setQrPreview(res.qrCodeUrl);
      setMessage('Payment QR updated for user deposits');
    } catch (err) {
      setMessage(err.message);
    }
  };

  const resetSeason = async () => {
    if (resetConfirm !== 'RESET') return;
    setResetting(true);
    try {
      const res = await resetSeasonData();
      setResetConfirm('');
      setMessage(`${res.message} Users reset: ${res.usersReset}. Teams reset: ${res.teamsReset}.`);
      loadStats().catch(() => { });
    } catch (err) {
      setMessage(err.message);
    } finally {
      setResetting(false);
    }
  };

  const submitManualPoints = async (event) => {
    event.preventDefault();
    if (!manualPoints.playerUid.trim() || manualPoints.points === '') {
      setMessage('Enter player Gaming UID and points.');
      return;
    }
    setPointsSaving(true);
    try {
      const res = await updateManualPoints({
        playerUid: manualPoints.playerUid.trim(),
        points: Number(manualPoints.points),
      });
      setMessage(res.message);
      setManualPoints({ playerUid: '', points: '' });
    } catch (err) {
      setMessage(err.message);
    } finally {
      setPointsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="panel bg-gradient-to-r from-primary/20 via-card to-bg">
        <p className="text-sm font-bold text-gold">Master Controller Console</p>
        <h1 className="mt-2 text-3xl font-black">Controllers, deposits, withdraws, and QR setup</h1>
      </section>
      <section className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Active Controllers" value={stats.totalControllers} accent />
        <StatCard label="Total Deposits" value={money(stats.totalDeposits)} />
        <StatCard label="Total Withdrawals" value={money(stats.totalWithdrawals)} />
        <StatCard label="Pending Deposits" value={stats.pendingDeposits} />
        <StatCard label="Pending Withdraws" value={stats.pendingWithdraws} />
        <StatCard label="Pending Referrals" value={stats.pendingReferrals} accent={stats.pendingReferrals > 0} />
        <StatCard label="LB Claims" value={stats.pendingLeaderboardClaims} accent={stats.pendingLeaderboardClaims > 0} />
        <StatCard label="Reward Distribution" value={money(stats.rewardDistribution)} />
        <StatCard label="Free Claims Total" value={money(stats.freeClaimsDistributed)} accent={Number(stats.freeClaimsDistributed || 0) > 0} />
        <StatCard label="Stars Distributed" value={`${stats.totalStarsDistributed} ★`} accent={Number(stats.totalStarsDistributed || 0) > 0} />
      </section>

      {/* FREE CLAIM REWARDS DISTRIBUTED TRACKER WITH TIME FILTERS */}
      <section className="panel space-y-4 border border-emerald-400/25 bg-gradient-to-br from-[#0F1E1A] via-card to-bg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-emerald-300">
              Free Claim Rewards Tracker
            </p>
            <h2 className="mt-1 text-xl font-black text-white">
              Total Free Bonus &amp; Daily Task Claims Collected
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              ['TODAY', 'Today'],
              ['YESTERDAY', 'Yesterday'],
              ['WEEK', '1 Week'],
              ['MONTH', '1 Month'],
              ['ALL', 'All Time'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                disabled={freeClaimsLoading}
                onClick={() => {
                  setFreeClaimRange(key);
                  loadFreeClaims(key);
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${freeClaimRange === key
                  ? 'bg-emerald-500 text-slate-950 shadow'
                  : 'border border-white/15 bg-bg/70 text-slate-300 hover:border-white/30 hover:text-white'
                  }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-200">Total Free Claims</p>
            <p className="mt-1 font-mono text-2xl font-black text-white">
              {money(freeClaimsData?.totalFreeClaimsDistributed ?? 0)}
            </p>
            <p className="mt-1 text-xs text-emerald-200/80">
              {freeClaimsData?.totalFreeClaimsCount ?? 0} total claims collected
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-bg/80 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">Daily Activity Tasks</p>
            <p className="mt-1 font-mono text-2xl font-black text-amber-300">
              {money(freeClaimsData?.dailyTasksTotal ?? 0)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Matches: {money(freeClaimsData?.dailyMatchTasksTotal ?? 0)} ({freeClaimsData?.dailyMatchTasksCount ?? 0}) · Deposits: {money(freeClaimsData?.dailyDepositTasksTotal ?? 0)} ({freeClaimsData?.dailyDepositTasksCount ?? 0})
            </p>
          </div>
          <div className="rounded-2xl border border-amber-400/25 bg-amber-500/10 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-200">Wheel Stars Given</p>
            <p className="mt-1 font-mono text-2xl font-black text-amber-300">
              {freeClaimsData?.starsDistributed ?? 0} ★
            </p>
            <p className="mt-1 text-xs text-slate-300">
              {freeClaimsData?.wheelSpinsCount ?? 0} spins · Converted {money(freeClaimsData?.starWalletTotal ?? 0)}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-bg/80 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-sky-300">Referral Free Bonuses</p>
            <p className="mt-1 font-mono text-2xl font-black text-white">
              {money(freeClaimsData?.referralBonusTotal ?? 0)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {freeClaimsData?.referralBonusCount ?? 0} welcome ₹5 / share ₹8 claims
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-bg/80 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-300">Leaderboard Claims</p>
            <p className="mt-1 font-mono text-2xl font-black text-white">
              {money(freeClaimsData?.leaderboardBonusTotal ?? 0)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {freeClaimsData?.leaderboardBonusCount ?? 0} cycle prize claims
            </p>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(freeClaimsData?.taskBreakdown || []).map((row) => (
            <div
              key={row.taskKey}
              className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-bg/75 px-3.5 py-2.5 text-xs"
            >
              <div className="min-w-0">
                <p className="truncate font-bold text-white">{row.title}</p>
                <p className="text-[11px] text-slate-400">
                  {row.claimCount} claim{row.claimCount === 1 ? '' : 's'} × {money(row.rewardAmount)}
                </p>
              </div>
              <span className="font-mono text-sm font-black text-emerald-300 shrink-0">
                {money(row.totalAmount)}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* CS & LONE WOLF POINT-BASED LOBBY ENTRY LIMITS */}
      <section className="panel space-y-4 border border-amber-400/25 bg-gradient-to-br from-[#1C1610] via-card to-bg">
        <div>
          <p className="text-xs font-black uppercase tracking-wider text-amber-300">
            Clash Squad &amp; Lone Wolf Fair-Play Limits
          </p>
          <h2 className="mt-1 text-xl font-black text-white">
            Point-Based Minimum Lobby Entry Fee
          </h2>
          <p className="mt-1 text-xs leading-5 text-slate-300">
            Players whose <strong>Total Winning Points</strong> are above a limit can only join Clash Squad or Lone Wolf lobbies at or above the set minimum entry fee (giving newer players fair chances in smaller lobbies).
          </p>
        </div>

        <div className="space-y-2.5">
          {lobbyRules.map((rule) => {
            const edit = ruleEdits[rule.id] || { minTotalPoints: rule.minTotalPoints, minEntryFee: rule.minEntryFee };
            return (
              <div
                key={rule.id}
                className={`grid gap-2.5 rounded-2xl border p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end ${rule.active ? 'border-amber-400/35 bg-bg/85' : 'border-white/10 bg-bg/50 opacity-75'}`}
              >
                <label className="block text-xs text-slate-300">
                  Above Total Points (PTS)
                  <input
                    className="input mt-1"
                    type="number"
                    min="0"
                    step="1"
                    value={edit.minTotalPoints}
                    onChange={(e) => setRuleEdits((curr) => ({
                      ...curr,
                      [rule.id]: { ...edit, minTotalPoints: e.target.value },
                    }))}
                  />
                </label>
                <label className="block text-xs text-slate-300">
                  Min Lobby Entry Fee (₹)
                  <input
                    className="input mt-1"
                    type="number"
                    min="0"
                    step="1"
                    value={edit.minEntryFee}
                    onChange={(e) => setRuleEdits((curr) => ({
                      ...curr,
                      [rule.id]: { ...edit, minEntryFee: e.target.value },
                    }))}
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={rulesSaving}
                    onClick={() => handleSaveRule(rule.id)}
                    className="btn-primary px-3.5 py-2 text-xs"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    disabled={rulesSaving}
                    onClick={() => handleToggleRule(rule.id)}
                    className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${rule.active
                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-white/15 bg-white/5 text-slate-400'
                      }`}
                  >
                    {rule.active ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    disabled={rulesSaving}
                    onClick={() => handleDeleteRule(rule.id)}
                    className="rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-200 hover:bg-red-500/20"
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
          {!lobbyRules.length && (
            <p className="rounded-xl border border-white/10 bg-bg/70 p-3 text-xs text-slate-400">
              No lobby point restrictions configured right now. Add a rule below to enable limits.
            </p>
          )}
        </div>

        <form className="grid gap-2.5 border-t border-white/10 pt-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={handleAddRule}>
          <label className="block text-xs text-slate-300">
            New Point Limit (Above PTS)
            <input
              className="input mt-1"
              type="number"
              min="0"
              step="1"
              placeholder="e.g. 500"
              value={newRule.minTotalPoints}
              onChange={(e) => setNewRule((curr) => ({ ...curr, minTotalPoints: e.target.value }))}
              required
            />
          </label>
          <label className="block text-xs text-slate-300">
            Minimum Lobby Fee (₹)
            <input
              className="input mt-1"
              type="number"
              min="0"
              step="1"
              placeholder="e.g. 50"
              value={newRule.minEntryFee}
              onChange={(e) => setNewRule((curr) => ({ ...curr, minEntryFee: e.target.value }))}
              required
            />
          </label>
          <button type="submit" disabled={rulesSaving} className="btn-primary px-4 py-2.5 text-xs">
            + Add Tier
          </button>
        </form>
      </section>
      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link className="panel block hover:border-primary" to="/master/deposits">
          <p className="text-sm font-bold text-gold">Pending Deposits Request</p>
          <h2 className="mt-2 text-2xl font-black">Verify player UTR requests</h2>
        </Link>
        <Link className="panel block hover:border-primary" to="/master/withdraws">
          <p className="text-sm font-bold text-gold">Pending Withdraw Request</p>
          <h2 className="mt-2 text-2xl font-black">Confirm forwarded payouts</h2>
        </Link>
        <Link className="panel block hover:border-primary" to="/master/collabs">
          <p className="text-sm font-bold text-gold">Collab & Influencer Module</p>
          <h2 className="mt-2 text-2xl font-black">Manage promo referrals & logins</h2>
        </Link>
        <Link className="panel block border-gold/30 hover:border-gold" to="/master/referrals">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-gold">Player Referral Sheet</p>
            {stats.pendingReferrals > 0 && (
              <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-black text-amber-300">
                {stats.pendingReferrals} Pending
              </span>
            )}
          </div>
          <h2 className="mt-2 text-2xl font-black">Verify &amp; approve ₹8 referrals</h2>
        </Link>
        <Link className="panel block hover:border-amber-400/60" to="/master/leaderboard-claims">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-gold">Leaderboard Claims</p>
            {stats.pendingLeaderboardClaims > 0 && (
              <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-black text-amber-300">
                {stats.pendingLeaderboardClaims} Pending
              </span>
            )}
          </div>
          <h2 className="mt-2 text-2xl font-black">Approve ₹500 / ₹350 cycle prizes</h2>
        </Link>
        <Link className="panel block hover:border-rose-400/60" to="/master/players">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-gold">Manage Players &amp; DB</p>
            {stats.inactivePlayers7d > 0 && (
              <span className="rounded-full bg-rose-500/20 px-2.5 py-0.5 text-xs font-black text-rose-200">
                {stats.inactivePlayers7d} Inactive
              </span>
            )}
          </div>
          <h2 className="mt-2 text-2xl font-black">Delete inactive players to free space</h2>
        </Link>
      </section>

      {pendingReferrers.length > 0 && (
        <section className="panel space-y-3 border border-amber-400/35 bg-gradient-to-r from-amber-500/10 via-card to-bg">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-amber-300">
                Referral Confirmations Needed ({stats.pendingReferrals})
              </p>
              <h2 className="mt-1 text-lg font-black text-white">
                Referrer Players Waiting for Approval
              </h2>
            </div>
            <Link className="btn-primary px-4 py-2 text-xs font-black" to="/master/referrals">
              Open Full Referral Review
            </Link>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {pendingReferrers.map((ref) => (
              <Link
                key={ref.referrerId}
                to={`/master/referrals?referrerId=${ref.referrerId}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-bg/75 px-3.5 py-2.5 transition hover:border-gold/50"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold text-white">{ref.referrerUsername}</p>
                  <p className="truncate font-mono text-xs text-slate-300">
                    {ref.referrerUid} · FF: {ref.referrerGameUid || '-'}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-gold/20 px-2.5 py-1 text-xs font-black text-gold">
                  {ref.pendingApprovalCount} View
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
      <form className="panel grid gap-3 md:grid-cols-3" onSubmit={createController}>
        <h2 className="md:col-span-3 text-xl font-black">Create Controller</h2>
        <input className="input" placeholder="Username" value={staff.username} onChange={(e) => setStaff({ ...staff, username: e.target.value })} required />
        <input className="input" type="email" placeholder="Email" value={staff.email} onChange={(e) => setStaff({ ...staff, email: e.target.value })} required />
        <input className="input" type="password" placeholder="Password" value={staff.password} onChange={(e) => setStaff({ ...staff, password: e.target.value })} required />
        <button className="btn-primary md:col-span-3">Create</button>
      </form>
      <div className="panel space-y-3">
        <h2 className="text-xl font-black">Payment QR</h2>
        <input className="input" type="file" accept="image/*" onChange={(e) => handleQr(e.target.files?.[0])} />
        {qrPreview && <img className="h-48 w-48 rounded-xl border border-white/10 object-cover" src={qrPreview} alt="Payment QR" />}
        <button className="btn-primary" type="button" disabled={!qrPreview} onClick={saveQr}>Upload QR</button>
      </div>
      <form className="panel grid gap-3 md:grid-cols-[1fr_1fr_auto]" onSubmit={submitManualPoints}>
        <div className="md:col-span-3">
          <p className="text-sm font-bold text-gold">Manual Tournament Points</p>
          <h2 className="mt-1 text-xl font-black">Update qualified player points</h2>
          <p className="mt-2 text-sm text-secondary">Enter player Gaming UID and points. Leaderboard updates instantly in descending order.</p>
        </div>
        <input
          className="input"
          placeholder="Player Gaming UID"
          value={manualPoints.playerUid}
          onChange={(e) => setManualPoints({ ...manualPoints, playerUid: e.target.value })}
        />
        <input
          className="input"
          type="number"
          min="0"
          step="1"
          placeholder="Points"
          value={manualPoints.points}
          onChange={(e) => setManualPoints({ ...manualPoints, points: e.target.value })}
        />
        <button className="btn-primary" type="submit" disabled={pointsSaving}>
          {pointsSaving ? 'Updating...' : 'Update Points'}
        </button>
      </form>

      {/* LEADERBOARD POINTS ONLY RESET */}
      <div className="panel space-y-3 border-white/10 bg-card/60">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Leaderboard Season Reset</p>
          <h2 className="mt-1 text-lg font-black text-white">Reset Winning Points Only</h2>
          <p className="mt-1 text-xs leading-5 text-secondary">
            Clears only player winning points and team leaderboard points. Wallet balances, matches, deposits, and withdraw requests stay untouched.
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-[1fr_auto]">
          <input
            className="input"
            placeholder="Type RESET to enable"
            value={resetConfirm}
            onChange={(e) => setResetConfirm(e.target.value)}
          />
          <button
            className="btn-ghost border-white/20 text-slate-200 hover:border-amber-400 hover:bg-amber-500/10"
            type="button"
            disabled={resetConfirm !== 'RESET' || resetting}
            onClick={resetSeason}
          >
            {resetting ? 'Resetting...' : 'RESET LEADERBOARD ONLY'}
          </button>
        </div>
      </div>
      <Alert>{message}</Alert>
    </div>
  );
}
