import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import socket, { connectSocket, disconnectSocket } from "../../../sockets";
import {
  type EntityId,
  type MemberAddedPayload,
  type MemberLeftPayload,
  type PopulatedRoomDTO,
  SOCKET_AUTH_ERRORS,
} from "../../../types/contracts";
import { clearAuthStorage } from "../../../utils/auth";

const SOCKET_AUTH_ERROR_SET = new Set<string>(SOCKET_AUTH_ERRORS);

export interface UseRoomRealtimeOptions {
  roomId: EntityId | undefined;
  setRoom?: Dispatch<SetStateAction<PopulatedRoomDTO | null>>;
  onAuthError?: () => void;
}

const useRoomRealtime = ({
  roomId,
  setRoom,
  onAuthError,
}: UseRoomRealtimeOptions): void => {
  const onAuthErrorRef = useRef(onAuthError);
  onAuthErrorRef.current = onAuthError;

  useEffect(() => {
    if (!roomId) return;

    const handleConnect = (): void => {
      socket.emit("join_room", roomId);
    };

    const handleConnectError = (err: Error): void => {
      if (SOCKET_AUTH_ERROR_SET.has(err?.message)) {
        clearAuthStorage();
        disconnectSocket();
        if (onAuthErrorRef.current) {
          onAuthErrorRef.current();
        } else if (window.location.pathname !== "/login") {
          window.location.href = "/login";
        }
      }
    };

    const handleMemberAdded = ({ userId, username }: MemberAddedPayload): void => {
      if (!setRoom || !userId) return;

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

    const handleMemberLeft = ({
      roomId: leftRoomId,
      userId,
    }: MemberLeftPayload): void => {
      if (!setRoom || !userId) return;
      if (leftRoomId && String(leftRoomId) !== String(roomId)) return;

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
