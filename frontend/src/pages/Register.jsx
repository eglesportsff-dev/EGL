import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Alert from '../components/Alert';
import { checkReferralCode, register, verifyOtp } from '../services/authService';
import { compressImageToDataUrl, estimateDataUrlSizeKb } from '../utils/imageCompression';


export default function Register() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryRef = (searchParams.get('ref') || '').trim().toUpperCase();
  const initialRef = (() => {
    if (queryRef) {
      try { window.sessionStorage.setItem('nexus_ref_code', queryRef); } catch {}
      return queryRef;
    }
    try { return (window.sessionStorage.getItem('nexus_ref_code') || '').trim().toUpperCase(); } catch { return ''; }
  })();
  const [step, setStep] = useState('register');
  const [loading, setLoading] = useState(false);
  const [compressingImage, setCompressingImage] = useState(false);
  const [screenshotKb, setScreenshotKb] = useState(0);
  const [refCheck, setRefCheck] = useState({ status: 'idle', data: null });
  const [form, setForm] = useState({
    username: '',
    gameUid: '',
    referralCode: initialRef,
    profileScreenshotUrl: '',
    upiId: '',
    email: '',
    password: '',
    otp: '',
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handlePhoto = async (file) => {
    if (!file) return;
    setError('');
    setCompressingImage(true);
    try {
      const optimized = await compressImageToDataUrl(file);
      setForm((current) => ({ ...current, profileScreenshotUrl: optimized }));
      setScreenshotKb(estimateDataUrlSizeKb(optimized));
    } catch (err) {
      setForm((current) => ({ ...current, profileScreenshotUrl: '' }));
      setScreenshotKb(0);
      setError(err?.message || 'Unable to process image. Please try another screenshot.');
    } finally {
      setCompressingImage(false);
    }
  };

  const start = async (event) => {
    event.preventDefault();
    if (compressingImage) return;
    if (!form.profileScreenshotUrl) {
      setError('Please upload your Free Fire game profile screenshot.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const data = await register({
        username: form.username,
        gameUid: form.gameUid,
        referralCode: form.referralCode.trim(),
        profileScreenshotUrl: form.profileScreenshotUrl,
        upiId: form.upiId,
        email: form.email,
        password: form.password,
      });
      setMessage(data.message);
      setStep('otp');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const trimmed = form.referralCode.trim().toUpperCase();
    if (!trimmed || trimmed.length < 3) {
      setRefCheck({ status: 'idle', data: null });
      return undefined;
    }
    let cancelled = false;
    setRefCheck({ status: 'checking', data: null });
    const timer = window.setTimeout(async () => {
      try {
        const data = await checkReferralCode(trimmed);
        if (!cancelled) {
          setRefCheck({ status: data?.valid ? 'valid' : 'invalid', data });
        }
      } catch {
        if (!cancelled) {
          setRefCheck({ status: 'idle', data: null });
        }
      }
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [form.referralCode]);

  const verify = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await verifyOtp({ email: form.email, otp: form.otp });
      try { window.sessionStorage.removeItem('nexus_ref_code'); } catch {}
      setMessage(data.message);
      window.setTimeout(() => navigate('/login', { replace: true }), 700);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="hero-glow hero-grid grid min-h-screen place-items-center px-4 py-8">
      <form onSubmit={step === 'register' ? start : verify} className="w-full max-w-xl rounded-[28px] border border-white/10 bg-card/85 p-7 shadow-glow backdrop-blur sm:p-9">
        <p className="text-sm font-bold text-ember">Registration OTP only</p>
        <h1 className="mt-2 text-4xl font-black">Create Player Account</h1>
        <div className="mt-6 space-y-3">
          {step === 'register' ? (
            <>
              <input className="input" placeholder="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required disabled={loading} />
              <input className="input" placeholder="Gaming UID - cannot be changed later" value={form.gameUid} onChange={(e) => setForm({ ...form, gameUid: e.target.value })} required disabled={loading} />
              <div>
                <input
                  className="input"
                  placeholder="Promo code / Referred by (Optional)"
                  value={form.referralCode}
                  onChange={(e) => {
                    const nextVal = e.target.value.toUpperCase();
                    setForm({ ...form, referralCode: nextVal });
                    try {
                      if (nextVal.trim()) window.sessionStorage.setItem('nexus_ref_code', nextVal.trim());
                      else window.sessionStorage.removeItem('nexus_ref_code');
                    } catch {}
                  }}
                  maxLength={40}
                  disabled={loading}
                />
                {form.referralCode.trim().length >= 3 && refCheck.status === 'checking' && (
                  <p className="mt-1.5 px-1 text-xs text-slate-400">Checking code...</p>
                )}
                {form.referralCode.trim().length >= 3 && refCheck.status === 'valid' && (
                  <p className="mt-1.5 px-1 text-xs font-medium text-emerald-400">
                    {refCheck.data?.label || 'Valid referral code'}
                    {refCheck.data?.type === 'PLAYER' ? ' — ₹5 welcome claim unlocks after login' : ''}
                  </p>
                )}
                {form.referralCode.trim().length >= 3 && refCheck.status === 'invalid' && (
                  <p className="mt-1.5 px-1 text-xs text-amber-300">
                    {refCheck.data?.label || 'Code not found — check App UID, Gaming UID, or Promo Code'}
                  </p>
                )}
              </div>
              <label className="block rounded-xl border border-white/10 bg-bg/80 px-3 py-3 text-sm text-slate-300">
                Upload game profile screenshot <span className="text-xs text-slate-400">(any image size supported)</span>
                <input
                  className="mt-2 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-fire-500 file:px-3 file:py-2 file:text-white file:font-bold"
                  type="file"
                  accept="image/*"
                  onChange={(e) => handlePhoto(e.target.files?.[0])}
                  required={!form.profileScreenshotUrl}
                  disabled={loading || compressingImage}
                />
              </label>
              {compressingImage && (
                <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-2.5 text-xs text-cyan-200 font-bold">
                  Optimizing screenshot automatically for fast upload...
                </div>
              )}
              {!compressingImage && form.profileScreenshotUrl && (
                <div className="flex items-center gap-3 rounded-xl border border-fire-500/30 bg-fire-500/10 p-2.5">
                  <img
                    src={form.profileScreenshotUrl}
                    alt="Game profile preview"
                    className="h-12 w-12 shrink-0 rounded-lg border border-white/15 object-cover"
                  />
                  <div className="min-w-0 text-xs">
                    <p className="font-bold text-amber-300">✓ Screenshot ready for Free Fire UID verification</p>
                    {screenshotKb > 0 && (
                      <p className="mt-0.5 text-[11px] text-slate-400">Auto-optimized to {screenshotKb} KB</p>
                    )}
                  </div>
                </div>
              )}
              <input className="input" placeholder="UPI ID" value={form.upiId} onChange={(e) => setForm({ ...form, upiId: e.target.value })} required disabled={loading} />
              <input className="input" type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required disabled={loading} />
              <input className="input" type="password" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required disabled={loading} />
            </>
          ) : (
            <input className="input" placeholder="6 digit OTP" value={form.otp} onChange={(e) => setForm({ ...form, otp: e.target.value })} required disabled={loading} />
          )}
          <Alert>{message}</Alert>
          <Alert type="error">{error}</Alert>
          <button className="btn-fire w-full py-3 flex items-center justify-center gap-2 shadow-glow-fire font-black" disabled={loading || compressingImage}>
            {loading || compressingImage ? (
              <>
                <svg className="h-5 w-5 animate-spin text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                {compressingImage ? 'Optimizing image...' : 'Processing...'}
              </>
            ) : (
              step === 'register' ? 'Send OTP' : 'Verify OTP'
            )}
          </button>
        </div>
        <p className="mt-5 text-center text-sm text-secondary">
          Ready? <Link className="text-fire-400 font-bold hover:underline" to="/login">Login to Arena</Link>
        </p>
      </form>
    </main>
  );
}
