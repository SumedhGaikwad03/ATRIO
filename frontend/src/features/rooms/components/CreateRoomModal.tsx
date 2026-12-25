import { useState, type FormEvent } from "react";
import ModalShell from "../../../components/common/ModalShell";

export interface CreateRoomModalProps {
  show: boolean;
  onClose: () => void;
  onCreate: (name: string) => Promise<boolean> | boolean;
}

function CreateRoomModal({ show, onClose, onCreate }: CreateRoomModalProps) {
  const [roomName, setRoomName] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!roomName.trim() || loading) return;
    setLoading(true);
    try {
      const created = await onCreate(roomName.trim());
      if (created !== false) {
        setRoomName("");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell show={show} onClose={onClose} ariaLabel="Create a Room">
      <div className="p-7">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2
              style={{ fontFamily: "'Playfair Display', serif" }}
              className="text-xl font-bold text-amber-800"
            >
              Create a Room
            </h2>
            <p className="text-xs text-amber-500 mt-0.5">
              Give your workspace a name
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-7 h-7 rounded-full bg-amber-100 text-amber-600 hover:bg-red-100 hover:text-red-500 transition flex items-center justify-center font-bold text-lg"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="mb-2">
            <label
              htmlFor="create-room-name"
              className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-2 block"
            >
              Room name
            </label>
            <input
              id="create-room-name"
              type="text"
              placeholder="e.g. Design Sprint, Q4 Planning…"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              className="atrio-modal-input"
              autoFocus
            />
          </div>

          <div className="flex gap-2 mt-5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl text-sm font-medium text-gray-500 transition hover:bg-gray-200"
              style={{ background: "#f3f4f6" }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !roomName.trim()}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white transition-all hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
              style={{
                background: "linear-gradient(135deg,#f97316,#ea580c)",
                boxShadow: roomName.trim()
                  ? "0 4px 14px rgba(234,88,12,0.3)"
                  : "none",
              }}
            >
              {loading ? (
                <>
                  <span className="atrio-modal-spinner" />
                  Creating…
                </>
              ) : (
                "Create Room →"
              )}
            </button>
          </div>
        </form>
      </div>
    </ModalShell>
  );
}

export default CreateRoomModal;
