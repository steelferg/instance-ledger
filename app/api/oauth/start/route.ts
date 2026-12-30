import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { AUTHORIZE_URL, hevyConfig } from "@/lib/hevy";
import { makeState, STATE_COOKIE } from "@/lib/session";
export async function GET(req: NextRequest) {
  try {
    const { clientId, redirectUri } = hevyConfig(req.nextUrl.origin);
    const state = makeState();
    const store = await cookies();
    store.set(STATE_COOKIE, state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
    const url = `${AUTHORIZE_URL}?client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}`;
    return NextResponse.redirect(url);
  } catch { return NextResponse.redirect(new URL("/?error=config", process.env.APP_URL || req.nextUrl.origin)); }
}
