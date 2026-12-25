import { useState, useCallback } from "react";
import * as noteService from "../services/noteService";
import { getCurrentUserId } from "../../../utils/auth";
import { getUsername } from "../../../utils/storage";

export function useNotes(roomId) {
  const [notes, setNotes] = useState([]);
  const [error, setError] = useState(null);
  const currentUserId = getCurrentUserId();

  const clearError = useCallback(() => setError(null), []);

  const fetchNotes = useCallback(async () => {
    try {
      const res = await noteService.getNotes(roomId);
      setNotes(res.data);
    } catch (err) {
      console.error("Failed to fetch notes:", err);
      setError(err?.response?.data?.message || "Could not load notes.");
    }
  }, [roomId]);

  const createNote = async (title, content) => {
    const trimmedTitle = typeof title === "string" ? title.trim() : "";
    const trimmedContent = typeof content === "string" ? content.trim() : "";
    if (!trimmedTitle || !trimmedContent) return;

    // use a random suffix alongside timestamp so rapid creates never share the same tempId
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimisticNote = {
      _id: tempId,
      title: trimmedTitle,
      content: trimmedContent,
      room: roomId,
      user: {
        _id: currentUserId,
        username: getUsername(),
      },
      isOptimistic: true
    };

    setNotes((prev) => [optimisticNote, ...prev]);

    try {
      const res = await noteService.createNote({
        title: trimmedTitle,
        content: trimmedContent,
        roomId
      });

      // replace temp note with real one from backend, or drop temp if socket already delivered it
      setNotes((prev) => {
        if (prev.some((n) => String(n._id) === String(res.data._id))) {
          return prev.filter((n) => n._id !== tempId);
        }
        return prev.map((n) => (n._id === tempId ? res.data : n));
      });
    } catch (err) {
      console.error("Error creating note:", err);

      // rollback if failed and let the user know the note could not be saved
      setNotes((prev) => prev.filter((n) => n._id !== tempId));
      setError(err?.response?.data?.message || "Could not save note.");
    }
  };

  const deleteNote = async (id) => {
    let removedNote = null;
    let removedIndex = -1;

    // keep only the removed note and index so rolling back does not overwrite peer socket changes
    setNotes((prev) => {
      removedIndex = prev.findIndex((n) => n._id === id);
      if (removedIndex !== -1) {
        removedNote = prev[removedIndex];
      }
      return prev.filter((n) => n._id !== id);
    });

    try {
      await noteService.deleteNote(id);
    } catch (err) {
      console.error("Error deleting note:", err);
      setError(err?.response?.data?.message || "Could not delete note.");
      if (removedNote) {
        setNotes((prev) => {
          if (prev.some((n) => n._id === id)) return prev;
          const next = [...prev];
          const insertAt = Math.min(Math.max(removedIndex, 0), next.length);
          next.splice(insertAt, 0, removedNote);
          return next;
        });
      }
    }
  };

  const updateNote = async (id, title, content) => {
    const trimmedTitle = typeof title === "string" ? title.trim() : "";
    const trimmedContent = typeof content === "string" ? content.trim() : "";
    if (!trimmedTitle || !trimmedContent) return;

    let previousNote = null;

    // snapshot just this note before applying optimistic update so other notes are untouched on rollback
    setNotes((prev) =>
      prev.map((n) => {
        if (n._id !== id) return n;
        previousNote = n;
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
        content: trimmedContent
      });

      // reconcile with authoritative server response instead of waiting solely on socket broadcast
      if (res?.data) {
        setNotes((prev) =>
          prev.map((n) => (n._id === id ? { ...res.data, isOptimistic: false } : n))
        );
      }
    } catch (err) {
      console.error("Error updating note:", err);
      setError(err?.response?.data?.message || "Could not update note.");
      if (previousNote) {
        setNotes((prev) =>
          prev.map((n) => (n._id === id ? previousNote : n))
        );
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
    deleteNote
  };
}

export default useNotes;
