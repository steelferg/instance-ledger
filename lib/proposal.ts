import type { ConstraintProfile, HevyWorkout } from "./types";
import { isCardioExercise, lbsToKg } from "./grader";
export interface ProposalExercise { title: string; exercise_template_id: string; rest_seconds: number; notes: string; sets: { type: string; weight_kg: number | null; reps: number | null; rep_range: { start: number; end: number } | null }[] }
export interface Proposal { title: string; reasoning: string[]; exercises: ProposalExercise[] }
/** Draft next session from the latest workout: hold loads, cap effort at profile max, rest floor applied. Nothing writes without approval. */
export function draftProposal(latest: HevyWorkout, profile: ConstraintProfile): Proposal {
  const reasoning: string[] = [
    `Based on “${latest.title}” (${latest.start_time.slice(0, 10)}). Loads held — consistency over maxing out.`,
    `Effort cap: stop sets at RPE ${profile.maxRpe}${profile.noFailure ? ", no failure sets" : ""}. Routine sets carry no RPE in Hevy, so the cap lives in the notes.`,
    `Rest floor ${profile.restFloorSeconds}s applied to every exercise.`,
  ];
  if (profile.soloRule) reasoning.push("Solo rule on: no set that needs a spotter to finish safely.");
  if (profile.valsalvaCaution) reasoning.push("Valsalva caution on: exhale through the hard part; stop and reassess on any symptom on your stop list.");
  const exercises = (latest.exercises ?? []).filter(ex => !isCardioExercise(ex)).map(ex => ({
    title: ex.title ?? ex.exercise_template_id,
    exercise_template_id: ex.exercise_template_id,
    rest_seconds: Math.max(profile.restFloorSeconds, ex.rest_seconds ?? 0),
    notes: `Instance Ledger: cap RPE ${profile.maxRpe}. Within your stated limits — not a medical clearance.`,
    sets: (ex.sets ?? []).filter(s => s.type !== "warmup").map(s => ({
      type: "normal", weight_kg: s.weight_kg ?? null, reps: s.reps ?? null,
      rep_range: s.reps ? { start: Math.max(1, s.reps - 2), end: s.reps } : null,
    })),
  })).filter(e => e.sets.length);
  return { title: `${latest.title} — next (Instance Ledger)`, reasoning, exercises };
}
export const proposalToRoutine = (p: Proposal) => ({
  title: p.title, folder_id: null,
  notes: p.reasoning.join("\n"),
  exercises: p.exercises.map(e => ({ exercise_template_id: e.exercise_template_id, superset_id: null, rest_seconds: e.rest_seconds, notes: e.notes, sets: e.sets.map(s => ({ type: s.type, weight_kg: s.weight_kg, reps: s.reps, distance_meters: null, duration_seconds: null, custom_metric: null, rep_range: s.rep_range })) })),
});
export { lbsToKg };
