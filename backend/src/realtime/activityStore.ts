import crypto from "node:crypto";
import type { TypedSocketServer } from "../socket.js";
import type {
  ActivityCategory,
  WorkspaceNotificationPayload,
} from "../types/contracts/index.js";

export const MAX_ROOM_ACTIVITIES = 25;

const roomActivities = new Map<string, WorkspaceNotificationPayload[]>();

export interface RecordRoomActivityInput {
  kind?: WorkspaceNotificationPayload["kind"];
  category: ActivityCategory;
  actorUsername?: string;
  message: string;
}

/**
 * Records a bounded per-room activity item in memory and broadcasts it to room sockets.
 */
export function recordRoomActivity(
  io: TypedSocketServer | null | undefined,
  roomId: string,
  {
    kind = "info",
    category,
    actorUsername,
    message,
  }: RecordRoomActivityInput
): WorkspaceNotificationPayload {
  const roomKey = String(roomId);
  const entry: WorkspaceNotificationPayload = {
    id: crypto.randomUUID(),
    kind,
    category,
    ...(actorUsername ? { actorUsername } : {}),
    message,
    createdAt: new Date().toISOString(),
  };

  const existing = roomActivities.get(roomKey) ?? [];
  const next = [entry, ...existing].slice(0, MAX_ROOM_ACTIVITIES);
  roomActivities.set(roomKey, next);

  io?.to(roomKey).emit("workspace_notification", entry);

  return entry;
}

export function getRoomActivities(
  roomId: string
): WorkspaceNotificationPayload[] {
  return [...(roomActivities.get(String(roomId)) ?? [])];
}

export function clearRoomActivity(roomId: string): void {
  roomActivities.delete(String(roomId));
}

export function clearAllRoomActivitiesForTests(): void {
  roomActivities.clear();
}
