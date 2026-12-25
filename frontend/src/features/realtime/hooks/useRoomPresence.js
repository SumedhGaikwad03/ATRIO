import { useState, useEffect } from "react";
import socket from "../../../sockets";

export function useRoomPresence() {
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [editingUsers, setEditingUsers] = useState({});

  useEffect(() => {
    const handleOnlineUsersUpdate = (users) => {
      const nextUsers = Array.isArray(users) ? users : [];
      setOnlineUsers(nextUsers);

      // clear out any edit locks left by users who are no longer online in this room
      const onlineSet = new Set(nextUsers.map(String));
      setEditingUsers((prev) => {
        let changed = false;
        const cleaned = {};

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
      isEditing
    }) => {
      if (!noteId) return;

      setEditingUsers((prev) => {
        const updated = { ...prev };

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

  // only expose read-only presence state since socket listeners keep both updated automatically
  return {
    onlineUsers,
    editingUsers
  };
}

export default useRoomPresence;
