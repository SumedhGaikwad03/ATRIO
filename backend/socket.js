import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import Room from "./models/room.js";
import User from "./models/User_Model.js";
import { ALLOWED_ORIGINS } from "./config/cors.js";

let ioInstance = null;

// roomId -> Map(userId -> socketCount)
// this keeps track of online users in each room across multiple open tabs for a single-node server.
// if scaling horizontally across multiple backend nodes later, swap this Map for @socket.io/redis-adapter + Redis.
const roomOnlineUsers = new Map();

function addPresence(roomKey, userId) {
  if (!roomOnlineUsers.has(roomKey)) {
    roomOnlineUsers.set(roomKey, new Map());
  }
  const userMap = roomOnlineUsers.get(roomKey);
  const currentCount = userMap.get(userId) || 0;
  userMap.set(userId, currentCount + 1);
}

function removePresence(roomKey, userId) {
  const userMap = roomOnlineUsers.get(roomKey);
  if (!userMap) return;

  const currentCount = userMap.get(userId) || 0;
  if (currentCount <= 1) {
    userMap.delete(userId);
  } else {
    userMap.set(userId, currentCount - 1);
  }

  if (userMap.size === 0) {
    roomOnlineUsers.delete(roomKey);
  }
}

function getOnlineUsers(roomKey) {
  const userMap = roomOnlineUsers.get(roomKey);
  return userMap ? Array.from(userMap.keys()).map((id) => id.toString()) : [];
}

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
        if (!mongoose.Types.ObjectId.isValid(roomId)) {
          return socket.emit("socket_error", { message: "Invalid room ID" });
        }

        const room = await Room.findOne({
          _id: roomId,
          members: socket.userId
        }).lean();

        if (!room) {
          return socket.emit("socket_error", { message: "Access denied" });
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
