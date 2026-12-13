/** Small per-process fixed-window limiter; use a shared store when deploying multiple API replicas. */
export const createRateLimiter = ({
  windowMs,
  max,
  message = 'Too many requests. Try again later.',
}) => {
  const clients = new Map();
  let lastCleanup = Date.now();

  return (req, res, next) => {
    const now = Date.now();
    if (clients.size > 5000 && now - lastCleanup > windowMs) {
      for (const [key, bucket] of clients) if (bucket.expiresAt <= now) clients.delete(key);
      lastCleanup = now;
    }

    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const bucket = clients.get(key);
    if (!bucket || bucket.expiresAt <= now) {
      clients.set(key, { count: 1, expiresAt: now + windowMs });
      return next();
    }
    bucket.count += 1;
    res.set('RateLimit-Limit', String(max));
    res.set('RateLimit-Remaining', String(Math.max(0, max - bucket.count)));
    if (bucket.count > max) return res.status(429).json({ message });
    return next();
  };
};
