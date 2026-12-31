import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ErrorToast from "../components/common/ErrorToast";
import ChangePasswordModal from "../features/auth/components/ChangePasswordModal";
import CreateRoomModal from "../features/rooms/components/CreateRoomModal";
import LeaveRoomModal from "../features/rooms/components/LeaveRoomModal";
import RoomCard from "../features/rooms/components/RoomCard";
import RoomSettingsModal from "../features/rooms/components/RoomSettingsModal";
import RoomsHeader from "../features/rooms/components/RoomsHeader";
import useRooms from "../features/rooms/hooks/useRooms";
import { disconnectSocket } from "../sockets";
import type { EntityId, RoomDTO } from "../types/contracts";
import { clearAuthStorage, getCurrentUserId } from "../utils/auth";
import { getUsername } from "../utils/storage";
import "../styles/rooms.css";

function Rooms() {
  const {
    rooms,
    loading,
    error,
    clearError,
    fetchRooms,
    createRoom,
    renameRoom,
    deleteRoom,
    leaveRoom,
  } = useRooms();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [roomToManage, setRoomToManage] = useState<RoomDTO | null>(null);
  const [roomToLeave, setRoomToLeave] = useState<EntityId | null>(null);
  const [username, setUsername] = useState("");
  const [routeNotice, setRouteNotice] = useState<string | null>(null);

  const navigate = useNavigate();
  const location = useLocation();
  const currentUserId = getCurrentUserId();

  useEffect(() => {
    const storedUsername = getUsername();
    if (storedUsername) setUsername(storedUsername);
  }, []);

  useEffect(() => {
    const state = location.state as { notice?: string } | null;
    if (state?.notice) {
      setRouteNotice(state.notice);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  const handleLogout = () => {
    clearAuthStorage();
    disconnectSocket();
    navigate("/login");
  };

  const handleCreateRoom = async (name: string): Promise<boolean> => {
    try {
      await createRoom(name);
      setShowCreateModal(false);
      return true;
    } catch {
      return false;
    }
  };

  const handleLeaveRoom = async (roomId: EntityId | null): Promise<void> => {
    if (!roomId) return;
    try {
      await leaveRoom(roomId);
      setShowLeaveModal(false);
    } catch {
      // Keep error visible in ErrorToast while preserving modal state on failure.
    }
  };

  const handleRoomClick = (roomId: EntityId) => navigate(`/rooms/${roomId}`);

  if (loading) {
    return (
      <div className="atrio-rooms-loading">
        <div className="atrio-rooms-loading-mark" />
        <p className="atrio-rooms-loading-text">Loading your workspace…</p>
      </div>
    );
  }

  return (
    <>
      <div className="atrio-rooms">
        <div className="blob blob-1" />
        <div className="blob blob-2" />
        <div className="blob blob-3" />

        <div className="shape sq1" /><div className="shape sq2" />
        <div className="shape sq3" />
        <div className="shape c1" /><div className="shape c2" />

        <div className="rooms-content">
          <RoomsHeader
            username={username}
            roomCount={rooms.length}
            onNewRoom={() => setShowCreateModal(true)}
            onOpenAccountSettings={() => setShowAccountModal(true)}
            onLogout={handleLogout}
          />

          {error && rooms.length === 0 ? (
            <div className="empty-state" role="alert">
              <div className="empty-icon">⚠</div>
              <h2 className="empty-title">Could not load workspace</h2>
              <p className="empty-sub">{error}</p>
              <button type="button" className="btn-primary" onClick={fetchRooms}>
                Try Again
              </button>
            </div>
          ) : rooms.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">🏛</div>
              <h2 className="empty-title">No rooms yet</h2>
              <p className="empty-sub">
                Create your first room to start collaborating with your team in
                real time.
              </p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setShowCreateModal(true)}
              >
                <span style={{ fontSize: "16px", lineHeight: 1 }}>+</span> Create
                a Room
              </button>
            </div>
          ) : (
            <>
              <p className="section-label">
                {rooms.length} room{rooms.length !== 1 ? "s" : ""} · your
                workspace
              </p>
              <div className="rooms-grid">
                {rooms.map((room, i) => (
                  <RoomCard
                    key={room._id}
                    room={room}
                    index={i}
                    isOwner={Boolean(
                      currentUserId && String(room.createdBy) === String(currentUserId)
                    )}
                    onOpen={handleRoomClick}
                    onRequestManage={(targetRoom) => setRoomToManage(targetRoom)}
                    onRequestLeave={(id) => {
                      setRoomToLeave(id);
                      setShowLeaveModal(true);
                    }}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <CreateRoomModal
        show={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreate={handleCreateRoom}
      />
      <RoomSettingsModal
        show={Boolean(roomToManage)}
        roomName={roomToManage?.name || ""}
        onClose={() => setRoomToManage(null)}
        onRename={(nextName) =>
          roomToManage ? renameRoom(roomToManage._id, nextName) : Promise.resolve()
        }
        onDelete={() =>
          roomToManage ? deleteRoom(roomToManage._id) : Promise.resolve()
        }
      />
      <LeaveRoomModal
        show={showLeaveModal}
        onClose={() => setShowLeaveModal(false)}
        onLeave={() => handleLeaveRoom(roomToLeave)}
      />
      <ChangePasswordModal
        show={showAccountModal}
        onClose={() => setShowAccountModal(false)}
      />
      <ErrorToast
        message={error || routeNotice}
        onDismiss={() => {
          clearError();
          setRouteNotice(null);
        }}
      />
    </>
  );
}

export default Rooms;
