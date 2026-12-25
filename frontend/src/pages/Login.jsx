import { useState } from "react";
import { login } from "../features/auth/services/authService";
import { useNavigate } from "react-router-dom";
import { setAuthSession } from "../utils/storage";
import "../styles/auth.css";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      const res = await login({ email, password });
      setAuthSession(res.data);
      navigate("/rooms");
    } catch (err) {
      // show rate-limit or server outage messages instead of masking everything as wrong password
      const status = err?.response?.status;
      if (status === 429) {
        setError(err.response?.data?.message || "Too many login attempts. Please wait a bit.");
      } else if (!status || status >= 500) {
        setError("Unable to reach the server right now. Please try again.");
      } else {
        setError(err.response?.data?.message || "Invalid email or password");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="atrio-auth">

      {/* Blobs */}
      <div className="blob blob-1" />
      <div className="blob blob-2" />
      <div className="blob blob-3" />
      <div className="blob blob-4" />
      <div className="blob blob-5" />

      {/* Shapes */}
      <div className="shape sq1" /><div className="shape sq2" />
      <div className="shape sq3" /><div className="shape sq4" />
      <div className="shape sq5" /><div className="shape sq6" />
      <div className="shape c1" /><div className="shape c2" />
      <div className="shape c3" /><div className="shape c4" />

      {/* All content stacked */}
      <div className="auth-wrap">

        {/* ── ABOVE CARD ── */}
        <div className="above-card">
          <div className="logo-row">
            <div className="logo-mark"><span>A</span></div>
            <div className="logo-name">Atri<em>o</em></div>
          </div>

          <p className="tagline">
            Where your team thinks out loud — together.
          </p>

          <div className="pills">
            <span className="pill"><span className="pill-dot" />Real-time rooms</span>
            <span className="pill"><span className="pill-dot" />Live collaboration</span>
            <span className="pill"><span className="pill-dot" />Shared notes</span>
          </div>
        </div>

        {/* ── GLASS CARD — form only ── */}
        <div className="auth-card">
          <div className="card-shine" />
          <div className="card-body">

            {/* native form enables Enter submission across email and password fields */}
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
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <circle cx="8" cy="8" r="7" stroke="#dc2626" strokeWidth="1.5"/>
                    <path d="M8 5v3.5M8 11v.5" stroke="#dc2626" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                  {error}
                </div>
              )}

              <button type="submit" className="auth-btn" disabled={loading}>
                {loading ? <><span className="spinner" />Signing in…</> : "Sign in →"}
              </button>
            </form>

            <div className="auth-divider"><span>or</span></div>

            <div className="auth-footer">
              New to Atrio?{" "}
              <button
                type="button"
                className="auth-link-btn"
                onClick={() => navigate("/signup")}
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
