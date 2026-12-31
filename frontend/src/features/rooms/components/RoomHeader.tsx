import type { Dispatch, SetStateAction } from "react";
import type { NavigateFunction } from "react-router-dom";
import { motion } from "framer-motion";
import type { EntityId, PopulatedRoomDTO } from "../../../types/contracts";

export interface RoomHeaderProps {
  room: PopulatedRoomDTO | null;
  currentUsername: string | null;
  onlineUsers: EntityId[];
  showTasks: boolean;
  setShowTasks: Dispatch<SetStateAction<boolean>>;
  setShowInvite: Dispatch<SetStateAction<boolean>>;
  setShowBetaNotice: Dispatch<SetStateAction<boolean>>;
  onlineHighlight?: boolean;
  taskSyncedHighlight?: boolean;
  navigate: NavigateFunction;
}

function RoomHeader({
  room,
  currentUsername,
  onlineUsers,
  showTasks,
  setShowTasks,
  setShowInvite,
  setShowBetaNotice,
  onlineHighlight = false,
  taskSyncedHighlight = false,
  navigate,
}: RoomHeaderProps) {
  const getInitials = (name: string | null): string =>
    name ? name.slice(0, 2).toUpperCase() : "?";

  return (
    <div className="room-header">
      <div className="header-shimmer" />
      <div className="header-inner">
        <div className="header-left">
          <div className="logo-mark">
            <span>A</span>
          </div>
          <div className="logo-name">
            Atri<em>o</em>
          </div>
          <button
            type="button"
            className="beta-pill"
            aria-label="About Atrio Beta"
            style={{ border: "none" }}
            onClick={() => setShowBetaNotice(true)}
          >
            BETA
          </button>

          <div className="vdivider" />

          <button
            type="button"
            className="back-btn"
            onClick={() => navigate("/rooms")}
          >
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
              <path
                d="M10 3L5 8l5 5"
                stroke="#92400e"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Rooms
          </button>

          <div className="vdivider" />

          <div className="room-name-badge">{room?.name || "Loading…"}</div>
        </div>

        <div className="header-center">
          <div className="members-row">
            {room?.members?.map((member) => {
              const isOnline = onlineUsers.includes(String(member._id));
              return (
                <div key={member._id} className="member-chip">
                  <span>{member.username}</span>
                  {isOnline && (
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", stiffness: 400 }}
                      className="online-dot"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="header-right">
          <div className="user-avatar-sm">{getInitials(currentUsername)}</div>

          <div
            className={`online-badge${onlineHighlight ? " online-badge-highlight" : ""}`}
          >
            <span className="online-pulse" />
            {onlineUsers.length} online
          </div>

          <button
            type="button"
            className={`hbtn hbtn-tasks ${showTasks ? "active" : ""}`}
            onClick={() => setShowTasks((p) => !p)}
          >
            ☑ Tasks
            {taskSyncedHighlight && (
              <span className="task-synced-pill">✓ synced</span>
            )}
          </button>

          <button
            type="button"
            className="hbtn hbtn-invite"
            onClick={() => setShowInvite(true)}
          >
            + Invite
          </button>

          <button
            type="button"
            className="hbtn hbtn-contact"
            onClick={() => setShowBetaNotice(true)}
          >
            Contact
          </button>
        </div>
      </div>
    </div>
  );
}

export default RoomHeader;
