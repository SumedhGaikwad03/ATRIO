import { useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { signup } from "../features/auth/services/authService";
import type { SignupRequest } from "../types/contracts";
import { resolveSafeRedirect } from "../utils/auth";
import { extractApiErrorMessage } from "../utils/error";
import "../styles/auth.css";

function Signup() {
  const [form, setForm] = useState<SignupRequest>({
    username: "",
    email: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = resolveSafeRedirect(searchParams.get("redirect"));
  const loginDestination =
    redirectTarget !== "/rooms"
      ? `/login?redirect=${encodeURIComponent(redirectTarget)}`
      : "/login";

  const handleChange = (e: ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      await signup(form);
      navigate(loginDestination);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Signup failed"));
    } finally {
      setLoading(false);
    }
  };

  const filled = [form.username, form.email, form.password].filter((v) =>
    v.trim()
  ).length;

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
                <label htmlFor="signup-username">Username</label>
                <input
                  id="signup-username"
                  name="username"
                  value={form.username}
                  onChange={handleChange}
                  placeholder="yourname"
                  required
                  autoComplete="username"
                />
              </div>

              <div className="field">
                <label htmlFor="signup-email">Email</label>
                <input
                  id="signup-email"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                />
              </div>

              <div className="field">
                <label htmlFor="signup-password">Password</label>
                <input
                  id="signup-password"
                  name="password"
                  type="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  minLength={6}
                  required
                  autoComplete="new-password"
                />
              </div>

              <div className="progress-dots" aria-hidden="true">
                <div className={`dot ${filled >= 1 ? "active" : ""}`} />
                <div className={`dot ${filled >= 2 ? "active" : ""}`} />
                <div className={`dot ${filled >= 3 ? "active" : ""}`} />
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

              <button type="submit" className="auth-btn" disabled={loading}>
                {loading ? (
                  <>
                    <span className="spinner" />
                    Creating account…
                  </>
                ) : (
                  "Create account →"
                )}
              </button>
            </form>

            <div className="auth-divider">
              <span>or</span>
            </div>

            <div className="auth-footer">
              Already have an account?{" "}
              <button
                type="button"
                className="auth-link-btn"
                onClick={() => navigate(loginDestination)}
              >
                Sign in
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Signup;
