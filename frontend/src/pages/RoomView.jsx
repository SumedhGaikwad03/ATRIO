import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

import useNotes from "../features/notes/hooks/useNotes";
import useRoom from "../features/rooms/hooks/useRoom";
import useTasks from "../features/tasks/hooks/useTasks";

import useRoomRealtime from "../features/realtime/hooks/useRoomRealtime";
import useTaskRealtime from "../features/realtime/hooks/useTaskRealtime";
import useNoteRealtime from "../features/realtime/hooks/useNoteRealtime";
import useRoomPresence from "../features/realtime/hooks/useRoomPresence";

import NoteEditorModal from "../features/notes/components/NoteEditorModal";
import InviteModal from "../components/modals/InviteModal";

import RoomHeader from "../features/rooms/components/RoomHeader";
import TaskSidebar from "../features/tasks/components/TaskSidebar";
import NotesBoard from "../features/notes/components/NotesBoard";
import BetaModal from "../components/modals/BetaModal";
import ErrorToast from "../components/common/ErrorToast";
import { getCurrentUserId } from "../utils/auth";

import "../styles/room.css";

function RoomView() {
  const { roomId } = useParams();
  const navigate = useNavigate();

  // ── local state ──
  const [showEditor, setShowEditor] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [showTasks, setShowTasks] = useState(false);
  const [showBetaNotice, setShowBetaNotice] = useState(false);

  // ── notes ──
  const {
    notes,
    setNotes,
    error: noteError,
    clearError: clearNoteError,
    fetchNotes,
    createNote,
    deleteNote,
    saveEdit
  } = useNotes(roomId);

  // ── room ──
  const {
    room,
    setRoom,
    loading: roomLoading,
    error: roomError,
    fetchRoom,
    addMember
  } = useRoom(roomId);

  // ── tasks ──
  const {
    tasks,
    setTasks,
    error: taskError,
    clearError: clearTaskError,
    fetchTasks,
    createTask,
    updateTask,
    deleteTask
  } = useTasks(roomId);

  // ── realtime ──
  useRoomRealtime({
    roomId,
    setRoom,
    onAuthError: () => navigate("/login"),
  });

  useNoteRealtime({ setNotes });

  useTaskRealtime({ setTasks });

  const {
    onlineUsers,
    editingUsers
  } = useRoomPresence();

  // ── current user ──
  const currentUserId = getCurrentUserId();
  const currentUsername = localStorage.getItem("username");

  // ── document title ──
  useEffect(() => {
    if (room?.name) {
      document.title = `${room.name} · Atrio`;
    }

    return () => {
      document.title = "Atrio";
    };
  }, [room?.name]);

  // ── note actions ──
  const handleCreateNote = async (noteTitle, noteContent) => {
    if (!noteTitle?.trim() || !noteContent?.trim()) return;

    setShowEditor(false);
    await createNote(noteTitle, noteContent);
  };

  // ── room actions ──
  const handleAddMember = async (email) => {
    await addMember(email);
    setShowInvite(false);
  };

  // ── initial room data + beta notice ──
  useEffect(() => {
    fetchNotes();
    fetchRoom();
    fetchTasks();

    if (!localStorage.getItem("atrio_beta_seen")) {
      setShowBetaNotice(true);
    }
  }, [roomId, fetchNotes, fetchRoom, fetchTasks]);

  const activeError = noteError || taskError;
  const dismissActiveError = () => {
    clearNoteError();
    clearTaskError();
  };

  // show a dedicated loading screen instead of rendering an empty broken board on first load
  if (roomLoading && !room) {
    return (
      <div className="room-root" style={{ display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: "16px" }}>
        <div className="blob blob-1" />
        <div className="blob blob-2" />
        <div style={{ width: "44px", height: "44px", borderRadius: "13px", background: "linear-gradient(135deg,#fbbf24,#f97316)", animation: "pulse 1.4s ease-in-out infinite", position: "relative", zIndex: 1 }} />
        <p style={{ color: "#92400e", fontSize: "14px", fontWeight: 500, position: "relative", zIndex: 1 }}>
          Loading room…
        </p>
      </div>
    );
  }

  // give the user a clear recovery path when room fetch fails with 403, 404, or network error
  if (roomError && !room) {
    return (
      <div className="room-root" style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}>
        <div className="blob blob-1" />
        <div className="blob blob-2" />
        <div
          role="alert"
          style={{
            position: "relative",
            zIndex: 1,
            width: "100%",
            maxWidth: "420px",
            background: "rgba(255,255,255,0.85)",
            backdropFilter: "blur(20px)",
            border: "1px solid rgba(253,230,138,0.65)",
            borderRadius: "24px",
            padding: "32px",
            textAlign: "center",
            boxShadow: "0 16px 48px rgba(194,65,12,0.12)",
          }}
        >
          <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: "22px", fontWeight: 700, color: "#1c1917", marginBottom: "8px" }}>
            {roomError.status === 403 ? "Access Denied" : roomError.status === 404 ? "Room Not Found" : "Unable to Load Room"}
          </h2>
          <p style={{ fontSize: "14px", color: "#78716c", lineHeight: 1.6, marginBottom: "24px" }}>
            {roomError.message}
          </p>
          <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
            <button
              type="button"
              onClick={() => {
                fetchRoom();
                fetchNotes();
                fetchTasks();
              }}
              className="back-btn"
              style={{ padding: "10px 18px", fontSize: "13px", fontWeight: 600 }}
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => navigate("/rooms")}
              className="hbtn hbtn-invite"
              style={{ padding: "10px 18px", fontSize: "13px", fontWeight: 600 }}
            >
              Back to Rooms
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── render ──
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="room-root"
    >
      <div className="blob blob-1" />
      <div className="blob blob-2" />
      <div className="blob blob-3" />

      <div className="room-layout">

        <RoomHeader
          room={room}
          currentUsername={currentUsername}
          onlineUsers={onlineUsers}
          showTasks={showTasks}
          setShowTasks={setShowTasks}
          setShowInvite={setShowInvite}
          setShowBetaNotice={setShowBetaNotice}
          navigate={navigate}
        />

        <div
          style={{
            display: "flex",
            flex: 1
          }}
        >

          <TaskSidebar
            show={showTasks}
            setShowTasks={setShowTasks}
            room={room}
            tasks={tasks}
            createTask={createTask}
            updateTask={updateTask}
            deleteTask={deleteTask}
          />

          <NotesBoard
            notes={notes}
            showTasks={showTasks}
            saveEdit={saveEdit}
            deleteNote={deleteNote}
            roomId={roomId}
            editingUsers={editingUsers}
            currentUserId={currentUserId}
            setShowEditor={setShowEditor}
          />

        </div>
      </div>

      <NoteEditorModal
        show={showEditor}
        onClose={() => setShowEditor(false)}
        onSave={handleCreateNote}
      />

      <InviteModal
        show={showInvite}
        onClose={() => setShowInvite(false)}
        onInvite={handleAddMember}
      />

      <BetaModal
        show={showBetaNotice}
        onClose={() => setShowBetaNotice(false)}
        onConfirm={() => {
          localStorage.setItem(
            "atrio_beta_seen",
            "true"
          );

          setShowBetaNotice(false);
        }}
      />

      <ErrorToast message={activeError} onDismiss={dismissActiveError} />

    </motion.div>
  );
}

export default RoomView;