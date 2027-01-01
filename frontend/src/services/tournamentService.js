import ffBrMode from '../assets/ff-br-mode.jpg';
import ffCsMode from '../assets/ff-cs-mode.jpg';
import ff1vs1 from '../assets/ff-1vs1.jpg';
import api from './api';
import { fetchWithCache, invalidateCache } from '../utils/clientCache';

export const getDashboard = (force = false) =>
  fetchWithCache('dashboard', () => api.get('/dashboard/me').then((r) => r.data), { ttlMs: 15000, force, persist: true });

export const getStats = () => api.get('/dashboard/stats').then((r) => r.data);

export const getMatches = (force = false) =>
  fetchWithCache('matches', () => api.get('/matches?limit=30').then((r) => r.data), { ttlMs: 25000, force, persist: true });

export const getMatchPlayers = (matchId, force = false) =>
  fetchWithCache(`match-players-${matchId}`, () => api.get(`/matches/${matchId}/players`).then((r) => r.data), { ttlMs: 15000, force });

export const getUpcomingMatches = (force = false) =>
  fetchWithCache('upcoming-matches', () => api.get('/matches/upcoming').then((r) => r.data), { ttlMs: 20000, force, persist: true });

export const getControllerMatches = (force = false) =>
  fetchWithCache('controller-matches', () => api.get('/controller/matches?limit=30').then((r) => r.data), { ttlMs: 15000, force, persist: true });

export const createMatch = (payload) =>
  api.post('/matches/create', payload).then((r) => {
    invalidateCache('matches', 'controller-matches');
    return r.data;
  });

export const joinMatch = (matchId) =>
  api.post('/matches/join', { matchId }).then((r) => {
    invalidateCache('matches', 'upcoming-matches', 'dashboard', 'daily-rewards', `match-players-${matchId}`);
    return r.data;
  });

export const validateTeamJoin = (payload) => api.post('/matches/team/validate', payload).then((r) => r.data);

export const joinTeam = (payload) =>
  api.post('/matches/join-team', payload).then((r) => {
    invalidateCache('matches', 'upcoming-matches', 'dashboard', 'daily-rewards', `match-players-${payload.matchId}`);
    return r.data;
  });

export const acceptTeamInvite = (payload) =>
  api.post('/matches/invite/accept', payload).then((r) => {
    invalidateCache('matches', 'upcoming-matches', 'dashboard', 'notifications', 'daily-rewards', `match-players-${payload.matchId}`);
    return r.data;
  });

export const getControllerOverview = () => api.get('/matches/overview').then((r) => r.data);

export const deposit = (payload) =>
  api.post('/wallet/deposit', payload).then((r) => {
    invalidateCache('dashboard');
    return r.data;
  });

export const withdraw = (payload) =>
  api.post('/wallet/withdraw', payload).then((r) => {
    invalidateCache('dashboard');
    return r.data;
  });

export const getLeaderboard = (force = false) =>
  fetchWithCache('leaderboard', () => api.get('/leaderboard?limit=50').then((r) => r.data), { ttlMs: 45000, force, persist: true });

export const getPointTable = (id = 1) => api.get(`/tournament/${id}/point-table`).then((r) => r.data);
export const getUpdates = () => api.get('/tournaments/updates').then((r) => r.data);

export const getProfile = (force = false) =>
  fetchWithCache('profile', () => api.get('/profile').then((r) => r.data), { ttlMs: 60000, force });

export const getWalletProfile = (force = false) =>
  fetchWithCache('wallet-profile', () => api.get('/profile?includeScreenshot=false').then((r) => r.data), { ttlMs: 60000, force, persist: true });

export const updateProfile = (payload) =>
  api.put('/profile', payload).then((r) => {
    invalidateCache('profile', 'wallet-profile', 'leaderboard', 'leaderboard-state', 'dashboard');
    return r.data;
  });

