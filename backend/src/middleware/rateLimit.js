import { HttpError } from './errorHandler.js';

const stores = new Map();

export function createRateLimiter({ name, windowMs, max, message }) {
  const hits = new Map();
  stores.set(name, hits);

  return function rateLimitMiddleware(req, _res, next) {
    const now = Date.now();
    const key = `${req.ip || 'unknown'}:${name}`;
    const entry = hits.get(key);

    if (!entry || now > entry.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      return next(new HttpError(429, message || 'Too many requests. Please try again shortly.'));
    }

    // Periodically clear expired buckets
    if (hits.size > 1000) {
      for (const [k, v] of hits.entries()) {
        if (now > v.resetAt) hits.delete(k);
      }
    }

    return next();
  };
}
