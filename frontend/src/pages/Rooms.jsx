import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import useRooms from "../features/rooms/hooks/useRooms";
import CreateRoomModal from "../components/modals/CreateRoomModal";
import LeaveRoomModal from "../components/modals/LeaveRoomModal";
import ErrorToast from "../components/common/ErrorToast";
import { clearAuthStorage } from "../utils/auth";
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
    const storedUsername = localStorage.getItem("username");
    if (storedUsername) setUsername(storedUsername);
  }, []);

  /* ── GREETING ── */
  const getGreeting = () => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  };

  const getInitials = (name) => {
    if (!name) return "?";
    return name.slice(0, 2).toUpperCase();
  };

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
      setShowLeaveModal(false);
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

          {/* ── HEADER ── */}
          <header className="rooms-header">
            <div className="header-shine" />
            <div className="header-inner">

              {/* Left: logo + user */}
              <div className="header-left">
                <div className="logo-mark"><span>A</span></div>
                <div className="logo-name">Atri<em>o</em></div>
                <div style={{ width:"1px", height:"32px", background:"rgba(228,228,231,0.7)", margin:"0 4px" }} />
                <div className="user-block">
                  <div className="user-avatar">{getInitials(username)}</div>
                  <div className="user-text">
                    <div className="user-greeting">{getGreeting()}</div>
                    <div className="user-name">{username || "Guest"}</div>
                  </div>
                </div>
              </div>

              {/* Center: stats */}
              <div className="header-center">
                <div className="stat">
                  <span className="stat-value">{rooms.length}</span>
                  <span className="stat-label">Rooms</span>
                </div>
                <div className="stat-divider" />
                <div className="stat">
                  <span className="stat-value" style={{ fontSize:"13px", display:"flex", alignItems:"center" }}>
                    <span className="status-dot" />
                    <span className="status-text">Active</span>
                  </span>
                  <span className="stat-label">Status</span>
                </div>
              </div>

              {/* Right: actions */}
              <div className="header-right">
                <button type="button" className="btn-primary" onClick={() => setShowCreateModal(true)}>
                  <span style={{ fontSize:"16px", lineHeight:1 }}>+</span> New Room
                </button>
                <button type="button" className="btn-logout" onClick={handleLogout}>
                  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M6 2H3a1 1 0 00-1 1v10a1 1 0 001 1h3M10 11l3-3-3-3M13 8H6" stroke="#dc2626" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                  Logout
                </button>
              </div>

            </div>
          </header>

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
                <span style={{ fontSize:"16px", lineHeight:1 }}>+</span> Create a Room
              </button>
            </div>
          ) : (
            <>
              <p className="section-label">{rooms.length} room{rooms.length !== 1 ? "s" : ""} · your workspace</p>
              <div className="rooms-grid">
                {rooms.map((room, i) => (
                  <div
                    key={room._id}
                    className="room-card"
                    style={{ animationDelay: `${i * 0.06}s` }}
                    onClick={() => handleRoomClick(room._id)}
                  >
                    <div>
                      <div className="room-card-top">
                        <div className="room-card-icon">🏛</div>
                        <button
                          type="button"
                          className="room-leave-btn"
                          onClick={(e) => { //  as this is a smaller button inside a smaller button we need to stop propagation 
                            // to prevent the click for opening the room as well as opening the leave modal 
                            e.stopPropagation();
                            setRoomToLeave(room._id);
                            setShowLeaveModal(true);
                          }}
                        >
                          Leave
                        </button>
                      </div>
                      <div className="room-name">{room.name}</div>
                      <div className="room-meta">
                        {room.members?.length || 1} collaborator{(room.members?.length || 1) !== 1 ? "s" : ""}
                      </div>
                    </div>

                    <div className="room-card-bottom">
                      <span className="room-badge">Collaborative</span>
                      <span className="room-open">Open →</span>
                    </div>
                  </div>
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
