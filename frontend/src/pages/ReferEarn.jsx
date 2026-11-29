import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import Alert from '../components/Alert';
import StatCard from '../components/StatCard';
import { getReferralStats } from '../services/tournamentService';
import { money, when } from '../utils/format';

export default function ReferEarn() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    getReferralStats()
      .then((data) => setStats(data))
      .catch((err) => console.warn('Could not load referral stats:', err));
  }, []);

  const referralCode = stats?.referralCode || user?.uid || '';
  const referralLink = stats?.referralLink || `${window.location.origin}/register?ref=${referralCode}`;

  const copyToClipboard = (text, type) => {
    navigator.clipboard.writeText(text)
      .then(() => {
        if (type === 'code') {
          setCopiedCode(true);
          setTimeout(() => setCopiedCode(false), 2000);
        } else {
          setCopiedLink(true);
          setTimeout(() => setCopiedLink(false), 2000);
        }
        setMessage(`${type === 'code' ? 'Referral code' : 'Referral link'} copied to clipboard!`);
        setTimeout(() => setMessage(''), 3000);
      })
      .catch(() => {
        setMessage('Failed to copy. Please select and copy manually.');
      });
  };

  const shareWhatsApp = () => {
    const text = encodeURIComponent(
      `🎮 Join me on Nexus Free Fire eSports!\n🏆 Compete in daily custom tournaments & win real cash prizes.\n🎁 Use my referral code: ${referralCode} to get ₹5 instant signup bonus!\n👉 Register here: ${referralLink}`
    );
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="panel bg-gradient-to-br from-primary/20 via-card to-bg/85 border border-white/10 text-center py-8 px-4 rounded-[24px]">
        <p className="text-sm font-bold text-gold uppercase tracking-wider">Refer & Earn Program</p>
        <h1 className="mt-2 text-3xl font-black text-white sm:text-4xl">Invite Friends & Earn Cash</h1>
        <p className="mx-auto mt-3 max-w-xl text-sm text-slate-300">
          Share your referral code with friends. They get an instant ₹5.00 signup bonus, and you earn ₹8.00 when they make their first deposit or play a tournament match!
        </p>
      </section>

      {/* Live Referral Performance Stats */}
      <section className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Friends Invited" value={stats?.totalReferred ?? 0} />
        <StatCard label="Total Earned" value={money(stats?.totalEarned ?? 0)} accent />
        <StatCard label="Rewards Paid" value={stats?.rewardsPaidCount ?? 0} />
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="panel space-y-3 flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-black text-white">How it works</h2>
            <div className="mt-4 space-y-4 text-sm">
              <div className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/25 font-bold text-primary">1</span>
                <div>
                  <h3 className="font-bold text-slate-200">Share your Referral Code or Link</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Send your code or link to your friends, guildmates, and WhatsApp gaming groups.</p>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold/25 font-bold text-gold">2</span>
                <div>
                  <h3 className="font-bold text-slate-200">They get ₹5 instantly</h3>
                  <p className="text-xs text-slate-400 mt-0.5">When your friend registers using your code and verifies email, ₹5.00 is immediately added to their wallet.</p>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/25 font-bold text-emerald-400">3</span>
                <div>
                  <h3 className="font-bold text-slate-200">You earn ₹8</h3>
                  <p className="text-xs text-slate-400 mt-0.5">When your friend makes an approved deposit or plays their first tournament match, ₹8.00 is automatically credited to your wallet!</p>
                </div>
              </div>
            </div>
          </div>
          <div className="text-xs text-ember/90 border-t border-white/5 pt-3">
            * Referrals are credited automatically into your wallet. No limit on how many friends you can invite.
          </div>
        </div>

        <div className="panel space-y-5">
          <h2 className="text-lg font-black text-white">Your Referral Details</h2>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-400">Referral Code</label>
            <div className="flex gap-2">
              <input
                className="input font-mono tracking-widest text-gold text-lg py-2.5 font-bold bg-bg/90"
                value={referralCode}
                readOnly
              />
              <button
                onClick={() => copyToClipboard(referralCode, 'code')}
                className={`btn shrink-0 w-24 ${copiedCode ? 'bg-emerald-600 text-white' : 'btn-ghost'}`}
              >
                {copiedCode ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-400">Invite Link</label>
            <div className="flex gap-2">
              <input
                className="input text-xs py-3 text-slate-300 bg-bg/90"
                value={referralLink}
                readOnly
              />
              <button
                onClick={() => copyToClipboard(referralLink, 'link')}
                className={`btn shrink-0 w-24 ${copiedLink ? 'bg-emerald-600 text-white' : 'btn-ghost'}`}
              >
                {copiedLink ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <button
            onClick={shareWhatsApp}
            className="w-full rounded-xl bg-emerald-600/90 hover:bg-emerald-600 px-4 py-3 text-sm font-bold text-white transition flex items-center justify-center gap-2 shadow-lg"
          >
            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
              <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
            </svg>
            Share on WhatsApp
          </button>

          {message && <Alert>{message}</Alert>}

          <div className="rounded-xl border border-white/5 bg-white/5 p-4 text-xs space-y-1 text-slate-400">
            <span className="font-bold text-slate-200 block mb-1">Affiliate Guidelines:</span>
            <p>• Share links on WhatsApp groups or Discord servers.</p>
            <p>• Post your referral code in YouTube comments under tournament streams.</p>
            <p>• Minimum withdrawal limit is ₹50.</p>
          </div>
        </div>
      </section>

      {/* Referred Friends Table */}
      <section className="panel space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-white">Your Referred Friends ({stats?.totalReferred ?? 0})</h2>
            <p className="text-xs text-secondary">Track the friends who signed up with your referral code.</p>
          </div>
        </div>

        {stats?.referredFriends && stats.referredFriends.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 text-xs uppercase text-slate-400">
                <tr>
                  <th className="pb-3 pt-2 font-bold">Player</th>
                  <th className="pb-3 pt-2 font-bold">Joined</th>
                  <th className="pb-3 pt-2 font-bold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {stats.referredFriends.map((f, i) => (
                  <tr key={i} className="hover:bg-white/[0.02]">
                    <td className="py-3">
                      <div className="font-bold text-white">{f.username}</div>
                      <div className="text-xs text-slate-400">UID: {f.gameUid || '-'}</div>
                    </td>
                    <td className="py-3 text-xs text-slate-300">
                      {when(f.joinedAt)}
                    </td>
                    <td className="py-3 text-right">
                      {f.rewardPaid ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-400">
                          ✓ ₹8.00 Reward Paid
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-300">
                          ⏳ Pending Deposit / Match
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-line bg-arena p-8 text-center text-sm text-secondary">
            <p className="font-bold text-slate-300">No friends referred yet</p>
            <p className="mt-1 text-xs text-slate-400">Copy your code or share on WhatsApp to invite friends and start earning cash!</p>
          </div>
        )}
      </section>
    </div>
  );
}
