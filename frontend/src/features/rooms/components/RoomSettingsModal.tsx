import { useEffect, useState, type FormEvent } from "react";
import ModalShell from "../../../components/common/ModalShell";
import { extractApiErrorMessage } from "../../../utils/error";

export interface RoomSettingsModalProps {
  show: boolean;
  roomName: string;
  onClose: () => void;
  onRename: (nextName: string) => Promise<unknown>;
  onDelete: () => Promise<unknown>;
}

function RoomSettingsModal({
  show,
  roomName,
  onClose,
  onRename,
  onDelete,
}: RoomSettingsModalProps) {
  const [name, setName] = useState(roomName);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (show) {
      setName(roomName);
      setConfirmingDelete(false);
      setError("");
    }
  }, [show, roomName]);

  const handleClose = () => {
    if (saving || deleting) return;
    setConfirmingDelete(false);
    setError("");
    onClose();
  };

  const handleRenameSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || saving || deleting) return;

    if (trimmed === roomName.trim()) {
      handleClose();
      return;
    }

    setSaving(true);
    setError("");
    try {
      await onRename(trimmed);
      onClose();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Could not rename room."));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRoom = async () => {
    if (saving || deleting) return;
    setDeleting(true);
    setError("");
    try {
      await onDelete();
      onClose();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Could not delete room."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <ModalShell show={show} onClose={handleClose} ariaLabel="Room Settings">
      <div className="p-7">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2
              style={{ fontFamily: "'Playfair Display', serif" }}
              className="text-xl font-bold text-amber-800"
            >
              Room Settings
            </h2>
            <p className="text-xs text-amber-600 mt-0.5">
              Owner controls for "{roomName}"
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close room settings"
            className="w-7 h-7 rounded-full bg-amber-100 text-amber-600 hover:bg-red-100 hover:text-red-500 transition flex items-center justify-center font-bold text-lg"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleRenameSubmit} className="mb-6">
          <label
            htmlFor="room-rename-input"
            className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-2 block"
          >
            Room name
          </label>
          <div className="flex gap-2">
            <input
              id="room-rename-input"
              type="text"
              maxLength={80}
              className="atrio-modal-input"
              placeholder="Room name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError("");
              }}
              autoFocus
            />
            <button
              type="submit"
              disabled={!name.trim() || saving || deleting}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-white whitespace-nowrap transition disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                background: "linear-gradient(135deg,#f97316,#ea580c)",
              }}
            >
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </form>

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

        <div
          className="rounded-xl p-4"
          style={{
            background: "rgba(254,242,242,0.75)",
            border: "1px solid rgba(252,165,165,0.5)",
          }}
        >
          <p className="text-xs font-bold text-red-700 uppercase tracking-wider mb-1">
            Danger Zone
          </p>
          <p className="text-xs text-red-600 leading-relaxed mb-3">
            Deleting this room permanently removes the room and all of its
            notes and tasks for every member.
          </p>

          {confirmingDelete ? (
            <div className="flex gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmingDelete(false)}
                className="flex-1 py-2 rounded-xl text-xs font-medium text-gray-600 bg-white border border-gray-200 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDeleteRoom()}
                className="flex-1 py-2 rounded-xl text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? "Deleting…" : "Confirm Permanent Delete"}
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={saving || deleting}
              onClick={() => setConfirmingDelete(true)}
              className="w-full py-2 rounded-xl text-xs font-semibold text-red-600 bg-white border border-red-200 hover:bg-red-50 transition"
            >
              Delete Room Permanently…
            </button>
          )}
        </div>
      </div>
    </ModalShell>
  );
}

export default RoomSettingsModal;
