import mongoose, { type PopulateOptions, type Types } from "mongoose";
import Room, { type IPopulatedRoom, type RoomDocument } from "../models/room.js";

export interface RoomGuardError {
  status: number;
  message: string;
}

export type RoomMembershipResult<TRoom> =
  | { room: TRoom; error: null }
  | { room: null; error: RoomGuardError };

export interface AssertRoomMemberOptions {
  populate?: PopulateOptions | string;
  lean?: boolean;
}

interface MemberReferenceLike {
  _id?: Types.ObjectId | string;
  toString(): string;
}

// Overload preserving strongly typed populated members for room detail responses.
export async function assertRoomMember(
  roomId: string | Types.ObjectId | undefined,
  userId: string | Types.ObjectId | undefined,
  options: { populate: PopulateOptions | string; lean?: false }
): Promise<RoomMembershipResult<IPopulatedRoom>>;
export async function assertRoomMember(
  roomId: string | Types.ObjectId | undefined,
  userId: string | Types.ObjectId | undefined,
  options?: { populate?: undefined; lean?: boolean }
): Promise<RoomMembershipResult<RoomDocument>>;
export async function assertRoomMember(
  roomId: string | Types.ObjectId | undefined,
  userId: string | Types.ObjectId | undefined,
  { populate, lean = false }: AssertRoomMemberOptions = {}
): Promise<RoomMembershipResult<RoomDocument | IPopulatedRoom>> {
  if (!roomId || !mongoose.Types.ObjectId.isValid(String(roomId))) {
    return {
      room: null,
      error: { status: 400, message: "Invalid room ID" },
    };
  }

  let query = Room.findById(roomId);
  if (populate) {
    query = query.populate(typeof populate === "string" ? { path: populate } : populate);
  }
  if (lean) {
    query = query.lean() as typeof query;
  }

  const room = (await query) as (RoomDocument | IPopulatedRoom) | null;
  if (!room) {
    return {
      room: null,
      error: { status: 404, message: "Room not found" },
    };
  }

  const userIdStr = String(userId ?? "");
  const members = (room.members ?? []) as unknown as MemberReferenceLike[];
  const isMember = members.some((member) => {
    const memberId = member && typeof member === "object" && "_id" in member && member._id
      ? member._id
      : member;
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
