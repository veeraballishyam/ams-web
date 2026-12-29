import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../../context/AuthContext';
import type { UserRole } from '../../types/ams';
import { ForbiddenPage } from '../../pages/ForbiddenPage';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  children: ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated || !user) {
    const returnTo = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(returnTo)}`} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <ForbiddenPage
        message={`Your role (${user.title}) does not have permission to open this page.`}
      />
    );
  }

  return <>{children}</>;
}
