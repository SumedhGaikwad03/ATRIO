import type { Types } from "mongoose";
import type {
  NoteDTO,
  PopulatedRoomDTO,
  RoomDTO,
  TaskDTO,
  UserSummaryDTO,
} from "../types/contracts/index.js";

interface RawUserSummaryLike {
  _id: Types.ObjectId | string;
  username: string;
}

interface RawRoomLike {
  _id: Types.ObjectId | string;
  name: string;
  createdBy: Types.ObjectId | string;
  members: Array<Types.ObjectId | string>;
  inviteCode?: string | null;
  isDemo?: boolean;
  demoExpiresAt?: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

interface RawPopulatedRoomLike {
  _id: Types.ObjectId | string;
  name: string;
  createdBy: Types.ObjectId | string;
  members: RawUserSummaryLike[];
  inviteCode?: string | null;
  isDemo?: boolean;
  demoExpiresAt?: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

interface RawNoteLike {
  _id: Types.ObjectId | string;
  title: string;
  content: string;
  user: RawUserSummaryLike;
  room: Types.ObjectId | string;
  createdAt: Date | string;
}

interface RawTaskLike {
  _id: Types.ObjectId | string;
  room: Types.ObjectId | string;
  text: string;
  completed: boolean;
  createdBy: RawUserSummaryLike;
  assignee?: RawUserSummaryLike | null;
  completedAt: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

const toISOString = (value: Date | string): string =>
  value instanceof Date ? value.toISOString() : String(value);

export function toUserSummaryDTO(user: RawUserSummaryLike): UserSummaryDTO {
  return {
    _id: String(user._id),
    username: user.username,
  };
}

export function toRoomDTO(room: RawRoomLike): RoomDTO {
  return {
    _id: String(room._id),
    name: room.name,
    createdBy: String(room.createdBy),
    members: room.members.map((memberId) => String(memberId)),
    ...(room.inviteCode ? { inviteCode: room.inviteCode } : {}),
    ...(room.isDemo
      ? {
          isDemo: true,
          demoExpiresAt: room.demoExpiresAt
            ? toISOString(room.demoExpiresAt)
            : null,
        }
      : {}),
    createdAt: toISOString(room.createdAt),
    updatedAt: toISOString(room.updatedAt),
  };
}

export function toPopulatedRoomDTO(room: RawPopulatedRoomLike): PopulatedRoomDTO {
  return {
    _id: String(room._id),
    name: room.name,
    createdBy: String(room.createdBy),
    members: room.members.map(toUserSummaryDTO),
    ...(room.inviteCode ? { inviteCode: room.inviteCode } : {}),
    ...(room.isDemo
      ? {
          isDemo: true,
          demoExpiresAt: room.demoExpiresAt
            ? toISOString(room.demoExpiresAt)
            : null,
        }
      : {}),
    createdAt: toISOString(room.createdAt),
    updatedAt: toISOString(room.updatedAt),
  };
}

export function toNoteDTO(note: RawNoteLike): NoteDTO {
  return {
    _id: String(note._id),
    title: note.title,
    content: note.content,
    user: toUserSummaryDTO(note.user),
    room: String(note.room),
    createdAt: toISOString(note.createdAt),
  };
}

export function toTaskDTO(task: RawTaskLike): TaskDTO {
  return {
    _id: String(task._id),
    room: String(task.room),
    text: task.text,
    completed: task.completed,
    createdBy: toUserSummaryDTO(task.createdBy),
    ...(task.assignee ? { assignee: toUserSummaryDTO(task.assignee) } : {}),
    completedAt: task.completedAt ? toISOString(task.completedAt) : null,
    createdAt: toISOString(task.createdAt),
    updatedAt: toISOString(task.updatedAt),
  };
}
