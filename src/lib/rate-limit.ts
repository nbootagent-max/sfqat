type Entry = { count: number; resetAt: number };

const entries = new Map<string, Entry>();

/**
 * Process-local fixed-window limiter for the single-instance Windows deployment.
 * If the app is later scaled to multiple instances, replace this with a shared
 * store (for example Redis) so limits are enforced across instances.
 */
export function checkRateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  let entry = entries.get(key);

  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + windowMs };
    entries.set(key, entry);
  }

  entry.count += 1;

  if (entries.size > 5000) {
    for (const [storedKey, storedEntry] of entries) {
      if (storedEntry.resetAt <= now) entries.delete(storedKey);
    }
  }

  return {
    allowed: entry.count <= limit,
    retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
  };
}
