import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import authMiddleware from "../middleware/auth.js";
import createRateLimiter from "../middleware/rateLimit.js";
import User from "../models/user.js";
import {
  addPresence,
  clearPresenceStore,
  getOnlineUsers,
  removePresence,
} from "../realtime/presenceStore.js";
import { signupBodySchema } from "../types/contracts/index.js";

function createMockRes() {
  const headers: Record<string, string> = {};
  const res: Partial<Response> & { statusCodeSent?: number; bodySent?: unknown; headersSentMap: Record<string, string> } = {
    headersSentMap: headers,
    set(field: string, val?: string | string[]) {
      if (typeof val === "string") {
        headers[field] = val;
      }
      return this as Response;
    },
    status(code: number) {
      this.statusCodeSent = code;
      return this as Response;
    },
    json(body: unknown) {
      this.bodySent = body;
      return this as Response;
    },
  };
  return res;
}

describe("backend/src auth, validation, rateLimit, and presenceStore", () => {
  beforeEach(() => {
    clearPresenceStore();
    process.env.JWT_SECRET = "test-secret";
    jest.restoreAllMocks();
  });

  test("signupBodySchema enforces field order, trimming, lowercase normalization, email, and min length", () => {
    const missingPassword = signupBodySchema.safeParse({
      username: "Alice",
      email: "bad-email",
      password: "",
    });
    expect(missingPassword.success).toBe(false);
    if (!missingPassword.success) {
      expect(missingPassword.error.issues[0]?.message).toBe(
        "Username, email, and password are required"
      );
    }

    const badEmail = signupBodySchema.safeParse({
      username: "Alice",
      email: "not-an-email",
      password: "secret",
    });
    expect(badEmail.success).toBe(false);
    if (!badEmail.success) {
      expect(badEmail.error.issues[0]?.message).toBe("Please enter a valid email address");
    }

    const valid = signupBodySchema.safeParse({
      username: "  Alice ",
      email: " ALICE@Example.COM ",
      password: "password123",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data).toEqual({
        username: "alice",
        email: "alice@example.com",
        password: "password123",
      });
    }
  });

  test("presenceStore handles multi-tab connections without premature offline flicker", () => {
    addPresence("room-1", "user-1");
    addPresence("room-1", "user-1");
    addPresence("room-1", "user-2");

    expect(getOnlineUsers("room-1")).toEqual(["user-1", "user-2"]);

    removePresence("room-1", "user-1");
    expect(getOnlineUsers("room-1")).toEqual(["user-1", "user-2"]);

    removePresence("room-1", "user-1");
    expect(getOnlineUsers("room-1")).toEqual(["user-2"]);

    removePresence("room-1", "user-2");
    expect(getOnlineUsers("room-1")).toEqual([]);
  });

  test("createRateLimiter blocks requests exceeding max within window and sets Retry-After", () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 2, message: "Blocked" });
    const req = { ip: "127.0.0.1" } as Request;
    const next = jest.fn() as NextFunction;

    limiter(req, createMockRes() as Response, next);
    limiter(req, createMockRes() as Response, next);
    expect(next).toHaveBeenCalledTimes(2);

    const blockedRes = createMockRes();
    limiter(req, blockedRes as Response, next);
    expect(next).toHaveBeenCalledTimes(2);
    expect(blockedRes.statusCodeSent).toBe(429);
    expect(blockedRes.bodySent).toEqual({ message: "Blocked" });
    expect(blockedRes.headersSentMap["Retry-After"]).toBeDefined();
  });

  test("authMiddleware rejects tokens issued before passwordChangedAt and allows fresh tokens", async () => {
    const userId = "65f1a2b3c4d5e6f7a8b9c0d1";
    const token = jwt.sign({ userId }, "test-secret", { expiresIn: "1h" });

    jest.spyOn(User, "findById").mockResolvedValueOnce({
      _id: userId,
      passwordChangedAt: new Date(Date.now() + 60_000),
    } as never);

    const reqRejected = { headers: { authorization: `Bearer ${token}` } } as Request;
    const resRejected = createMockRes();
    const next = jest.fn() as NextFunction;

    await authMiddleware(reqRejected, resRejected as Response, next);
    expect(resRejected.statusCodeSent).toBe(401);
    expect(next).not.toHaveBeenCalled();

    const mockUser = { _id: userId, passwordChangedAt: new Date(Date.now() - 60_000) };
    jest.spyOn(User, "findById").mockResolvedValueOnce(mockUser as never);

    const reqOk = { headers: { authorization: `Bearer ${token}` } } as Request;
    const resOk = createMockRes();
    await authMiddleware(reqOk, resOk as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(reqOk.userId).toBe(userId);
    expect(reqOk.user).toBe(mockUser);
  });
});
