import { useEffect, useState } from 'react';
import Alert from '../components/Alert';
import StatCard from '../components/StatCard';
import { getProfile, updateProfile } from '../services/tournamentService';
import { useAuth } from '../context/AuthContext';
import { money, when } from '../utils/format';

export default function Profile() {
  const { updateUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [username, setUsername] = useState('');
  const [upiId, setUpiId] = useState('');
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getProfile()
      .then((data) => {
        setProfile(data);
        setUsername(data.username || '');
        setUpiId(data.upiId || '');
      })
      .catch((err) => {
        setIsError(true);
        setMessage(err.message);
      });
  }, []);

  const canEditUsername = profile ? profile.canEditUsername !== false : false;

  const save = async (event) => {
    event.preventDefault();
    const cleanUpi = upiId.trim();
    const cleanUsername = username.trim();
    if (canEditUsername && (cleanUsername.length < 3 || cleanUsername.length > 40)) {
      setIsError(true);
      setMessage('Username must be between 3 and 40 characters.');
      return;
    }

    const previousUsername = profile?.username || '';
    const previousUpi = profile?.upiId || '';
    setSaving(true);
    setIsError(false);
    setMessage('');
    try {
      const payload = canEditUsername
        ? { upiId: cleanUpi, username: cleanUsername }
        : { upiId: cleanUpi };
      const data = await updateProfile(payload);
      setProfile(data);
      setUsername(data.username || '');
      setUpiId(data.upiId || '');
      if (updateUser) {
        updateUser({ upiId: data.upiId, username: data.username });
      }
      setIsError(false);
      const nameChanged = data.username !== previousUsername;
      const upiChanged = data.upiId !== previousUpi;
      if (nameChanged && upiChanged) {
        setMessage('Username and UPI ID updated successfully.');
      } else if (nameChanged) {
        setMessage('Username updated successfully. You can change it again in 14 days.');
      } else if (upiChanged) {
        setMessage('UPI ID successfully updated and saved.');
      } else {
        setMessage('Profile is already up to date.');
      }
    } catch (err) {
      setIsError(true);
      setMessage(err.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  if (!profile) return <Alert>{message || 'Loading profile...'}</Alert>;
  const screenshot = profile.profileScreenshotUrl || '';
  const canPreview = screenshot.startsWith('http') || screenshot.startsWith('data:image/');

  return (
    <div className="space-y-4">
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Wallet" value={money(profile.walletBalance)} accent />
        <StatCard
          label={`Cycle Points (${profile.cycleDaysLeft ?? 10}d left)`}
          value={`${Number(profile.cycleWinningPoints || 0).toFixed(0)} pts`}
        />
        <StatCard
          label="Total Winning Points"
          value={`${Number(profile.winningPoints || 0).toFixed(0)} pts`}
        />
        <StatCard label="Email Verified" value={profile.emailVerified ? 'Yes' : 'No'} />
      </section>
      {profile.cycleEndsAtLabel && (
        <div className="rounded-xl border border-white/10 bg-[#101624] px-4 py-2.5 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
          <span>
            Current 10-Day Cycle (<b className="text-white">{profile.cyclePeriodLabel}</b>) ends on <b className="text-amber-200">{profile.cycleEndsAtLabel}</b>
          </span>
          <span className="text-slate-400">Your total points stay permanently on your profile.</span>
        </div>
      )}
      <section className="grid gap-4 lg:grid-cols-[.8fr_1.2fr]">
        <div className="panel">
          <h1 className="text-xl font-black">Game Profile Screenshot</h1>
          {canPreview ? (
            <img className="mt-3 aspect-video w-full rounded-xl border border-line object-cover" src={screenshot} alt="Game profile" />
          ) : (
            <div className="mt-3 rounded-xl border border-dashed border-line bg-arena p-6 text-sm text-slate-400">No screenshot preview available</div>
          )}
        </div>
        <form className="panel space-y-3" onSubmit={save}>
          <h1 className="text-xl font-black">Player Profile</h1>
          <label className="block text-sm text-slate-300">
            Editable Username
            <input
              className={`input mt-1 ${!canEditUsername ? 'cursor-not-allowed opacity-60' : ''}`}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              minLength={3}
              maxLength={40}
              disabled={!canEditUsername || saving}
              required
            />
            <span className="mt-1 block text-xs text-secondary">
              {canEditUsername
                ? 'You can change your username once every 14 days.'
                : `Username locked — next change allowed on ${when(profile.nextUsernameEditAt)}.`}
            </span>
          </label>
          {[
            ['App UID', profile.uid],
            ['Gaming UID', profile.gameUid],
            ['Email', profile.email],
            ['Password', profile.passwordStatus],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-white/10 bg-bg/70 p-3">
              <p className="text-xs uppercase tracking-wide text-secondary">{label}</p>
              <p className="mt-1 break-words font-semibold">{value || 'Not available'}</p>
            </div>
          ))}
          <label className="block text-sm text-slate-300">
            Editable UPI ID
            <input className="input mt-1" value={upiId} onChange={(e) => setUpiId(e.target.value)} disabled={saving} required />
          </label>
          <button className="btn-primary w-full sm:w-auto" disabled={saving}>
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
          <Alert type={isError ? 'error' : 'success'}>{message}</Alert>
        </form>
      </section>
    </div>
  );
}
