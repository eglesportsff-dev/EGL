import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from '../layouts/AppLayout.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';

const lazyRetry = (importer) =>
  lazy(() =>
    importer().catch((err) => {
      const reloadedKey = 'nexus_chunk_reload';
      try {
        const last = Number(window.sessionStorage.getItem(reloadedKey) || 0);
        if (!last || Date.now() - last > 15000) {
          window.sessionStorage.setItem(reloadedKey, String(Date.now()));
          window.location.reload();
          return new Promise(() => { });
        }
      } catch {
        // Ignore storage errors
      }
      throw err;
    })
  );

import Dashboard from '../pages/Dashboard.jsx';
import Matches from '../pages/Matches.jsx';
import Wallet from '../pages/Wallet.jsx';
import Leaderboard from '../pages/Leaderboard.jsx';
import Profile from '../pages/Profile.jsx';

const Login = lazyRetry(() => import('../pages/Login.jsx'));
const Register = lazyRetry(() => import('../pages/Register.jsx'));
const Landing = lazyRetry(() => import('../pages/Landing.jsx'));
const UpcomingMatches = lazyRetry(() => import('../pages/UpcomingMatches.jsx'));
const Notifications = lazyRetry(() => import('../pages/Notifications.jsx'));
const PointTable = lazyRetry(() => import('../pages/PointTable.jsx'));
const HelpCenter = lazyRetry(() => import('../pages/HelpCenter.jsx'));
const ControllerPanel = lazyRetry(() => import('../pages/ControllerPanel.jsx'));
const ControllerPendingReview = lazyRetry(() => import('../pages/ControllerPendingReview.jsx'));
const ControllerTodayReviewed = lazyRetry(() => import('../pages/ControllerTodayReviewed.jsx'));
const ControllerTotalReviews = lazyRetry(() => import('../pages/ControllerTotalReviews.jsx'));
const MasterPanel = lazyRetry(() => import('../pages/MasterPanel.jsx'));
const MasterHelpCenter = lazyRetry(() => import('../pages/MasterHelpCenter.jsx'));
const AdminPanel = lazyRetry(() => import('../pages/AdminPanel.jsx'));
const AdminPlayers = lazyRetry(() => import('../pages/AdminPlayers.jsx'));
const AdminControllers = lazyRetry(() => import('../pages/AdminControllers.jsx'));
const AdminMasters = lazyRetry(() => import('../pages/AdminMasters.jsx'));
const MasterDeposits = lazyRetry(() => import('../pages/MasterDeposits.jsx'));
const MasterWithdraws = lazyRetry(() => import('../pages/MasterWithdraws.jsx'));
const MasterMatches = lazyRetry(() => import('../pages/MasterMatches.jsx'));
const MasterControllers = lazyRetry(() => import('../pages/MasterControllers.jsx'));
const MasterCollabs = lazyRetry(() => import('../pages/MasterCollabs.jsx'));
const MasterReferrals = lazyRetry(() => import('../pages/MasterReferrals.jsx'));
const MasterPlayers = lazyRetry(() => import('../pages/MasterPlayers.jsx'));
const MasterLeaderboardClaims = lazyRetry(() => import('../pages/MasterLeaderboardClaims.jsx'));
const CollabPortal = lazyRetry(() => import('../pages/CollabPortal.jsx'));
const ReferAndEarn = lazyRetry(() => import('../pages/ReferAndEarn.jsx'));
const ActivityRewards = lazyRetry(() => import('../pages/ActivityRewards.jsx'));
const ActivePlayers = lazyRetry(() => import('../pages/ActivePlayers.jsx'));
const CommunityChat = lazyRetry(() => import('../pages/CommunityChat.jsx'));

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/matches" element={<Matches />} />
          <Route path="/upcoming-matches" element={<UpcomingMatches />} />
          <Route path="/community-chat" element={<CommunityChat />} />
          <Route path="/wallet" element={<Wallet />} />
          <Route path="/refer" element={<ReferAndEarn />} />
          <Route path="/rewards" element={<ActivityRewards />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/point-table" element={<PointTable />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/help" element={<HelpCenter />} />
          <Route path="/active-players" element={<ActivePlayers />} />
        </Route>
      </Route>
      <Route element={<ProtectedRoute roles={['CONTROLLER']} loginRole="CONTROLLER" />}>
        <Route element={<AppLayout />}>
          <Route path="/controller" element={<ControllerPanel />} />
          <Route path="/controller/reviews/pending" element={<ControllerPendingReview />} />
          <Route path="/controller/reviews/today" element={<ControllerTodayReviewed />} />
          <Route path="/controller/reviews/total" element={<ControllerTotalReviews />} />
        </Route>
      </Route>
      <Route element={<ProtectedRoute roles={['MASTER_CONTROLLER']} loginRole="MASTER_CONTROLLER" />}>
        <Route element={<AppLayout />}>
          <Route path="/master" element={<MasterPanel />} />
          <Route path="/master/controllers" element={<MasterControllers />} />
          <Route path="/master/collabs" element={<MasterCollabs />} />
          <Route path="/master/referrals" element={<MasterReferrals />} />
          <Route path="/master/players" element={<MasterPlayers />} />
          <Route path="/master/leaderboard-claims" element={<MasterLeaderboardClaims />} />
          <Route path="/master/deposits" element={<MasterDeposits />} />
          <Route path="/master/withdraws" element={<MasterWithdraws />} />
          <Route path="/master/matches" element={<MasterMatches />} />
          <Route path="/master/help" element={<MasterHelpCenter />} />
        </Route>
      </Route>
      <Route element={<ProtectedRoute roles={['INFLUENCER']} loginRole="INFLUENCER" />}>
        <Route element={<AppLayout />}>
          <Route path="/collab" element={<CollabPortal />} />
          <Route path="/influencer" element={<CollabPortal />} />
        </Route>
      </Route>
      <Route element={<ProtectedRoute roles={['ADMIN']} loginRole="ADMIN" />}>
        <Route element={<AppLayout />}>
          <Route path="/admin" element={<AdminPanel />} />
          <Route path="/admin/players" element={<AdminPlayers />} />
          <Route path="/admin/controllers" element={<AdminControllers />} />
          <Route path="/admin/masters" element={<AdminMasters />} />
        </Route>
      </Route>
    </Routes>
  );
}
