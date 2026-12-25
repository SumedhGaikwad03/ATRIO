import type { RoomError } from "../hooks/useRoom";

export interface RoomStatusViewProps {
  loading: boolean;
  error: RoomError | null;
  onRetry: () => void;
  onBack: () => void;
}

function RoomStatusView({
  loading,
  error,
  onRetry,
  onBack,
}: RoomStatusViewProps) {
  if (loading) {
    return (
      <div
        className="room-root"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "column",
          gap: "16px",
        }}
      >
        <div className="blob blob-1" />
        <div className="blob blob-2" />
        <div
          style={{
            width: "44px",
            height: "44px",
            borderRadius: "13px",
            background: "linear-gradient(135deg,#fbbf24,#f97316)",
            animation: "pulse 1.4s ease-in-out infinite",
            position: "relative",
            zIndex: 1,
          }}
        />
        <p
          style={{
            color: "#92400e",
            fontSize: "14px",
            fontWeight: 500,
            position: "relative",
            zIndex: 1,
          }}
        >
          Loading room…
        </p>
      </div>
    );
  }

  return (
    <div
      className="room-root"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
      }}
    >
      <div className="blob blob-1" />
      <div className="blob blob-2" />
      <div
        role="alert"
        style={{
          position: "relative",
          zIndex: 1,
          width: "100%",
          maxWidth: "420px",
          background: "rgba(255,255,255,0.85)",
          backdropFilter: "blur(20px)",
          border: "1px solid rgba(253,230,138,0.65)",
          borderRadius: "24px",
          padding: "32px",
          textAlign: "center",
          boxShadow: "0 16px 48px rgba(194,65,12,0.12)",
        }}
      >
        <h2
          style={{
            fontFamily: "'Playfair Display', serif",
            fontSize: "22px",
            fontWeight: 700,
            color: "#1c1917",
            marginBottom: "8px",
          }}
        >
          {error?.status === 403
            ? "Access Denied"
            : error?.status === 404
              ? "Room Not Found"
              : "Unable to Load Room"}
        </h2>
        <p
          style={{
            fontSize: "14px",
            color: "#78716c",
            lineHeight: 1.6,
            marginBottom: "24px",
          }}
        >
          {error?.message || "Could not load this room."}
        </p>
        <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
          <button
            type="button"
            onClick={onRetry}
            className="back-btn"
            style={{ padding: "10px 18px", fontSize: "13px", fontWeight: 600 }}
          >
            Retry
          </button>
          <button
            type="button"
            onClick={onBack}
            className="hbtn hbtn-invite"
            style={{ padding: "10px 18px", fontSize: "13px", fontWeight: 600 }}
          >
            Back to Rooms
          </button>
        </div>
      </div>
    </div>
  );
}

export default RoomStatusView;
