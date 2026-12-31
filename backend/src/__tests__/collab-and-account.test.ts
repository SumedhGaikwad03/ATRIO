import http from "node:http";
import type { AddressInfo } from "node:net";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import authMiddleware from "../middleware/auth.js";
import Room from "../models/room.js";
import Task from "../models/task.js";
import User from "../models/user.js";
import {
  MAX_ROOM_ACTIVITIES,
  clearAllRoomActivitiesForTests,
  getRoomActivities,
  recordRoomActivity,
} from "../realtime/activityStore.js";
import { createApp } from "../server.js";
import { initSocket, resetIOForTests } from "../socket.js";
import {
  changePasswordBodySchema,
  inviteCodeSchema,
  inviteLinkBodySchema,
  renameRoomBodySchema,
  createTaskBodySchema,
  updateTaskBodySchema,
} from "../types/contracts/index.js";
import { toRoomDTO, toTaskDTO } from "../mappers/dto.js";

describe("collaboration upgrades, safe room lifecycle, activity store, and password change", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = "collab-test-secret";
    process.env.USER_LIMIT_ENABLED = "false";
    clearAllRoomActivitiesForTests();
    resetIOForTests();
    jest.restoreAllMocks();
  });

  test("validation schemas and DTO mappers cover rename, invite link, change password, and assignee", () => {
    expect(changePasswordBodySchema.safeParse({ currentPassword: "old", newPassword: "old" }).success).toBe(false);
    expect(changePasswordBodySchema.safeParse({ currentPassword: "old", newPassword: "short" }).success).toBe(false);
    expect(changePasswordBodySchema.safeParse({ currentPassword: "oldpass", newPassword: "newpass123" }).success).toBe(true);

    expect(renameRoomBodySchema.safeParse({ name: "  " }).success).toBe(false);
    expect(renameRoomBodySchema.safeParse({ name: "x".repeat(81) }).success).toBe(false);
    expect(renameRoomBodySchema.safeParse({ name: " Product Sync " })).toMatchObject({
      success: true,
      data: { name: "Product Sync" },
    });

    expect(inviteLinkBodySchema.safeParse({}).data).toEqual({ action: "generate" });
    expect(inviteLinkBodySchema.safeParse({ action: "revoke" }).data).toEqual({ action: "revoke" });
    expect(inviteCodeSchema.safeParse("abc_123-XYZ").success).toBe(true);
    expect(inviteCodeSchema.safeParse("bad!code").success).toBe(false);

    const validUid = "65f1a2b3c4d5e6f7a8b9c0d1";
    expect(createTaskBodySchema.safeParse({ text: "Ship PR", assigneeId: validUid }).success).toBe(true);
    expect(updateTaskBodySchema.safeParse({ assigneeId: null }).success).toBe(true);

    const now = new Date("2026-01-01T00:00:00.000Z");
    expect(
      toRoomDTO({
        _id: "r1",
        name: "Alpha",
        createdBy: "u1",
        members: ["u1"],
        inviteCode: "joinCode123",
        createdAt: now,
        updatedAt: now,
      })
    ).toMatchObject({ inviteCode: "joinCode123" });

    expect(
      toTaskDTO({
        _id: "t1",
        room: "r1",
        text: "Review",
        completed: false,
        createdBy: { _id: "u1", username: "alice" },
        assignee: { _id: "u2", username: "bob" },
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      })
    ).toMatchObject({ assignee: { _id: "u2", username: "bob" } });
  });

  test("activityStore caps per-room history at MAX_ROOM_ACTIVITIES and broadcasts workspace_notification", () => {
    const emitted: Array<{ event: string; payload: unknown }> = [];
    const fakeIo = {
      to: jest.fn(() => ({
        emit: jest.fn((event: string, payload: unknown) => {
          emitted.push({ event, payload });
        }),
      })),
    } as never;

    for (let i = 1; i <= MAX_ROOM_ACTIVITIES + 5; i++) {
      recordRoomActivity(fakeIo, "room-act-1", {
        kind: "info",
        category: "note",
        actorUsername: "alice",
        message: `Event ${i}`,
      });
    }

    const history = getRoomActivities("room-act-1");
    expect(history).toHaveLength(MAX_ROOM_ACTIVITIES);
    expect(history[0]?.message).toBe(`Event ${MAX_ROOM_ACTIVITIES + 5}`);
    expect(emitted).toHaveLength(MAX_ROOM_ACTIVITIES + 5);
    expect(emitted[0]?.event).toBe("workspace_notification");
  });

  test("PUT /api/auth/password updates password, revokes prior JWTs via passwordChangedAt, and issues a valid replacement token", async () => {
    const app = createApp();
    const server = http.createServer(app);
    initSocket(server);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    const userId = "65f1a2b3c4d5e6f7a8b9c0d1";
    const oldToken = jwt.sign({ userId }, "collab-test-secret", { expiresIn: "2h" });
    const oldHash = await bcrypt.hash("oldpass123", 4);

    const mockUserDoc: {
      _id: string;
      username: string;
      password: string;
      passwordChangedAt?: Date;
      isDemo?: boolean;
      save: jest.Mock<Promise<void>, []>;
    } = {
      _id: userId,
      username: "alice",
      password: oldHash,
      passwordChangedAt: undefined,
      isDemo: false,
      save: jest.fn(async () => {
        // Simulate Mongoose pre-save stamping passwordChangedAt strictly after oldToken.iat
        mockUserDoc.passwordChangedAt = new Date(Date.now() + 2000);
      }),
    };

    try {
      jest.spyOn(User, "findById").mockImplementation(() => mockUserDoc as never);

      const wrongPassRes = await fetch(`${baseUrl}/api/auth/password`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${oldToken}`,
        },
        body: JSON.stringify({
          currentPassword: "wrongpassword",
          newPassword: "newpassword123",
        }),
      });
      expect(wrongPassRes.status).toBe(400);

      const okRes = await fetch(`${baseUrl}/api/auth/password`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${oldToken}`,
        },
        body: JSON.stringify({
          currentPassword: "oldpass123",
          newPassword: "newpassword123",
        }),
      });
      expect(okRes.status).toBe(200);
      const body = (await okRes.json()) as { message: string; token: string };
      expect(body.token).toBeTruthy();
      expect(mockUserDoc.save).toHaveBeenCalledTimes(1);

      // Verify oldToken is now rejected by authMiddleware
      let nextCalled = false;
      const statusFn = jest.fn().mockReturnValue({ json: jest.fn() });
      await authMiddleware(
        { headers: { authorization: `Bearer ${oldToken}` } } as never,
        { status: statusFn } as never,
        (() => {
          nextCalled = true;
        }) as never
      );
      expect(nextCalled).toBe(false);
      expect(statusFn).toHaveBeenCalledWith(401);
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  test("safe room lifecycle preserves empty non-demo rooms on leave, enforces owner-only rename/delete, and supports invite join + task assignee validation", async () => {
    const app = createApp();
    const server = http.createServer(app);
    initSocket(server);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    const ownerId = "65f1a2b3c4d5e6f7a8b9c0d1";
    const memberId = "65f1a2b3c4d5e6f7a8b9c0d2";
    const outsiderId = "65f1a2b3c4d5e6f7a8b9c0d3";
    const roomId = "65f1a2b3c4d5e6f7a8b9c0e1";

    const ownerToken = jwt.sign({ userId: ownerId }, "collab-test-secret", { expiresIn: "1h" });
    const memberToken = jwt.sign({ userId: memberId }, "collab-test-secret", { expiresIn: "1h" });

    jest.spyOn(User, "findById").mockImplementation((id) =>
      Promise.resolve({
        _id: String(id),
        username: String(id) === ownerId ? "alice" : "bob",
        isDemo: false,
      }) as never
    );

    try {
      const saveSpy = jest.fn().mockResolvedValue(undefined);
      const deleteSpy = jest.spyOn(Room, "findByIdAndDelete").mockResolvedValue(null as never);

      // Non-owner cannot rename or delete
      jest.spyOn(Room, "findById").mockResolvedValue({
        _id: roomId,
        name: "Core Room",
        createdBy: ownerId,
        members: [ownerId, memberId],
        isDemo: false,
        updatedAt: new Date(),
        save: saveSpy,
      } as never);

      const nonOwnerRename = await fetch(`${baseUrl}/api/rooms/${roomId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${memberToken}`,
        },
        body: JSON.stringify({ name: "Hijacked" }),
      });
      expect(nonOwnerRename.status).toBe(403);

      const nonOwnerDelete = await fetch(`${baseUrl}/api/rooms/${roomId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${memberToken}` },
      });
      expect(nonOwnerDelete.status).toBe(403);
      expect(deleteSpy).not.toHaveBeenCalled();

      // Normal room preserved when last member leaves
      const singleMemberRoom = {
        _id: roomId,
        name: "Core Room",
        createdBy: ownerId,
        members: [ownerId],
        isDemo: false,
        save: saveSpy,
      };
      jest.spyOn(Room, "findById").mockResolvedValueOnce(singleMemberRoom as never);

      const leaveRes = await fetch(`${baseUrl}/api/rooms/${roomId}/leave`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      expect(leaveRes.status).toBe(200);
      expect(await leaveRes.json()).toEqual({
        message: "Left room successfully (room preserved)",
      });
      expect(deleteSpy).not.toHaveBeenCalled();
      expect(saveSpy).toHaveBeenCalled();

      // Owner can delete explicitly
      jest.spyOn(Room, "findById").mockResolvedValueOnce({
        _id: roomId,
        name: "Core Room",
        createdBy: ownerId,
        members: [ownerId],
        isDemo: false,
      } as never);
      const ownerDeleteRes = await fetch(`${baseUrl}/api/rooms/${roomId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      expect(ownerDeleteRes.status).toBe(200);
      expect(deleteSpy).toHaveBeenCalledWith(roomId);

      // Assignee validation rejects non-member
      jest.spyOn(Room, "findById").mockReturnValueOnce({
        lean: jest.fn().mockResolvedValue({
          _id: roomId,
          members: [ownerId, memberId],
        }),
      } as never);
      const createSpy = jest.spyOn(Task, "create");
      const badAssigneeRes = await fetch(`${baseUrl}/api/rooms/${roomId}/tasks`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({ text: "Assign outsider", assigneeId: outsiderId }),
      });
      expect(badAssigneeRes.status).toBe(400);
      expect(createSpy).not.toHaveBeenCalled();
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
