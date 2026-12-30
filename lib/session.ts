import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { ConstraintProfile } from "./types";
import { defaultProfile } from "./types";

export interface SessionData {
  accessToken?: string; refreshToken?: string; expiresAt?: number;
  userId?: string; username?: string; profilePic?: string | null;
  profile: ConstraintProfile; demo?: boolean;
}
const COOKIE = "il_session";
function key(): Buffer {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) throw new Error("SESSION_SECRET env var (16+ chars) is required");
  return createHash("sha256").update(secret).digest();
}
export function encryptSession(data: SessionData): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([cipher.update(JSON.stringify(data), "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), enc].map(b => b.toString("base64url")).join(".");
}
export function decryptSession(raw: string | undefined): SessionData | null {
  if (!raw) return null;
  try {
    const [iv, tag, enc] = raw.split(".").map(s => Buffer.from(s, "base64url"));
    const decipher = createDecipheriv("aes-256-gcm", key(), iv);
    decipher.setAuthTag(tag);
    return JSON.parse(Buffer.concat([decipher.update(enc), decipher.final()]).toString("utf8"));
  } catch { return null; }
}
export async function getSession(): Promise<SessionData> {
  const store = await cookies();
  return decryptSession(store.get(COOKIE)?.value) ?? { profile: defaultProfile };
}
export async function setSession(data: SessionData) {
  const store = await cookies();
  store.set(COOKIE, encryptSession(data), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
}
export async function clearSession() { const store = await cookies(); store.delete(COOKIE); }

export function makeState(): string { return randomBytes(24).toString("base64url"); }
export function stateMatches(expected: string | undefined, received: string | null): boolean {
  if (!expected || !received) return false;
  const a = Buffer.from(expected), b = Buffer.from(received);
  return a.length === b.length && timingSafeEqual(a, b);
}
export const STATE_COOKIE = "il_oauth_state";