export const approveDeposit = (payload) => api.post('/controller/deposit/approve', payload).then((r) => r.data);
export const rejectDeposit = (payload) => api.post('/controller/deposit/reject', payload).then((r) => r.data);
export const verifyWithdraw = (payload) => api.post('/controller/withdraw/verify', payload).then((r) => r.data);
export const completeWithdraw = (payload) => api.post('/master/withdraw/complete', payload).then((r) => r.data);
export const masterRejectWithdraw = (payload) => api.post('/master/withdraw/reject', payload).then((r) => r.data);
export const masterApproveDeposit = (payload) => api.post('/master/deposit/approve', payload).then((r) => r.data);
export const masterRejectDeposit = (payload) => api.post('/master/deposit/reject', payload).then((r) => r.data);
export const getPendingDeposits = (page = 0) => api.get(`/master/deposits/pending?page=${page}&size=8`).then((r) => r.data);
export const getPendingWithdraws = (page = 0) => api.get(`/master/withdraws/pending?page=${page}&size=8`).then((r) => r.data);

export const updatePaymentQr = (payload) =>
  api.post('/master/qr', payload).then((r) => {
    invalidateCache('deposit-qr');
    return r.data;
  });

export const getDepositQr = (force = false) =>
  fetchWithCache('deposit-qr', () => api.get('/wallet/deposit-qr').then((r) => r.data), { ttlMs: 300000, force });

export const getNotifications = (force = false) =>
  fetchWithCache('notifications', () => api.get('/notifications').then((r) => r.data), { ttlMs: 10000, force });

export const pollNotifications = (afterId) =>
  api
    .get(afterId != null ? `/notifications/poll?afterId=${afterId}` : '/notifications/poll')
    .then((r) => r.data);

export const markNotificationsRead = () =>
  api.post('/notifications/read').then((r) => {
    invalidateCache('notifications');
    return r.data;
  });

export const getMasterMatches = (status) => api.get(`/master/matches?status=${status}`).then((r) => r.data);
export const getMasterControllers = () => api.get('/master/controllers').then((r) => r.data);

export const resetSeasonData = () =>
  api.post('/master/reset-season').then((r) => {
    invalidateCache('leaderboard', 'leaderboard-state', 'dashboard', 'profile');
    return r.data;
  });

export const updateManualPoints = (payload) =>
  api.post('/master/manual-points', payload).then((r) => {
    invalidateCache('leaderboard', 'leaderboard-state');
    return r.data;
  });

export const markMatchDone = (matchId) =>
  api.post(`/controller/matches/${matchId}/done`).then((r) => {
    invalidateCache('matches', 'controller-matches', 'upcoming-matches');
    return r.data;
  });

export const deleteControllerMatch = (matchId) =>
  api.delete(`/controller/matches/${matchId}`).then((r) => {
    invalidateCache('matches', 'controller-matches', 'upcoming-matches');
    return r.data;
  });

export const saveMatchRoomDetails = (matchId, payload) =>
  api.post(`/controller/matches/${matchId}/room-details`, payload).then((r) => {
    invalidateCache('matches', 'controller-matches', 'upcoming-matches');
    return r.data;
  });

export const saveMatchTiming = (matchId, payload) =>
  api.post(`/controller/matches/${matchId}/timing`, payload).then((r) => {
    invalidateCache('matches', 'controller-matches', 'upcoming-matches');
    return r.data;
  });

export const saveMatchPrizePool = (matchId, payload) =>
  api.post(`/controller/matches/${matchId}/prize-pool`, payload).then((r) => {
    invalidateCache('matches', 'controller-matches', 'upcoming-matches');
    return r.data;
  });

export const awardPlayer = (payload) =>
  api.post('/controller/matches/award', payload).then((r) => {
    invalidateCache('leaderboard', 'leaderboard-state');
    return r.data;
  });

export const getMatchParticipants = (matchId) => api.get(`/controller/matches/${matchId}/participants`).then((r) => r.data);

