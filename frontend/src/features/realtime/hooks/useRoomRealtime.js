import { useEffect, useRef } from "react";
import socket, { connectSocket, disconnectSocket } from "../../../sockets";
import { clearAuthStorage } from "../../../utils/auth";

const SOCKET_AUTH_ERRORS = new Set([
  "Authentication error",
  "Invalid token payload",
  "Token invalidated due to password change",
]);

const useRoomRealtime = ({ roomId, setRoom, onAuthError }) => {
  // store callback in a ref so inline handlers from pages never re-trigger room join/leave
  const onAuthErrorRef = useRef(onAuthError);
  onAuthErrorRef.current = onAuthError;

  useEffect(() => {
    if (!roomId) return;

    const handleConnect = () => {
      // emit join on both initial connection and automatic reconnects so we never miss room events
      socket.emit("join_room", roomId);
    };

    const handleConnectError = (err) => {
      // if the server rejected our token, drop the session instead of looping reconnects forever
      if (SOCKET_AUTH_ERRORS.has(err?.message)) {
        clearAuthStorage();
        disconnectSocket();
        if (onAuthErrorRef.current) {
          onAuthErrorRef.current();
        } else if (window.location.pathname !== "/login") {
          window.location.href = "/login";
        }
      }
    };

    const handleMemberAdded = ({ userId, username }) => {
      if (!setRoom || !userId) return;

      // add the newly invited member to the header chips right away without waiting for a page reload
      setRoom((prev) => {
        if (!prev) return prev;
        const exists = prev.members?.some(
          (member) => String(member._id) === String(userId)
        );
        if (exists) return prev;

        return {
          ...prev,
          members: [...(prev.members || []), { _id: userId, username }],
        };
      });
    };

    const handleMemberLeft = ({ roomId: leftRoomId, userId }) => {
      if (!setRoom || !userId) return;
      if (leftRoomId && String(leftRoomId) !== String(roomId)) return;

      // drop the member who left from room.members so the header updates live
      setRoom((prev) => {
        if (!prev) return prev;

        return {
          ...prev,
          members: (prev.members || []).filter(
            (member) => String(member._id) !== String(userId)
          ),
        };
      });
    };

    socket.on("connect", handleConnect);
    socket.on("connect_error", handleConnectError);
    socket.on("member_added", handleMemberAdded);
    socket.on("memberLeft", handleMemberLeft);

    // only emit immediately when already connected; otherwise the "connect" listener joins once ready
    if (socket.connected) {
      handleConnect();
    } else {
      connectSocket();
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("connect_error", handleConnectError);
      socket.off("member_added", handleMemberAdded);
      socket.off("memberLeft", handleMemberLeft);
      socket.emit("leave_room", roomId);
    };
  }, [roomId, setRoom]);
};

export default useRoomRealtime;
