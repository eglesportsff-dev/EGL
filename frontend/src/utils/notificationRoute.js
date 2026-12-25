export const notificationTypeMeta = {
  PAYMENT: {
    label: 'Payment',
    chip: 'bg-emerald-500/15 text-emerald-200 border border-emerald-500/30',
    marker: 'bg-emerald-400',
    toastClass: 'border-emerald-500/50 bg-[#081A16]/95 text-emerald-100',
    accentText: 'text-emerald-300',
  },
  MATCH: {
    label: 'Match',
    chip: 'bg-fire-500/15 text-fire-200 border border-fire-500/30',
    marker: 'bg-fire-400',
    toastClass: 'border-fire-500/50 bg-[#1B100A]/95 text-orange-50',
    accentText: 'text-fire-300',
  },
  MESSAGE: {
    label: 'Chat',
    chip: 'bg-sky-500/15 text-sky-200 border border-sky-500/30',
    marker: 'bg-sky-400',
    toastClass: 'border-sky-500/50 bg-[#091726]/95 text-sky-50',
    accentText: 'text-sky-300',
  },
  SUPPORT: {
    label: 'Support',
    chip: 'bg-purple-500/15 text-purple-200 border border-purple-500/30',
    marker: 'bg-purple-400',
    toastClass: 'border-purple-500/50 bg-[#140E24]/95 text-purple-50',
    accentText: 'text-purple-300',
  },
  ACCOUNT: {
    label: 'Account',
    chip: 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/30',
    marker: 'bg-cyan-400',
    toastClass: 'border-cyan-500/50 bg-[#091A24]/95 text-cyan-50',
    accentText: 'text-cyan-300',
  },
  UPDATE: {
    label: 'Update',
    chip: 'bg-amber-500/15 text-amber-200 border border-amber-500/30',
    marker: 'bg-amber-400',
    toastClass: 'border-amber-500/50 bg-[#1A1508]/95 text-amber-50',
    accentText: 'text-amber-300',
  },
  SUCCESS: {
    label: 'Done',
    chip: 'bg-emerald-500/15 text-emerald-200 border border-emerald-500/30',
    marker: 'bg-emerald-400',
    toastClass: 'border-emerald-500/50 bg-[#081A16]/95 text-emerald-100',
    accentText: 'text-emerald-300',
  },
  ERROR: {
    label: 'Alert',
    chip: 'bg-red-500/15 text-red-200 border border-red-500/30',
    marker: 'bg-red-400',
    toastClass: 'border-red-500/55 bg-[#220B0E]/95 text-red-100',
    accentText: 'text-red-300',
  },
  INFO: {
    label: 'Notice',
    chip: 'bg-sky-500/15 text-sky-200 border border-sky-500/30',
    marker: 'bg-sky-400',
    toastClass: 'border-sky-500/45 bg-[#0A1624]/95 text-sky-50',
    accentText: 'text-sky-300',
  },
};

export function getNotificationMeta(type) {
  return notificationTypeMeta[type] || notificationTypeMeta.UPDATE;
}

export function getNotificationRoute(notification) {
  const type = notification?.type;
  const title = (notification?.title || '').toLowerCase();

  if (type === 'PAYMENT') {
    if (title.includes('referral')) return '/refer';
    return '/wallet';
  }
  if (type === 'MESSAGE') return '/community-chat';
  if (type === 'SUPPORT') return '/help';
  if (type === 'ACCOUNT') return '/profile';
  if (type === 'MATCH') {
    if (
      title.includes('room details') ||
      title.includes('match joined') ||
      title.includes('schedule') ||
      title.includes('team registration')
    ) {
      return '/upcoming-matches';
    }
    if (
      title.includes('won') ||
      title.includes('finished') ||
      title.includes('completed') ||
      title.includes('reward')
    ) {
      return '/leaderboard';
    }
    return '/matches';
  }
  if (type === 'UPDATE') {
    if (title.includes('winning points') || title.includes('leaderboard') || title.includes('season')) {
      return '/leaderboard';
    }
    return '/dashboard';
  }
  return '/notifications';
}
