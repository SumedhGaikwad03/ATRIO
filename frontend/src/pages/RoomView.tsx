import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";

import ErrorToast from "../components/common/ErrorToast";
import BetaModal from "../components/modals/BetaModal";
import ChangePasswordModal from "../features/auth/components/ChangePasswordModal";
import NoteEditorModal from "../features/notes/components/NoteEditorModal";
import NotesBoard from "../features/notes/components/NotesBoard";
import useNotes from "../features/notes/hooks/useNotes";
import ActivityFeedPopover from "../features/realtime/components/ActivityFeedPopover";
import useNoteRealtime from "../features/realtime/hooks/useNoteRealtime";
import useRoomActivity from "../features/realtime/hooks/useRoomActivity";
import useRoomPresence from "../features/realtime/hooks/useRoomPresence";
import useRoomRealtime from "../features/realtime/hooks/useRoomRealtime";
import useTaskRealtime from "../features/realtime/hooks/useTaskRealtime";
import DemoBanner from "../features/rooms/components/DemoBanner";
import InviteModal from "../features/rooms/components/InviteModal";
import RoomHeader from "../features/rooms/components/RoomHeader";
import RoomSettingsModal from "../features/rooms/components/RoomSettingsModal";
import RoomStatusView from "../features/rooms/components/RoomStatusView";
import useRoom from "../features/rooms/hooks/useRoom";
import * as roomService from "../features/rooms/services/roomService";
import TaskSidebar from "../features/tasks/components/TaskSidebar";
import useTasks from "../features/tasks/hooks/useTasks";
import socket, { disconnectSocket } from "../sockets";
import type {
  ClientNote,
  DemoActivityPayload,
  DemoStepPhase,
  EntityId,
} from "../types/contracts";
import { clearAuthStorage, getCurrentUserId } from "../utils/auth";
import {
  getDemoPeerSession,
  getUsername,
  hasSeenBetaNotice,
  isDemoPeerTab,
  markBetaNoticeSeen,
} from "../utils/storage";

import "../styles/room.css";

