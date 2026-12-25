// single workspace card inside the rooms dashboard grid
function RoomCard({ room, index, onOpen, onRequestLeave }) {
  const memberCount = room.members?.length || 1;

  return (
    <div
      className="room-card"
      style={{ animationDelay: `${index * 0.06}s` }}
      onClick={() => onOpen(room._id)}
    >
      <div>
        <div className="room-card-top">
          <div className="room-card-icon">🏛</div>
          <button
            type="button"
            className="room-leave-btn"
            onClick={(e) => {
              // stop propagation so clicking Leave opens the confirmation modal instead of entering the room
              e.stopPropagation();
              onRequestLeave(room._id);
            }}
          >
            Leave
          </button>
        </div>
        <div className="room-name">{room.name}</div>
        <div className="room-meta">
          {memberCount} collaborator{memberCount !== 1 ? "s" : ""}
        </div>
      </div>

      <div className="room-card-bottom">
        <span className="room-badge">Collaborative</span>
        <span className="room-open">Open →</span>
      </div>
    </div>
  );
}

export default RoomCard;
