/**
 * Sliding-window rate limit kept in memory. It protects a single server process only;
 * a multi-instance or serverless deployment needs a shared store such as Redis.
 */
export function createRateLimiter(limit: number, windowMs: number, maxKeys = 10_000) {
  const hits = new Map<string, number[]>();

  return function take(key: string, now = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
    const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);

    if (recent.length >= limit) {
      hits.set(key, recent);
      return { allowed: false, retryAfterSeconds: Math.ceil((recent[0] + windowMs - now) / 1000) };
    }

    recent.push(now);
    hits.delete(key);
    hits.set(key, recent);
    // Keep memory bounded: drop the least recently used key.
    if (hits.size > maxKeys) hits.delete(hits.keys().next().value as string);

    return { allowed: true, retryAfterSeconds: 0 };
  };
}

/** These headers are only trustworthy behind a proxy that overwrites them (Vercel does). */
export function clientKey(headers: Headers): string {
  return headers.get('x-real-ip') ?? headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
}
