import { useEffect, useState } from 'react';
import Alert from '../components/Alert';
import { getProfile, updateProfile } from '../services/tournamentService';
import { useAuth } from '../context/AuthContext';
import { getCachedEntry } from '../utils/clientCache';
import { when } from '../utils/format';

export default function Profile() {
  const { updateUser } = useAuth();
  const cachedProfile = getCachedEntry('profile')?.data || null;
  const [profile, setProfile] = useState(cachedProfile);
  const [username, setUsername] = useState(cachedProfile?.username || '');
  const [upiId, setUpiId] = useState(cachedProfile?.upiId || '');
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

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
    <div className="space-y-3">
      <section className="grid gap-3 lg:grid-cols-[.85fr_1.15fr] lg:items-start">
        <div className="panel space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-sm sm:text-base font-black text-white">Game Profile Screenshot</h1>
            {canPreview && (
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="text-[11px] font-bold text-fire-400 hover:text-fire-300 transition"
              >
                Tap to zoom
              </button>
            )}
          </div>
          {canPreview ? (
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="block w-full overflow-hidden rounded-xl border border-line bg-[#080B14] focus:outline-none"
            >
              <img
                className="h-28 sm:h-48 lg:h-56 w-full object-cover object-center"
                src={screenshot}
                alt="Game profile"
              />
            </button>
          ) : (
            <div className="rounded-xl border border-dashed border-line bg-arena p-4 text-center text-xs text-slate-400">
              No screenshot preview available
            </div>
          )}
        </div>

        <form className="panel space-y-2.5" onSubmit={save}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-black text-white">Player Profile</h2>
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-300">
              {profile.uid || 'Player'}
            </span>
          </div>

          <label className="block text-[11px] font-semibold text-slate-300">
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
            <span className="mt-1 block text-[10px] text-secondary leading-tight">
              {canEditUsername
                ? 'Editable once every 14 days.'
                : `Locked until ${when(profile.nextUsernameEditAt)}.`}
            </span>
          </label>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-white/10 bg-bg/70 px-2.5 py-1.5">
              <p className="text-[10px] uppercase tracking-wide text-secondary">App UID</p>
              <p className="mt-0.5 truncate text-xs font-semibold text-white">{profile.uid || 'Not available'}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-bg/70 px-2.5 py-1.5">
              <p className="text-[10px] uppercase tracking-wide text-secondary">Gaming UID</p>
              <p className="mt-0.5 truncate font-mono text-xs font-semibold text-amber-200">{profile.gameUid || 'Not available'}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-bg/70 px-2.5 py-1.5">
              <p className="text-[10px] uppercase tracking-wide text-secondary">Email</p>
              <p className="mt-0.5 break-all text-[11px] font-semibold text-white leading-tight">{profile.email || 'Not available'}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-bg/70 px-2.5 py-1.5">
              <p className="text-[10px] uppercase tracking-wide text-secondary">Password</p>
              <p className="mt-0.5 truncate text-xs font-semibold text-slate-200">{profile.passwordStatus || 'Configured'}</p>
            </div>
          </div>

          <label className="block text-[11px] font-semibold text-slate-300">
            Editable UPI ID
            <input
              className="input mt-1"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              disabled={saving}
              required
            />
          </label>

          <button className="btn-primary w-full sm:w-auto" disabled={saving}>
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
          {message && <Alert type={isError ? 'error' : 'success'}>{message}</Alert>}
        </form>
      </section>

      {previewOpen && canPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setPreviewOpen(false)}
        >
          <div className="relative w-full max-w-2xl rounded-2xl border border-white/15 bg-[#0B0F19] p-3" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white">Game Profile Screenshot</span>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="btn-ghost px-3 py-1 text-xs"
              >
                Close
              </button>
            </div>
            <img className="max-h-[75vh] w-full rounded-xl object-contain" src={screenshot} alt="Full game profile" />
          </div>
        </div>
      )}
    </div>
  );
}
