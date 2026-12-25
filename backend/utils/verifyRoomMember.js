import mongoose from "mongoose";
import Room from "../models/room.js";

// shared membership guard for REST routes and Socket.io so ObjectId checks,
// 404/403 status mapping, and member verification stay in one place
export async function assertRoomMember(roomId, userId, { populate, lean = false } = {}) {
  if (!roomId || !mongoose.Types.ObjectId.isValid(roomId)) {
    return {
      room: null,
      error: { status: 400, message: "Invalid room ID" },
    };
  }

  let query = Room.findById(roomId);
  if (populate) {
    query = query.populate(populate);
  }
  if (lean) {
    query = query.lean();
  }

  const room = await query;
  if (!room) {
    return {
      room: null,
      error: { status: 404, message: "Room not found" },
    };
  }

  // handle both unpopulated ObjectIds and populated { _id, username } member entries
  const userIdStr = String(userId);
  const isMember = (room.members || []).some((member) => {
    const memberId = member?._id ? member._id : member;
    return String(memberId) === userIdStr;
  });

  if (!isMember) {
    return {
      room: null,
      error: { status: 403, message: "Access denied to this room" },
    };
  }

  return { room, error: null };
}

export default assertRoomMember;
