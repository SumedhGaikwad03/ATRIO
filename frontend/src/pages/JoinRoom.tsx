import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import * as roomService from "../features/rooms/services/roomService";
import { clearAuthStorage, isTokenValid } from "../utils/auth";
import { extractApiErrorMessage } from "../utils/error";
import { isDemoSession } from "../utils/storage";
import "../styles/auth.css";

function JoinRoom() {
  const { inviteCode } = useParams<{ inviteCode: string }>();
  const navigate = useNavigate();

  const [joining, setJoining] = useState(false);
  const [error, setError] = useState("");
  const attemptedRef = useRef(false);

  const isAuthenticated = isTokenValid();
  const demoSession = isDemoSession();

  useEffect(() => {
    if (!inviteCode || !isAuthenticated || demoSession || attemptedRef.current) {
      return;
    }

    attemptedRef.current = true;
    setJoining(true);
    setError("");

    roomService
      .joinRoomByInvite(inviteCode)
      .then((res) => {
        navigate(`/rooms/${res.data.room._id}`, { replace: true });
      })
      .catch((err) => {
        setError(
          extractApiErrorMessage(
            err,
            "This invite link is invalid, expired, or has been revoked."
          )
        );
        setJoining(false);
      });
  }, [inviteCode, isAuthenticated, demoSession, navigate]);

  const redirectPath = inviteCode ? `/join/${encodeURIComponent(inviteCode)}` : "/rooms";
  const encodedRedirect = encodeURIComponent(redirectPath);

  return (
    <div className="atrio-auth">
      <div className="blob blob-1" />
      <div className="blob blob-2" />
      <div className="blob blob-3" />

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
          <p className="tagline">Collaborative room invitation</p>
        </div>

        <div className="auth-card">
          <div className="card-shine" />
          <div className="card-body">
            {joining ? (
              <div style={{ textAlign: "center", padding: "18px 0" }}>
                <p
                  style={{
                    fontSize: "16px",
                    fontWeight: 700,
                    color: "#92400e",
                    marginBottom: "8px",
                  }}
                >
                  Joining workspace…
                </p>
                <p style={{ fontSize: "13px", color: "#78716c" }}>
                  Verifying your invite link and opening the room.
                </p>
              </div>
            ) : error ? (
              <div style={{ textAlign: "center" }}>
                <div className="auth-error" role="alert" style={{ marginBottom: "16px" }}>
                  <span>⚠</span> {error}
                </div>
                <button
                  type="button"
                  className="auth-btn"
                  onClick={() => navigate("/rooms")}
                >
                  Go to My Rooms →
                </button>
              </div>
            ) : demoSession ? (
              <div style={{ textAlign: "center" }}>
                <p
                  style={{
                    fontSize: "15px",
                    fontWeight: 700,
                    color: "#92400e",
                    marginBottom: "8px",
                  }}
                >
                  Sign in with a personal account to join
                </p>
                <p
                  style={{
                    fontSize: "13px",
                    color: "#78716c",
                    marginBottom: "18px",
                    lineHeight: 1.5,
                  }}
                >
                  You are currently viewing a temporary live demo sandbox. Sign in
                  or create a free account to accept this room invite.
                </p>
                <button
                  type="button"
                  className="auth-btn"
                  onClick={() => {
                    clearAuthStorage();
                    navigate(`/login?redirect=${encodedRedirect}`);
                  }}
                >
                  Switch Account &amp; Join →
                </button>
              </div>
            ) : (
              <div style={{ textAlign: "center" }}>
                <p
                  style={{
                    fontSize: "16px",
                    fontWeight: 700,
                    color: "#92400e",
                    marginBottom: "8px",
                  }}
                >
                  You've been invited to an Atrio room
                </p>
                <p
                  style={{
                    fontSize: "13px",
                    color: "#78716c",
                    marginBottom: "20px",
                    lineHeight: 1.5,
                  }}
                >
                  Sign in or create a free account and we'll drop you straight
                  into the shared board.
                </p>
                <button
                  type="button"
                  className="auth-btn"
                  onClick={() => navigate(`/login?redirect=${encodedRedirect}`)}
                >
                  Sign in to Join →
                </button>
                <div className="auth-footer" style={{ marginTop: "14px" }}>
                  New to Atrio?{" "}
                  <button
                    type="button"
                    className="auth-link-btn"
                    onClick={() => navigate(`/signup?redirect=${encodedRedirect}`)}
                  >
                    Create an account
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default JoinRoom;