export const submitMatchResults = (payload) =>
  api.post('/controller/matches/' + payload.matchId + '/results', payload).then((r) => {
    invalidateCache('matches', 'controller-matches', 'upcoming-matches', 'leaderboard', 'leaderboard-state', 'dashboard', 'daily-rewards');
    return r.data;
  });

export const getTodayControllerReviews = () => api.get('/controller/reviews/today').then((r) => r.data);
export const getTotalControllerReviews = () => api.get('/controller/reviews/total').then((r) => r.data);
export const getAdminPlayers = (page = 0) => api.get(`/admin/players?page=${page}&size=15`).then((r) => r.data);
export const getAdminControllers = (page = 0) => api.get(`/admin/controllers?page=${page}&size=15`).then((r) => r.data);
export const getAdminMasters = (page = 0) => api.get(`/admin/masters?page=${page}&size=10`).then((r) => r.data);
export const deletePlayer = (id) => api.delete(`/admin/players/${id}`).then((r) => r.data);
export const createHelpTicket = (payload) => api.post('/help/tickets', payload).then((r) => r.data);
export const getMyHelpTickets = (page = 0) => api.get(`/help/tickets?page=${page}&size=8`).then((r) => r.data);
export const getMasterHelpTickets = (page = 0) => api.get(`/master/help/tickets?page=${page}&size=8`).then((r) => r.data);
export const respondHelpTicket = (payload) => api.post('/master/help/respond', payload).then((r) => r.data);
export const sendUpdateToPlayers = (payload) => api.post('/master/help/updates', payload).then((r) => r.data);
export const getActivePlayers = (page = 0, size = 10, search = '') => {
  const params = new URLSearchParams({
    page: String(page),
    size: String(size)
  });

  if (search.trim()) {
    params.set('q', search.trim());
  }

  return api.get(`/players/active?${params.toString()}`).then((r) => r.data);
};

const playerScreenshotCache = new Map();
export const getPlayerScreenshot = async (userId) => {
  if (!userId) return '';
  if (playerScreenshotCache.has(userId)) {
    return playerScreenshotCache.get(userId);
  }
  const data = await api.get(`/players/${userId}/screenshot`).then((r) => r.data);
  const url = data?.screenshotUrl || '';
  playerScreenshotCache.set(userId, url);
  return url;
};

export const getGlobalMessages = (force = false) =>
  fetchWithCache('community-messages', () => api.get('/community/messages').then((r) => r.data), { ttlMs: 3500, force, persist: true });

export const sendGlobalMessage = (content) =>
  api.post('/community/messages/send', content, { headers: { 'Content-Type': 'text/plain' } }).then((r) => {
    invalidateCache('community-messages');
    return r.data;
  });

export const getPolls = (force = false) =>
  fetchWithCache('community-polls', () => api.get('/community/polls').then((r) => r.data), { ttlMs: 12000, force, persist: true });
export const createPoll = (payload) =>
  api.post('/community/polls/create', payload).then((r) => {
    invalidateCache('community-polls');
    return r.data;
  });

export const voteInPoll = (pollId, optionId) =>
  api.post(`/community/polls/${pollId}/vote?optionId=${optionId}`).then((r) => {
    invalidateCache('community-polls');
    return r.data;
  });

export const closePoll = (pollId) =>
  api.post(`/community/polls/${pollId}/close`).then((r) => {
    invalidateCache('community-polls');
    return r.data;
  });

