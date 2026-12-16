import React from 'react';
import { useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router-dom';

export default function PrivateRoute({ role }) {
  const { pathname, search, hash } = useLocation();
  const { userInfo } = useSelector((state) => state.userSignin);
  const allowed = !role || [role].flat().some((key) => userInfo?.[key]);
  if (!userInfo) {
    const redirect = encodeURIComponent(pathname + search + hash);
    return <Navigate to={`/signin?redirect=${redirect}`} replace />;
  }
  if (!allowed) return <Navigate to="/signin" />;
  return <Outlet />;
}
