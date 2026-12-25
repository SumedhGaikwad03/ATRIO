import { useState, useEffect, useCallback } from "react";
import * as roomService from "../services/roomService";

export function useRooms() {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const clearError = useCallback(() => setError(null), []);

  const fetchRooms = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await roomService.getMyRooms();
      setRooms(res.data);
      return res.data;
    } catch (err) {
      console.error("Failed to fetch rooms:", err);
      // store a readable string so the UI can surface the failure in ErrorToast or empty fallback
      setError(err?.response?.data?.message || "Failed to load your rooms.");
    } finally {
      setLoading(false);
    }
  }, []);

  const createRoom = async (name) => {
    setError(null);
    try {
      const res = await roomService.createRoom(name);
      setRooms((prev) => [res.data, ...prev]);
      return res.data;
    } catch (err) {
      console.error("Room creation failed:", err);
      setError(err?.response?.data?.message || "Failed to create room.");
      throw err;
    }
  };

  const leaveRoom = async (roomId) => {
    setError(null);
    try {
      await roomService.leaveRoom(roomId);
      setRooms((prev) => prev.filter((room) => room._id !== roomId));
    } catch (err) {
      console.error("Failed to leave room:", err);
      setError(err?.response?.data?.message || "Failed to leave room.");
      throw err;
    }
  };

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  return {
    rooms,
    setRooms,
    loading,
    error,
    clearError,
    fetchRooms,
    createRoom,
    leaveRoom,
  };
}

export default useRooms;
