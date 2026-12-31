import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import socket, { connectSocket, disconnectSocket } from "../../../sockets";
import {
  type EntityId,
  type MemberAddedPayload,
  type MemberLeftPayload,
  type PopulatedRoomDTO,
  type RoomDeletedPayload,
  type RoomUpdatedPayload,
  SOCKET_AUTH_ERRORS,
} from "../../../types/contracts";
import { clearAuthStorage } from "../../../utils/auth";

const SOCKET_AUTH_ERROR_SET = new Set<string>(SOCKET_AUTH_ERRORS);

export interface UseRoomRealtimeOptions {
  roomId: EntityId | undefined;
  setRoom?: Dispatch<SetStateAction<PopulatedRoomDTO | null>>;
  onAuthError?: () => void;
  onRoomDeleted?: (payload: RoomDeletedPayload) => void;
}

const useRoomRealtime = ({
  roomId,
  setRoom,
  onAuthError,
  onRoomDeleted,
}: UseRoomRealtimeOptions): void => {
  const onAuthErrorRef = useRef(onAuthError);
  onAuthErrorRef.current = onAuthError;
  const onRoomDeletedRef = useRef(onRoomDeleted);
  onRoomDeletedRef.current = onRoomDeleted;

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

        const remainingMembers = (prev.members || []).filter(
          (member) => String(member._id) !== String(userId)
        );
        const nextCreatedBy =
          String(prev.createdBy) === String(userId) && remainingMembers.length > 0
            ? remainingMembers[0]._id
            : prev.createdBy;

        return {
          ...prev,
          createdBy: nextCreatedBy,
          members: remainingMembers,
        };
      });
    };

    const handleRoomUpdated = ({
      roomId: updatedRoomId,
      name,
      updatedAt,
    }: RoomUpdatedPayload): void => {
      if (!setRoom) return;
      if (updatedRoomId && String(updatedRoomId) !== String(roomId)) return;

      setRoom((prev) => (prev ? { ...prev, name, updatedAt } : prev));
    };

    const handleRoomDeleted = (payload: RoomDeletedPayload): void => {
      if (payload?.roomId && String(payload.roomId) !== String(roomId)) return;
      onRoomDeletedRef.current?.(payload);
    };

    socket.on("connect", handleConnect);
    socket.on("connect_error", handleConnectError);
    socket.on("member_added", handleMemberAdded);
    socket.on("memberLeft", handleMemberLeft);
    socket.on("room_updated", handleRoomUpdated);
    socket.on("room_deleted", handleRoomDeleted);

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
      socket.off("room_updated", handleRoomUpdated);
      socket.off("room_deleted", handleRoomDeleted);
      socket.emit("leave_room", roomId);
    };
  }, [roomId, setRoom]);
};

export default useRoomRealtime;
