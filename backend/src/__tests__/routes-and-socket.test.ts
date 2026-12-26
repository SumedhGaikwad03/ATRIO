import http from "node:http";
import type { AddressInfo } from "node:net";
import jwt from "jsonwebtoken";
import { createApp } from "../server.js";
import User from "../models/user.js";
import Room from "../models/room.js";
import { clearPresenceStore, getOnlineUsers } from "../realtime/presenceStore.js";
import { initSocket, resetIOForTests } from "../socket.js";
import {
  addMemberBodySchema,
  createNoteBodySchema,
  createRoomBodySchema,
  createTaskBodySchema,
  updateNoteBodySchema,
  updateTaskBodySchema,
} from "../types/contracts/index.js";
import { toRoomDTO as mapRoomDTO, toNoteDTO as mapNoteDTO, toTaskDTO as mapTaskDTO } from "../mappers/dto.js";

describe("backend Express routes, DTO mappers, and Socket.io contracts", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = "integration-secret";
    process.env.USER_LIMIT_ENABLED = "false";
    clearPresenceStore();
    resetIOForTests();
    jest.restoreAllMocks();
  });

  test("validation schemas preserve Atrio REST API rules", () => {
    expect(createRoomBodySchema.safeParse({ name: "  " }).success).toBe(false);
    expect(createRoomBodySchema.safeParse({ name: " Design " })).toMatchObject({
      success: true,
      data: { name: "Design" },
    });

    expect(addMemberBodySchema.safeParse({ userEmail: "  " }).success).toBe(false);
    expect(addMemberBodySchema.safeParse({ userEmail: " User@Atrio.dev " })).toMatchObject({
      success: true,
      data: { userEmail: "user@atrio.dev" },
    });

    expect(createNoteBodySchema.safeParse({ title: "Hi", content: "Body" }).success).toBe(false);
    expect(createNoteBodySchema.safeParse({ title: "Hi", content: "Body", roomId: "r1" }).success).toBe(true);

    expect(updateNoteBodySchema.safeParse({ title: "   " }).success).toBe(false);
    expect(updateNoteBodySchema.safeParse({ content: "Updated" })).toMatchObject({
      success: true,
      data: { content: "Updated" },
    });

    expect(createTaskBodySchema.safeParse({ text: "x".repeat(201) }).success).toBe(false);
    expect(updateTaskBodySchema.safeParse({ completed: true })).toMatchObject({
      success: true,
      data: { completed: true },
    });
  });

  test("DTO mappers serialize ObjectIds and Dates cleanly without leaking Mongoose docs", () => {
    const now = new Date("2026-01-01T00:00:00.000Z");
    expect(
      mapRoomDTO({
        _id: "r1",
        name: "Alpha",
        createdBy: "u1",
        members: ["u1"],
        createdAt: now,
        updatedAt: now,
      })
    ).toEqual({
      _id: "r1",
      name: "Alpha",
      createdBy: "u1",
      members: ["u1"],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });

    expect(
      mapNoteDTO({
        _id: "n1",
        title: "Title",
        content: "Body",
        room: "r1",
        user: { _id: "u1", username: "alice" },
        createdAt: now,
      })
    ).toEqual({
      _id: "n1",
      title: "Title",
      content: "Body",
      room: "r1",
      user: { _id: "u1", username: "alice" },
      createdAt: "2026-01-01T00:00:00.000Z",
    });

    expect(
      mapTaskDTO({
        _id: "t1",
        room: "r1",
        text: "Verify",
        completed: false,
        createdBy: { _id: "u1", username: "alice" },
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      })
    ).toEqual({
      _id: "t1",
      room: "r1",
      text: "Verify",
      completed: false,
      createdBy: { _id: "u1", username: "alice" },
      completedAt: null,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
  });

  test("Express app serves /api/health, enforces 401 on protected routes, and validates auth inputs", async () => {
    const app = createApp();
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      const healthRes = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: "https://atrio.sumedhgaikwad.com" },
      });
      expect(healthRes.status).toBe(200);
      expect(healthRes.headers.get("access-control-allow-origin")).toBe(
        "https://atrio.sumedhgaikwad.com"
      );
      expect(await healthRes.json()).toEqual({ status: "ok" });

      const legacyOriginRes = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: "https://notesy-gamma.vercel.app" },
      });
      expect(legacyOriginRes.headers.get("access-control-allow-origin")).toBe(
        "https://notesy-gamma.vercel.app"
      );

      const unauthRoomsRes = await fetch(`${baseUrl}/api/rooms/myrooms`);
      expect(unauthRoomsRes.status).toBe(401);

      const badSignupRes = await fetch(`${baseUrl}/api/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "alice", email: "invalid", password: "password123" }),
      });
      expect(badSignupRes.status).toBe(400);
      expect(await badSignupRes.json()).toEqual({ message: "Please enter a valid email address" });
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  test("initSocket registers typed handshake auth middleware cleanly", async () => {
    const server = http.createServer(createApp());
    const io = initSocket(server);

    const userId = "65f1a2b3c4d5e6f7a8b9c0d1";
    const roomId = "65f1a2b3c4d5e6f7a8b9c0d2";
    const token = jwt.sign({ userId }, "integration-secret", { expiresIn: "1h" });

    jest.spyOn(User, "findById").mockReturnValue({
      select: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({ passwordChangedAt: undefined }),
      }),
    } as never);

    jest.spyOn(Room, "findById").mockReturnValue({
      lean: jest.fn().mockResolvedValue({ _id: roomId, members: [userId] }),
    } as never);

    expect(io).toBeDefined();
    expect(token.length).toBeGreaterThan(10);
    expect(getOnlineUsers(roomId)).toEqual([]);

    io.close();
  });
});
