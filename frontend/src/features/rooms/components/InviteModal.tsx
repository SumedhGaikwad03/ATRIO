import { useEffect, useRef, useState, type FormEvent } from "react";
import ModalShell from "../../../components/common/ModalShell";
import { extractApiErrorMessage } from "../../../utils/error";

export interface InviteModalProps {
  show: boolean;
  onClose: () => void;
  onInvite: (email: string) => Promise<void>;
  inviteCode?: string | null;
  isDemo?: boolean;
  onGenerateInviteLink?: () => Promise<string | null>;
  onRevokeInviteLink?: () => Promise<void>;
}

function InviteModal({
  show,
  onClose,
  onInvite,
  inviteCode = null,
  isDemo = false,
  onGenerateInviteLink,
  onRevokeInviteLink,
}: InviteModalProps) {
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkError, setLinkError] = useState("");
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const inviteUrl =
    inviteCode && typeof window !== "undefined"
      ? `${window.location.origin}/join/${inviteCode}`
      : "";

  const handleClose = () => {
    setInviteEmail("");
    setInviteError("");
    setLinkError("");
    setCopied(false);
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

  const markCopied = () => {
    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      copyTimerRef.current = null;
    }, 2000);
  };

  const handleCopyUrl = async (urlToCopy: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(urlToCopy);
        markCopied();
      }
    } catch {
      setLinkError("Copy failed — select and copy the link manually.");
    }
  };

  const handleGenerateLink = async () => {
    if (!onGenerateInviteLink || linkBusy) return;
    setLinkBusy(true);
    setLinkError("");
    try {
      const code = await onGenerateInviteLink();
      if (code && typeof window !== "undefined") {
        await handleCopyUrl(`${window.location.origin}/join/${code}`);
      }
    } catch (err) {
      setLinkError(extractApiErrorMessage(err, "Could not update invite link."));
    } finally {
      setLinkBusy(false);
    }
  };

  const handleRevokeLink = async () => {
    if (!onRevokeInviteLink || linkBusy) return;
    setLinkBusy(true);
    setLinkError("");
    setCopied(false);
    try {
      await onRevokeInviteLink();
    } catch (err) {
      setLinkError(extractApiErrorMessage(err, "Could not revoke invite link."));
    } finally {
      setLinkBusy(false);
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

        {!isDemo && onGenerateInviteLink && (
          <div
            className="rounded-xl p-4 mb-5"
            style={{ background: "#fffbeb", border: "1px solid #fde68a" }}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-semibold text-amber-800 uppercase tracking-wider">
                Shareable Invite Link
              </span>
              {inviteCode && onRevokeInviteLink && (
                <button
                  type="button"
                  disabled={linkBusy}
                  onClick={() => void handleRevokeLink()}
                  className="text-[11px] font-semibold text-red-500 hover:text-red-600 disabled:opacity-50"
                >
                  Revoke link
                </button>
              )}
            </div>

            {inviteUrl ? (
              <div className="space-y-2.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    aria-label="Shareable room invite link"
                    value={inviteUrl}
                    onClick={(e) => e.currentTarget.select()}
                    className="atrio-modal-input text-xs py-2 px-3"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl(inviteUrl)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white whitespace-nowrap transition"
                    style={{
                      background: copied
                        ? "#059669"
                        : "linear-gradient(135deg,#f97316,#ea580c)",
                    }}
                  >
                    {copied ? "Copied ✓" : "Copy Link"}
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-amber-700">
                    Anyone signed in with this link can join this room.
                  </span>
                  <button
                    type="button"
                    disabled={linkBusy}
                    onClick={() => void handleGenerateLink()}
                    className="text-[11px] font-semibold text-amber-700 underline underline-offset-2 hover:text-orange-600 disabled:opacity-50"
                  >
                    {linkBusy ? "Rotating…" : "Reset link"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-amber-700 leading-relaxed">
                  Share one URL in chat or email — no need to ask for their email first.
                </p>
                <button
                  type="button"
                  disabled={linkBusy}
                  onClick={() => void handleGenerateLink()}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white whitespace-nowrap transition disabled:opacity-50"
                  style={{
                    background: "linear-gradient(135deg,#f97316,#ea580c)",
                  }}
                >
                  {linkBusy ? "Creating…" : "Create Link"}
                </button>
              </div>
            )}

            {linkError && (
              <p role="alert" className="text-xs text-red-600 font-medium mt-2">
                ⚠ {linkError}
              </p>
            )}
          </div>
        )}

        <form onSubmit={handleInvite}>
          <div className="mb-4">
            <label
              htmlFor="invite-email"
              className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-2 block"
            >
              Invite by email address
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
