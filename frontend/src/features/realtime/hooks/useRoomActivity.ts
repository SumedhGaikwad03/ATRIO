import { useCallback, useEffect, useState } from "react";
import socket from "../../../sockets";
import type {
  EntityId,
  RoomActivityHistoryPayload,
  WorkspaceNotificationPayload,
} from "../../../types/contracts";

const MAX_CLIENT_ACTIVITIES = 25;

export interface UseRoomActivityResult {
  activities: WorkspaceNotificationPayload[];
  unreadCount: number;
  markAllRead: () => void;
  clearUnread: () => void;
}

export function useRoomActivity(
  roomId: EntityId | undefined,
  isDrawerOpen = false
): UseRoomActivityResult {
  const [activities, setActivities] = useState<WorkspaceNotificationPayload[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const markAllRead = useCallback(() => {
    setUnreadCount(0);
  }, []);

  useEffect(() => {
    setActivities([]);
    setUnreadCount(0);
  }, [roomId]);

  useEffect(() => {
    if (isDrawerOpen) {
      setUnreadCount(0);
    }
  }, [isDrawerOpen]);

  useEffect(() => {
    if (!roomId) return;

    const handleHistory = (payload: RoomActivityHistoryPayload): void => {
      if (String(payload.roomId) !== String(roomId)) return;
      setActivities(payload.activities.slice(0, MAX_CLIENT_ACTIVITIES));
    };

    const handleNotification = (
      notification: WorkspaceNotificationPayload
    ): void => {
      if (!notification?.id) return;
      setActivities((prev) => {
        if (prev.some((item) => item.id === notification.id)) {
          return prev;
        }
        return [notification, ...prev].slice(0, MAX_CLIENT_ACTIVITIES);
      });
      if (!isDrawerOpen) {
        setUnreadCount((count) => Math.min(99, count + 1));
      }
    };

    socket.on("room_activity_history", handleHistory);
    socket.on("workspace_notification", handleNotification);

    return () => {
      socket.off("room_activity_history", handleHistory);
      socket.off("workspace_notification", handleNotification);
    };
  }, [roomId, isDrawerOpen]);

  return {
    activities,
    unreadCount,
    markAllRead,
    clearUnread: markAllRead,
  };
}

export default useRoomActivity;
