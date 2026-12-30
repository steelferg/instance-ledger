import { NextRequest, NextResponse } from "next/server";
import { verifyHevySignature, markSeen } from "@/lib/webhook";
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const secret = process.env.HEVY_CLIENT_SECRET ?? "";
  if (!verifyHevySignature(raw, req.headers.get("hevy-signature"), secret))
    return NextResponse.json({ error: "bad signature" }, { status: 401 });
  let payload: any = {}; try { payload = JSON.parse(raw); } catch { return NextResponse.json({ error: "bad json" }, { status: 400 }); }
  const key = `${payload.type ?? "?"}:${payload.workoutId ?? "?"}:${payload.userId ?? "?"}`;
  const fresh = markSeen(key);
  // No token store server-side: the next /api/state sync pulls the new workout live. Acknowledge fast (<5s) either way.
  return NextResponse.json({ ok: true, duplicate: !fresh });
}
