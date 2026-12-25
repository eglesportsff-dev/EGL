import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Eye, Image as ImageIcon, Lock, ShieldCheck, Users, XCircle } from 'lucide-react';
import Alert from '../components/Alert';
import StatCard from '../components/StatCard';
import {
  approveAllMasterReferralsForReferrer,
  approveMasterReferral,
  getMasterPlayerReferrals,
  getMasterReferralPlayerProfile,
  getMasterReferralPlayerScreenshot,
  getMasterReferrerDetail,
  getMasterReferrerGroups,
  rejectMasterReferral,
} from '../services/tournamentService';
import { money, when } from '../utils/format';

const GROUP_FILTERS = [
  { key: 'ALL', label: 'All Referrers' },
  { key: 'PENDING_APPROVAL', label: 'Pending Approval' },
  { key: 'WAITING', label: 'Waiting Login' },
  { key: 'READY', label: 'Unlocked (₹8)' },
  { key: 'COLLECTED', label: 'Collected' },
];

const SHEET_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING_APPROVAL', label: 'Pending Approval' },
  { key: 'WAITING', label: 'Waiting Login' },
  { key: 'READY', label: 'Unlocked (₹8)' },
  { key: 'COLLECTED', label: 'Collected' },
  { key: 'REJECTED', label: 'Rejected' },
];

function ReferralStatusPill({ row }) {
  if (row.referrerCollected) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
        Collected ₹8
      </span>
    );
  }
  if (row.masterRejected) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-bold text-rose-300">
        Rejected
      </span>
    );
  }
  if (row.masterApproved && row.referrerCollectAvailable) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-gold/20 px-2.5 py-0.5 text-xs font-bold text-gold">
        Approved · Ready (₹8)
      </span>
    );
  }
  if (row.referredLoggedInAt) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-300">
        <Lock className="h-3 w-3" />
        Pending Approval
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-bold text-slate-300">
      Waiting Login
    </span>
  );
}

