import { useCallback, useState, type Dispatch, type SetStateAction } from "react";
import type { EntityId, PopulatedRoomDTO } from "../../../types/contracts";
import { extractApiErrorMessage, getErrorStatus } from "../../../utils/error";
import * as roomService from "../services/roomService";

export interface RoomError {
  status: number | null;
  message: string;
}

export interface UseRoomResult {
  room: PopulatedRoomDTO | null;
  setRoom: Dispatch<SetStateAction<PopulatedRoomDTO | null>>;
  loading: boolean;
  error: RoomError | null;
  fetchRoom: () => Promise<PopulatedRoomDTO | null>;
  addMember: (userEmail: string) => Promise<unknown>;
  renameRoom: (name: string) => Promise<void>;
  deleteRoom: () => Promise<void>;
  generateInviteLink: () => Promise<string | null>;
  revokeInviteLink: () => Promise<void>;
}

export function useRoom(roomId: EntityId | undefined): UseRoomResult {
  const [room, setRoom] = useState<PopulatedRoomDTO | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<RoomError | null>(null);

  const fetchRoom = useCallback(async (): Promise<PopulatedRoomDTO | null> => {
    if (!roomId) {
      setLoading(false);
      setError({ status: 400, message: "Invalid room ID." });
      return null;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await roomService.getRoom(roomId);
      setRoom(res.data);
      return res.data;
    } catch (err) {
      console.error("Failed to fetch room:", err);
      const status = getErrorStatus(err);
      const fallback =
        status === 403
          ? "You do not have access to this room."
          : status === 404
            ? "Room not found."
            : "Could not load this room.";
      const message = extractApiErrorMessage(err, fallback);
      setError({ status, message });
      return null;
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  const addMember = async (userEmail: string): Promise<unknown> => {
    if (!roomId) {
      throw new Error("Missing room ID");
    }

    const res = await roomService.addMember(roomId, { userEmail });
    const addedMember = res?.data?.member;

    // Apply the newly added member directly so inviting does not trigger a full room refetch.
    if (addedMember?._id) {
      setRoom((prev) => {
        if (!prev) return prev;
        const alreadyInRoom = (prev.members || []).some(
          (member) => String(member._id) === String(addedMember._id)
        );
        if (alreadyInRoom) return prev;

        return {
          ...prev,
          members: [...(prev.members || []), addedMember],
        };
      });
    } else {
      await fetchRoom();
    }

    return res.data;
  };

  const renameRoom = async (name: string): Promise<void> => {
    if (!roomId) throw new Error("Missing room ID");
    const res = await roomService.renameRoom(roomId, name);
    setRoom((prev) =>
      prev
        ? {
            ...prev,
            name: res.data.name,
            updatedAt: res.data.updatedAt,
          }
        : prev
    );
  };

  const deleteRoom = async (): Promise<void> => {
    if (!roomId) throw new Error("Missing room ID");
    await roomService.deleteRoom(roomId);
  };

  const generateInviteLink = async (): Promise<string | null> => {
    if (!roomId) throw new Error("Missing room ID");
    const res = await roomService.manageInviteLink(roomId, "generate");
    const nextCode = res.data.inviteCode;
    setRoom((prev) => (prev ? { ...prev, inviteCode: nextCode } : prev));
    return nextCode;
  };

  const revokeInviteLink = async (): Promise<void> => {
    if (!roomId) throw new Error("Missing room ID");
    await roomService.manageInviteLink(roomId, "revoke");
    setRoom((prev) => (prev ? { ...prev, inviteCode: null } : prev));
  };

  return {
    room,
    setRoom,
    loading,
    error,
    fetchRoom,
    addMember,
    renameRoom,
    deleteRoom,
    generateInviteLink,
    revokeInviteLink,
  };
}

export default useRoom;
