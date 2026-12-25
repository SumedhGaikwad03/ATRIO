// simple in-memory rate limiter for auth endpoints so bots cannot brute-force logins or spam signups
export const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 20,
  message = "Too many requests. Please try again later.",
} = {}) => {
  // tracks request count and reset window per client IP
  const hits = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket?.remoteAddress || "unknown";

    // prune expired buckets occasionally so the map does not grow forever in memory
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
