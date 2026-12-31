import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { launchDemoSession } from "../features/auth/utils/demoLaunch";
import { extractApiErrorMessage } from "../utils/error";
import "../styles/auth.css";

function DemoEntry() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setError("");

    launchDemoSession()
      .then((demoRoomId) => {
        if (active) {
          navigate(`/rooms/${demoRoomId}`, { replace: true });
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            extractApiErrorMessage(
              err,
              "Unable to launch the live sandbox right now. The server may still be waking up."
            )
          );
        }
      });

    return () => {
      active = false;
    };
  }, [attempt, navigate]);

  return (
    <div className="atrio-auth">
      <div className="blob blob-1" />
      <div className="blob blob-2" />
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
          <p className="tagline">Preparing your live collaborative workspace…</p>
        </div>

        <div className="auth-card">
          <div className="card-shine" />
          <div className="card-body" style={{ textAlign: "center" }}>
            {error ? (
              <>
                <div className="auth-error" role="alert">
                  {error}
                </div>
                <button
                  type="button"
                  className="auth-btn"
                  onClick={() => setAttempt((n) => n + 1)}
                >
                  Retry Live Demo
                </button>
                <div className="auth-footer" style={{ marginTop: "14px" }}>
                  <button
                    type="button"
                    className="auth-link-btn"
                    onClick={() => navigate("/login")}
                  >
                    Back to Sign In
                  </button>
                </div>
              </>
            ) : (
              <p className="demo-caption" style={{ fontSize: "14px", margin: "12px 0" }}>
                <span className="spinner spinner-dark" />
                Seeding live workspace &amp; WebSocket session…
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default DemoEntry;
