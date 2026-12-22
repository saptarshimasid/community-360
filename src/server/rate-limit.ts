interface BucketEntry {
  timestamps: number[];
}

const memoryStore = new Map<string, BucketEntry>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

/**
 * Sliding-window rate limiter.
 * Uses in-memory store for single-node dev/small deployments;
 * swap backing store with Redis (REDIS_URL) for multi-instance production.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const windowStart = now - windowMs;
  const existing = memoryStore.get(key);
  const timestamps = existing
    ? existing.timestamps.filter((t) => t > windowStart)
    : [];

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] ?? now;
    return {
      allowed: false,
      remaining: 0,
      resetAt: oldest + windowMs,
    };
  }

  timestamps.push(now);
  memoryStore.set(key, { timestamps });

  return {
    allowed: true,
    remaining: Math.max(maxRequests - timestamps.length, 0),
    resetAt: now + windowMs,
  };
}

export function getClientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip") || "unknown";
}
