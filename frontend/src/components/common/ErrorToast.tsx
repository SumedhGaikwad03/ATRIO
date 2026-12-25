import { useEffect } from "react";

export interface ErrorToastProps {
  message: string | null;
  onDismiss?: () => void;
}

// Lightweight floating toast for surfacing API and rollback errors without external libraries.
function ErrorToast({ message, onDismiss }: ErrorToastProps) {
  useEffect(() => {
    if (!message || !onDismiss) return;

    const timer = setTimeout(() => {
      onDismiss();
    }, 4500);

    return () => clearTimeout(timer);
  }, [message, onDismiss]);

  if (!message) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      style={{
        position: "fixed",
        bottom: "24px",
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 60,
        display: "flex",
        alignItems: "center",
        gap: "10px",
        maxWidth: "min(92vw, 440px)",
        padding: "11px 16px",
        borderRadius: "14px",
        background: "rgba(254, 242, 242, 0.96)",
        border: "1px solid rgba(248, 113, 113, 0.45)",
        boxShadow: "0 12px 32px rgba(185, 28, 28, 0.16)",
        backdropFilter: "blur(12px)",
        color: "#b91c1c",
        fontFamily: "'DM Sans', sans-serif",
        fontSize: "13px",
        fontWeight: 500,
      }}
    >
      <span aria-hidden="true">⚠</span>
      <span style={{ flex: 1 }}>{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          style={{
            border: "none",
            background: "transparent",
            color: "#b91c1c",
            fontSize: "16px",
            fontWeight: 700,
            lineHeight: 1,
            cursor: "pointer",
            padding: "2px 4px",
          }}
        >
          ×
        </button>
      )}
    </div>
  );
}

export default ErrorToast;
