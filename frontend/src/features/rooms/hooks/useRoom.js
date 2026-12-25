import { useState, useCallback } from "react";
import * as roomService from "../services/roomService";

export function useRoom(roomId) {
  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchRoom = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await roomService.getRoom(roomId);
      setRoom(res.data);
      return res.data;
    } catch (err) {
      console.error("Failed to fetch room:", err);
      const status = err?.response?.status || null;
      // turn 403/404/network failures into clean user-facing room errors instead of hanging on Loading...
      const message =
        err?.response?.data?.message ||
        (status === 403
          ? "You do not have access to this room."
          : status === 404
          ? "Room not found."
          : "Could not load this room.");
      setError({ status, message });
      return null;
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  const addMember = async (userEmail) => {
    const res = await roomService.addMember(roomId, { userEmail });
    const addedMember = res?.data?.member;

    // apply the newly added member directly so inviting someone does not trigger a full room refetch or loading flash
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

  return {
    room,
    setRoom,
    loading,
    error,
    fetchRoom,
    addMember
  };
}

export default useRoom;
