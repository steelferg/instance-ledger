import { NextRequest, NextResponse } from "next/server";
import { getSession, setSession } from "@/lib/session";
import { defaultProfile } from "@/lib/types";
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const session = await getSession();
  const p = { ...defaultProfile, ...session.profile, ...body };
  p.maxRpe = Math.min(10, Math.max(5, Number(p.maxRpe) || 8));
  p.restFloorSeconds = Math.min(600, Math.max(0, Number(p.restFloorSeconds) || 90));
  p.avoid = (p.avoid ?? []).map(String).filter(Boolean).slice(0, 50);
  p.modify = (p.modify ?? []).map(String).filter(Boolean).slice(0, 50);
  session.profile = p;
  await setSession(session);
  return NextResponse.json({ ok: true, profile: p });
}
