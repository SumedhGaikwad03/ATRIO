import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import type { Types } from "mongoose";
import { getJwtSecret } from "../config/env.js";
import { toNoteDTO, toTaskDTO } from "../mappers/dto.js";
import Note from "../models/note.js";
import Room, { type PopulatedRoomMember } from "../models/room.js";
import Task from "../models/task.js";
import User from "../models/user.js";
import type {
  DemoSessionResponse,
  NoteDTO,
  TaskDTO,
} from "../types/contracts/index.js";

export const DEMO_SESSION_TTL_MS = 2 * 60 * 60 * 1000;
export const MAX_ACTIVE_DEMO_ROOMS = 250;

interface StarterNoteSpec {
  title: string;
  content: string;
  usePeerAuthor?: boolean;
}

interface StarterTaskSpec {
  text: string;
  completed: boolean;
  usePeerAuthor?: boolean;
}

const STARTER_NOTES: readonly StarterNoteSpec[] = [
  {
    title: "Welcome to Atrio Sandbox",
    content:
      "You are inside an isolated 2-hour live workspace backed by Express 5, MongoDB, and Socket.io 4. Double-click any note to edit or add a new note below.",
  },
  {
    title: "Dual-Channel Architecture",
    content:
      "Mutations persist via REST endpoints with Zod validation, then broadcast over Socket.io rooms with optimistic UI updates and item-level rollback.",
    usePeerAuthor: true,
  },
  {
    title: "Maya's Live Collaboration Note",
    content:
      "Watch this note update in real time when Maya edits from the simulated teammate pulse or from a 2nd browser tab.",
    usePeerAuthor: true,
  },
  {
    title: "Try Multi-User Sync",
    content:
      "Use 'Simulate Teammate' for an automatic live demo pulse, or click 'Open 2nd Live Tab' in the banner to test two independent tabs side by side.",
  },
];

const STARTER_TASKS: readonly StarterTaskSpec[] = [
  {
    text: "Explore real-time sticky note editing locks",
    completed: true,
  },
  {
    text: "Verify REST persistence + Socket.io broadcast sync",
    completed: true,
    usePeerAuthor: true,
  },
  {
    text: "Double-click a note or open 2nd live tab",
    completed: false,
  },
  {
    text: "Create a new note or toggle a task to test live state",
    completed: false,
    usePeerAuthor: true,
  },
];

async function seedRoomContent(
  roomId: Types.ObjectId | string,
  primaryUserId: Types.ObjectId | string,
  peerUserId: Types.ObjectId | string,
  demoExpiresAt: Date
): Promise<{ notes: NoteDTO[]; tasks: TaskDTO[] }> {
  const now = Date.now();

  const noteDocs = STARTER_NOTES.map((item, idx) => ({
    title: item.title,
    content: item.content,
    user: item.usePeerAuthor ? peerUserId : primaryUserId,
    room: roomId,
    isDemo: true,
    demoExpiresAt,
    createdAt: new Date(now - (STARTER_NOTES.length - idx) * 60_000),
  }));

  const insertedNotes = await Note.insertMany(noteDocs);
  const populatedNotes = await Promise.all(
    insertedNotes.map((doc) =>
      doc.populate<{ user: PopulatedRoomMember }>("user", "username")
    )
  );

  const taskDocs = STARTER_TASKS.map((item) => ({
    room: roomId,
    text: item.text,
    completed: item.completed,
    createdBy: item.usePeerAuthor ? peerUserId : primaryUserId,
    completedAt: item.completed ? new Date(now - 120_000) : null,
    isDemo: true,
    demoExpiresAt,
  }));

  const insertedTasks = await Task.insertMany(taskDocs);
  const populatedTasks = await Promise.all(
    insertedTasks.map((doc) =>
      doc.populate<{
        createdBy: PopulatedRoomMember;
        assignee?: PopulatedRoomMember | null;
      }>([
        { path: "createdBy", select: "username" },
        { path: "assignee", select: "username" },
      ])
    )
  );

  return {
    notes: populatedNotes.map(toNoteDTO),
    tasks: populatedTasks.map(toTaskDTO),
  };
}

export async function createDemoSandboxSession(): Promise<DemoSessionResponse> {
  const suffix = crypto.randomBytes(4).toString("hex");
  const expiresAt = new Date(Date.now() + DEMO_SESSION_TTL_MS);
  const secretPassword = crypto.randomBytes(24).toString("hex");

  const primaryUser = new User({
    username: `demo_${suffix}`,
    email: `demo_${suffix}@sandbox.atrio`,
    password: secretPassword,
    isDemo: true,
    demoExpiresAt: expiresAt,
  });

  const peerUser = new User({
    username: `maya_${suffix}`,
    email: `maya_${suffix}@sandbox.atrio`,
    password: crypto.randomBytes(24).toString("hex"),
    isDemo: true,
    demoExpiresAt: expiresAt,
  });

  await Promise.all([primaryUser.save(), peerUser.save()]);

  const room = new Room({
    name: "Atrio Live Showcase",
    createdBy: primaryUser._id,
    members: [primaryUser._id, peerUser._id],
    isDemo: true,
    demoExpiresAt: expiresAt,
  });
  await room.save();

  await seedRoomContent(room._id, primaryUser._id, peerUser._id, expiresAt);

  const jwtSecret = getJwtSecret();
  const primaryId = String(primaryUser._id);
  const peerId = String(peerUser._id);

  const token = jwt.sign({ userId: primaryId }, jwtSecret, { expiresIn: "2h" });
  const peerToken = jwt.sign({ userId: peerId }, jwtSecret, { expiresIn: "2h" });

  return {
    token,
    username: primaryUser.username,
    userId: primaryId,
    isDemo: true,
    demoRoomId: String(room._id),
    demoExpiresAt: expiresAt.toISOString(),
    peerSession: {
      token: peerToken,
      username: peerUser.username,
      userId: peerId,
    },
  };
}

export async function resetDemoRoomContent(
  roomId: Types.ObjectId | string,
  primaryUserId: Types.ObjectId | string,
  peerUserId: Types.ObjectId | string,
  demoExpiresAt?: Date | null
): Promise<{
  deletedNoteIds: string[];
  deletedTaskIds: string[];
  notes: NoteDTO[];
  tasks: TaskDTO[];
}> {
  const [existingNotes, existingTasks] = await Promise.all([
    Note.find({ room: roomId }).select("_id").lean(),
    Task.find({ room: roomId }).select("_id").lean(),
  ]);

  await Promise.all([
    Note.deleteMany({ room: roomId }),
    Task.deleteMany({ room: roomId }),
  ]);

  const effectiveExpiresAt =
    demoExpiresAt ?? new Date(Date.now() + DEMO_SESSION_TTL_MS);
  const seeded = await seedRoomContent(
    roomId,
    primaryUserId,
    peerUserId,
    effectiveExpiresAt
  );

  return {
    deletedNoteIds: existingNotes.map((n) => String(n._id)),
    deletedTaskIds: existingTasks.map((t) => String(t._id)),
    notes: seeded.notes,
    tasks: seeded.tasks,
  };
}
