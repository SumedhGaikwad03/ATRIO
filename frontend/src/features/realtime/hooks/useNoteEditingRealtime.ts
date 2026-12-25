import defaultSocket from "../../../sockets";
import type { EntityId, NoteEditingPayload } from "../../../types/contracts";

export interface NoteEditingSocketEmitter {
  emit: (
    event: "note_editing_start" | "note_editing_stop",
    payload: NoteEditingPayload
  ) => unknown;
}

export interface UseNoteEditingRealtimeOptions {
  roomId: EntityId;
  socket?: NoteEditingSocketEmitter;
}

export interface UseNoteEditingRealtimeResult {
  startEditing: (noteId: EntityId) => void;
  stopEditing: (noteId: EntityId) => void;
}

const useNoteEditingRealtime = ({
  roomId,
  socket = defaultSocket,
}: UseNoteEditingRealtimeOptions): UseNoteEditingRealtimeResult => {
  const startEditing = (noteId: EntityId): void => {
    socket.emit("note_editing_start", {
      roomId,
      noteId,
    });
  };

  const stopEditing = (noteId: EntityId): void => {
    socket.emit("note_editing_stop", {
      roomId,
      noteId,
    });
  };

  return {
    startEditing,
    stopEditing,
  };
};

export default useNoteEditingRealtime;
