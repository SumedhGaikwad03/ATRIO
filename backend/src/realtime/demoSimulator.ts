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

export type DemoActionMode = "start" | "pause" | "resume";

const STEP_DELAY_MS = 3800;

interface SimulationState {
  peerId: string;
  currentStep: number; // 0..4
  paused: boolean;
  lockedNoteId: string | null;
  hasAddedPresence: boolean;
  timer: NodeJS.Timeout | null;
}

const activeSimulations = new Map<string, SimulationState>();

function clearStateTimer(state: SimulationState): void {
  if (state.timer) {
    clearTimeout(state.timer);
    state.timer = null;
  }
}

export function cancelDemoSimulation(roomKey: string): void {
  const state = activeSimulations.get(roomKey);
  if (!state) return;

  clearStateTimer(state);
  if (state.hasAddedPresence) {
    removePresence(roomKey, state.peerId);
  }
  activeSimulations.delete(roomKey);
}

export function clearDemoSimulationsForTests(): void {
  for (const state of activeSimulations.values()) {
    clearStateTimer(state);
  }
  activeSimulations.clear();
}

function scheduleNextStep(
  io: TypedSocketServer,
  roomKey: string,
  delayMs: number,
  nextStep: number
): void {
  const state = activeSimulations.get(roomKey);
  if (!state || state.paused) return;

  clearStateTimer(state);
  state.timer = setTimeout(() => {
    void executeStep(io, roomKey, nextStep).catch((err) => {
      console.error("Demo simulation step error:", err);
    });
  }, delayMs);
}

async function executeStep(
  io: TypedSocketServer,
  roomKey: string,
  step: number
): Promise<void> {
  const state = activeSimulations.get(roomKey);
  if (!state || state.paused) return;

  state.currentStep = step;

  if (step === 1) {
    addPresence(roomKey, state.peerId);
    state.hasAddedPresence = true;
    io.to(roomKey).emit("online_users_update", getOnlineUsers(roomKey));
    io.to(roomKey).emit("demo_activity", {
      roomId: roomKey,
      step: 1,
      totalSteps: 4,
      phase: "joining",
      message: "Step 1 of 4: Teammate Maya joined the workspace via Socket.io",
    });
    scheduleNextStep(io, roomKey, STEP_DELAY_MS, 2);
    return;
  }

  if (step === 2) {
    const targetNote =
      (await Note.findOne({
        room: roomKey,
        title: "Maya's Live Collaboration Note",
      })
        .select("_id")
        .lean()) ??
      (await Note.findOne({ room: roomKey }).select("_id").lean());

    if (targetNote) {
      state.lockedNoteId = String(targetNote._id);
      io.to(roomKey).emit("note_editing_update", {
        noteId: state.lockedNoteId,
        userId: state.peerId,
        isEditing: true,
      });
    }

    io.to(roomKey).emit("demo_activity", {
      roomId: roomKey,
      step: 2,
      totalSteps: 4,
      phase: "editing",
      targetNoteId: state.lockedNoteId ?? undefined,
      message:
        "Step 2 of 4: Maya opened a live edit lock on her sticky note",
    });
    scheduleNextStep(io, roomKey, STEP_DELAY_MS, 3);
    return;
  }

  if (step === 3) {
    if (state.lockedNoteId) {
      const timeLabel = new Date().toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      const updatedNote = await Note.findOneAndUpdate(
        { _id: state.lockedNoteId, room: roomKey },
        {
          content: `Live Socket.io + MongoDB sync confirmed at ${timeLabel}. Open a 2nd browser tab anytime to co-edit with Maya directly.`,
        },
        { new: true }
      ).populate<{ user: PopulatedRoomMember }>("user", "username");

      if (updatedNote) {
        io.to(roomKey).emit("note_updated", toNoteDTO(updatedNote));
      }

      io.to(roomKey).emit("note_editing_update", {
        noteId: state.lockedNoteId,
        userId: state.peerId,
        isEditing: false,
      });
    }

    const openTask = await Task.findOne({
      room: roomKey,
      completed: false,
    }).sort({ createdAt: 1 });

    let taskUpdated = false;
    if (openTask) {
      openTask.completed = true;
      openTask.completedAt = new Date();
      await openTask.save();
      const populatedTask = await openTask.populate<{
        createdBy: PopulatedRoomMember;
      }>("createdBy", "username");
      io.to(roomKey).emit("task_updated", toTaskDTO(populatedTask));
      taskUpdated = true;
    }

    io.to(roomKey).emit("demo_activity", {
      roomId: roomKey,
      step: 3,
      totalSteps: 4,
      phase: "synced",
      targetNoteId: state.lockedNoteId ?? undefined,
      taskUpdated,
      message: taskUpdated
        ? "Step 3 of 4: Saved note & completed 1 task in MongoDB — synced live!"
        : "Step 3 of 4: Saved updated note in MongoDB — synced live!",
    });
    scheduleNextStep(io, roomKey, STEP_DELAY_MS, 4);
    return;
  }

  if (step === 4) {
    if (state.hasAddedPresence) {
      removePresence(roomKey, state.peerId);
      state.hasAddedPresence = false;
    }
    clearStateTimer(state);
    activeSimulations.delete(roomKey);

    io.to(roomKey).emit("online_users_update", getOnlineUsers(roomKey));
    io.to(roomKey).emit("demo_activity", {
      roomId: roomKey,
      step: 4,
      totalSteps: 4,
      phase: "ready",
      message:
        "Step 4 of 4: Walkthrough complete! Click Open 2nd Live Tab to co-edit yourself.",
    });
  }
}

export async function triggerDemoSimulation(
  io: TypedSocketServer,
  roomKey: string,
  triggeringUserId: string,
  options: { action?: DemoActionMode } = {}
): Promise<boolean> {
  const action = options.action ?? "start";

  if (action === "pause") {
    const existing = activeSimulations.get(roomKey);
    if (!existing || existing.paused) return false;

    clearStateTimer(existing);
    existing.paused = true;
    io.to(roomKey).emit("demo_activity", {
      roomId: roomKey,
      step: existing.currentStep,
      totalSteps: 4,
      phase: "paused",
      targetNoteId: existing.lockedNoteId ?? undefined,
      message: `Paused at Step ${existing.currentStep} of 4 — inspect the board or click Resume.`,
    });
    return true;
  }

  if (action === "resume") {
    const existing = activeSimulations.get(roomKey);
    if (!existing || !existing.paused) return false;

    existing.paused = false;
    const nextStep = Math.min(4, existing.currentStep + 1);
    io.to(roomKey).emit("demo_activity", {
      roomId: roomKey,
      step: existing.currentStep,
      totalSteps: 4,
      phase:
        existing.currentStep === 1
          ? "joining"
          : existing.currentStep === 2
            ? "editing"
            : existing.currentStep === 3
              ? "synced"
              : "ready",
      targetNoteId: existing.lockedNoteId ?? undefined,
      message: `Resuming from Step ${existing.currentStep} of 4…`,
    });
    scheduleNextStep(io, roomKey, 700, nextStep);
    return true;
  }

  // Starting fresh simulation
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

  const state: SimulationState = {
    peerId: peerMember,
    currentStep: 0,
    paused: false,
    lockedNoteId: null,
    hasAddedPresence: false,
    timer: null,
  };
  activeSimulations.set(roomKey, state);

  scheduleNextStep(io, roomKey, 150, 1);
  return true;
}