function RoomView() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();

  const [showEditor, setShowEditor] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [showTasks, setShowTasks] = useState(false);
  const [showActivity, setShowActivity] = useState(false);
  const [showRoomSettings, setShowRoomSettings] = useState(false);
  const [showAccountSettings, setShowAccountSettings] = useState(false);
  const [showBetaNotice, setShowBetaNotice] = useState(false);
  const [demoHeadline, setDemoHeadline] = useState<string | null>(null);
  const [demoActivity, setDemoActivity] = useState<string | null>(null);
  const [demoStep, setDemoStep] = useState<number>(0);
  const [demoPhase, setDemoPhase] = useState<DemoStepPhase>("idle");
  const [recentlySyncedNoteId, setRecentlySyncedNoteId] = useState<EntityId | null>(null);
  const [recentlySyncedTaskId, setRecentlySyncedTaskId] = useState<EntityId | null>(null);
  const [onlineHighlight, setOnlineHighlight] = useState(false);
  const [taskSyncedHighlight, setTaskSyncedHighlight] = useState(false);
  const [resettingDemo, setResettingDemo] = useState(false);

  const {
    notes,
    setNotes,
    error: noteError,
    clearError: clearNoteError,
    fetchNotes,
    createNote,
    deleteNote,
    saveEdit,
  } = useNotes(roomId);

  const {
    room,
    setRoom,
    loading: roomLoading,
    error: roomError,
    fetchRoom,
    addMember,
    renameRoom,
    deleteRoom,
    generateInviteLink,
    revokeInviteLink,
  } = useRoom(roomId);

  const {
    tasks,
    setTasks,
    error: taskError,
    clearError: clearTaskError,
    fetchTasks,
    createTask,
    updateTask,
    deleteTask,
  } = useTasks(roomId);

  useRoomRealtime({
    roomId,
    setRoom,
    onAuthError: () => navigate("/login"),
    onRoomDeleted: (payload) => {
      navigate("/rooms", {
        replace: true,
        state: {
          notice: payload.message || "This room was deleted by its owner.",
        },
      });
    },
  });

  useNoteRealtime({ setNotes });
  useTaskRealtime({ setTasks });

  const { onlineUsers, editingUsers } = useRoomPresence();
  const { activities, unreadCount } = useRoomActivity(roomId, showActivity);

  const currentUserId = getCurrentUserId();
  const currentUsername = getUsername();
  const peerTab = isDemoPeerTab();
  const hasPeerSession = Boolean(getDemoPeerSession());

  useEffect(() => {
    if (!roomId) return;

    let idleClearTimer: number | undefined;
    let noteSyncTimer: number | undefined;
    let taskHighlightTimer: number | undefined;
    let onlineTimer: number | undefined;
    let taskTimer: number | undefined;

    const handleDemoActivity = (payload: DemoActivityPayload): void => {
      if (String(payload.roomId) !== String(roomId)) return;

      if (payload.headline) {
        setDemoHeadline(payload.headline);
      }
      setDemoActivity(payload.message);
      if (typeof payload.step === "number") {
        setDemoStep(payload.step);
      }
      if (payload.phase) {
        setDemoPhase(payload.phase);
      }
      if (typeof payload.openTasksDrawer === "boolean") {
        setShowTasks(payload.openTasksDrawer);
      }

      if (payload.phase === "joining") {
        setOnlineHighlight(true);
        if (onlineTimer) window.clearTimeout(onlineTimer);
        onlineTimer = window.setTimeout(() => setOnlineHighlight(false), 3600);
      }

      if (payload.phase === "synced" && payload.targetNoteId) {
        setRecentlySyncedNoteId(payload.targetNoteId);
        if (noteSyncTimer) window.clearTimeout(noteSyncTimer);
        noteSyncTimer = window.setTimeout(() => setRecentlySyncedNoteId(null), 4000);
      }

      if (payload.targetTaskId) {
        setRecentlySyncedTaskId(payload.targetTaskId);
        if (taskHighlightTimer) window.clearTimeout(taskHighlightTimer);
        taskHighlightTimer = window.setTimeout(() => setRecentlySyncedTaskId(null), 4500);
      }

      if (payload.taskUpdated) {
        setTaskSyncedHighlight(true);
        if (taskTimer) window.clearTimeout(taskTimer);
        taskTimer = window.setTimeout(() => setTaskSyncedHighlight(false), 4500);
      }

      if (idleClearTimer) window.clearTimeout(idleClearTimer);
      if (payload.phase === "ready") {
        idleClearTimer = window.setTimeout(() => {
          setDemoHeadline(null);
          setDemoActivity(null);
        }, 9000);
      }
    };

    socket.on("demo_activity", handleDemoActivity);
    return () => {
      socket.off("demo_activity", handleDemoActivity);
      if (idleClearTimer) window.clearTimeout(idleClearTimer);
      if (noteSyncTimer) window.clearTimeout(noteSyncTimer);
      if (taskHighlightTimer) window.clearTimeout(taskHighlightTimer);
      if (onlineTimer) window.clearTimeout(onlineTimer);
      if (taskTimer) window.clearTimeout(taskTimer);
    };
  }, [roomId]);

  const handleResetDemo = async () => {
    if (!roomId || resettingDemo) return;
    setResettingDemo(true);
    try {
      await roomService.resetDemoRoom(roomId);
      setDemoStep(0);
      setDemoPhase("idle");
      setDemoHeadline(null);
      setRecentlySyncedNoteId(null);
      setRecentlySyncedTaskId(null);
      setOnlineHighlight(false);
      setTaskSyncedHighlight(false);
      setShowTasks(false);
      setDemoActivity("Demo workspace restored to clean starter state");
    } catch {
      setDemoActivity("Could not reset demo right now");
    } finally {
      setResettingDemo(false);
    }
  };

  useEffect(() => {
    if (room?.name) {
      document.title = `${room.name} · Atrio`;
    }

    return () => {
      document.title = "Atrio";
    };
  }, [room?.name]);

  const handleCreateNote = async (noteTitle: string, noteContent: string) => {
    if (!noteTitle?.trim() || !noteContent?.trim()) return;

    setShowEditor(false);
    await createNote(noteTitle, noteContent);
  };

  const handleAddMember = async (email: string) => {
    await addMember(email);
    setShowInvite(false);
  };

  const handleMakeTaskFromNote = async (note: ClientNote) => {
    const taskTitle = note.title.trim().slice(0, 200);
    if (!taskTitle) return;
    const created = await createTask(taskTitle);
    if (created?._id) {
      setRecentlySyncedTaskId(created._id);
    }
    setShowTasks(true);
  };

  const handleDeleteRoom = async () => {
    await deleteRoom();
    navigate("/rooms", {
      replace: true,
      state: { notice: `"${room?.name || "Room"}" was deleted.` },
    });
  };

  useEffect(() => {
    fetchNotes();
    fetchRoom();
    fetchTasks();

    if (!hasSeenBetaNotice()) {
      setShowBetaNotice(true);
    }
  }, [roomId, fetchNotes, fetchRoom, fetchTasks]);

  const activeError = noteError || taskError;
  const dismissActiveError = () => {
    clearNoteError();
    clearTaskError();
  };

  if (!roomId) {
    return (
      <RoomStatusView
        loading={false}
        error={{ status: 400, message: "Invalid room ID." }}
        onRetry={() => navigate("/rooms")}
        onBack={() => navigate("/rooms")}
      />
    );
  }

  if ((roomLoading || roomError) && !room) {
    return (
      <RoomStatusView
        loading={roomLoading}
        error={roomError}
        onRetry={() => {
          fetchRoom();
          fetchNotes();
          fetchTasks();
        }}
        onBack={() => navigate("/rooms")}
      />
    );
  }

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
          currentUserId={currentUserId}
          currentUsername={currentUsername}
          onlineUsers={onlineUsers}
          showTasks={showTasks}
          setShowTasks={setShowTasks}
          showActivity={showActivity}
          unreadActivityCount={unreadCount}
          onToggleActivity={() => setShowActivity((prev) => !prev)}
          setShowInvite={setShowInvite}
          setShowBetaNotice={setShowBetaNotice}
          onOpenRoomSettings={() => setShowRoomSettings(true)}
          onOpenAccountSettings={() => setShowAccountSettings(true)}
          onlineHighlight={onlineHighlight}
          taskSyncedHighlight={taskSyncedHighlight}
          navigate={navigate}
        />

        <ActivityFeedPopover
          show={showActivity}
          activities={activities}
          onClose={() => setShowActivity(false)}
        />

        {room?.isDemo && (
          <motion.div
            animate={{ marginLeft: showTasks ? 320 : 0 }}
            transition={{ type: "spring", stiffness: 280, damping: 32 }}
            style={{ position: "relative", zIndex: 35 }}
          >
            <DemoBanner
              roomId={roomId}
              isPeerTab={peerTab}
              hasPeerSession={hasPeerSession}
              currentStep={demoStep}
              phase={demoPhase}
              headline={demoHeadline}
              activityMessage={demoActivity}
              resetting={resettingDemo}
              onSimulateTeammate={() =>
                socket.emit("demo_simulate", { roomId, action: "start" })
              }
              onPauseDemo={() =>
                socket.emit("demo_simulate", { roomId, action: "pause" })
              }
              onResumeDemo={() =>
                socket.emit("demo_simulate", { roomId, action: "resume" })
              }
              onOpenSecondTab={(id) =>
                window.open(`/rooms/${id}?demoPeer=1`, "_blank", "noopener")
              }
              onResetDemo={handleResetDemo}
              onLeaveToSignup={() => {
                clearAuthStorage();
                disconnectSocket();
                navigate("/signup");
              }}
            />
          </motion.div>
        )}

        <div style={{ display: "flex", flex: 1 }}>
          <TaskSidebar
            show={showTasks}
            setShowTasks={setShowTasks}
            room={room}
            tasks={tasks}
            recentlySyncedTaskId={recentlySyncedTaskId}
            createTask={createTask}
            updateTask={updateTask}
            deleteTask={deleteTask}
          />

          <NotesBoard
            notes={notes}
            showTasks={showTasks}
            saveEdit={saveEdit}
            deleteNote={deleteNote}
            onMakeTask={handleMakeTaskFromNote}
            roomId={roomId}
            editingUsers={editingUsers}
            currentUserId={currentUserId}
            recentlySyncedNoteId={recentlySyncedNoteId}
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
        inviteCode={room?.inviteCode ?? null}
        isDemo={Boolean(room?.isDemo)}
        onGenerateInviteLink={generateInviteLink}
        onRevokeInviteLink={revokeInviteLink}
      />

      <RoomSettingsModal
        show={showRoomSettings}
        roomName={room?.name || ""}
        onClose={() => setShowRoomSettings(false)}
        onRename={renameRoom}
        onDelete={handleDeleteRoom}
      />

      <ChangePasswordModal
        show={showAccountSettings}
        onClose={() => setShowAccountSettings(false)}
      />

      <BetaModal
        show={showBetaNotice}
        onClose={() => setShowBetaNotice(false)}
        onConfirm={() => {
          markBetaNoticeSeen();
          setShowBetaNotice(false);
        }}
      />

      <ErrorToast message={activeError} onDismiss={dismissActiveError} />
    </motion.div>
  );
}

export default RoomView;
