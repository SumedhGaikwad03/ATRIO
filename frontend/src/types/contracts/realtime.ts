import type { WorkspaceNotificationPayload } from "./collaboration.js";
import type { EntityId, ISODateString, NoteDTO, TaskDTO } from "./domain.js";

export const SOCKET_AUTH_ERRORS = [
  "Authentication error",
  "Invalid token payload",
  "Token invalidated due to password change",
] as const;

export type SocketAuthErrorMessage = (typeof SOCKET_AUTH_ERRORS)[number];

export interface SocketErrorPayload {
  message: string;
}

export interface MemberAddedPayload {
  userId: EntityId;
  username: string;
}

export interface MemberLeftPayload {
  roomId: EntityId;
  userId: EntityId;
}

export interface RoomUpdatedPayload {
  roomId: EntityId;
  name: string;
  updatedAt: ISODateString;
}

export interface RoomDeletedPayload {
  roomId: EntityId;
  message?: string;
}

export interface RoomActivityHistoryPayload {
  roomId: EntityId;
  activities: WorkspaceNotificationPayload[];
}

export interface NoteEditingPayload {
  roomId: EntityId;
  noteId: EntityId;
}

export interface DemoSimulatePayload {
  roomId: EntityId;
  action?: "start" | "pause" | "resume";
}

export type DemoStepPhase =
  | "idle"
  | "joining"
  | "editing"
  | "synced"
  | "tasks"
  | "ready"
  | "paused";

export interface DemoActivityPayload {
  roomId: EntityId;
  headline?: string;
  message: string;
  step?: number;
  totalSteps?: number;
  phase?: DemoStepPhase;
  targetNoteId?: EntityId;
  targetTaskId?: EntityId;
  openTasksDrawer?: boolean;
  taskUpdated?: boolean;
}

export interface NoteEditingUpdatePayload {
  noteId: EntityId;
  userId: EntityId;
  isEditing: boolean;
}

export type EditingUsersMap = Record<EntityId, EntityId>;

export interface ClientToServerEvents {
  join_room: (roomId: EntityId) => void;
  leave_room: (roomId?: EntityId) => void;
  note_editing_start: (payload: NoteEditingPayload) => void;
  note_editing_stop: (payload: NoteEditingPayload) => void;
  demo_simulate: (payload: DemoSimulatePayload) => void;
}

export interface ServerToClientEvents {
  socket_error: (payload: SocketErrorPayload) => void;
  online_users_update: (users: EntityId[]) => void;
  member_added: (payload: MemberAddedPayload) => void;
  memberLeft: (payload: MemberLeftPayload) => void;
  room_updated: (payload: RoomUpdatedPayload) => void;
  room_deleted: (payload: RoomDeletedPayload) => void;
  room_activity_history: (payload: RoomActivityHistoryPayload) => void;
  workspace_notification: (notification: WorkspaceNotificationPayload) => void;
  note_created: (note: NoteDTO) => void;
  note_updated: (note: NoteDTO) => void;
  note_deleted: (noteId: EntityId) => void;
  note_editing_update: (payload: NoteEditingUpdatePayload) => void;
  task_created: (task: TaskDTO) => void;
  task_updated: (task: TaskDTO) => void;
  task_deleted: (taskId: EntityId) => void;
  demo_activity: (payload: DemoActivityPayload) => void;
}

export interface InterServerEvents {}

export interface SocketSessionData {
  userId: EntityId;
  roomId: EntityId | null;
  editingNotes: Set<EntityId>;
}
