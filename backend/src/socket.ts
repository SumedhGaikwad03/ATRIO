import type { Server as HttpServer } from "node:http";
import jwt from "jsonwebtoken";
import { Server, type Socket } from "socket.io";
import { ALLOWED_ORIGINS } from "./config/cors.js";
import { getJwtSecret } from "./config/env.js";
import { parseJwtTokenPayload } from "./middleware/auth.js";
import User from "./models/user.js";
import {
  cancelDemoSimulation,
  triggerDemoSimulation,
} from "./realtime/demoSimulator.js";
import { getRoomActivities } from "./realtime/activityStore.js";
import {
  addPresence,
  getOnlineUsers,
  removePresence,
} from "./realtime/presenceStore.js";
import {
  type ClientToServerEvents,
  type InterServerEvents,
  type ServerToClientEvents,
  type SocketSessionData,
  socketDemoSimulateSchema,
  socketNoteEditingSchema,
} from "./types/contracts/index.js";
import assertRoomMember from "./utils/verifyRoomMember.js";

export type TypedSocketServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketSessionData
>;

export type TypedServerSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketSessionData
>;

let ioInstance: TypedSocketServer | null = null;

export const initSocket = (server: HttpServer): TypedSocketServer => {
  if (ioInstance) {
    return ioInstance;
  }

  ioInstance = new Server<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketSessionData
  >(server, {
    cors: {
      origin: ALLOWED_ORIGINS,
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  // Validate JWT and check passwordChangedAt during the Socket.io handshake.
  ioInstance.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (typeof token !== "string" || !token) {
        return next(new Error("Authentication error"));
      }

      const decoded = parseJwtTokenPayload(jwt.verify(token, getJwtSecret()));
      if (!decoded) {
        return next(new Error("Invalid token payload"));
      }

      const user = await User.findById(decoded.userId)
        .select("passwordChangedAt")
        .lean<{ passwordChangedAt?: Date }>();
      if (!user) {
        return next(new Error("Authentication error"));
      }

      if (
        user.passwordChangedAt &&
        typeof decoded.iat === "number" &&
        decoded.iat * 1000 < new Date(user.passwordChangedAt).getTime()
      ) {
        return next(new Error("Token invalidated due to password change"));
      }

      socket.data.userId = String(decoded.userId);
      socket.data.roomId = null;
      socket.data.editingNotes = new Set<string>();

      return next();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      console.error("Socket auth error:", msg);
      return next(new Error("Authentication error"));
    }
  });

  const emitOnlineUsers = (roomKey: string): void => {
    if (!ioInstance) return;
    const users = getOnlineUsers(roomKey);
    ioInstance.to(roomKey).emit("online_users_update", users);
    console.log("Online users for room:", roomKey, users);
  };

  const handleDisconnect = (socket: TypedServerSocket): void => {
    const roomKey = socket.data.roomId;
    if (!roomKey) return;

    // Release active note editing locks held by this socket so teammates do not see stale badges.
    if (socket.data.editingNotes.size > 0) {
      for (const noteId of socket.data.editingNotes) {
        socket.to(roomKey).emit("note_editing_update", {
          noteId,
          userId: socket.data.userId,
          isEditing: false,
        });
      }
      socket.data.editingNotes.clear();
    }

    socket.leave(roomKey);
    socket.data.roomId = null;

    removePresence(roomKey, socket.data.userId);
    if (getOnlineUsers(roomKey).length === 0) {
      cancelDemoSimulation(roomKey);
    }
    emitOnlineUsers(roomKey);
  };

  ioInstance.on("connection", (socket) => {
    console.log("Socket connected:", socket.id);
    if (!socket.data.editingNotes) {
      socket.data.editingNotes = new Set<string>();
    }

    socket.on("join_room", async (roomId) => {
      try {
        const { room, error } = await assertRoomMember(roomId, socket.data.userId, {
          lean: true,
        });
        if (!room) {
          socket.emit("socket_error", { message: error.message });
          return;
        }

        const roomKey = String(roomId);
        if (socket.data.roomId && socket.data.roomId !== roomKey) {
          handleDisconnect(socket);
        }

        socket.join(roomKey);
        addPresence(roomKey, socket.data.userId);
        socket.data.roomId = roomKey;

        emitOnlineUsers(roomKey);
        socket.emit("room_activity_history", {
          roomId: roomKey,
          activities: getRoomActivities(roomKey),
        });
      } catch (error) {
        const msg = error instanceof Error ? error.message : "Unknown error";
        console.error("Join room error:", msg);
        socket.emit("socket_error", { message: "Could not join room" });
      }
    });

    socket.on("note_editing_start", (payload) => {
      const parsed = socketNoteEditingSchema.safeParse(payload);
      if (!parsed.success) return;

      const { roomId: roomKey, noteId } = parsed.data;
      if (socket.data.roomId !== roomKey || !socket.rooms.has(roomKey)) return;

      socket.data.editingNotes.add(noteId);

      socket.to(roomKey).emit("note_editing_update", {
        noteId,
        userId: socket.data.userId,
        isEditing: true,
      });
    });

    socket.on("note_editing_stop", (payload) => {
      const parsed = socketNoteEditingSchema.safeParse(payload);
      if (!parsed.success) return;

      const { roomId: roomKey, noteId } = parsed.data;
      if (socket.data.roomId !== roomKey || !socket.rooms.has(roomKey)) return;

      socket.data.editingNotes.delete(noteId);

      socket.to(roomKey).emit("note_editing_update", {
        noteId,
        userId: socket.data.userId,
        isEditing: false,
      });
    });

    socket.on("demo_simulate", (payload) => {
      const parsed = socketDemoSimulateSchema.safeParse(payload);
      if (!parsed.success || !ioInstance) return;

      const { roomId: roomKey, action } = parsed.data;
      if (socket.data.roomId !== roomKey || !socket.rooms.has(roomKey)) return;

      void triggerDemoSimulation(ioInstance, roomKey, socket.data.userId, {
        action,
      });
    });

    socket.on("leave_room", () => {
      handleDisconnect(socket);
    });

    socket.on("disconnect", () => {
      handleDisconnect(socket);
    });
  });

  return ioInstance;
};

export const getIO = (): TypedSocketServer => {
  if (!ioInstance) {
    throw new Error("Socket.io not initialized");
  }
  return ioInstance;
};

export const resetIOForTests = (): void => {
  ioInstance = null;
};
