import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { getJwtSecret } from "../config/env.js";
import User from "../models/user.js";
import type { JwtTokenPayload } from "../types/contracts/index.js";

export function parseJwtTokenPayload(decoded: string | jwt.JwtPayload): JwtTokenPayload | null {
  if (typeof decoded !== "object" || decoded === null) {
    return null;
  }

  const rawUserId = (decoded as { userId?: unknown }).userId;
  if (typeof rawUserId !== "string" || !rawUserId) {
    return null;
  }

  return {
    userId: rawUserId,
    iat: typeof decoded.iat === "number" ? decoded.iat : undefined,
    exp: typeof decoded.exp === "number" ? decoded.exp : undefined,
  };
}

const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<Response | void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Authorization header missing or invalid" });
    }

    const token = authHeader.split(" ")[1];
    if (!token) {
      return res.status(401).json({ message: "Token missing" });
    }

    const rawDecoded = jwt.verify(token, getJwtSecret());
    const decoded = parseJwtTokenPayload(rawDecoded);

    if (!decoded) {
      return res.status(401).json({ message: "Invalid token payload" });
    }

    req.userId = decoded.userId;

    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    if (
      user.passwordChangedAt &&
      typeof decoded.iat === "number" &&
      decoded.iat * 1000 < user.passwordChangedAt.getTime()
    ) {
      return res.status(401).json({
        message: "Token is invalid due to password change. Please login again.",
      });
    }

    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ message: "Invalid token" });
  }
};

export default authMiddleware;
