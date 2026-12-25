import { useState, type FormEvent } from "react";
import ModalShell from "../../../components/common/ModalShell";
import { extractApiErrorMessage } from "../../../utils/error";

export interface InviteModalProps {
  show: boolean;
  onClose: () => void;
  onInvite: (email: string) => Promise<void>;
}

function InviteModal({ show, onClose, onInvite }: InviteModalProps) {
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleClose = () => {
    setInviteEmail("");
    setInviteError("");
    onClose();
  };

  const handleInvite = async (e?: FormEvent<HTMLFormElement>) => {
    e?.preventDefault();
    if (!inviteEmail.trim() || submitting) return;

    setSubmitting(true);
    try {
      setInviteError("");
      await onInvite(inviteEmail.trim());
      setInviteEmail("");
      setInviteError("");
    } catch (err) {
      setInviteError(extractApiErrorMessage(err, "Something went wrong."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell show={show} onClose={handleClose} ariaLabel="Invite Someone">
      <div className="p-7">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2
              style={{ fontFamily: "'Playfair Display', serif" }}
              className="text-xl font-bold text-amber-800"
            >
              Invite Someone
            </h2>
            <p className="text-xs text-amber-500 mt-0.5">
              They'll get access to this room instantly
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close invite modal"
            className="w-7 h-7 rounded-full bg-amber-100 text-amber-600 hover:bg-red-100 hover:text-red-500 transition flex items-center justify-center font-bold text-lg"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleInvite}>
          <div className="mb-4">
            <label
              htmlFor="invite-email"
              className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-2 block"
            >
              Email address
            </label>
            <input
              id="invite-email"
              type="email"
              className="atrio-modal-input"
              placeholder="colleague@example.com"
              value={inviteEmail}
              onChange={(e) => {
                setInviteEmail(e.target.value);
                if (inviteError) setInviteError("");
              }}
              autoFocus
            />
          </div>

          {inviteError && (
            <div
              role="alert"
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-red-600 font-medium mb-4"
              style={{
                background: "rgba(254,226,226,0.75)",
                border: "1px solid rgba(252,165,165,0.4)",
              }}
            >
              <span aria-hidden="true">⚠</span> {inviteError}
            </div>
          )}

          <div className="flex gap-2 mt-2">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 py-2.5 rounded-xl text-sm font-medium text-gray-500 transition hover:bg-gray-100"
              style={{ background: "#f3f4f6" }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!inviteEmail.trim() || submitting}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white transition-all hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
              style={{
                background: "linear-gradient(135deg,#f97316,#ea580c)",
                boxShadow: inviteEmail.trim()
                  ? "0 4px 14px rgba(234,88,12,0.3)"
                  : "none",
              }}
            >
              {submitting ? "Sending…" : "Send Invite →"}
            </button>
          </div>
        </form>
      </div>
    </ModalShell>
  );
}

export default InviteModal;
