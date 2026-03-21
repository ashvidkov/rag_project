import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { getStoredCredentials } from '../../lib/adminAuth';

/**
 * Пропускает к дочерним маршрутам админки только при наличии сохранённых учётных данных.
 */
export const AdminAuthGuard = () => {
  const location = useLocation();
  const ok = getStoredCredentials() !== null;
  if (!ok) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }
  return <Outlet />;
};
