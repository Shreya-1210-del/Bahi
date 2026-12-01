const hits = new Map<string, number[]>();
/** Allows `max` calls per `windowMs` per key. In-memory; use a shared store when running more than one server. */
export function allow(key: string, max = 5, windowMs = 3_600_000, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter(t => now - t < windowMs);
  if (recent.length >= max) { hits.set(key, recent); return false; }
  recent.push(now); hits.set(key, recent); return true;
}
