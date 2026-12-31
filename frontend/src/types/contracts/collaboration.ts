import type { EntityId, ISODateString } from "./domain.js";

/**
 * Forward-compatible multiplayer & workspace collaboration contracts
 * reserved for Atrio roadmap phases without introducing premature runtime code.
 */
export type WorkspaceRole = "owner" | "member";
export type PresenceStatus = "online" | "away" | "busy";
export type FacingDirection = "up" | "down" | "left" | "right";

export interface SpatialPosition {
  x: number;
  y: number;
  dir: FacingDirection;
}

export interface PlayerPresenceState {
  userId: EntityId;
  username: string;
  avatarId?: string;
  status: PresenceStatus;
  position?: SpatialPosition;
}

export type PlayerEmoteKind = "idea" | "heart" | "coffee" | "celebrate";

export interface PlayerMovePayload {
  roomId: EntityId;
  position: SpatialPosition;
}

export interface PlayerEmotePayload {
  roomId: EntityId;
  emote: PlayerEmoteKind;
}

export interface SharedFocusTimerState {
  roomId: EntityId;
  phase: "focus" | "break" | "idle";
  remainingSeconds: number;
  startedAt: ISODateString | null;
}

export type ActivityCategory = "room" | "note" | "task" | "member";

export interface WorkspaceNotificationPayload {
  id: string;
  kind: "info" | "success" | "warning" | "error";
  category?: ActivityCategory;
  actorUsername?: string;
  message: string;
  createdAt: ISODateString;
}

export interface FutureClientToServerEvents {
  player_move: (payload: PlayerMovePayload) => void;
  player_emote: (payload: PlayerEmotePayload) => void;
  timer_sync: (state: SharedFocusTimerState) => void;
}

export interface FutureServerToClientEvents {
  room_players_state: (players: PlayerPresenceState[]) => void;
  player_moved: (player: PlayerPresenceState) => void;
  player_emoted: (payload: PlayerEmotePayload & { userId: EntityId }) => void;
  workspace_notification: (notification: WorkspaceNotificationPayload) => void;
}
