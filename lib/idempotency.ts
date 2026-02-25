import { store } from "@/lib/store";

type Saved = {
  ts: number;
  body: any;
  status?: number;
};

function ensureMap(obj: any, key: string) {
  if (!obj[key]) obj[key] = new Map<string, Saved>();
  return obj[key] as Map<string, Saved>;
}

/**
 * withIdempotency(requestId, fn)
 * - Si requestId es null/undefined -> ejecuta fn normal
 * - Si ya vimos requestId -> devuelve respuesta guardada
 * - Si no -> ejecuta, guarda y devuelve
 */
export async function withIdempotency<T extends { body: any; status?: number }>(
  requestId: string | undefined,
  fn: () => Promise<T>
): Promise<T> {
  if (!requestId || typeof requestId !== "string" || requestId.trim().length === 0) {
    return fn();
  }

  const s: any = store as any;
  const m = ensureMap(s, "idempotency");

  const hit = m.get(requestId);
  if (hit) {
    return { body: hit.body, status: hit.status } as T;
  }

  const res = await fn();
  m.set(requestId, { ts: Date.now(), body: res.body, status: res.status });

  // limpieza básica (no crecer infinito)
  if (m.size > 1000) {
    const entries = Array.from(m.entries()).sort((a, b) => a[1].ts - b[1].ts);
    for (const [k] of entries.slice(0, 200)) m.delete(k);
  }

  return res;
}