import { createHmac, timingSafeEqual } from "node:crypto";
export function verifyHevySignature(rawBody: string, header: string | null, secret: string): boolean {
  if (!header || !secret) return false;
  const expected = "sha256=" + createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(header), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
/** In-memory idempotency for webhook retries (1/5/15 min). Sync is on-demand, so a cold start losing this set is harmless. */
const seen = new Map<string, number>();
export function markSeen(id: string): boolean {
  const now = Date.now();
  for (const [k, t] of seen) if (now - t > 3600_000) seen.delete(k);
  if (seen.has(id)) return false;
  seen.set(id, now); return true;
}
