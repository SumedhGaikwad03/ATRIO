import type { NextFunction, Request, RequestHandler, Response } from "express";

export interface RateLimiterOptions {
  windowMs?: number;
  max?: number;
  message?: string;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

// Simple in-memory IP rate limiter for auth endpoints to throttle brute-force logins and signup spam.
export const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 20,
  message = "Too many requests. Please try again later.",
}: RateLimiterOptions = {}): RequestHandler => {
  const hits = new Map<string, RateLimitEntry>();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const key = req.ip || req.socket?.remoteAddress || "unknown";

    if (hits.size > 1000) {
      for (const [entryKey, entry] of hits.entries()) {
        if (entry.resetAt <= now) {
          hits.delete(entryKey);
        }
      }
    }

    const current = hits.get(key);

    if (!current || current.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (current.count >= max) {
      const retryAfterSeconds = Math.ceil((current.resetAt - now) / 1000);
      res.set("Retry-After", String(Math.max(retryAfterSeconds, 1)));
      return res.status(429).json({ message });
    }

    current.count += 1;
    return next();
  };
};

export default createRateLimiter;
