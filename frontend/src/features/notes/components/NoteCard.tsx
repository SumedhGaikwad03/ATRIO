import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import type { ClientNote, EntityId } from "../../../types/contracts";
import useNoteEditingRealtime from "../../realtime/hooks/useNoteEditingRealtime";
import { getNoteRotation } from "../utils/layout";

export interface NoteCardProps {
  note: ClientNote;
  saveEdit: (id: EntityId, title: string, content: string) => Promise<void> | void;
  deleteNote: (id: EntityId) => Promise<void> | void;
  onMakeTask?: (note: ClientNote) => Promise<unknown> | void;
  roomId: EntityId;
  isBeingEditedByOther: boolean;
  recentlySynced?: boolean;
}

function NoteCard({
  note,
  saveEdit,
  deleteNote,
  onMakeTask,
  roomId,
  isBeingEditedByOther,
  recentlySynced = false,
}: NoteCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [makingTask, setMakingTask] = useState(false);
  const [taskCreatedFeedback, setTaskCreatedFeedback] = useState(false);

  const { startEditing, stopEditing } = useNoteEditingRealtime({ roomId });

  const isEditingRef = useRef(isEditing);
  const noteIdRef = useRef(note._id);
  const stopEditingRef = useRef(stopEditing);
  const taskFeedbackTimerRef = useRef<number | null>(null);
  isEditingRef.current = isEditing;
  noteIdRef.current = note._id;
  stopEditingRef.current = stopEditing;

  useEffect(() => {
    return () => {
      if (isEditingRef.current) {
        stopEditingRef.current(noteIdRef.current);
      }
      if (taskFeedbackTimerRef.current !== null) {
        window.clearTimeout(taskFeedbackTimerRef.current);
      }
    };
  }, []);

  const handleStartEdit = () => {
    if (note.isOptimistic) return;
    setIsEditing(true);
    setEditTitle(note.title);
    setEditContent(note.content);
    startEditing(note._id);
  };

  const handleSave = () => {
    if (!editTitle.trim() || !editContent.trim()) return;
    setIsEditing(false);
    stopEditing(note._id);
    saveEdit(note._id, editTitle, editContent);
  };

  const handleDelete = () => {
    if (isEditing) {
      setIsEditing(false);
      stopEditing(note._id);
    }
    deleteNote(note._id);
  };

  const handleCancel = () => {
    setIsEditing(false);
    stopEditing(note._id);
  };

  const handleMakeTask = async () => {
    if (!onMakeTask || note.isOptimistic || makingTask) return;
    setMakingTask(true);
    try {
      await onMakeTask(note);
      setTaskCreatedFeedback(true);
      if (taskFeedbackTimerRef.current !== null) {
        window.clearTimeout(taskFeedbackTimerRef.current);
      }
      taskFeedbackTimerRef.current = window.setTimeout(() => {
        setTaskCreatedFeedback(false);
        taskFeedbackTimerRef.current = null;
      }, 2000);
    } catch {
      // useTasks displays toast error
    } finally {
      setMakingTask(false);
    }
  };

  return (
    <motion.div
      layout
      layoutId={note._id}
      initial={{ opacity: 0, scale: 0.9, y: 15 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.8 }}
      whileHover={{ scale: 1.03 }}
      transition={{ duration: 0.25 }}
      onDoubleClick={handleStartEdit}
      className={`relative w-64 bg-white p-5 rounded-md border transition-all duration-300
        ${
          isBeingEditedByOther
            ? "ring-2 ring-emerald-400 border-emerald-300 shadow-lg shadow-emerald-200/80"
            : recentlySynced
              ? "ring-2 ring-amber-400 border-amber-300 shadow-lg shadow-amber-200/80"
              : "border-yellow-200 shadow-[6px_6px_12px_rgba(0,0,0,0.15)] hover:shadow-[8px_8px_16px_rgba(0,0,0,0.25)]"
        }
      `}
      style={{ rotate: `${getNoteRotation(note._id)}deg` }}
    >
      <div className="absolute -top-3 left-6 w-10 h-4 bg-gray-300 rounded-sm shadow-md rotate-3" />

      {isBeingEditedByOther && (
        <motion.div
          initial={{ opacity: 0, y: -5 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute top-2 right-2 text-xs bg-emerald-100 text-emerald-800 font-semibold px-2.5 py-1 rounded-full flex items-center gap-1.5 border border-emerald-300"
        >
          <span>Editing</span>
          <span className="typing-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </motion.div>
      )}

      {!isBeingEditedByOther && recentlySynced && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: -4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          className="note-synced-pill"
        >
          Synced live ✓
        </motion.div>
      )}

      {isEditing ? (
        <>
          <input
            className="w-full border p-1 mb-2 rounded"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
          />

          <textarea
            className="w-full border p-1 rounded"
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
          />

          <div className="flex justify-between mt-3">
            <button
              type="button"
              className="bg-amber-500 text-white px-3 py-1 rounded hover:bg-amber-600 transition disabled:opacity-40 disabled:cursor-not-allowed"
              disabled={!editTitle.trim() || !editContent.trim()}
              onClick={handleSave}
            >
              Save
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                className="text-red-500 font-medium px-3 py-1 rounded hover:bg-red-50 transition"
                onClick={handleDelete}
              >
                Delete
              </button>

              <button
                type="button"
                aria-label="Cancel editing note"
                className="text-gray-400 font-bold text-lg leading-none hover:text-gray-600 transition"
                onClick={handleCancel}
              >
                ×
              </button>
            </div>
          </div>
        </>
      ) : (
        <>
          <h3 className="font-bold text-lg">{note.title}</h3>
          <p className="mt-2 text-gray-700">{note.content}</p>
          <div className="mt-3 pt-2 border-t border-yellow-100 flex items-center justify-between gap-2">
            {note.user?.username ? (
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-5 h-5 rounded-full bg-gradient-to-br from-amber-300 to-orange-400 flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold" style={{ fontSize: "9px" }}>
                    {note.user.username.slice(0, 1).toUpperCase()}
                  </span>
                </div>
                <span className="text-xs font-medium text-amber-800 truncate">
                  {note.user.username}
                </span>
              </div>
            ) : (
              <span />
            )}

            {!note.isOptimistic && (
              <div className="flex items-center gap-1 flex-shrink-0">
                {onMakeTask && (
                  <button
                    type="button"
                    onClick={() => void handleMakeTask()}
                    disabled={makingTask}
                    title="Create a shared task from this note"
                    className="note-card-action-btn"
                  >
                    {taskCreatedFeedback ? "✓ Tasked" : "+ Task"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleStartEdit}
                  title="Edit note"
                  className="note-card-action-btn"
                >
                  Edit
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </motion.div>
  );
}

export default NoteCard;
