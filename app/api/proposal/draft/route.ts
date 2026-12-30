import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { fetchWorkouts } from "@/lib/hevy";
import { draftProposal } from "@/lib/proposal";
import { classifySession } from "@/lib/grader";
import { demoWorkouts } from "@/lib/demo";
export async function POST() {
  const session = await getSession();
  try {
    const workouts = session.accessToken ? await fetchWorkouts(session, 2) : session.demo ? demoWorkouts : [];
    const latest = [...workouts].sort((a, b) => Date.parse(b.start_time) - Date.parse(a.start_time)).find(w => classifySession(w) !== "cardio");
    if (!latest) return NextResponse.json({ error: "No lifting session to draft from yet — walks/cardio do not draft routines." }, { status: 400 });
    return NextResponse.json({ proposal: draftProposal(latest, session.profile), demo: !session.accessToken });
  } catch { return NextResponse.json({ error: "Could not load your latest session." }, { status: 502 }); }
}
