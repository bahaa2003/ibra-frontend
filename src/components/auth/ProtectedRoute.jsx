import React, {useEffect} from 'react';
import AuthenticatorCard from '../account/AuthenticatorCard';
import StepUpDialog from './StepUpDialog';
import { Navigate, useLocation } from 'react-router-dom';
import useAuthStore from '../../store/useAuthStore';
import {
  ADMIN_SURFACE_ROLES,
  getDefaultRouteForRole,
  hasRequiredRole,
  userHasAllPermissions,
} from '../../utils/authRoles';
import {
  getAccountAccessRoute,
  isApprovedAccountStatus,
  normalizeAccountStatus,
} from '../../utils/accountStatus';

const ProtectedRoute = ({ children, roles = [], permissions = [] }) => {
  const { user, isAuthenticated, blockedStatus } = useAuthStore();
  const location = useLocation();
  const token=useAuthStore(state=>state.token);
  useEffect(()=>{
    if(!token)return;
    let expiry;
    try {expiry=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).exp*1000;}catch{return;}
    const check=()=>{if(Date.now()>=expiry)useAuthStore.getState().logout();};
    check();const timer=setTimeout(check,Math.max(0,Math.min(expiry-Date.now(),2147483647)));
    window.addEventListener('focus',check);document.addEventListener('visibilitychange',check);
    return()=>{clearTimeout(timer);window.removeEventListener('focus',check);document.removeEventListener('visibilitychange',check);};
  },[token]);
  const normalizedStatus = normalizeAccountStatus(user?.status || blockedStatus);
  const blockedRoute = getAccountAccessRoute(normalizedStatus);

  if (!isAuthenticated && blockedRoute) {
    return <Navigate to={blockedRoute} state={{ from: location }} replace />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  if (!isApprovedAccountStatus(normalizedStatus) && blockedRoute) {
    return <Navigate to={blockedRoute} state={{ from: location }} replace />;
  }

  if (user?.profileCompletionRequired === true && location.pathname !== '/complete-phone') {
    return <Navigate to="/complete-phone" replace />;
  }

  if (user?.mfaEnrollmentRequired) return <AuthenticatorCard restricted />;

  const fallbackPath = getDefaultRouteForRole(user?.role);

  if (roles.length > 0 && !hasRequiredRole(user?.role, roles)) {
    return <Navigate to={fallbackPath} replace />;
  }

  const requiredPermissions = Array.isArray(permissions) ? permissions : [permissions].filter(Boolean);
  if (requiredPermissions.length > 0 && !userHasAllPermissions(user, requiredPermissions)) {
    return <Navigate to={fallbackPath} replace />;
  }

  return <>{children}<StepUpDialog /></>;
};

export const AdminRoute = ({ children, permissions = [] }) => (
  <ProtectedRoute roles={ADMIN_SURFACE_ROLES} permissions={permissions}>
    {children}
  </ProtectedRoute>
);

export default ProtectedRoute;