export const createCollabInfluencer = (payload) => api.post('/master/collabs', payload).then((r) => r.data);
export const getCollabInfluencers = () => api.get('/master/collabs').then((r) => r.data);
export const getMasterCollabReferrals = ({ code = '', range = 'all', q = '', page = 0, size = 20 } = {}) => {
  const params = new URLSearchParams({ range, page: String(page), size: String(size) });
  if (code) params.set('code', code);
  if (q.trim()) params.set('q', q.trim());
  return api.get(`/master/collabs/referrals?${params.toString()}`).then((r) => r.data);
};
export const toggleCollabInfluencer = (id) => api.post(`/master/collabs/${id}/toggle`).then((r) => r.data);
export const deleteCollabInfluencer = (id) => api.delete(`/master/collabs/${id}`).then((r) => r.data);
export const getCollabDashboard = ({ range = 'all', q = '', page = 0, size = 20 } = {}) => {
  const params = new URLSearchParams({ range, page: String(page), size: String(size) });
  if (q.trim()) params.set('q', q.trim());
  return api.get(`/collab/dashboard?${params.toString()}`).then((r) => r.data);
};

export const getMyReferrals = (force = false) =>
  fetchWithCache('referrals', () => api.get('/referrals/me').then((r) => r.data), { ttlMs: 45000, force, persist: true });

export const claimWelcomeReferralBonus = () =>
  api.post('/referrals/claim-welcome').then((r) => {
    invalidateCache('referrals', 'dashboard');
    return r.data;
  });

export const collectReferralReward = (referralId) =>
  api.post(`/referrals/${referralId}/collect`).then((r) => {
    invalidateCache('referrals', 'dashboard');
    return r.data;
  });

export const collectAllReferralRewards = () =>
  api.post('/referrals/collect-all').then((r) => {
    invalidateCache('referrals', 'dashboard');
    return r.data;
  });

export const getMasterPlayerReferrals = ({ status = 'ALL', q = '', page = 0, size = 20 } = {}) => {
  const params = new URLSearchParams({ status, page: String(page), size: String(size) });
  if (q.trim()) params.set('q', q.trim());
  return api.get(`/master/referrals?${params.toString()}`).then((r) => r.data);
};

export const getMasterReferrerGroups = ({ filter = 'ALL', q = '', page = 0, size = 20 } = {}) => {
  const params = new URLSearchParams({ filter, page: String(page), size: String(size) });
  if (q.trim()) params.set('q', q.trim());
  return api.get(`/master/referrals/groups?${params.toString()}`).then((r) => r.data);
};

export const getMasterReferrerDetail = (referrerId) =>
  api.get(`/master/referrals/referrer/${referrerId}`).then((r) => r.data);

export const approveMasterReferral = (referralId) =>
  api.post(`/master/referrals/${referralId}/approve`).then((r) => r.data);

export const rejectMasterReferral = (referralId) =>
  api.post(`/master/referrals/${referralId}/reject`).then((r) => r.data);

export const approveAllMasterReferralsForReferrer = (referrerId) =>
  api.post(`/master/referrals/referrer/${referrerId}/approve-all`).then((r) => r.data);

export const getMasterReferralPlayerProfile = (userId) =>
  api.get(`/master/referrals/player/${userId}`).then((r) => r.data);

const masterScreenshotCache = new Map();
export const getMasterReferralPlayerScreenshot = async (userId) => {
  if (!userId) return '';
  if (masterScreenshotCache.has(userId)) {
    return masterScreenshotCache.get(userId);
  }
  const data = await api.get(`/master/referrals/player/${userId}/screenshot`).then((r) => r.data);
  const url = data?.screenshotUrl || '';
  masterScreenshotCache.set(userId, url);
  return url;
};

export const getMasterPlayers = ({ filter = 'ALL', q = '', page = 0, size = 20 } = {}) => {
  const params = new URLSearchParams({ filter, page: String(page), size: String(size) });
  if (q.trim()) params.set('q', q.trim());
  return api.get(`/master/players?${params.toString()}`).then((r) => r.data);
};

export const deleteMasterPlayer = (id) =>
  api.delete(`/master/players/${id}`).then((r) => r.data);

export const bulkDeleteMasterPlayers = (playerIds) =>
  api.post('/master/players/bulk-delete', { playerIds }).then((r) => r.data);

export const cleanupMasterPendingSignups = () =>
  api.post('/master/players/cleanup-pending').then((r) => r.data);

