import { useEffect, useState } from 'react';
import Alert from '../components/Alert';
import StatCard from '../components/StatCard';
import {
  createCollabInfluencer,
  deleteCollabInfluencer,
  getCollabInfluencers,
  getMasterCollabReferrals,
  toggleCollabInfluencer,
} from '../services/tournamentService';
import { when } from '../utils/format';

const RANGE_OPTIONS = [
  { key: '1d', label: '1 Day' },
  { key: '7d', label: '7 Days' },
  { key: '30d', label: '1 Month' },
  { key: 'all', label: 'All Time' },
];

export default function MasterCollabs() {
  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    referralCode: 'BOLBAM',
  });
  const [influencers, setInfluencers] = useState([]);
  const [report, setReport] = useState(null);
  const [selectedCode, setSelectedCode] = useState('ALL');
  const [range, setRange] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [saving, setSaving] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.nexusesport.live';

  const loadInfluencers = async () => {
    const data = await getCollabInfluencers();
    setInfluencers(Array.isArray(data) ? data : []);
  };

  const loadReport = async (nextCode = selectedCode, nextRange = range, nextSearch = search, nextPage = page) => {
    setLoadingReport(true);
    try {
      const data = await getMasterCollabReferrals({
        code: nextCode === 'ALL' ? '' : nextCode,
        range: nextRange,
        q: nextSearch,
        page: nextPage,
        size: 20,
      });
      setReport(data);
    } catch (err) {
      setError(err.message || 'Unable to load referral records');
    } finally {
      setLoadingReport(false);
    }
  };

  useEffect(() => {
    loadInfluencers().catch((err) => setError(err.message || 'Unable to load collabs'));
  }, []);

  useEffect(() => {
    loadReport(selectedCode, range, search, page);
  }, [selectedCode, range, search, page]);

  const handleCreate = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const created = await createCollabInfluencer({
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
        referralCode: form.referralCode.trim().toUpperCase(),
      });
      setMessage(
        `Collab login created for ${created.username} (${created.referralCode}). Partner login URL: ${origin}/collab (Email & password only, no OTP).`
      );
      setForm({ username: '', email: '', password: '', referralCode: '' });
      setSelectedCode(created.referralCode);
      setPage(0);
      await loadInfluencers();
      await loadReport(created.referralCode, range, search, 0);
    } catch (err) {
      setError(err.message || 'Unable to create collab influencer');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (collab) => {
    setError('');
    setMessage('');
    try {
      const res = await toggleCollabInfluencer(collab.id);
      setMessage(res.message);
      await loadInfluencers();
    } catch (err) {
      setError(err.message || 'Unable to update status');
    }
  };

  const handleDelete = async (collab) => {
    if (!window.confirm(`Remove collab login for ${collab.username} (${collab.referralCode})?`)) return;
    setError('');
    setMessage('');
    try {
      const res = await deleteCollabInfluencer(collab.id);
      setMessage(res.message);
      if (selectedCode === collab.referralCode) {
        setSelectedCode('ALL');
      }
      await loadInfluencers();
    } catch (err) {
      setError(err.message || 'Unable to remove collab login');
    }
  };

  const copyText = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(`${label} copied to clipboard.`);
      setError('');
    } catch {
      setMessage(text);
    }
  };

  const rows = report?.users?.items || [];
  const totalPages = Math.max(report?.users?.totalPages || 0, 1);

  return (
    <div className="space-y-5">
      <section className="panel bg-gradient-to-r from-primary/20 via-card to-bg">
        <p className="text-sm font-bold text-gold">Master - Collab &amp; Referral Module</p>
        <h1 className="mt-2 text-3xl font-black">Influencer Logins &amp; Referral Database</h1>
        <p className="mt-2 text-sm text-secondary">
          Create separate influencer credentials (Email + Password, no OTP required), share referral codes like <b className="text-white">BOLBAM</b>, and track referred players separately.
        </p>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <StatCard label="Total Referred" value={report?.totalUsers || 0} accent />
        <StatCard label="Logged-In Users" value={report?.loggedInUsers || 0} />
        <StatCard label="Last 1 Day" value={report?.last1DayUsers || 0} />
        <StatCard label="Last 7 Days" value={report?.last7DaysUsers || 0} />
        <StatCard label="Last 1 Month" value={report?.last30DaysUsers || 0} />
        <StatCard label="Filtered Count" value={report?.filteredCount || 0} />
      </section>

      <form className="panel grid gap-3 md:grid-cols-4" onSubmit={handleCreate}>
        <div className="md:col-span-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-black">Create Influencer / Collab Login</h2>
            <p className="text-xs text-secondary">
              Influencer signs in directly at <code className="text-gold">{origin}/collab</code> using this email and password (no OTP).
            </p>
          </div>
          <button
            type="button"
            className="btn-ghost text-xs"
            onClick={() => copyText(`${origin}/collab`, 'Partner login URL')}
          >
            Copy Login Link
          </button>
        </div>

        <input
          className="input"
          placeholder="Influencer Name"
          value={form.username}
          onChange={(e) => setForm({ ...form, username: e.target.value })}
          minLength={2}
          maxLength={40}
          required
        />
        <input
          className="input"
          type="email"
          placeholder="Influencer Email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          required
        />
        <input
          className="input"
          type="password"
          placeholder="Password (min 6 chars)"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          minLength={6}
          maxLength={80}
          required
        />
        <input
          className="input uppercase"
          placeholder="Referral Code (e.g. BOLBAM)"
          value={form.referralCode}
          onChange={(e) => setForm({ ...form, referralCode: e.target.value.toUpperCase() })}
          minLength={2}
          maxLength={40}
          required
        />
        <button className="btn-primary md:col-span-4" disabled={saving}>
          {saving ? 'Creating Collab Account...' : 'Create Influencer Login & Referral Code'}
        </button>
      </form>

      <Alert>{message}</Alert>
      <Alert type="error">{error}</Alert>

      {/* ACTIVE COLLAB ACCOUNTS */}
      <section className="panel space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-black">Collab Partners &amp; Codes ({influencers.length})</h2>
        </div>

        {influencers.length === 0 ? (
          <p className="text-sm text-secondary">No collab accounts created yet. Create one above with referral code BOLBAM.</p>
        ) : (
          <div className="space-y-3">
            {influencers.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-bg/70 p-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-lg font-black text-white">{item.username}</span>
                    <span className="rounded-full border border-gold/40 bg-gold/15 px-2.5 py-0.5 font-mono text-xs font-black text-gold">
                      {item.referralCode}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                        item.active ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'
                      }`}
                    >
                      {item.active ? 'Active' : 'Paused'}
                    </span>
                  </div>
                  <p className="text-xs text-secondary break-all">
                    Login Email: <b className="text-slate-200">{item.email}</b>
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-secondary">
                    <span>Registered: <b className="text-white">{item.totalUsers}</b></span>
                    <span>Logged In: <b className="text-emerald-300">{item.loggedInUsers}</b></span>
                    <span>1D: <b className="text-white">{item.last1DayUsers}</b></span>
                    <span>7D: <b className="text-white">{item.last7DaysUsers}</b></span>
                    <span>1M: <b className="text-white">{item.last30DaysUsers}</b></span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn-ghost px-3 py-1.5 text-xs"
                    onClick={() => copyText(`${origin}/register?ref=${item.referralCode}`, `${item.referralCode} register link`)}
                  >
                    Copy Invite Link
                  </button>
                  <button
                    type="button"
                    className="btn-primary px-3 py-1.5 text-xs"
                    onClick={() => {
                      setSelectedCode(item.referralCode);
                      setPage(0);
                    }}
                  >
                    View Users
                  </button>
                  <button
                    type="button"
                    className="btn-ghost px-3 py-1.5 text-xs"
                    onClick={() => handleToggle(item)}
                  >
                    {item.active ? 'Pause' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost border-red-500/40 px-3 py-1.5 text-xs text-red-200 hover:bg-red-500/10"
                    onClick={() => handleDelete(item)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* FILTERABLE REFERRED PLAYER DATABASE */}
      <section className="panel space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black">Referred Registrations List</h2>
            <p className="text-xs text-secondary">
              Shows players registered using referral codes: Name, User ID, and Free Fire UID.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={range === opt.key ? 'btn-primary px-3 py-1.5 text-xs' : 'btn-ghost px-3 py-1.5 text-xs'}
                onClick={() => {
                  setRange(opt.key);
                  setPage(0);
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-[220px_1fr]">
          <select
            className="input"
            value={selectedCode}
            onChange={(e) => {
              setSelectedCode(e.target.value);
              setPage(0);
            }}
          >
            <option value="ALL">All Referral Codes</option>
            {influencers.map((inf) => (
              <option key={inf.id} value={inf.referralCode}>
                {inf.referralCode} ({inf.username})
              </option>
            ))}
          </select>
          <input
            className="input"
            type="search"
            placeholder="Search by Name, User ID (EGL-...), or Gaming UID"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
        </div>

        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-bg/70">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Player</th>
                <th className="px-4 py-3">User ID</th>
                <th className="px-4 py-3">Gaming UID</th>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Login Status</th>
                <th className="px-4 py-3">Registered At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {loadingReport ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-secondary">
                    Loading referral records...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-secondary">
                    No referred registrations found for this filter.
                  </td>
                </tr>
              ) : (
                rows.map((player) => (
                  <tr key={player.id} className="hover:bg-white/5">
                    <td className="px-4 py-3 font-bold text-white">{player.username}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-200">{player.uid}</td>
                    <td className="px-4 py-3 font-mono text-xs text-gold">{player.gameUid || '-'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-amber-300">{player.referralCode}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                          player.loggedInOnce
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {player.loggedInOnce ? 'Logged In' : 'Registered Only'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-secondary">{when(player.registeredAt)}</td>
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
            disabled={page <= 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            Prev
          </button>
          <span>Page {page + 1} / {totalPages}</span>
          <button
            className="btn-ghost px-3 py-1.5"
            type="button"
            disabled={page + 1 >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      </section>
    </div>
  );
}
