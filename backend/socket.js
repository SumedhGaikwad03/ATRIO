import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import User from "./models/user.js";
import assertRoomMember from "./utils/verifyRoomMember.js";
import { ALLOWED_ORIGINS } from "./config/cors.js";
import {
  addPresence,
  removePresence,
  getOnlineUsers,
} from "./realtime/presenceStore.js";

let ioInstance = null;

export const initSocket = (server) => {
  if (ioInstance) {
    return ioInstance;
  }

  ioInstance = new Server(server, {
    cors: {
      origin: ALLOWED_ORIGINS,
      methods: ["GET", "POST"],
      credentials: true
    }
  });

  // 🔐 JWT Authentication
  ioInstance.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const jwtSecret = process.env.JWT_SECRET;

      if (!token || !jwtSecret) {
        return next(new Error("Authentication error"));
      }

      const decoded = jwt.verify(token, jwtSecret);

      // Standardize this. Always rely on userId.
      if (!decoded.userId) {
        return next(new Error("Invalid token payload"));
      }

      // mirror HTTP authMiddleware checks so users who changed password cannot open new sockets with old tokens
      const user = await User.findById(decoded.userId).select("passwordChangedAt").lean();
      if (!user) {
        return next(new Error("Authentication error"));
      }

      if (
        user.passwordChangedAt &&
        decoded.iat * 1000 < new Date(user.passwordChangedAt).getTime()
      ) {
        return next(new Error("Token invalidated due to password change"));
      }

      socket.userId = decoded.userId.toString();

      next();
    } catch (err) {
      console.error("Socket auth error:", err.message);
      next(new Error("Authentication error"));
    }
  });

  ioInstance.on("connection", (socket) => {
    console.log("Socket connected:", socket.id);
    // keep track of which notes this socket is editing so we can unlock them if the user drops offline
    socket.editingNotes = new Set();

    // JOIN ROOM
    socket.on("join_room", async (roomId) => {
      try {
        const { room, error } = await assertRoomMember(roomId, socket.userId, { lean: true });
        if (!room) {
          return socket.emit("socket_error", { message: error.message });
        }

        const roomKey = roomId.toString();

        // if this socket was already attached to a different room, clean up that presence first
        if (socket.roomId && socket.roomId !== roomKey) {
          handleDisconnect(socket);
        }

        socket.join(roomKey);

        // ----- PRESENCE LOGIC -----
        addPresence(roomKey, socket.userId);
        socket.roomId = roomKey;

        emitOnlineUsers(roomKey);

      } catch (error) {
        console.error("Join room error:", error.message);
        socket.emit("socket_error", { message: "Could not join room" });
      }
    });

    // 🔥 NOTE EDITING START
    socket.on("note_editing_start", (payload) => {
      // guard against malformed payloads so missing fields never crash the socket server
      if (!payload?.roomId || !payload?.noteId) return;

      const roomKey = payload.roomId.toString();

      // only let sockets broadcast edit status into the room they actually joined and passed auth for
      if (socket.roomId !== roomKey || !socket.rooms.has(roomKey)) return;

      socket.editingNotes.add(String(payload.noteId));

      socket.to(roomKey).emit("note_editing_update", {
        noteId: payload.noteId,
        userId: socket.userId,
        isEditing: true
      });
    });

    // 🔥 NOTE EDITING STOP
    socket.on("note_editing_stop", (payload) => {
      if (!payload?.roomId || !payload?.noteId) return;

      const roomKey = payload.roomId.toString();

      // same room check on stop so users cannot spoof editing state for other rooms
      if (socket.roomId !== roomKey || !socket.rooms.has(roomKey)) return;

      socket.editingNotes.delete(String(payload.noteId));

      socket.to(roomKey).emit("note_editing_update", {
        noteId: payload.noteId,
        userId: socket.userId,
        isEditing: false
      });
    });

    // LEAVE ROOM
    socket.on("leave_room", () => {
      handleDisconnect(socket);
    });

    socket.on("disconnect", () => {
      handleDisconnect(socket);
    });
  });

  function handleDisconnect(socket) {
    const roomKey = socket.roomId;
    if (!roomKey) return;

    // clear any note editing locks left open by this socket so teammates do not see stuck "Editing..." badges
    if (socket.editingNotes?.size) {
      for (const noteId of socket.editingNotes) {
        socket.to(roomKey).emit("note_editing_update", {
          noteId,
          userId: socket.userId,
          isEditing: false
        });
      }
      socket.editingNotes.clear();
    }

    // leave the Socket.io channel and clear socket.roomId so a later disconnect does not double-decrement presence
    socket.leave(roomKey);
    socket.roomId = null;

    removePresence(roomKey, socket.userId);
    emitOnlineUsers(roomKey);
  }

  function emitOnlineUsers(roomKey) {
    const users = getOnlineUsers(roomKey);
    ioInstance.to(roomKey).emit("online_users_update", users);
    console.log("Online users for room:", roomKey, users);
  }

  return ioInstance;
};

export const getIO = () => {
  if (!ioInstance) {
    throw new Error("Socket.io not initialized");
  }
  return ioInstance;
};