export const getLeaderboardState = (force = false) =>
  fetchWithCache('leaderboard-state', () => api.get('/leaderboard/state').then((r) => r.data), { ttlMs: 45000, force, persist: true });

let modeImagesPreloaded = false;
export const prefetchPlayerCore = () => {
  if (!modeImagesPreloaded && typeof Image !== 'undefined') {
    modeImagesPreloaded = true;
    [ffBrMode, ffCsMode, ff1vs1].forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }
  getMatches().catch(() => { });
  getLeaderboardState().catch(() => { });
  getWalletProfile().catch(() => { });
  getDepositQr().catch(() => { });
};

export const getLeaderboardPlayerProfile = (userId) =>
  fetchWithCache(`leaderboard-player:${userId}`, () => api.get(`/leaderboard/player/${userId}`).then((r) => r.data), { ttlMs: 60000 });

export const claimLeaderboardReward = () =>
  api.post('/leaderboard/claim').then((r) => {
    invalidateCache('leaderboard', 'leaderboard-state', 'dashboard');
    return r.data;
  });

export const getMasterLeaderboardClaims = ({ status = 'PENDING', page = 0, size = 20 } = {}) =>
  api.get('/master/leaderboard-claims', { params: { status, page, size } }).then((r) => r.data);

export const approveMasterLeaderboardClaim = (id) =>
  api.post(`/master/leaderboard-claims/${id}/approve`).then((r) => r.data);

export const rejectMasterLeaderboardClaim = (id, rejectionReason = '') =>
  api.post(`/master/leaderboard-claims/${id}/reject`, { requestId: id, rejectionReason }).then((r) => r.data);

export const getDailyRewards = (force = false) =>
  fetchWithCache('daily-rewards', () => api.get('/rewards/daily').then((r) => r.data), {
    ttlMs: 5000,
    force,
    persist: true,
  });

export const claimDailyReward = (taskKey) =>
  api.post('/rewards/daily/claim', { taskKey }).then((r) => {
    invalidateCache('daily-rewards', 'dashboard', 'wallet-profile', 'profile', 'notifications');
    return r.data;
  });

export const getMasterFreeClaims = (range = 'TODAY') =>
  api.get('/master/free-claims', { params: { range } }).then((r) => r.data);

export const getActiveLobbyRules = (force = false) =>
  fetchWithCache('lobby-rules', () => api.get('/matches/lobby-rules').then((r) => r.data), {
    ttlMs: 30000,
    force,
    persist: true,
  });

export const getMasterLobbyRules = () => api.get('/master/lobby-rules').then((r) => r.data);

export const createMasterLobbyRule = (payload) =>
  api.post('/master/lobby-rules', payload).then((r) => {
    invalidateCache('lobby-rules');
    return r.data;
  });

export const updateMasterLobbyRule = (id, payload) =>
  api.put(`/master/lobby-rules/${id}`, payload).then((r) => {
    invalidateCache('lobby-rules');
    return r.data;
  });

export const toggleMasterLobbyRule = (id) =>
  api.post(`/master/lobby-rules/${id}/toggle`).then((r) => {
    invalidateCache('lobby-rules');
    return r.data;
  });

export const deleteMasterLobbyRule = (id) =>
  api.delete(`/master/lobby-rules/${id}`).then((r) => {
    invalidateCache('lobby-rules');
    return r.data;
  });

export const getRewardWheelState = (force = false) =>
  fetchWithCache('reward-wheel', () => api.get('/rewards/wheel').then((r) => r.data), {
    ttlMs: 10000,
    force,
    persist: true,
  });

export const spinRewardWheel = () =>
  api.post('/rewards/wheel/spin').then((r) => {
    invalidateCache('reward-wheel', 'notifications');
    return r.data;
  });

export const convertRewardStars = () =>
  api.post('/rewards/stars/convert').then((r) => {
    invalidateCache('reward-wheel', 'dashboard', 'wallet-profile', 'profile', 'notifications');
    return r.data;
  });
