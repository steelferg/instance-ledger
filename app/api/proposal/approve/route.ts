import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { createRoutine } from "@/lib/hevy";
import { proposalToRoutine } from "@/lib/proposal";
/** Write-back gate: nothing reaches Hevy without explicit approved:true from the user. */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  if (body.approved !== true || !body.proposal?.exercises?.length)
    return NextResponse.json({ error: "Explicit approval and a proposal are required. Nothing was written." }, { status: 400 });
  const session = await getSession();
  if (!session.accessToken)
    return NextResponse.json({ ok: true, demo: true, note: "Demo mode: proposal approved locally, nothing written to Hevy. Connect Hevy to write the routine." });
  try {
    const result = await createRoutine(session, proposalToRoutine(body.proposal));
    return NextResponse.json({ ok: true, routine: result?.routine ?? result });
  } catch (e: any) { return NextResponse.json({ error: "Hevy routine write failed. Nothing was queued silently — try again." }, { status: 502 }); }
}
