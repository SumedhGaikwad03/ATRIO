import { toNoteDTO, toTaskDTO } from "../mappers/dto.js";
import Note from "../models/note.js";
import Room, { type PopulatedRoomMember } from "../models/room.js";
import Task from "../models/task.js";
import type { TypedSocketServer } from "../socket.js";
import { recordRoomActivity } from "./activityStore.js";
import {
  addPresence,
  getOnlineUsers,
  removePresence,
} from "./presenceStore.js";

export type DemoActionMode = "start" | "pause" | "resume";

const STEP_DELAY_MS = 4200;
const TASKS_DRAWER_MUTATION_DELAY_MS = 1100;
const TOTAL_STEPS = 5;

interface SimulationState {
  peerId: string;
  currentStep: number; // 0..5
  paused: boolean;
  lockedNoteId: string | null;
  lastTaskId: string | null;
  demoExpiresAt: Date | null;
  hasAddedPresence: boolean;
  timer: NodeJS.Timeout | null;
  subTimer: NodeJS.Timeout | null;
}

const activeSimulations = new Map<string, SimulationState>();

function clearStateTimers(state: SimulationState): void {
  if (state.timer) {
    clearTimeout(state.timer);
    state.timer = null;
  }
  if (state.subTimer) {
    clearTimeout(state.subTimer);
    state.subTimer = null;
  }
}

export function cancelDemoSimulation(roomKey: string): void {
  const state = activeSimulations.get(roomKey);
  if (!state) return;

  clearStateTimers(state);
  if (state.hasAddedPresence) {
    removePresence(roomKey, state.peerId);
  }
  activeSimulations.delete(roomKey);
}

export function clearDemoSimulationsForTests(): void {
  for (const state of activeSimulations.values()) {
    clearStateTimers(state);
  }
  activeSimulations.clear();
}

function phaseForStep(step: number) {
  switch (step) {
    case 1:
      return "joining" as const;
    case 2:
      return "editing" as const;
    case 3:
      return "synced" as const;
    case 4:
      return "tasks" as const;
    case 5:
      return "ready" as const;
    default:
      return "idle" as const;
  }
}

function scheduleNextStep(
  io: TypedSocketServer,
  roomKey: string,
  delayMs: number,
  nextStep: number
): void {
  const state = activeSimulations.get(roomKey);
  if (!state || state.paused) return;

  if (state.timer) {
    clearTimeout(state.timer);
    state.timer = null;
  }

  state.timer = setTimeout(() => {
    void executeStep(io, roomKey, nextStep).catch((err) => {
      console.error("Demo simulation step error:", err);
    });
  }, delayMs);
}