export default function MasterReferrals() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState('GROUPS'); // 'GROUPS' | 'SHEET'

  // Grouped Referrers List state
  const [groupOverview, setGroupOverview] = useState(null);
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [groupSearch, setGroupSearch] = useState('');
  const [groupPage, setGroupPage] = useState(0);

  // Full Flat Sheet state
  const [sheetOverview, setSheetOverview] = useState(null);
  const [sheetStatus, setSheetStatus] = useState('PENDING_APPROVAL');
  const [sheetSearch, setSheetSearch] = useState('');
  const [sheetPage, setSheetPage] = useState(0);

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Selected Referrer Sheet modal
  const [referrerDetail, setReferrerDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // On-demand Zero-Egress Gaming Profile Inspector (loads ONLY when Master clicks Load Profile)
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [manualScreenshotUrl, setManualScreenshotUrl] = useState('');
  const [loadingScreenshot, setLoadingScreenshot] = useState(false);
  const [screenshotRequested, setScreenshotRequested] = useState(false);

  const loadGroups = async (f = groupFilter, q = groupSearch, p = groupPage) => {
    setLoading(true);
    setError('');
    try {
      const res = await getMasterReferrerGroups({ filter: f, q, page: p, size: 20 });
      setGroupOverview(res);
    } catch (err) {
      setError(err.message || 'Unable to load referrers list');
    } finally {
      setLoading(false);
    }
  };

  const loadSheet = async (s = sheetStatus, q = sheetSearch, p = sheetPage) => {
    setLoading(true);
    setError('');
    try {
      const res = await getMasterPlayerReferrals({ status: s, q, page: p, size: 20 });
      setSheetOverview(res);
    } catch (err) {
      setError(err.message || 'Unable to load referral data sheet');
    } finally {
      setLoading(false);
    }
  };

  const refreshActiveList = async () => {
    if (viewMode === 'GROUPS') {
      await loadGroups(groupFilter, groupSearch, groupPage);
    } else {
      await loadSheet(sheetStatus, sheetSearch, sheetPage);
    }
  };

  useEffect(() => {
    if (viewMode === 'GROUPS') {
      loadGroups(groupFilter, groupSearch, groupPage);
    } else {
      loadSheet(sheetStatus, sheetSearch, sheetPage);
    }
  }, [viewMode, groupFilter, groupSearch, groupPage, sheetStatus, sheetSearch, sheetPage]);

  const clearProfilePreview = () => {
    setSelectedProfile(null);
    setManualScreenshotUrl('');
    setScreenshotRequested(false);
    setProfileError('');
    setLoadingProfile(false);
    setLoadingScreenshot(false);
  };

  const openReferrerSheet = async (referrerId) => {
    if (!referrerId) return;
    setLoadingDetail(true);
    setError('');
    clearProfilePreview();
    try {
      const res = await getMasterReferrerDetail(referrerId);
      setReferrerDetail(res);
    } catch (err) {
      setError(err.message || 'Unable to open referrer verification sheet');
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    const paramId = searchParams.get('referrerId');
    if (paramId && Number(paramId) > 0) {
      openReferrerSheet(Number(paramId));
      setSearchParams({}, { replace: true });
    }
  }, [searchParams]);

  const closeReferrerSheet = () => {
    setReferrerDetail(null);
    clearProfilePreview();
  };

  const loadGamingProfile = async (userId, alsoLoadScreenshot = false) => {
    if (!userId) return;
    setSelectedProfile(null);
    setManualScreenshotUrl('');
    setScreenshotRequested(false);
    setProfileError('');
    setLoadingProfile(true);
    try {
      const profile = await getMasterReferralPlayerProfile(userId);
      setSelectedProfile(profile);
      if (alsoLoadScreenshot && profile?.hasScreenshot) {
        setLoadingScreenshot(true);
        setScreenshotRequested(true);
        try {
          const url = await getMasterReferralPlayerScreenshot(profile.id);
          setManualScreenshotUrl(url || '');
        } catch (imgErr) {
          setProfileError(imgErr.message || 'Unable to load gaming screenshot');
        } finally {
          setLoadingScreenshot(false);
        }
      }
    } catch (err) {
      setProfileError(err.message || 'Unable to load player details');
    } finally {
      setLoadingProfile(false);
    }
  };

  const loadScreenshotOnDemand = async () => {
    if (!selectedProfile?.id || loadingScreenshot) return;
    setLoadingScreenshot(true);
    setScreenshotRequested(true);
    setProfileError('');
    try {
      const url = await getMasterReferralPlayerScreenshot(selectedProfile.id);
      setManualScreenshotUrl(url || '');
    } catch (err) {
      setProfileError(err.message || 'Unable to load screenshot');
    } finally {
      setLoadingScreenshot(false);
    }
  };

  const handleApprove = async (referralId) => {
    setBusyAction(`approve-${referralId}`);
    setError('');
    setNotice('');
    try {
      const res = await approveMasterReferral(referralId);
      setNotice(res.message);
      if (referrerDetail?.referrerId) {
        const updatedDetail = await getMasterReferrerDetail(referrerDetail.referrerId);
        setReferrerDetail(updatedDetail);
      }
      await refreshActiveList();
    } catch (err) {
      setError(err.message || 'Unable to approve referral');
    } finally {
      setBusyAction('');
    }
  };

  const handleReject = async (row) => {
    if (!window.confirm(`Mark referral for ${row.referredUsername} (${row.referredUid}) as Not Approved? Referrer will stay locked for this referral.`)) {
      return;
    }
    setBusyAction(`reject-${row.id}`);
    setError('');
    setNotice('');
    try {
      const res = await rejectMasterReferral(row.id);
      setNotice(res.message);
      if (referrerDetail?.referrerId) {
        const updatedDetail = await getMasterReferrerDetail(referrerDetail.referrerId);
        setReferrerDetail(updatedDetail);
      }
      await refreshActiveList();
    } catch (err) {
      setError(err.message || 'Unable to reject referral');
    } finally {
      setBusyAction('');
    }
  };

  const handleApproveAllForReferrer = async (referrerId) => {
    if (!referrerId) return;
    setBusyAction(`approve-all-${referrerId}`);
    setError('');
    setNotice('');
    try {
      const res = await approveAllMasterReferralsForReferrer(referrerId);
      setNotice(res.message);
      const updatedDetail = await getMasterReferrerDetail(referrerId);
      setReferrerDetail(updatedDetail);
      await refreshActiveList();
    } catch (err) {
      setError(err.message || 'Unable to approve referrals');
    } finally {
      setBusyAction('');
    }
  };

  const statsSource = viewMode === 'GROUPS' ? groupOverview : sheetOverview;
  const groupRows = groupOverview?.groups?.items || [];
  const groupTotalPages = Math.max(groupOverview?.groups?.totalPages || 0, 1);

  const sheetRows = sheetOverview?.rows?.items || [];
  const sheetTotalPages = Math.max(sheetOverview?.rows?.totalPages || 0, 1);

  return (
    <div className="space-y-5">
      {/* HEADER */}
      <section className="panel bg-gradient-to-r from-primary/20 via-card to-bg">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-gold">Master - Referral Confirmation Desk</p>
            <h1 className="mt-2 text-3xl font-black">Referrer List &amp; Approval Sheet</h1>
            <p className="mt-2 max-w-3xl text-sm text-secondary">
              Referred friends receive ₹5 immediately on login, while referrer rewards (₹8) stay <b className="text-amber-300">locked</b> until you inspect the referred player sheet and click <b className="text-emerald-300">Approve</b>. Screenshots only load when clicked to save Supabase egress.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={viewMode === 'GROUPS' ? 'btn-primary px-4 py-2 text-xs font-black' : 'btn-ghost px-4 py-2 text-xs'}
              onClick={() => setViewMode('GROUPS')}
            >
              Referrers List (Easy Review)
            </button>
            <button
              type="button"
              className={viewMode === 'SHEET' ? 'btn-primary px-4 py-2 text-xs font-black' : 'btn-ghost px-4 py-2 text-xs'}
              onClick={() => setViewMode('SHEET')}
            >
              All Referrals Sheet
            </button>
          </div>
        </div>
      </section>

      {/* SUMMARY STATS */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Pending Confirmation"
          value={statsSource?.pendingApprovalCount || 0}
          accent={(statsSource?.pendingApprovalCount || 0) > 0}
        />
        <StatCard label="Total Referrers" value={groupOverview?.totalReferrers || 0} />
        <StatCard label="Total Referrals" value={statsSource?.totalReferrals || 0} />
        <StatCard
          label="Unlocked (₹8)"
          value={viewMode === 'GROUPS' ? (groupOverview?.approvedUnlockedCount || 0) : (sheetOverview?.loggedInUnlocked || 0)}
        />
        <StatCard label="₹8 Collected" value={statsSource?.referrerCollectedCount || 0} />
      </section>

      <Alert>{notice}</Alert>
      <Alert type="error">{error}</Alert>

      {/* VIEW 1: GROUPED REFERRERS LIST (DEFAULT EASY VIEW) */}
      {viewMode === 'GROUPS' ? (
        <section className="panel space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-black">
                <Users className="h-5 w-5 text-gold" />
                <span>Players Who Referred Friends ({groupOverview?.groups?.totalElements || 0})</span>
              </h2>
              <p className="text-xs text-secondary">
                Players with referrals waiting for Master approval are listed first. Click <b>View Sheet</b> to inspect everyone they referred.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {GROUP_FILTERS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  className={groupFilter === tab.key ? 'btn-primary px-3 py-1.5 text-xs' : 'btn-ghost px-3 py-1.5 text-xs'}
                  onClick={() => {
                    setGroupFilter(tab.key);
                    setGroupPage(0);
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <input
            className="input"
            type="search"
            placeholder="Search Referrer Username, User ID (FF...), or Gaming UID"
            value={groupSearch}
            onChange={(e) => {
              setGroupSearch(e.target.value);
              setGroupPage(0);
            }}
          />

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-bg/70">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Referrer Player</th>
                  <th className="px-4 py-3">Gaming UID</th>
                  <th className="px-4 py-3">Referred Count</th>
                  <th className="px-4 py-3">Waiting Approval</th>
                  <th className="px-4 py-3">Unlocked / Collected</th>
                  <th className="px-4 py-3">Latest Referral</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-secondary">
                      Loading referrers list...
                    </td>
                  </tr>
                ) : groupRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-secondary">
                      No referrers match this filter.
                    </td>
                  </tr>
                ) : (
                  groupRows.map((row) => (
                    <tr key={row.referrerId} className="hover:bg-white/5">
                      <td className="px-4 py-3">
                        <p className="font-bold text-white">{row.referrerUsername}</p>
                        <p className="font-mono text-xs text-slate-300">{row.referrerUid}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-200">{row.referrerGameUid || '-'}</td>
                      <td className="px-4 py-3 font-bold text-white">
                        {row.totalReferred} friend{row.totalReferred === 1 ? '' : 's'}
                      </td>
                      <td className="px-4 py-3">
                        {row.pendingApprovalCount > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/20 px-2.5 py-0.5 text-xs font-black text-amber-300">
                            <Lock className="h-3 w-3" />
                            {row.pendingApprovalCount} Pending (₹{row.pendingApprovalCount * 8})
                          </span>
                        ) : row.waitingLoginCount > 0 ? (
                          <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-bold text-slate-300">
                            {row.waitingLoginCount} Waiting Login
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">0 Pending</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="font-semibold text-gold">{row.approvedPendingCollectCount} Unlocked</span>
                        <span className="mx-1.5 text-slate-500">·</span>
                        <span className="font-semibold text-emerald-300">{row.collectedCount} Collected</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-secondary">{when(row.latestReferralAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          className={
                            row.pendingApprovalCount > 0
                              ? 'btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-black'
                              : 'btn-ghost inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs'
                          }
                          onClick={() => openReferrerSheet(row.referrerId)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>View Sheet ({row.totalReferred})</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-secondary">
            <button
              className="btn-ghost px-3 py-1.5"
              type="button"
              disabled={groupPage <= 0}
              onClick={() => setGroupPage((p) => Math.max(0, p - 1))}
            >
              Prev
            </button>
            <span>Page {groupPage + 1} / {groupTotalPages}</span>
            <button
              className="btn-ghost px-3 py-1.5"
              type="button"
              disabled={groupPage + 1 >= groupTotalPages}
              onClick={() => setGroupPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </section>
      ) : (
        /* VIEW 2: FLAT ALL-REFERRALS SHEET */
        <section className="panel space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-black">All Referrals Sheet ({sheetOverview?.rows?.totalElements || 0})</h2>
              <p className="text-xs text-secondary">Inspect referred players individually or click a referrer name to open their full sheet.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {SHEET_FILTERS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  className={sheetStatus === tab.key ? 'btn-primary px-3 py-1.5 text-xs' : 'btn-ghost px-3 py-1.5 text-xs'}
                  onClick={() => {
                    setSheetStatus(tab.key);
                    setSheetPage(0);
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <input
            className="input"
            type="search"
            placeholder="Search by Referrer or Referred Username, App UID, or Gaming UID"
            value={sheetSearch}
            onChange={(e) => {
              setSheetSearch(e.target.value);
              setSheetPage(0);
            }}
          />

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-bg/70">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Referred By</th>
                  <th className="px-4 py-3">Referred Player</th>
                  <th className="px-4 py-3">Gaming UID</th>
                  <th className="px-4 py-3">₹5 Bonus</th>
                  <th className="px-4 py-3">₹8 Status</th>
                  <th className="px-4 py-3">Profile &amp; Confirm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-secondary">
                      Loading referral sheet...
                    </td>
                  </tr>
                ) : sheetRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-secondary">
                      No referrals match this filter.
                    </td>
                  </tr>
                ) : (
                  sheetRows.map((row) => {
                    const canApprove = Boolean(row.referredLoggedInAt) && !row.masterApproved && !row.masterRejected && !row.referrerCollected;
                    const canReject = !row.masterRejected && !row.referrerCollected;
                    return (
                      <tr key={row.id} className="hover:bg-white/5">
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            className="text-left hover:underline"
                            onClick={() => openReferrerSheet(row.referrerId)}
                          >
                            <p className="font-bold text-white">{row.referrerUsername}</p>
                            <p className="font-mono text-xs text-slate-300">{row.referrerUid}</p>
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-bold text-white">{row.referredUsername}</p>
                          <p className="font-mono text-xs text-emerald-300">{row.referredUid}</p>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-200">{row.referredGameUid || '-'}</td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${row.refereeClaimed ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/10 text-slate-300'}`}>
                            {row.refereeClaimed ? 'Claimed ₹5' : 'Available'}
                          </span>
                        </td>
                        <td className="px-4 py-3"><ReferralStatusPill row={row} /></td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              className="btn-ghost px-2.5 py-1 text-xs"
                              onClick={() => loadGamingProfile(row.referredId, true)}
                            >
                              Load Profile
                            </button>
                            {canApprove && (
                              <button
                                type="button"
                                className="rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-black text-bg hover:bg-emerald-400 disabled:opacity-60"
                                disabled={busyAction === `approve-${row.id}`}
                                onClick={() => handleApprove(row.id)}
                              >
                                {busyAction === `approve-${row.id}` ? '...' : 'Approve'}
                              </button>
                            )}
                            {canReject && (
                              <button
                                type="button"
                                className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-xs font-bold text-rose-200 hover:bg-rose-500/25 disabled:opacity-60"
                                disabled={busyAction === `reject-${row.id}`}
                                onClick={() => handleReject(row)}
                              >
                                Reject
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-secondary">
            <button
              className="btn-ghost px-3 py-1.5"
              type="button"
              disabled={sheetPage <= 0}
              onClick={() => setSheetPage((p) => Math.max(0, p - 1))}
            >
              Prev
            </button>
            <span>Page {sheetPage + 1} / {sheetTotalPages}</span>
            <button
              className="btn-ghost px-3 py-1.5"
              type="button"
              disabled={sheetPage + 1 >= sheetTotalPages}
              onClick={() => setSheetPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </section>
      )}

      {/* PER-REFERRER VERIFICATION SHEET MODAL */}
      {(loadingDetail || referrerDetail) && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 px-3 py-5">
          <div className="w-full max-w-5xl rounded-3xl border border-white/10 bg-card p-5 text-white shadow-2xl space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gold">Referrer Verification Sheet</p>
                <h2 className="mt-1 text-2xl font-black">
                  {loadingDetail ? 'Loading sheet...' : `${referrerDetail?.referrerUsername} (${referrerDetail?.referrerUid})`}
                </h2>
                {referrerDetail && (
                  <p className="mt-1 text-xs text-secondary">
                    Gaming UID: <span className="font-mono text-white">{referrerDetail.referrerGameUid || '-'}</span>
                    {' · '}Total Referred: <b className="text-white">{referrerDetail.totalReferred}</b>
                    {' · '}Pending Approval: <b className="text-amber-300">{referrerDetail.pendingApprovalCount}</b>
                    {' · '}Unlocked: <b className="text-gold">{referrerDetail.approvedPendingCollectCount}</b>
                    {' · '}Collected: <b className="text-emerald-300">{referrerDetail.collectedCount}</b>
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {referrerDetail?.pendingApprovalCount > 0 && (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-bg shadow-lg hover:bg-emerald-400 disabled:opacity-60"
                    disabled={busyAction === `approve-all-${referrerDetail.referrerId}`}
                    onClick={() => handleApproveAllForReferrer(referrerDetail.referrerId)}
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>
                      {busyAction === `approve-all-${referrerDetail.referrerId}`
                        ? 'Approving...'
                        : `Approve All Pending (${referrerDetail.pendingApprovalCount})`}
                    </span>
                  </button>
                )}
                <button className="btn-ghost px-3 py-2 text-xs" type="button" onClick={closeReferrerSheet}>
                  Close
                </button>
              </div>
            </div>

            {referrerDetail && (
              <>
                <div className="overflow-x-auto rounded-2xl border border-white/10 bg-bg/75">
                  <table className="w-full min-w-[780px] text-left text-sm">
                    <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-4 py-3">#</th>
                        <th className="px-4 py-3">Referred Player</th>
                        <th className="px-4 py-3">Gaming UID</th>
                        <th className="px-4 py-3">Login / ₹5</th>
                        <th className="px-4 py-3">Approval Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {referrerDetail.referrals.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-6 text-center text-secondary">
                            No referred players recorded.
                          </td>
                        </tr>
                      ) : (
                        referrerDetail.referrals.map((row, index) => {
                          const canApprove = Boolean(row.referredLoggedInAt) && !row.masterApproved && !row.masterRejected && !row.referrerCollected;
                          const canReject = !row.masterRejected && !row.referrerCollected;
                          const isViewing = selectedProfile?.id === row.referredId;
                          return (
                            <tr key={row.id} className={isViewing ? 'bg-primary/10' : 'hover:bg-white/5'}>
                              <td className="px-4 py-3 font-mono text-xs text-slate-400">{index + 1}</td>
                              <td className="px-4 py-3">
                                <p className="font-bold text-white">{row.referredUsername}</p>
                                <p className="font-mono text-xs text-emerald-300">{row.referredUid}</p>
                              </td>
                              <td className="px-4 py-3 font-mono text-xs text-white">{row.referredGameUid || '-'}</td>
                              <td className="px-4 py-3 text-xs">
                                <p className={row.referredLoggedInAt ? 'font-bold text-emerald-300' : 'text-slate-400'}>
                                  {row.referredLoggedInAt ? 'Logged In' : 'Not Logged In'}
                                </p>
                                <p className="text-[11px] text-secondary">
                                  ₹5: {row.refereeClaimed ? 'Claimed' : 'Available'}
                                </p>
                              </td>
                              <td className="px-4 py-3"><ReferralStatusPill row={row} /></td>
                              <td className="px-4 py-3">
                                <div className="flex flex-wrap items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    className="btn-ghost inline-flex items-center gap-1 px-2.5 py-1.5 text-xs"
                                    onClick={() => loadGamingProfile(row.referredId, true)}
                                  >
                                    <ImageIcon className="h-3.5 w-3.5 text-gold" />
                                    <span>{isViewing ? 'Profile Loaded' : 'Load Profile'}</span>
                                  </button>
                                  {canApprove && (
                                    <button
                                      type="button"
                                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-black text-bg hover:bg-emerald-400 disabled:opacity-60"
                                      disabled={busyAction === `approve-${row.id}`}
                                      onClick={() => handleApprove(row.id)}
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      <span>{busyAction === `approve-${row.id}` ? 'Approving...' : 'Approve'}</span>
                                    </button>
                                  )}
                                  {canReject && (
                                    <button
                                      type="button"
                                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25 disabled:opacity-60"
                                      disabled={busyAction === `reject-${row.id}`}
                                      onClick={() => handleReject(row)}
                                    >
                                      <XCircle className="h-3.5 w-3.5" />
                                      <span>Reject</span>
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* INLINE ON-DEMAND GAMING PROFILE PREVIEW */}
                {(loadingProfile || selectedProfile || profileError) && (
                  <div className="rounded-2xl border border-gold/30 bg-bg/80 p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-gold">On-Demand Gaming Profile</p>
                        <h3 className="text-lg font-black text-white">
                          {loadingProfile ? 'Loading player profile...' : `${selectedProfile?.username || ''} (${selectedProfile?.uid || ''})`}
                        </h3>
                      </div>
                      <button className="btn-ghost px-3 py-1 text-xs" type="button" onClick={clearProfilePreview}>
                        Hide Profile
                      </button>
                    </div>

                    {profileError && <Alert type="error">{profileError}</Alert>}

                    {selectedProfile && (
                      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
                        <div className="grid gap-2 sm:grid-cols-2 text-xs">
                          {[
                            ['Username', selectedProfile.username],
                            ['App UID', selectedProfile.uid],
                            ['Gaming UID', selectedProfile.gameUid],
                            ['Email', selectedProfile.email],
                            ['UPI ID', selectedProfile.upiId],
                            ['Wallet Balance', money(selectedProfile.walletBalance)],
                            ['Login Status', selectedProfile.loggedInOnce ? 'Logged In' : 'Not Logged In Yet'],
                            ['Registered At', when(selectedProfile.createdAt)],
                          ].map(([label, val]) => (
                            <div key={label} className="rounded-xl border border-white/10 bg-card/80 p-2.5">
                              <p className="text-[10px] uppercase tracking-wide text-secondary">{label}</p>
                              <p className="mt-0.5 break-words font-semibold text-white">{val || '-'}</p>
                            </div>
                          ))}
                        </div>

                        <div className="rounded-xl border border-white/10 bg-card/80 p-3 flex flex-col justify-between gap-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-white">Gaming Profile Screenshot</p>
                            {selectedProfile.hasScreenshot && !manualScreenshotUrl && (
                              <button
                                type="button"
                                className="btn-primary px-2.5 py-1 text-[11px]"
                                disabled={loadingScreenshot}
                                onClick={loadScreenshotOnDemand}
                              >
                                {loadingScreenshot ? 'Loading...' : 'Load Image'}
                              </button>
                            )}
                          </div>
                          {loadingScreenshot && (
                            <p className="py-8 text-center text-xs text-secondary">Loading gaming screenshot...</p>
                          )}
                          {manualScreenshotUrl && (
                            <img
                              src={manualScreenshotUrl}
                              alt={selectedProfile.username}
                              className="max-h-64 w-full rounded-xl border border-white/10 bg-black/50 object-contain"
                            />
                          )}
                          {!selectedProfile.hasScreenshot && (
                            <p className="py-6 text-center text-xs text-slate-400">No gaming screenshot stored for this player.</p>
                          )}
                          {screenshotRequested && !loadingScreenshot && !manualScreenshotUrl && selectedProfile.hasScreenshot && (
                            <p className="text-xs text-slate-400">Screenshot not available.</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* STANDALONE PROFILE MODAL WHEN LOADED FROM FLAT ALL-REFERRALS SHEET */}
      {!referrerDetail && !loadingDetail && (loadingProfile || selectedProfile || profileError) && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/75 px-3 py-5">
          <div className="w-full max-w-xl rounded-3xl border border-white/10 bg-card p-5 text-white shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gold">Player Gaming Profile</p>
                <h2 className="mt-1 text-2xl font-black">
                  {loadingProfile ? 'Loading...' : selectedProfile?.username || 'Player Details'}
                </h2>
              </div>
              <button className="btn-ghost px-3 py-1.5 text-xs" type="button" onClick={clearProfilePreview}>
                Close
              </button>
            </div>

            {profileError && <Alert type="error">{profileError}</Alert>}

            {selectedProfile && (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 text-sm">
                  {[
                    ['Username', selectedProfile.username],
                    ['App UID', selectedProfile.uid],
                    ['Gaming UID', selectedProfile.gameUid],
                    ['Email', selectedProfile.email],
                    ['UPI ID', selectedProfile.upiId],
                    ['Wallet Balance', money(selectedProfile.walletBalance)],
                    ['Login Status', selectedProfile.loggedInOnce ? 'Logged In' : 'Not Logged In Yet'],
                    ['Referred By', selectedProfile.referredByUsername ? `${selectedProfile.referredByUsername} (${selectedProfile.referredByUid})` : 'Direct'],
                  ].map(([label, val]) => (
                    <div key={label} className="rounded-xl border border-white/10 bg-bg/70 p-3">
                      <p className="text-xs uppercase tracking-wide text-secondary">{label}</p>
                      <p className="mt-1 break-words font-semibold text-white">{val || '-'}</p>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl border border-white/10 bg-bg/70 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-white">Game Profile Screenshot</p>
                    {selectedProfile.hasScreenshot ? (
                      <button
                        type="button"
                        className="btn-primary px-3 py-1.5 text-xs"
                        disabled={loadingScreenshot || Boolean(manualScreenshotUrl)}
                        onClick={loadScreenshotOnDemand}
                      >
                        {loadingScreenshot ? 'Loading...' : manualScreenshotUrl ? 'Loaded' : 'Load Screenshot'}
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">No screenshot stored</span>
                    )}
                  </div>
                  {manualScreenshotUrl && (
                    <img
                      src={manualScreenshotUrl}
                      alt={selectedProfile.username}
                      className="max-h-72 w-full rounded-xl border border-white/10 bg-black/40 object-contain"
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
