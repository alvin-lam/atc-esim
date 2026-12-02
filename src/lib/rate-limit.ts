import "server-only";

/**
 * A small in-memory rate limit per visitor IP. Each server instance keeps its
 * own counts, so it is a speed bump against floods and guessing, not a hard
 * cap. Enough to stop one client from using up ROAM's 8 requests per second
 * or trying many order numbers.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimited(req: Request, name: string, limit: number, windowMs: number): boolean {
  // Vercel sets x-real-ip and x-vercel-forwarded-for itself, so visitors can't fake them.
  const h = req.headers;
  const ip =
    h.get("x-real-ip") ||
    h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-forwarded-for")?.split(",").at(-1)?.trim() ||
    "unknown";
  const key = `${name}:${ip}`;
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 5000) for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    return false;
  }
  b.count++;
  return b.count > limit;
}
