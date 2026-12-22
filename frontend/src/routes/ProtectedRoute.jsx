import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import RoleLogin from '../pages/RoleLogin';

export default function ProtectedRoute({ roles, loginRole }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user && loginRole) return <RoleLogin role={loginRole} />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'INFLUENCER' && !['/collab', '/influencer'].includes(location.pathname)) {
    return <Navigate to="/collab" replace />;
  }
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={user.role === 'INFLUENCER' ? '/collab' : '/dashboard'} replace />;
  }
  return <Outlet />;
}
