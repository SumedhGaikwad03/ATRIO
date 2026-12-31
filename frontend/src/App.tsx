import { Suspense, lazy } from "react";
import {
  BrowserRouter as Router,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";

import PrivateRoute from "./components/common/PrivateRoute";
import { isTokenValid } from "./utils/auth";

// Split page bundles by route so users on login/rooms do not download RoomView code upfront.
const Signup = lazy(() => import("./pages/Signup"));
const Login = lazy(() => import("./pages/Login"));
const DemoEntry = lazy(() => import("./pages/DemoEntry"));
const JoinRoom = lazy(() => import("./pages/JoinRoom"));
const Rooms = lazy(() => import("./pages/Rooms"));
const RoomView = lazy(() => import("./pages/RoomView"));

function RouteFallback() {
  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "linear-gradient(135deg,#fffbeb 0%,#fef3c7 35%,#fff7ed 65%,#ffedd5 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          width: "40px",
          height: "40px",
          borderRadius: "12px",
          background: "linear-gradient(135deg,#fbbf24,#f97316)",
        }}
      />
    </div>
  );
}

function App() {
  return (
    <Router>
      <div className="animate-page">
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/signup" element={<Signup />} />
            <Route path="/login" element={<Login />} />
            <Route path="/demo" element={<DemoEntry />} />
            <Route path="/join/:inviteCode" element={<JoinRoom />} />
            <Route
              path="/"
              element={
                isTokenValid() ? (
                  <Navigate to="/rooms" />
                ) : (
                  <Navigate to="/login" />
                )
              }
            />
            <Route
              path="/rooms"
              element={
                <PrivateRoute>
                  <Rooms />
                </PrivateRoute>
              }
            />
            <Route
              path="/rooms/:roomId"
              element={
                <PrivateRoute>
                  <RoomView />
                </PrivateRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </div>
    </Router>
  );
}

export default App;
