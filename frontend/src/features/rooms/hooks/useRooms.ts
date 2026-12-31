import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from "react";
import type { EntityId, RoomDTO } from "../../../types/contracts";
import { extractApiErrorMessage } from "../../../utils/error";
import * as roomService from "../services/roomService";

export interface UseRoomsResult {
  rooms: RoomDTO[];
  setRooms: Dispatch<SetStateAction<RoomDTO[]>>;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  fetchRooms: () => Promise<RoomDTO[] | undefined>;
  createRoom: (name: string) => Promise<RoomDTO>;
  renameRoom: (roomId: EntityId, name: string) => Promise<RoomDTO>;
  deleteRoom: (roomId: EntityId) => Promise<void>;
  leaveRoom: (roomId: EntityId) => Promise<void>;
}

export function useRooms(): UseRoomsResult {
  const [rooms, setRooms] = useState<RoomDTO[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const fetchRooms = useCallback(async (): Promise<RoomDTO[] | undefined> => {
    setLoading(true);
    setError(null);
    try {
      const res = await roomService.getMyRooms();
      setRooms(res.data);
      return res.data;
    } catch (err) {
      console.error("Failed to fetch rooms:", err);
      setError(extractApiErrorMessage(err, "Failed to load your rooms."));
      return undefined;
    } finally {
      setLoading(false);
    }
  }, []);

  const createRoom = async (name: string): Promise<RoomDTO> => {
    setError(null);
    try {
      const res = await roomService.createRoom(name);
      setRooms((prev) => [res.data, ...prev]);
      return res.data;
    } catch (err) {
      console.error("Room creation failed:", err);
      setError(extractApiErrorMessage(err, "Failed to create room."));
      throw err;
    }
  };

  const renameRoom = async (roomId: EntityId, name: string): Promise<RoomDTO> => {
    setError(null);
    try {
      const res = await roomService.renameRoom(roomId, name);
      setRooms((prev) =>
        prev.map((room) =>
          String(room._id) === String(roomId) ? res.data : room
        )
      );
      return res.data;
    } catch (err) {
      console.error("Failed to rename room:", err);
      setError(extractApiErrorMessage(err, "Failed to rename room."));
      throw err;
    }
  };

  const deleteRoom = async (roomId: EntityId): Promise<void> => {
    setError(null);
    try {
      await roomService.deleteRoom(roomId);
      setRooms((prev) =>
        prev.filter((room) => String(room._id) !== String(roomId))
      );
    } catch (err) {
      console.error("Failed to delete room:", err);
      setError(extractApiErrorMessage(err, "Failed to delete room."));
      throw err;
    }
  };

  const leaveRoom = async (roomId: EntityId): Promise<void> => {
    setError(null);
    try {
      await roomService.leaveRoom(roomId);
      setRooms((prev) => prev.filter((room) => room._id !== roomId));
    } catch (err) {
      console.error("Failed to leave room:", err);
      setError(extractApiErrorMessage(err, "Failed to leave room."));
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
    renameRoom,
    deleteRoom,
    leaveRoom,
  };
}

export default useRooms;
