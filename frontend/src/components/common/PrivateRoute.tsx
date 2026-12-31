import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { isTokenValid } from "../../utils/auth";
import { activateDemoPeerFromUrl } from "../../utils/storage";

export interface PrivateRouteProps {
  children: ReactNode;
}

function PrivateRoute({ children }: PrivateRouteProps) {
  // Activate isolated 2nd-tab peer credentials before validating JWT or connecting sockets.
  activateDemoPeerFromUrl();

  // Validate JWT expiry instead of only checking presence in localStorage.
  return isTokenValid() ? <>{children}</> : <Navigate to="/login" replace />;
}

export default PrivateRoute;
