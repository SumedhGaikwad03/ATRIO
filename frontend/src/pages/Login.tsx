import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { login } from "../features/auth/services/authService";
import {
  launchDemoSession,
  warmUpBackend,
} from "../features/auth/utils/demoLaunch";
import { resolveSafeRedirect } from "../utils/auth";
import { extractApiErrorMessage, getErrorStatus } from "../utils/error";
import { setAuthSession } from "../utils/storage";
import "../styles/auth.css";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = resolveSafeRedirect(searchParams.get("redirect"));

  useEffect(() => {
    warmUpBackend();
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading || demoLoading) return;
    setLoading(true);
    setError("");
    try {
      const res = await login({ email, password });
      setAuthSession(res.data);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      const status = getErrorStatus(err);
      if (status === 429) {
        setError(
          extractApiErrorMessage(err, "Too many login attempts. Please wait a bit.")
        );
      } else if (!status || status >= 500) {
        setError("Unable to reach the server right now. Please try again.");
      } else {
        setError(extractApiErrorMessage(err, "Invalid email or password"));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleStartDemo = async () => {
    if (loading || demoLoading) return;
    setDemoLoading(true);
    setError("");
    try {
      const demoRoomId = await launchDemoSession();
      navigate(`/rooms/${demoRoomId}`);
    } catch (err) {
      setError(
        extractApiErrorMessage(
          err,
          "Unable to start the live demo workspace right now. Please try again."
        )
      );
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="atrio-auth">
      <div className="blob blob-1" />
      <div className="blob blob-2" />
      <div className="blob blob-3" />
      <div className="blob blob-4" />
      <div className="blob blob-5" />

      <div className="shape sq1" /><div className="shape sq2" />
      <div className="shape sq3" /><div className="shape sq4" />
      <div className="shape sq5" /><div className="shape sq6" />
      <div className="shape c1" /><div className="shape c2" />
      <div className="shape c3" /><div className="shape c4" />

      <div className="auth-wrap">
        <div className="above-card">
          <div className="logo-row">
            <div className="logo-mark">
              <span>A</span>
            </div>
            <div className="logo-name">
              Atri<em>o</em>
            </div>
          </div>

          <p className="tagline">Where your team thinks out loud — together.</p>

          <div className="pills">
            <span className="pill">
              <span className="pill-dot" />
              Real-time rooms
            </span>
            <span className="pill">
              <span className="pill-dot" />
              Live collaboration
            </span>
            <span className="pill">
              <span className="pill-dot" />
              Shared notes
            </span>
          </div>
        </div>

        <div className="auth-card">
          <div className="card-shine" />
          <div className="card-body">
            <form onSubmit={handleSubmit}>
              <div className="field">
                <label htmlFor="login-email">Email</label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                />
              </div>

              <div className="field">
                <label htmlFor="login-password">Password</label>
                <input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                />
              </div>

              {error && (
                <div className="auth-error" role="alert">
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                  >
                    <circle cx="8" cy="8" r="7" stroke="#dc2626" strokeWidth="1.5" />
                    <path
                      d="M8 5v3.5M8 11v.5"
                      stroke="#dc2626"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  {error}
                </div>
              )}

              <button type="submit" className="auth-btn" disabled={loading || demoLoading}>
                {loading ? (
                  <>
                    <span className="spinner" />
                    Signing in…
                  </>
                ) : (
                  "Sign in →"
                )}
              </button>
            </form>

            <div className="auth-divider">
              <span>or</span>
            </div>

            <button
              type="button"
              className="demo-btn"
              onClick={handleStartDemo}
              disabled={loading || demoLoading}
            >
              {demoLoading ? (
                <>
                  <span className="spinner spinner-dark" />
                  Launching live sandbox…
                </>
              ) : (
                "Try Live Demo (No Sign-Up) →"
              )}
            </button>
            <p className="demo-caption">
              Opens an isolated 2h workspace with real MongoDB + Socket.io sync
            </p>

            <div className="auth-footer" style={{ marginTop: "16px" }}>
              New to Atrio?{" "}
              <button
                type="button"
                className="auth-link-btn"
                onClick={() =>
                  navigate(
                    redirectTarget !== "/rooms"
                      ? `/signup?redirect=${encodeURIComponent(redirectTarget)}`
                      : "/signup"
                  )
                }
              >
                Create an account
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;
