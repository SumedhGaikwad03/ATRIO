import { Navigate } from "react-router-dom";
import { isTokenValid } from "../../utils/auth";

function PrivateRoute({ children }) {
  // validate JWT expiry instead of just checking if a token string exists in localStorage
  return isTokenValid() ? children : <Navigate to="/login" replace />;
}

export default PrivateRoute;
// this improves client side ux control  by ensuring that only authenticated users can access certain routes, 
// and it also provides a better user experience by redirecting unauthenticated users to the login page. and the users with valid tokens
// can access the rooms and notes page without any issues.
// it can be used as a reusable checkpoint for any future routes that need auth 