async function applyLiveTaskChange(
  io: TypedSocketServer,
  roomKey: string,
  state: SimulationState
): Promise<void> {
  if (!activeSimulations.has(roomKey) || state.paused) return;

  const openTask = await Task.findOne({
    room: roomKey,
    completed: false,
  }).sort({ createdAt: 1 });

  if (openTask) {
    openTask.completed = true;
    openTask.completedAt = new Date();
    await openTask.save();
    const populatedTask = await openTask.populate<{
      createdBy: PopulatedRoomMember;
      assignee?: PopulatedRoomMember | null;
    }>([
      { path: "createdBy", select: "username" },
      { path: "assignee", select: "username" },
    ]);
    const taskDto = toTaskDTO(populatedTask);
    state.lastTaskId = taskDto._id;

    io.to(roomKey).emit("task_updated", taskDto);
    recordRoomActivity(io, roomKey, {
      kind: "success",
      category: "task",
      actorUsername: "Maya",
      message: `Maya completed task "${taskDto.text}"`,
    });
    io.to(roomKey).emit("demo_activity", {
      roomId: roomKey,
      step: 4,
      totalSteps: TOTAL_STEPS,
      phase: "tasks",
      openTasksDrawer: true,
      targetTaskId: taskDto._id,
      taskUpdated: true,
      headline: "Step 4 of 5 · Shared Task Completed Live",
      message:
        "Look at the Tasks drawer on the left — Maya just checked off a task in MongoDB and updated the shared progress bar!",
    });
    return;
  }

  // If every starter task is already checked off, create a fresh live task so Tasks always visibly updates.
  const newTask = await Task.create({
    room: roomKey,
    text: `Maya synced live check (${new Date().toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    })})`,
    completed: false,
    createdBy: state.peerId,
    isDemo: true,
    ...(state.demoExpiresAt ? { demoExpiresAt: state.demoExpiresAt } : {}),
  });
  const populatedNewTask = await newTask.populate<{
    createdBy: PopulatedRoomMember;
    assignee?: PopulatedRoomMember | null;
  }>([
    { path: "createdBy", select: "username" },
    { path: "assignee", select: "username" },
  ]);
  const newTaskDto = toTaskDTO(populatedNewTask);
  state.lastTaskId = newTaskDto._id;

  io.to(roomKey).emit("task_created", newTaskDto);
  recordRoomActivity(io, roomKey, {
    kind: "success",
    category: "task",
    actorUsername: "Maya",
    message: `Maya added task "${newTaskDto.text}"`,
  });
  io.to(roomKey).emit("demo_activity", {
    roomId: roomKey,
    step: 4,
    totalSteps: TOTAL_STEPS,
    phase: "tasks",
    openTasksDrawer: true,
    targetTaskId: newTaskDto._id,
    taskUpdated: true,
    headline: "Step 4 of 5 · New Task Synced Live",
    message:
      "Look at the Tasks drawer on the left — Maya added a brand-new task in MongoDB and pushed it live over Socket.io!",
  });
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
      totalSteps: TOTAL_STEPS,
      phase: "joining",
      headline: "Step 1 of 5 · Teammate Maya Joined Online",
      message:
        "Look at the top header bar — live online count jumped to 2 online and Maya's green presence dot lit up.",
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
      totalSteps: TOTAL_STEPS,
      phase: "editing",
      targetNoteId: state.lockedNoteId ?? undefined,
      headline: "Step 2 of 5 · Live Note Edit Lock",
      message:
        "Look at Maya's sticky note card below — the animated 'Editing' badge prevents conflicting edits in real time.",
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
          content: `Live Socket.io + MongoDB sync confirmed at ${timeLabel}. Next up: watch the Tasks checklist sync live!`,
        },
        { new: true }
      ).populate<{ user: PopulatedRoomMember }>("user", "username");

      if (updatedNote) {
        const noteDto = toNoteDTO(updatedNote);
        io.to(roomKey).emit("note_updated", noteDto);
        recordRoomActivity(io, roomKey, {
          kind: "info",
          category: "note",
          actorUsername: "Maya",
          message: `Maya updated note "${noteDto.title}"`,
        });
      }

      io.to(roomKey).emit("note_editing_update", {
        noteId: state.lockedNoteId,
        userId: state.peerId,
        isEditing: false,
      });
    }

    io.to(roomKey).emit("demo_activity", {
      roomId: roomKey,
      step: 3,
      totalSteps: TOTAL_STEPS,
      phase: "synced",
      targetNoteId: state.lockedNoteId ?? undefined,
      headline: "Step 3 of 5 · Sticky Note Saved & Synced Live",
      message:
        "Maya saved her edit to MongoDB and broadcast it via Socket.io — see the 'Synced live ✓' highlight on her card.",
    });
    scheduleNextStep(io, roomKey, STEP_DELAY_MS, 4);
    return;
  }

  if (step === 4) {
    io.to(roomKey).emit("demo_activity", {
      roomId: roomKey,
      step: 4,
      totalSteps: TOTAL_STEPS,
      phase: "tasks",
      openTasksDrawer: true,
      headline: "Step 4 of 5 · Opening Shared Tasks Checklist",
      message:
        "Opening the Tasks drawer on the left — watch Maya update a checklist item in real time…",
    });

    if (state.subTimer) {
      clearTimeout(state.subTimer);
    }
    state.subTimer = setTimeout(() => {
      state.subTimer = null;
      void applyLiveTaskChange(io, roomKey, state).catch((err) => {
        console.error("Demo live task update error:", err);
      });
    }, TASKS_DRAWER_MUTATION_DELAY_MS);

    scheduleNextStep(io, roomKey, STEP_DELAY_MS + 1000, 5);
    return;
  }

  if (step === 5) {
    if (state.hasAddedPresence) {
      removePresence(roomKey, state.peerId);
      state.hasAddedPresence = false;
    }
    clearStateTimers(state);
    activeSimulations.delete(roomKey);

    io.to(roomKey).emit("online_users_update", getOnlineUsers(roomKey));
    io.to(roomKey).emit("demo_activity", {
      roomId: roomKey,
      step: 5,
      totalSteps: TOTAL_STEPS,
      phase: "ready",
      openTasksDrawer: false,
      headline: "Step 5 of 5 · Walkthrough Complete — Now Try 2 Tabs!",
      message:
        "Click 'Open 2nd Live Tab' above to co-edit notes & tasks yourself between two real authenticated browser windows.",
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

    clearStateTimers(existing);
    existing.paused = true;
    io.to(roomKey).emit("demo_activity", {
      roomId: roomKey,
      step: existing.currentStep,
      totalSteps: TOTAL_STEPS,
      phase: "paused",
      targetNoteId: existing.lockedNoteId ?? undefined,
      targetTaskId: existing.lastTaskId ?? undefined,
      openTasksDrawer: existing.currentStep === 4,
      headline: `Walkthrough Paused (Step ${existing.currentStep} of ${TOTAL_STEPS})`,
      message: "Inspect the workspace at your own pace, then click Resume Demo when ready.",
    });
    return true;
  }

  if (action === "resume") {
    const existing = activeSimulations.get(roomKey);
    if (!existing || !existing.paused) return false;

    existing.paused = false;
    const nextStep = Math.min(TOTAL_STEPS, existing.currentStep + 1);
    io.to(roomKey).emit("demo_activity", {
      roomId: roomKey,
      step: existing.currentStep,
      totalSteps: TOTAL_STEPS,
      phase: phaseForStep(existing.currentStep),
      targetNoteId: existing.lockedNoteId ?? undefined,
      targetTaskId: existing.lastTaskId ?? undefined,
      openTasksDrawer: existing.currentStep === 4,
      headline: `Resuming Walkthrough (Step ${existing.currentStep} of ${TOTAL_STEPS})`,
      message: `Advancing to Step ${nextStep} of ${TOTAL_STEPS}…`,
    });
    scheduleNextStep(io, roomKey, 700, nextStep);
    return true;
  }

  if (activeSimulations.has(roomKey)) {
    return false;
  }

  const room = await Room.findById(roomKey)
    .select("isDemo members demoExpiresAt")
    .lean<{ isDemo?: boolean; members?: unknown[]; demoExpiresAt?: Date }>();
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
    lastTaskId: null,
    demoExpiresAt: room.demoExpiresAt ?? null,
    hasAddedPresence: false,
    timer: null,
    subTimer: null,
  };
  activeSimulations.set(roomKey, state);

  scheduleNextStep(io, roomKey, 150, 1);
  return true;
}
