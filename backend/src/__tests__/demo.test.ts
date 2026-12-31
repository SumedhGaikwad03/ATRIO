import http from "node:http";
import type { AddressInfo } from "node:net";
import jwt from "jsonwebtoken";
import Note from "../models/note.js";
import Room from "../models/room.js";
import Task from "../models/task.js";
import User from "../models/user.js";
import {
  cancelDemoSimulation,
  clearDemoSimulationsForTests,
  triggerDemoSimulation,
} from "../realtime/demoSimulator.js";
import {
  clearPresenceStore,
  getOnlineUsers,
} from "../realtime/presenceStore.js";
import { createApp } from "../server.js";
import { MAX_ACTIVE_DEMO_ROOMS } from "../services/demoSeed.js";
import { initSocket, resetIOForTests } from "../socket.js";
import { socketDemoSimulateSchema } from "../types/contracts/index.js";

describe("backend one-click live demo sandbox & 5-step simulator", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = "demo-test-secret";
    process.env.USER_LIMIT_ENABLED = "false";
    clearPresenceStore();
    clearDemoSimulationsForTests();
    resetIOForTests();
    jest.restoreAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
    clearDemoSimulationsForTests();
  });

  test("User, Room, Note, and Task schemas configure MongoDB TTL indexes on demoExpiresAt", () => {
    const hasTtlIndex = (indexes: Array<[Record<string, unknown>, Record<string, unknown>]>) =>
      indexes.some(
        ([fields, opts]) => fields.demoExpiresAt === 1 && opts.expireAfterSeconds === 0
      );

    expect(hasTtlIndex(User.schema.indexes() as never)).toBe(true);
    expect(hasTtlIndex(Room.schema.indexes() as never)).toBe(true);
    expect(hasTtlIndex(Note.schema.indexes() as never)).toBe(true);
    expect(hasTtlIndex(Task.schema.indexes() as never)).toBe(true);
    expect(socketDemoSimulateSchema.safeParse({ roomId: "r1", action: "pause" }).success).toBe(true);
    expect(socketDemoSimulateSchema.safeParse({ roomId: "" }).success).toBe(false);
  });

  test("POST /api/auth/demo enforces capacity cap and POST /demo-reset rejects non-demo rooms", async () => {
    const app = createApp();
    const server = http.createServer(app);
    initSocket(server);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    const userId = "65f1a2b3c4d5e6f7a8b9c0d1";
    const roomId = "65f1a2b3c4d5e6f7a8b9c0d2";
    const token = jwt.sign({ userId }, "demo-test-secret", { expiresIn: "1h" });

    try {
      jest.spyOn(Room, "countDocuments").mockResolvedValueOnce(MAX_ACTIVE_DEMO_ROOMS);
      const capRes = await fetch(`${baseUrl}/api/auth/demo`, { method: "POST" });
      expect(capRes.status).toBe(429);

      jest.spyOn(User, "findById").mockResolvedValue({
        _id: userId,
        username: "alice",
      } as never);
      jest.spyOn(Room, "findById").mockResolvedValue({
        _id: roomId,
        createdBy: userId,
        members: [userId],
        isDemo: false,
      } as never);

      const resetForbidden = await fetch(
        `${baseUrl}/api/rooms/${roomId}/demo-reset`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      expect(resetForbidden.status).toBe(403);
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  test("triggerDemoSimulation walks all 5 steps including live Tasks drawer sync, Pause/Resume, and cleanup", async () => {
    jest.useFakeTimers();

    const emitted: Array<{ event: string; payload: unknown }> = [];
    const fakeIo = {
      to: jest.fn(() => ({
        emit: jest.fn((event: string, payload: unknown) => {
          emitted.push({ event, payload });
        }),
      })),
    } as never;

    jest.spyOn(Room, "findById").mockReturnValueOnce({
      select: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({ _id: "r1", isDemo: false, members: ["u1", "u2"] }),
      }),
    } as never);
    expect(await triggerDemoSimulation(fakeIo, "r1", "u1")).toBe(false);

    jest.spyOn(Room, "findById").mockReturnValueOnce({
      select: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({ _id: "r-demo", isDemo: true, members: ["u1", "maya-1"] }),
      }),
    } as never);
    jest.spyOn(Note, "findOne").mockReturnValue({
      select: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({ _id: "n-demo" }),
      }),
    } as never);
    jest.spyOn(Note, "findOneAndUpdate").mockReturnValue({
      populate: jest.fn().mockResolvedValue({
        _id: "n-demo",
        title: "Maya's Live Collaboration Note",
        content: "Updated live",
        user: { _id: "maya-1", username: "maya_abcd" },
        room: "r-demo",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      }),
    } as never);

    const mockOpenTask = {
      _id: "t-demo",
      room: "r-demo",
      text: "Verify REST persistence + Socket.io broadcast sync",
      completed: false,
      createdBy: "maya-1",
      completedAt: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      save: jest.fn().mockResolvedValue(undefined),
      populate: jest.fn().mockResolvedValue({
        _id: "t-demo",
        room: "r-demo",
        text: "Verify REST persistence + Socket.io broadcast sync",
        completed: true,
        createdBy: { _id: "maya-1", username: "maya_abcd" },
        completedAt: new Date("2026-01-01T00:01:00.000Z"),
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:01:00.000Z"),
      }),
    };
    jest.spyOn(Task, "findOne").mockReturnValue({
      sort: jest.fn().mockResolvedValue(mockOpenTask),
    } as never);

    expect(await triggerDemoSimulation(fakeIo, "r-demo", "u1")).toBe(true);

    // Step 1: Teammate Joins
    await jest.advanceTimersByTimeAsync(200);
    expect(getOnlineUsers("r-demo")).toEqual(["maya-1"]);
    expect(
      emitted.some(
        (e) =>
          e.event === "demo_activity" &&
          (e.payload as { step?: number; phase?: string }).step === 1 &&
          (e.payload as { phase?: string }).phase === "joining"
      )
    ).toBe(true);

    // Step 2: Edit Lock
    await jest.advanceTimersByTimeAsync(4250);
    expect(
      emitted.some(
        (e) =>
          e.event === "note_editing_update" &&
          (e.payload as { isEditing?: boolean }).isEditing === true
      )
    ).toBe(true);

    // Pause stops Step 3 from running until Resume
    expect(
      await triggerDemoSimulation(fakeIo, "r-demo", "u1", { action: "pause" })
    ).toBe(true);
    await jest.advanceTimersByTimeAsync(6000);
    expect(emitted.some((e) => e.event === "note_updated")).toBe(false);

    // Resume -> Step 3 (Note Sync)
    expect(
      await triggerDemoSimulation(fakeIo, "r-demo", "u1", { action: "resume" })
    ).toBe(true);
    await jest.advanceTimersByTimeAsync(750);
    expect(emitted.some((e) => e.event === "note_updated")).toBe(true);

    // Step 4 -> Opens Tasks Drawer & updates task cleanly
    await jest.advanceTimersByTimeAsync(4250);
    expect(
      emitted.some(
        (e) =>
          e.event === "demo_activity" &&
          (e.payload as { step?: number; openTasksDrawer?: boolean }).step === 4 &&
          (e.payload as { openTasksDrawer?: boolean }).openTasksDrawer === true
      )
    ).toBe(true);

    await jest.advanceTimersByTimeAsync(1150);
    expect(emitted.some((e) => e.event === "task_updated")).toBe(true);

    // Step 5 -> Ready
    await jest.advanceTimersByTimeAsync(4150);
    expect(getOnlineUsers("r-demo")).toEqual([]);
    expect(
      emitted.some(
        (e) =>
          e.event === "demo_activity" &&
          (e.payload as { step?: number; phase?: string }).step === 5 &&
          (e.payload as { phase?: string }).phase === "ready"
      )
    ).toBe(true);

    cancelDemoSimulation("r-demo");
    expect(getOnlineUsers("r-demo")).toEqual([]);
  });
});
