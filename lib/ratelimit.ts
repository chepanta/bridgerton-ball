import { store } from "@/lib/store";

type Bucket = { count: number; resetAt: number };

function ensureMap(obj: any, key: string) {
  if (!obj[key]) obj[key] = new Map<string, Bucket>();
  return obj[key] as Map<string, Bucket>;
}

/**
 * rateLimit(key, limit, windowMs)
 * limit = max requests dentro de windowMs
 */
export function rateLimit(key: string, limit: number, windowMs: number) {
  const s: any = store as any;
  const m = ensureMap(s, "rateLimits");

  const now = Date.now();
  const cur = m.get(key);

  if (!cur || now > cur.resetAt) {
    const next: Bucket = { count: 1, resetAt: now + windowMs };
    m.set(key, next);
    return { ok: true, remaining: limit - 1, resetAt: next.resetAt };
  }

  if (cur.count >= limit) {
    return { ok: false, remaining: 0, resetAt: cur.resetAt };
  }

  cur.count += 1;
  m.set(key, cur);
  return { ok: true, remaining: Math.max(0, limit - cur.count), resetAt: cur.resetAt };
}