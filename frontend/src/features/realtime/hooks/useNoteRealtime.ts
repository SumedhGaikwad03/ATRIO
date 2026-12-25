import { useEffect, type Dispatch, type SetStateAction } from "react";
import socket from "../../../sockets";
import type { ClientNote, EntityId, NoteDTO } from "../../../types/contracts";

export interface UseNoteRealtimeOptions {
  setNotes: Dispatch<SetStateAction<ClientNote[]>>;
}

const useNoteRealtime = ({ setNotes }: UseNoteRealtimeOptions): void => {
  useEffect(() => {
    const handleNoteCreated = (note: NoteDTO): void => {
      setNotes((prev) => {
        if (prev.some((n) => String(n._id) === String(note._id))) {
          return prev;
        }

        const optimisticNote = prev.find(
          (n) =>
            n.isOptimistic &&
            n.title === note.title &&
            n.content === note.content &&
            (!n.user?._id ||
              !note.user?._id ||
              String(n.user._id) === String(note.user._id))
        );

        if (optimisticNote) {
          return prev.map((n) => (n._id === optimisticNote._id ? note : n));
        }

        return [note, ...prev];
      });
    };

    const handleNoteUpdated = (note: NoteDTO): void => {
      setNotes((prev) =>
        prev.map((n) =>
          String(n._id) === String(note._id) ? { ...note, isOptimistic: false } : n
        )
      );
    };

    const handleNoteDeleted = (noteId: EntityId): void => {
      setNotes((prev) => prev.filter((n) => String(n._id) !== String(noteId)));
    };

    socket.on("note_created", handleNoteCreated);
    socket.on("note_updated", handleNoteUpdated);
    socket.on("note_deleted", handleNoteDeleted);

    return () => {
      socket.off("note_created", handleNoteCreated);
      socket.off("note_updated", handleNoteUpdated);
      socket.off("note_deleted", handleNoteDeleted);
    };
  }, [setNotes]);
};

export default useNoteRealtime;
