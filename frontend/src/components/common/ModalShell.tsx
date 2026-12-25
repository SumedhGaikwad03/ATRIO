import { useEffect, type CSSProperties, type ReactNode } from "react";
import "../../styles/modal.css";

export interface ModalShellProps {
  show: boolean;
  onClose?: () => void;
  stripe?: "warm" | "danger";
  maxWidthClass?: string;
  cardClassName?: string;
  cardStyle?: CSSProperties;
  ariaLabel?: string;
  children: ReactNode;
}

// Shared modal chrome keeping backdrop click, Escape dismissal, and card styles consistent.
function ModalShell({
  show,
  onClose,
  stripe = "warm",
  maxWidthClass = "max-w-sm",
  cardClassName = "",
  cardStyle,
  ariaLabel,
  children,
}: ModalShellProps) {
  useEffect(() => {
    if (!show || !onClose) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [show, onClose]);

  if (!show) return null;

  const stripeClass =
    stripe === "danger" ? "atrio-modal-stripe-danger" : "atrio-modal-stripe-warm";

  return (
    <div
      className="atrio-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={onClose}
    >
      <div
        className={`atrio-modal-card ${maxWidthClass} ${cardClassName}`.trim()}
        style={cardStyle}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={stripeClass} />
        {children}
      </div>
    </div>
  );
}

export default ModalShell;
