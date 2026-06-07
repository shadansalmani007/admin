import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../store/authStore.jsx";
import Loader from "../components/common/Loader";

function ProtectedRoute() {
  const location = useLocation();
  const { isAuthenticated, isReady } = useAuth();

  if (!isReady) {
    return <Loader label="Restoring session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}

export default ProtectedRoute;
