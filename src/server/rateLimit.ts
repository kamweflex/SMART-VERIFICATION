import type { NextFunction, Request, Response } from 'express';

interface Bucket {
  count: number;
  resetAt: number;
}

const MAX_STORE_KEYS = 10_000;

export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  message?: string;
  keyFn?: (req: Request) => string;
}) {
  const store = new Map<string, Bucket>();

  // Periodic cleanup to keep memory bounded
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of store.entries()) {
      if (bucket.resetAt <= now) {
        store.delete(key);
      }
    }
  }, Math.max(options.windowMs, 60_000));
  if (timer.unref) timer.unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    const cfIp = req.headers['cf-connecting-ip'];
    const forwarded = req.headers['x-forwarded-for'];
    const ip =
      (typeof cfIp === 'string' && cfIp.trim()) ||
      (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : req.socket.remoteAddress) ||
      'unknown';
    const key = options.keyFn ? options.keyFn(req) : `${ip}:${req.baseUrl}${req.path}`;
    const now = Date.now();

    // Prevent unbounded memory growth under spoofed-IP floods
    if (!store.has(key) && store.size >= MAX_STORE_KEYS) {
      for (const [oldKey, oldBucket] of store.entries()) {
        if (oldBucket.resetAt <= now || store.size >= MAX_STORE_KEYS) {
          store.delete(oldKey);
        }
        if (store.size < MAX_STORE_KEYS * 0.9) break;
      }
    }

    let bucket = store.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      store.set(key, bucket);
    }

    bucket.count += 1;
    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.maxRequests - bucket.count)));

    if (bucket.count > options.maxRequests) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
      res.setHeader('Cache-Control', 'no-store');
      res.status(429).json({
        error: options.message || 'Too many requests. Please wait a moment and try again.',
      });
      return;
    }

    next();
  };
}
