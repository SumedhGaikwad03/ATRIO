import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { isTokenValid } from "../../utils/auth";

export interface PrivateRouteProps {
  children: ReactNode;
}

function PrivateRoute({ children }: PrivateRouteProps) {
  // Validate JWT expiry instead of only checking presence in localStorage.
  return isTokenValid() ? <>{children}</> : <Navigate to="/login" replace />;
}

export default PrivateRoute;
