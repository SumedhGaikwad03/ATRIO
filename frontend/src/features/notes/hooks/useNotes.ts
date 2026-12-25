import { useCallback, useState, type Dispatch, type SetStateAction } from "react";
import type { ClientNote, EntityId } from "../../../types/contracts";
import { getCurrentUserId } from "../../../utils/auth";
import { extractApiErrorMessage } from "../../../utils/error";
import { getUsername } from "../../../utils/storage";
import * as noteService from "../services/noteService";

export interface UseNotesResult {
  notes: ClientNote[];
  setNotes: Dispatch<SetStateAction<ClientNote[]>>;
  error: string | null;
  clearError: () => void;
  fetchNotes: () => Promise<void>;
  createNote: (title: string, content: string) => Promise<void>;
  updateNote: (id: EntityId, title: string, content: string) => Promise<void>;
  saveEdit: (id: EntityId, title: string, content: string) => Promise<void>;
  deleteNote: (id: EntityId) => Promise<void>;
}

export function useNotes(roomId: EntityId | undefined): UseNotesResult {
  const [notes, setNotes] = useState<ClientNote[]>([]);
  const [error, setError] = useState<string | null>(null);
  const currentUserId = getCurrentUserId();

  const clearError = useCallback(() => setError(null), []);

  const fetchNotes = useCallback(async (): Promise<void> => {
    if (!roomId) return;
    try {
      const res = await noteService.getNotes(roomId);
      setNotes(res.data);
    } catch (err) {
      console.error("Failed to fetch notes:", err);
      setError(extractApiErrorMessage(err, "Could not load notes."));
    }
  }, [roomId]);

  const createNote = async (title: string, content: string): Promise<void> => {
    if (!roomId) return;
    const trimmedTitle = typeof title === "string" ? title.trim() : "";
    const trimmedContent = typeof content === "string" ? content.trim() : "";
    if (!trimmedTitle || !trimmedContent) return;

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimisticNote: ClientNote = {
      _id: tempId,
      title: trimmedTitle,
      content: trimmedContent,
      room: roomId,
      user: {
        _id: currentUserId,
        username: getUsername(),
      },
      isOptimistic: true,
    };

    setNotes((prev) => [optimisticNote, ...prev]);

    try {
      const res = await noteService.createNote({
        title: trimmedTitle,
        content: trimmedContent,
        roomId,
      });

      setNotes((prev) => {
        if (prev.some((n) => String(n._id) === String(res.data._id))) {
          return prev.filter((n) => n._id !== tempId);
        }
        return prev.map((n) => (n._id === tempId ? res.data : n));
      });
    } catch (err) {
      console.error("Error creating note:", err);
      setNotes((prev) => prev.filter((n) => n._id !== tempId));
      setError(extractApiErrorMessage(err, "Could not save note."));
    }
  };

  const deleteNote = async (id: EntityId): Promise<void> => {
    const rollback: { note: ClientNote | null; index: number } = {
      note: null,
      index: -1,
    };

    setNotes((prev) => {
      rollback.index = prev.findIndex((n) => n._id === id);
      if (rollback.index !== -1) {
        rollback.note = prev[rollback.index];
      }
      return prev.filter((n) => n._id !== id);
    });

    try {
      await noteService.deleteNote(id);
    } catch (err) {
      console.error("Error deleting note:", err);
      setError(extractApiErrorMessage(err, "Could not delete note."));
      if (rollback.note) {
        const restoredNote = rollback.note;
        setNotes((prev) => {
          if (prev.some((n) => n._id === id)) return prev;
          const next = [...prev];
          const insertAt = Math.min(Math.max(rollback.index, 0), next.length);
          next.splice(insertAt, 0, restoredNote);
          return next;
        });
      }
    }
  };

  const updateNote = async (
    id: EntityId,
    title: string,
    content: string
  ): Promise<void> => {
    const trimmedTitle = typeof title === "string" ? title.trim() : "";
    const trimmedContent = typeof content === "string" ? content.trim() : "";
    if (!trimmedTitle || !trimmedContent) return;

    const rollback: { previousNote: ClientNote | null } = { previousNote: null };

    setNotes((prev) =>
      prev.map((n) => {
        if (n._id !== id) return n;
        rollback.previousNote = n;
        return {
          ...n,
          title: trimmedTitle,
          content: trimmedContent,
          isOptimistic: true,
        };
      })
    );

    try {
      const res = await noteService.updateNote(id, {
        title: trimmedTitle,
        content: trimmedContent,
      });

      if (res?.data) {
        setNotes((prev) =>
          prev.map((n) => (n._id === id ? { ...res.data, isOptimistic: false } : n))
        );
      }
    } catch (err) {
      console.error("Error updating note:", err);
      setError(extractApiErrorMessage(err, "Could not update note."));
      if (rollback.previousNote) {
        const previous = rollback.previousNote;
        setNotes((prev) => prev.map((n) => (n._id === id ? previous : n)));
      }
    }
  };

  const saveEdit = updateNote;

  return {
    notes,
    setNotes,
    error,
    clearError,
    fetchNotes,
    createNote,
    updateNote,
    saveEdit,
    deleteNote,
  };
}

export default useNotes;
