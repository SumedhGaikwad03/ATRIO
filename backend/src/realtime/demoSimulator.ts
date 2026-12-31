import { toNoteDTO, toTaskDTO } from "../mappers/dto.js";
import Note from "../models/note.js";
import Room, { type PopulatedRoomMember } from "../models/room.js";
import Task from "../models/task.js";
import type { TypedSocketServer } from "../socket.js";
import {
  addPresence,
  getOnlineUsers,
  removePresence,
} from "./presenceStore.js";

interface SimulationEntry {
  peerId: string;
  timers: NodeJS.Timeout[];
}

const activeSimulations = new Map<string, SimulationEntry>();
const completedIntroRooms = new Set<string>();

function cleanupSimulationEntry(roomKey: string): void {
  const entry = activeSimulations.get(roomKey);
  if (!entry) return;

  for (const timer of entry.timers) {
    clearTimeout(timer);
  }
  activeSimulations.delete(roomKey);
}

export function cancelDemoSimulation(roomKey: string): void {
  const entry = activeSimulations.get(roomKey);
  if (entry) {
    for (const timer of entry.timers) {
      clearTimeout(timer);
    }
    removePresence(roomKey, entry.peerId);
    activeSimulations.delete(roomKey);
  }
  completedIntroRooms.delete(roomKey);
}

export function clearDemoSimulationsForTests(): void {
  for (const roomKey of activeSimulations.keys()) {
    cleanupSimulationEntry(roomKey);
  }
  completedIntroRooms.clear();
}

export async function triggerDemoSimulation(
  io: TypedSocketServer,
  roomKey: string,
  triggeringUserId: string,
  options: { onlyFirstIntro?: boolean } = {}
): Promise<boolean> {
  if (options.onlyFirstIntro && completedIntroRooms.has(roomKey)) {
    return false;
  }
  if (activeSimulations.has(roomKey)) {
    return false;
  }

  const room = await Room.findById(roomKey)
    .select("isDemo members")
    .lean<{ isDemo?: boolean; members?: unknown[] }>();
  if (!room?.isDemo || !Array.isArray(room.members)) {
    return false;
  }

  const peerMember = room.members
    .map((m) => String(m))
    .find((memberId) => memberId !== String(triggeringUserId));
  if (!peerMember) {
    return false;
  }

  if (options.onlyFirstIntro) {
    completedIntroRooms.add(roomKey);
  }

  const timers: NodeJS.Timeout[] = [];
  activeSimulations.set(roomKey, { peerId: peerMember, timers });

  const schedule = (delayMs: number, fn: () => void | Promise<void>) => {
    const timer = setTimeout(() => {
      void Promise.resolve(fn()).catch((err) => {
        console.error("Demo simulation step error:", err);
      });
    }, delayMs);
    timers.push(timer);
  };

  let lockedNoteId: string | null = null;

  // Step 1: Collaborator joins live room presence.
  schedule(150, () => {
    if (!activeSimulations.has(roomKey)) return;
    addPresence(roomKey, peerMember);
    io.to(roomKey).emit("online_users_update", getOnlineUsers(roomKey));
    io.to(roomKey).emit("demo_activity", {
      roomId: roomKey,
      message: "Maya (live teammate) joined the room",
    });
  });

  // Step 2: Collaborator acquires a live note editing lock.
  schedule(900, async () => {
    if (!activeSimulations.has(roomKey)) return;
    const targetNote =
      (await Note.findOne({
        room: roomKey,
        title: "Maya's Live Collaboration Note",
      })
        .select("_id")
        .lean()) ??
      (await Note.findOne({ room: roomKey }).select("_id").lean());

    if (!targetNote) return;
    lockedNoteId = String(targetNote._id);

    io.to(roomKey).emit("note_editing_update", {
      noteId: lockedNoteId,
      userId: peerMember,
      isEditing: true,
    });
    io.to(roomKey).emit("demo_activity", {
      roomId: roomKey,
      message: "Maya is editing a shared note live…",
    });
  });

  // Step 3: Persist real update in MongoDB, broadcast note_updated / task_updated, and release lock.
  schedule(3500, async () => {
    if (!activeSimulations.has(roomKey)) return;

    if (lockedNoteId) {
      const timeLabel = new Date().toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      const updatedNote = await Note.findOneAndUpdate(
        { _id: lockedNoteId, room: roomKey },
        {
          content: `Live Socket.io + MongoDB sync confirmed at ${timeLabel}. Open a 2nd browser tab anytime to co-edit with Maya directly.`,
        },
        { new: true }
      ).populate<{ user: PopulatedRoomMember }>("user", "username");

      if (updatedNote) {
        io.to(roomKey).emit("note_updated", toNoteDTO(updatedNote));
      }

      io.to(roomKey).emit("note_editing_update", {
        noteId: lockedNoteId,
        userId: peerMember,
        isEditing: false,
      });
    }

    const openTask = await Task.findOne({ room: roomKey, completed: false })
      .sort({ createdAt: 1 });
    if (openTask) {
      openTask.completed = true;
      openTask.completedAt = new Date();
      await openTask.save();
      const populatedTask = await openTask.populate<{
        createdBy: PopulatedRoomMember;
      }>("createdBy", "username");
      io.to(roomKey).emit("task_updated", toTaskDTO(populatedTask));
    }

    io.to(roomKey).emit("demo_activity", {
      roomId: roomKey,
      message: "Maya saved note & task updates in real time",
    });
  });

  // Step 4: Release simulated presence socket cleanly without dropping real 2nd-tab peer sockets.
  schedule(6000, () => {
    if (!activeSimulations.has(roomKey)) return;
    removePresence(roomKey, peerMember);
    cleanupSimulationEntry(roomKey);
    io.to(roomKey).emit("online_users_update", getOnlineUsers(roomKey));
  });

  return true;
}
