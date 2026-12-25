import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import useRooms from "../features/rooms/hooks/useRooms";
import RoomsHeader from "../features/rooms/components/RoomsHeader";
import RoomCard from "../features/rooms/components/RoomCard";
import CreateRoomModal from "../features/rooms/components/CreateRoomModal";
import LeaveRoomModal from "../features/rooms/components/LeaveRoomModal";
import ErrorToast from "../components/common/ErrorToast";
import { clearAuthStorage } from "../utils/auth";
import { getUsername } from "../utils/storage";
import { disconnectSocket } from "../sockets";
import "../styles/rooms.css";

function Rooms() {
  const {
    rooms,
    loading,
    error,
    clearError,
    fetchRooms,
    createRoom,
    leaveRoom,
  } = useRooms();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [roomToLeave, setRoomToLeave] = useState(null);
  const [username, setUsername] = useState("");

  const navigate = useNavigate();

  useEffect(() => {
    const storedUsername = getUsername();
    if (storedUsername) setUsername(storedUsername);
  }, []);

  /* ── LOGOUT ── */
  const handleLogout = () => {
    // clear all stored session keys and close any open socket before heading back to login
    clearAuthStorage();
    disconnectSocket();
    navigate("/login");
  };

  /* ── ROOM ACTIONS ── */
  const handleCreateRoom = async (name) => {
    try {
      await createRoom(name);
      setShowCreateModal(false);
      return true;
    } catch (err) {
      // useRooms sets error state so ErrorToast shows what failed
      return false;
    }
  };

  const handleLeaveRoom = async (roomId) => {
    try {
      await leaveRoom(roomId);
      setShowLeaveModal(false);
    } catch (err) {
      // keep error visible in ErrorToast while leaving modal state untouched if failed
    }
  };

  const handleRoomClick = (roomId) => navigate(`/rooms/${roomId}`);

  /* ── LOADING ── */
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
        {/* Blobs */}
        <div className="blob blob-1" />
        <div className="blob blob-2" />
        <div className="blob blob-3" />

        {/* Shapes */}
        <div className="shape sq1" /><div className="shape sq2" />
        <div className="shape sq3" />
        <div className="shape c1" /><div className="shape c2" />

        <div className="rooms-content">
          <RoomsHeader
            username={username}
            roomCount={rooms.length}
            onNewRoom={() => setShowCreateModal(true)}
            onLogout={handleLogout}
          />

          {/* ── ROOMS ── */}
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
              <p className="empty-sub">Create your first room to start collaborating with your team in real time.</p>
              <button type="button" className="btn-primary" onClick={() => setShowCreateModal(true)}>
                <span style={{ fontSize: "16px", lineHeight: 1 }}>+</span> Create a Room
              </button>
            </div>
          ) : (
            <>
              <p className="section-label">{rooms.length} room{rooms.length !== 1 ? "s" : ""} · your workspace</p>
              <div className="rooms-grid">
                {rooms.map((room, i) => (
                  <RoomCard
                    key={room._id}
                    room={room}
                    index={i}
                    onOpen={handleRoomClick}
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

      {/* ── MODALS ── */}
      <CreateRoomModal
        show={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreate={handleCreateRoom}
      />
      <LeaveRoomModal
        show={showLeaveModal}
        onClose={() => setShowLeaveModal(false)}
        onLeave={() => handleLeaveRoom(roomToLeave)}
      />
      <ErrorToast message={error} onDismiss={clearError} />
    </>
  );
}

export default Rooms;
