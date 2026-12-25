import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/user.js";
import { createRateLimiter } from "../middleware/rateLimit.js";

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// limit repeated auth attempts per IP so brute-force login and signup spam get blocked
const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: "Too many authentication attempts. Please wait a few minutes and try again.",
});

router.post("/signup", authLimiter, async (req, res) => {
  try {
    const { username, email, password } = req.body;

    // 1. Capacity check first — cheapest rejection
    if (process.env.USER_LIMIT_ENABLED === "true") {
      const userLimit = Number.parseInt(process.env.USER_LIMIT || "", 10);
      if (!Number.isFinite(userLimit)) {
        console.error("USER_LIMIT_ENABLED is true but USER_LIMIT is invalid");
        return res.status(500).json({ message: "Server configuration error" });
      }
      const userCount = await User.countDocuments();
      if (userCount >= userLimit) {
        return res.status(403).json({
          message: "Atrio is currently at capacity. Check back soon."
        });
      }
    }

    // 2. Make sure all inputs are valid strings (also blocks MongoDB operator injection objects)
    if (
      typeof username !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({ message: "Username, email, and password are required" });
    }

    const normalizedUsername = username.trim().toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedUsername || !normalizedEmail || !password) {
      return res.status(400).json({ message: "Username, email, and password are required" });
    }

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({ message: "Please enter a valid email address" });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters long" });
    }

    // 3. Then check duplicate against normalized lowercase values
    const existingUser = await User.findOne({
      $or: [{ email: normalizedEmail }, { username: normalizedUsername }]
    });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists" });
    }

    // 4. Create user
    const user = new User({
      username: normalizedUsername,
      email: normalizedEmail,
      password
    });
    await user.save();
    res.status(201).json({ message: "User created successfully" });

  } catch (error) {
    console.error("Error during signup:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.post("/login", authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    // validate string inputs before querying so object payloads cannot sneak into MongoDB filters
    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select("+password");
    if (!user) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: "2h" });
    // return userId along with token and username so frontend presence and optimistic UI know the current user
    res.status(200).json({ token, username: user.username, userId: user._id });

  } catch (error) {
    console.error("Error during login:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;