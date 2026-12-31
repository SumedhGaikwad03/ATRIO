import type { EntityId, RoomDTO } from "../../../types/contracts";

export interface RoomCardProps {
  room: RoomDTO;
  index: number;
  isOwner?: boolean;
  onOpen: (roomId: EntityId) => void;
  onRequestManage?: (room: RoomDTO) => void;
  onRequestLeave: (roomId: EntityId) => void;
}

function RoomCard({
  room,
  index,
  isOwner = false,
  onOpen,
  onRequestManage,
  onRequestLeave,
}: RoomCardProps) {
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
          <div className="flex items-center gap-1.5">
            {isOwner && !room.isDemo && onRequestManage && (
              <button
                type="button"
                className="room-manage-btn"
                aria-label={`Manage ${room.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onRequestManage(room);
                }}
              >
                ⚙ Manage
              </button>
            )}
            <button
              type="button"
              className="room-leave-btn"
              onClick={(e) => {
                e.stopPropagation();
                onRequestLeave(room._id);
              }}
            >
              Leave
            </button>
          </div>
        </div>
        <div className="room-name">{room.name}</div>
        <div className="room-meta">
          {memberCount} collaborator{memberCount !== 1 ? "s" : ""}
        </div>
      </div>

      <div className="room-card-bottom">
        <div className="flex items-center gap-1.5">
          <span className="room-badge">Collaborative</span>
          {isOwner && <span className="room-owner-pill">Owner</span>}
        </div>
        <span className="room-open">Open →</span>
      </div>
    </div>
  );
}

export default RoomCard;
