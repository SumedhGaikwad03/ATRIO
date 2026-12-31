import { useState, type FormEvent } from "react";
import ModalShell from "../../../components/common/ModalShell";
import { refreshSocketAuth } from "../../../sockets";
import { extractApiErrorMessage } from "../../../utils/error";
import {
  getUserId,
  getUsername,
  isDemoSession,
  setAuthSession,
} from "../../../utils/storage";
import { changePassword } from "../services/authService";

export interface ChangePasswordModalProps {
  show: boolean;
  onClose: () => void;
}

function ChangePasswordModal({ show, onClose }: ChangePasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const isDemo = isDemoSession();

  const resetFields = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError("");
    setSuccessMessage("");
  };

  const handleClose = () => {
    if (submitting) return;
    resetFields();
    onClose();
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting || isDemo) return;

    setError("");
    setSuccessMessage("");

    if (!currentPassword || !newPassword) {
      setError("Please fill in your current and new password.");
      return;
    }

    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    if (newPassword === currentPassword) {
      setError("New password must be different from your current password.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await changePassword({ currentPassword, newPassword });
      setAuthSession({
        token: res.data.token,
        username: getUsername(),
        userId: getUserId(),
        isDemo: false,
      });
      refreshSocketAuth();

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMessage(res.data.message);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Could not update your password."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell show={show} onClose={handleClose} ariaLabel="Account Settings">
      <div className="p-7">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2
              style={{ fontFamily: "'Playfair Display', serif" }}
              className="text-xl font-bold text-amber-800"
            >
              Account Settings
            </h2>
            <p className="text-xs text-amber-600 mt-0.5">
              Signed in as <strong>{getUsername() || "User"}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close account settings"
            className="w-7 h-7 rounded-full bg-amber-100 text-amber-600 hover:bg-red-100 hover:text-red-500 transition flex items-center justify-center font-bold text-lg"
          >
            ×
          </button>
        </div>

        {isDemo ? (
          <div
            className="rounded-xl p-4 mb-5 text-xs text-amber-900 leading-relaxed"
            style={{ background: "#fffbeb", border: "1px solid #fde68a" }}
          >
            Password changes are disabled for temporary live demo accounts.
            Create a free account to manage your password and revoke active
            sessions across devices.
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="mb-3.5">
              <label
                htmlFor="account-current-password"
                className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-1.5 block"
              >
                Current password
              </label>
              <input
                id="account-current-password"
                type="password"
                className="atrio-modal-input"
                placeholder="Enter current password"
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  if (error) setError("");
                }}
                autoComplete="current-password"
              />
            </div>

            <div className="mb-3.5">
              <label
                htmlFor="account-new-password"
                className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-1.5 block"
              >
                New password
              </label>
              <input
                id="account-new-password"
                type="password"
                className="atrio-modal-input"
                placeholder="At least 6 characters"
                minLength={6}
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (error) setError("");
                }}
                autoComplete="new-password"
              />
            </div>

            <div className="mb-4">
              <label
                htmlFor="account-confirm-password"
                className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-1.5 block"
              >
                Confirm new password
              </label>
              <input
                id="account-confirm-password"
                type="password"
                className="atrio-modal-input"
                placeholder="Repeat new password"
                minLength={6}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (error) setError("");
                }}
                autoComplete="new-password"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-red-600 font-medium mb-4"
                style={{
                  background: "rgba(254,226,226,0.75)",
                  border: "1px solid rgba(252,165,165,0.4)",
                }}
              >
                <span aria-hidden="true">⚠</span> {error}
              </div>
            )}

            {successMessage && (
              <div
                role="status"
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-emerald-700 font-medium mb-4"
                style={{
                  background: "#ecfdf5",
                  border: "1px solid #6ee7b7",
                }}
              >
                <span aria-hidden="true">✓</span> {successMessage}
              </div>
            )}

            <div className="flex gap-2 mt-2">
              <button
                type="button"
                onClick={handleClose}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium text-gray-500 transition hover:bg-gray-100"
                style={{ background: "#f3f4f6" }}
              >
                Close
              </button>
              <button
                type="submit"
                disabled={
                  submitting ||
                  !currentPassword ||
                  !newPassword ||
                  !confirmPassword
                }
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white transition-all hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                style={{
                  background: "linear-gradient(135deg,#f97316,#ea580c)",
                  boxShadow: "0 4px 14px rgba(234,88,12,0.3)",
                }}
              >
                {submitting ? "Updating…" : "Update Password →"}
              </button>
            </div>
          </form>
        )}

        {isDemo && (
          <button
            type="button"
            onClick={handleClose}
            className="w-full py-2.5 rounded-xl text-sm font-medium text-amber-800 transition hover:bg-amber-100"
            style={{ background: "#fef3c7" }}
          >
            Got it
          </button>
        )}
      </div>
    </ModalShell>
  );
}

export default ChangePasswordModal;
