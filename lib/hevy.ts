import type { ExerciseTemplate, HevyRoutine, HevyWorkout } from "./types";
import type { SessionData } from "./session";
import { setSession } from "./session";

const API = "https://api.hevyapp.com/v1";
export const AUTHORIZE_URL = "https://hevy.com/oauth/authorize";
export const TOKEN_URL = "https://hevy.com/api/token";

export function hevyConfig(origin?: string) {
  const clientId = process.env.HEVY_CLIENT_ID, clientSecret = process.env.HEVY_CLIENT_SECRET;
  const base = process.env.APP_URL || origin || "http://localhost:3000";
  const redirectUri = process.env.HEVY_REDIRECT_URI || `${base.replace(/\/$/, "")}/oauth/callback`;
  if (!clientId || !clientSecret) throw new Error("HEVY_CLIENT_ID / HEVY_CLIENT_SECRET env vars are required");
  return { clientId, clientSecret, redirectUri };
}
export interface TokenResponse { access_token: string; refresh_token: string; expires_in: number; user_id?: string; username?: string; profile_pic?: string | null }
async function tokenRequest(params: Record<string, string>): Promise<TokenResponse> {
  const { clientId, clientSecret } = hevyConfig();
  const res = await fetch(TOKEN_URL, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ ...params, client_id: clientId, client_secret: clientSecret }) });
  if (!res.ok) throw new Error(`Hevy token exchange failed (${res.status})`);
  return res.json();
}
export const exchangeCode = (code: string, origin?: string) => tokenRequest({ grant_type: "authorization_code", code, redirect_uri: hevyConfig(origin).redirectUri });
export const refreshTokens = (refreshToken: string) => tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken });

const refreshInFlight = new WeakMap<SessionData, Promise<string>>();
/** Returns a valid access token, refreshing (single-use rotation) when near expiry and persisting the new pair.
 *  Concurrent callers share one refresh: Hevy refresh tokens are single-use, so parallel refreshes invalidate each other. */
export async function validAccessToken(session: SessionData): Promise<string> {
  if (!session.accessToken) throw new Error("Not connected to Hevy");
  if (session.expiresAt && Date.now() < session.expiresAt - 60_000) return session.accessToken;
  if (!session.refreshToken) throw new Error("Session expired; reconnect Hevy");
  let pending = refreshInFlight.get(session);
  if (!pending) {
    pending = (async () => {
      const t = await refreshTokens(session.refreshToken!);
      session.accessToken = t.access_token; session.refreshToken = t.refresh_token;
      session.expiresAt = Date.now() + t.expires_in * 1000;
      await setSession(session); // save rotated refresh token before using the new access token
      return session.accessToken;
    })();
    refreshInFlight.set(session, pending);
    pending.finally(() => refreshInFlight.delete(session)).catch(() => {});
  }
  return pending;
}
async function apiGet<T>(session: SessionData, path: string): Promise<T> {
  const token = await validAccessToken(session);
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (!res.ok) throw new Error(`Hevy API ${path} failed (${res.status})`);
  return res.json();
}
async function paged<T>(session: SessionData, path: string, key: string, pageSize: number, maxPages = 20): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const sep = path.includes("?") ? "&" : "?";
    const data: any = await apiGet(session, `${path}${sep}page=${page}&pageSize=${pageSize}`);
    const items: T[] = data[key] ?? [];
    out.push(...items);
    if (!data.page_count || page >= data.page_count || items.length === 0) break;
  }
  return out;
}
export const fetchWorkouts = (s: SessionData, maxPages = 10) => paged<HevyWorkout>(s, "/workouts", "workouts", 10, maxPages);
export const fetchRoutines = (s: SessionData) => paged<HevyRoutine>(s, "/routines", "routines", 10, 10);
export const fetchTemplates = (s: SessionData) => paged<ExerciseTemplate>(s, "/exercise_templates", "exercise_templates", 100, 10);

export async function createRoutine(session: SessionData, routine: unknown): Promise<any> {
  const token = await validAccessToken(session);
  const res = await fetch(`${API}/routines`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ routine }) });
  if (!res.ok) throw new Error(`Hevy routine create failed (${res.status})`);
  return res.json().catch(() => ({}));
}
