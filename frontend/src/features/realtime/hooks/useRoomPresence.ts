import { useEffect, useState } from "react";
import socket from "../../../sockets";
import type {
  EditingUsersMap,
  EntityId,
  NoteEditingUpdatePayload,
} from "../../../types/contracts";

export interface UseRoomPresenceResult {
  onlineUsers: EntityId[];
  editingUsers: EditingUsersMap;
}

export function useRoomPresence(): UseRoomPresenceResult {
  const [onlineUsers, setOnlineUsers] = useState<EntityId[]>([]);
  const [editingUsers, setEditingUsers] = useState<EditingUsersMap>({});

  useEffect(() => {
    const handleOnlineUsersUpdate = (users: EntityId[]): void => {
      const nextUsers = Array.isArray(users) ? users : [];
      setOnlineUsers(nextUsers);

      // Clear any edit locks left by users who dropped offline.
      const onlineSet = new Set(nextUsers.map(String));
      setEditingUsers((prev) => {
        let changed = false;
        const cleaned: EditingUsersMap = {};

        for (const [noteId, editorId] of Object.entries(prev)) {
          if (onlineSet.has(String(editorId))) {
            cleaned[noteId] = editorId;
          } else {
            changed = true;
          }
        }

        return changed ? cleaned : prev;
      });
    };

    const handleNoteEditingUpdate = ({
      noteId,
      userId,
      isEditing,
    }: NoteEditingUpdatePayload): void => {
      if (!noteId) return;

      setEditingUsers((prev) => {
        const updated: EditingUsersMap = { ...prev };

        if (isEditing && userId) {
          updated[noteId] = userId;
        } else {
          delete updated[noteId];
        }

        return updated;
      });
    };

    socket.on("online_users_update", handleOnlineUsersUpdate);
    socket.on("note_editing_update", handleNoteEditingUpdate);

    return () => {
      socket.off("online_users_update", handleOnlineUsersUpdate);
      socket.off("note_editing_update", handleNoteEditingUpdate);
    };
  }, []);

  return {
    onlineUsers,
    editingUsers,
  };
}

export default useRoomPresence;
