import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { exchangeCode } from "@/lib/hevy";
import { getSession, setSession, stateMatches, STATE_COOKIE } from "@/lib/session";
export async function GET(req: NextRequest) {
  const base = process.env.APP_URL || req.nextUrl.origin;
  const params = req.nextUrl.searchParams;
  if (params.get("error")) return NextResponse.redirect(new URL("/?error=denied", base));
  const store = await cookies();
  if (!stateMatches(store.get(STATE_COOKIE)?.value, params.get("state")))
    return NextResponse.redirect(new URL("/?error=state", base));
  store.delete(STATE_COOKIE);
  const code = params.get("code");
  if (!code) return NextResponse.redirect(new URL("/?error=nocode", base));
  try {
    const t = await exchangeCode(code, req.nextUrl.origin);
    const session = await getSession();
    session.accessToken = t.access_token; session.refreshToken = t.refresh_token;
    session.expiresAt = Date.now() + t.expires_in * 1000;
    session.userId = t.user_id; session.username = t.username; session.profilePic = t.profile_pic ?? null;
    session.demo = false;
    await setSession(session);
    return NextResponse.redirect(new URL("/?connected=1", base));
  } catch { return NextResponse.redirect(new URL("/?error=exchange", base)); }
}
