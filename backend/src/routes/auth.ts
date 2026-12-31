import express, { type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { getJwtSecret } from "../config/env.js";
import authMiddleware from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import Room from "../models/room.js";
import User from "../models/user.js";
import {
  MAX_ACTIVE_DEMO_ROOMS,
  createDemoSandboxSession,
} from "../services/demoSeed.js";
import {
  type ChangePasswordResponse,
  type LoginResponse,
  changePasswordBodySchema,
  loginBodySchema,
  signupBodySchema,
} from "../types/contracts/index.js";

const router = express.Router();

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: "Too many authentication attempts. Please wait a few minutes and try again.",
});

const demoLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 12,
  message: "Too many live demo workspaces started recently. Please wait a few minutes.",
});

const passwordLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many password change attempts. Please wait a few minutes and try again.",
});

router.post("/demo", demoLimiter, async (_req: Request, res: Response) => {
  try {
    const activeDemoRooms = await Room.countDocuments({
      isDemo: true,
      demoExpiresAt: { $gt: new Date() },
    });
    if (activeDemoRooms >= MAX_ACTIVE_DEMO_ROOMS) {
      return res.status(429).json({
        message: "Live demo capacity is currently busy. Please try again shortly.",
      });
    }

    const demoSession = await createDemoSandboxSession();
    return res.status(201).json(demoSession);
  } catch (error) {
    console.error("Error creating live demo session:", error);
    return res.status(500).json({ message: "Unable to start demo workspace right now" });
  }
});

router.post("/signup", authLimiter, async (req: Request, res: Response) => {
  try {
    if (process.env.USER_LIMIT_ENABLED === "true") {
      const userLimit = Number.parseInt(process.env.USER_LIMIT || "", 10);
      if (!Number.isFinite(userLimit)) {
        console.error("USER_LIMIT_ENABLED is true but USER_LIMIT is invalid");
        return res.status(500).json({ message: "Server configuration error" });
      }
      const userCount = await User.countDocuments({ isDemo: { $ne: true } });
      if (userCount >= userLimit) {
        return res.status(403).json({
          message: "Atrio is currently at capacity. Check back soon.",
        });
      }
    }

    const parsed = signupBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        message: parsed.error.issues[0]?.message || "Username, email, and password are required",
      });
    }

    const { username: normalizedUsername, email: normalizedEmail, password } = parsed.data;

    const existingUser = await User.findOne({
      $or: [{ email: normalizedEmail }, { username: normalizedUsername }],
    });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists" });
    }

    const user = new User({
      username: normalizedUsername,
      email: normalizedEmail,
      password,
    });
    await user.save();
    return res.status(201).json({ message: "User created successfully" });
  } catch (error) {
    console.error("Error during signup:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
});

router.post("/login", authLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = loginBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        message: parsed.error.issues[0]?.message || "Email and password are required",
      });
    }

    const { email: normalizedEmail, password } = parsed.data;
    const user = await User.findOne({ email: normalizedEmail }).select("+password");
    if (!user) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign({ userId: String(user._id) }, getJwtSecret(), { expiresIn: "2h" });
    const responsePayload: LoginResponse = {
      token,
      username: user.username,
      userId: String(user._id),
    };

    return res.status(200).json(responsePayload);
  } catch (error) {
    console.error("Error during login:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
});

router.put(
  "/password",
  authMiddleware,
  passwordLimiter,
  async (req: Request, res: Response) => {
    try {
      if (!req.userId || !req.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      if (req.user.isDemo) {
        return res.status(403).json({
          message: "Password changes are disabled in live demo accounts.",
        });
      }

      const parsed = changePasswordBodySchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({
          message:
            parsed.error.issues[0]?.message ||
            "Current and new password are required",
        });
      }

      const isCurrentValid = await bcrypt.compare(
        parsed.data.currentPassword,
        req.user.password
      );
      if (!isCurrentValid) {
        // Return 400 (not 401) so the client stays signed in and shows inline validation feedback.
        return res.status(400).json({ message: "Current password is incorrect" });
      }

      req.user.password = parsed.data.newPassword;
      await req.user.save();

      const token = jwt.sign(
        { userId: String(req.user._id) },
        getJwtSecret(),
        { expiresIn: "2h" }
      );

      const payload: ChangePasswordResponse = {
        message: "Password updated successfully. Other sessions have been signed out.",
        token,
      };
      return res.status(200).json(payload);
    } catch (error) {
      console.error("Error changing password:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
);

export default router;
