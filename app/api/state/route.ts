import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { fetchRoutines, fetchTemplates, fetchWorkouts } from "@/lib/hevy";
import { gradeWithGuardrails } from "@/lib/grader";
import { demoTemplates, demoWorkouts } from "@/lib/demo";
import type { ExerciseTemplate } from "@/lib/types";
export async function GET() {
  const session = await getSession();
  const connected = Boolean(session.accessToken);
  try {
    if (connected) {
      const [workouts, routines, templates] = await Promise.all([fetchWorkouts(session), fetchRoutines(session), fetchTemplates(session)]);
      const map = new Map<string, ExerciseTemplate>(templates.map(t => [t.id, t]));
      const sorted = [...workouts].sort((a, b) => Date.parse(b.start_time) - Date.parse(a.start_time));
      return NextResponse.json({ connected, demo: false, username: session.username ?? null, profile: session.profile,
        grades: sorted.slice(0, 12).map(w => gradeWithGuardrails(w, map, session.profile, sorted)),
        routines: routines.map(r => ({ id: r.id, title: r.title, exercises: r.exercises?.length ?? 0 })),
        workoutCount: workouts.length, templateCount: templates.length });
    }
  } catch (e: any) {
    return NextResponse.json({ connected, demo: false, username: session.username ?? null, profile: session.profile, grades: [], routines: [], error: "Hevy sync failed. Reconnect and try again." });
  }
  if (session.demo) {
    const map = new Map(demoTemplates.map(t => [t.id, t]));
    return NextResponse.json({ connected: false, demo: true, username: null, profile: session.profile,
      grades: demoWorkouts.map(w => gradeWithGuardrails(w, map, session.profile, demoWorkouts)), routines: [], workoutCount: demoWorkouts.length, templateCount: demoTemplates.length });
  }
  return NextResponse.json({ connected: false, demo: false, username: null, profile: session.profile, grades: [], routines: [] });
}
