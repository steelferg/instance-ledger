import type { ConstraintProfile, EvidenceSet, ExerciseTemplate, Flag, GradeLine, HevyExercise, HevyWorkout, SessionGrade, SessionKind } from "./types";
export const KG_TO_LBS = 2.2046226218;
export const kgToLbs = (kg: number) => kg * KG_TO_LBS;
export const lbsToKg = (lbs: number) => lbs / KG_TO_LBS;
const round = (n: number, d = 0) => { const f = 10 ** d; return Math.round(n * f) / f; };

export function evidenceSets(w: HevyWorkout): EvidenceSet[] {
  const out: EvidenceSet[] = [];
  for (const ex of w.exercises ?? []) (ex.sets ?? []).forEach((s, i) => {
    const weightLbs = s.weight_kg == null ? null : round(kgToLbs(s.weight_kg), 1);
    out.push({ exercise: ex.title ?? ex.exercise_template_id, setIndex: (s.index ?? i) + 1, type: s.type ?? "normal", weightLbs, reps: s.reps ?? null, rpe: s.rpe ?? null, volumeLbs: weightLbs != null && s.reps ? round(weightLbs * s.reps) : 0, distanceMiles: s.distance_meters ? round(s.distance_meters / 1609.344, 3) : null, durationSeconds: s.duration_seconds ?? null });
  });
  return out;
}
const working = (sets: EvidenceSet[]) => sets.filter(s => s.type !== "warmup");

const CARDIO_TITLE = /\b(walk|walking|run|running|jog|jogging|hike|hiking|cycling|bike|biking|elliptical|stair|stairs|swim|swimming|treadmill|cardio)\b/i;
export function isCardioExercise(ex: HevyExercise, template?: ExerciseTemplate): boolean {
  if ((template?.type ?? "").toLowerCase() === "cardio") return true;
  const title = ex.title ?? template?.title ?? "";
  const sets = ex.sets ?? [];
  // Distance is a cardio stamp. Duration alone is not: timed holds are lifting.
  if (sets.some(s => (s.distance_meters ?? 0) > 0)) return true;
  return CARDIO_TITLE.test(title) && !sets.some(s => (s.weight_kg ?? 0) > 0 && (s.reps ?? 0) > 0);
}
/** Walks/cardio are not failed lifting sessions. Classify before grading so a
 *  dog walk never gets 0 lbs volume, a fake idle tail, or lifting consistency. */
export function classifySession(w: HevyWorkout, templates: Map<string, ExerciseTemplate> = new Map()): SessionKind {
  const work = working(evidenceSets(w));
  const hasWeighted = work.some(s => s.volumeLbs > 0);
  const hasCardio = (w.exercises ?? []).some(ex => isCardioExercise(ex, templates.get(ex.exercise_template_id)))
    || (!hasWeighted && CARDIO_TITLE.test(w.title ?? ""));
  if (hasWeighted && hasCardio) return "mixed";
  if (hasCardio) return "cardio";
  return "lifting";
}
const cardioSets = (w: HevyWorkout, templates: Map<string, ExerciseTemplate>) => {
  const titles = new Set((w.exercises ?? []).filter(ex => isCardioExercise(ex, templates.get(ex.exercise_template_id))).map(ex => ex.title ?? ex.exercise_template_id));
  return working(evidenceSets(w)).filter(s => titles.has(s.exercise));
};


export function gradeSession(w: HevyWorkout, templates: Map<string, ExerciseTemplate>, history: HevyWorkout[] = []): SessionGrade {
  const all = evidenceSets(w); const work = working(all);
  const durationMin = Math.max(0, (Date.parse(w.end_time) - Date.parse(w.start_time)) / 60000);
  const volume = work.reduce((a, s) => a + s.volumeLbs, 0);
  const kind = classifySession(w, templates);
  const cSets = cardioSets(w, templates);
  const distanceMiles = round(cSets.reduce((a, s) => a + (s.distanceMiles ?? 0), 0), 2);
  const t0 = Date.parse(w.start_time);
  const inWindow = history.filter(h => { const d = Date.parse(h.start_time); return d <= t0 && d >= t0 - 28 * 864e5; });
  const liftCount = inWindow.filter(h => classifySession(h, templates) !== "cardio").length;
  const cardioCount = inWindow.filter(h => classifySession(h, templates) !== "lifting").length;
  const lines: GradeLine[] = [];
  if (kind === "cardio") {
    const evidence = cSets.length ? cSets : work;
    lines.push({ key: "session-type", label: "Session type", value: "Cardio / walk", note: "Graded on time and distance — not lifting volume, density, muscle split, or idle tail.", evidence });
    lines.push({ key: "duration", label: "Duration", value: `${round(durationMin)} min`, note: "Logged start to end.", evidence });
    lines.push({ key: "distance", label: "Distance", value: distanceMiles ? `${distanceMiles.toFixed(2)} mi` : "—", note: distanceMiles ? "Summed from Hevy distance stamps, converted to miles." : "Hevy stamped no distance for this session.", evidence });
    if (distanceMiles && durationMin) lines.push({ key: "pace", label: "Pace", value: `${round(durationMin / distanceMiles, 1)} min/mi`, note: "Logged duration over stamped distance; stops are inside that number.", evidence });
    lines.push({ key: "consistency", label: "Consistency", value: history.length ? `${cardioCount} cardio / 28 days` : "—", note: history.length ? `Cardio counted separately from lifting (${liftCount} lifting / 28 days).` : "Sync history to grade consistency.", evidence: [] });
    const priors = history.filter(h => h.id !== w.id && h.title === w.title && Date.parse(h.start_time) < t0).sort((a, b) => Date.parse(b.start_time) - Date.parse(a.start_time)).slice(0, 3);
    let trendVal = "—"; let trendNote = "Not enough same-title cardio history.";
    if (priors.length >= 2) {
      const priorDist = priors.map(h => cardioSets(h, templates).reduce((a, s) => a + (s.distanceMiles ?? 0), 0));
      const useDist = distanceMiles > 0 && priorDist.every(d => d > 0);
      const cur = useDist ? distanceMiles : durationMin;
      const vals = useDist ? priorDist : priors.map(h => Math.max(0, (Date.parse(h.end_time) - Date.parse(h.start_time)) / 60000));
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      const pct = avg ? ((cur - avg) / avg) * 100 : 0;
      trendVal = `${pct >= 0 ? "+" : ""}${round(pct, 1)}% vs prior ${priors.length}`;
      trendNote = `${useDist ? "Distance" : "Duration"} against recent same-title sessions. Conditions first — route, stops, and weather are not in Hevy.`;
    }
    lines.push({ key: "cardio-trend", label: "Cardio trend", value: trendVal, note: trendNote, evidence });
    return { workoutId: w.id, title: w.title, date: w.start_time, durationMin: round(durationMin), kind, lines, flags: [], totalVolumeLbs: 0, workingSets: work.length, distanceMiles };
  }
  lines.push({ key: "volume", label: "Volume", value: `${Math.round(volume).toLocaleString()} lbs`, note: `${work.length} working sets. Warmups excluded.`, evidence: work });
  lines.push({ key: "density", label: "Density", value: durationMin ? `${Math.round(volume / durationMin).toLocaleString()} lbs/min` : "—", note: durationMin ? `Over ${round(durationMin)} min logged duration.` : "No usable duration stamped.", evidence: work });
  if (kind === "mixed") lines.push({ key: "cardio", label: "Cardio portion", value: distanceMiles ? `${distanceMiles.toFixed(2)} mi` : `${cSets.length} cardio set(s)`, note: "Cardio stamped inside a lifting session; kept out of volume and muscle split.", evidence: cSets });
  // RPE creep: per exercise first vs last working set with RPE
  const creepEvidence: EvidenceSet[] = []; let creepNote = "No exercise has two RPE-stamped working sets."; let creepVal = "—";
  const byEx = new Map<string, EvidenceSet[]>();
  work.filter(s => s.rpe != null).forEach(s => byEx.set(s.exercise, [...(byEx.get(s.exercise) ?? []), s]));
  let worst = -Infinity; let worstEx = "";
  for (const [ex, sets] of byEx) if (sets.length >= 2) { const d = (sets[sets.length - 1].rpe! - sets[0].rpe!); if (d > worst) { worst = d; worstEx = ex; creepEvidence.length = 0; creepEvidence.push(sets[0], sets[sets.length - 1]); } }
  if (worst > -Infinity) { creepVal = `${worst >= 0 ? "+" : ""}${round(worst, 1)} RPE`; creepNote = `${worstEx}: first to last RPE-stamped working set.`; }
  lines.push({ key: "rpe-creep", label: "RPE creep", value: creepVal, note: creepNote, evidence: creepEvidence });
  // Muscle split by volume, primary group; fallback title keyword
  const split = new Map<string, number>();
  for (const ex of w.exercises ?? []) {
    const t = templates.get(ex.exercise_template_id);
    const group = (t?.primary_muscle_group ?? "unmapped").replace(/_/g, " ");
    const v = (ex.sets ?? []).filter(s => s.type !== "warmup").reduce((a, s) => a + (s.weight_kg && s.reps ? kgToLbs(s.weight_kg) * s.reps : 0), 0);
    split.set(group, (split.get(group) ?? 0) + v);
  }
  const splitEntries = [...split.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const splitTotal = splitEntries.reduce((a, [, v]) => a + v, 0);
  let assigned = 0;
  const splitText = splitEntries.map(([g, v], i) => { const pct = i === splitEntries.length - 1 ? 100 - assigned : Math.round((v / splitTotal) * 100); assigned += pct; return `${g} ${pct}%`; }).join(" · ") || "No weighted volume to split.";
  lines.push({ key: "muscle-split", label: "Muscle split", value: splitText, note: "By working-set volume, primary muscle group from Hevy templates.", evidence: work });
  // Idle tail estimate: duration beyond 3 min/set allowance is flagged, not asserted
  const allowance = work.length * 3; const tail = Math.max(0, durationMin - allowance);
  lines.push({ key: "idle-tail", label: "Idle tail (est.)", value: `${round(tail)} min`, note: `Logged duration minus a 3 min/working-set allowance (${round(durationMin)} − ${allowance}). Estimate only — Hevy stamps no per-set times.`, evidence: work });
  // Consistency: sessions in prior 28 days including this
  const t = t0;
  lines.push({ key: "consistency", label: "Consistency", value: history.length ? `${liftCount} lifting / 28 days` : "—", note: history.length ? `Lifting counted separately from cardio (${cardioCount} cardio / 28 days).` : "Sync history to grade consistency.", evidence: [] });
  // Plateau: same-title prior sessions volume trend
  const priors = history.filter(h => h.id !== w.id && h.title === w.title && Date.parse(h.start_time) < t).sort((a, b) => Date.parse(b.start_time) - Date.parse(a.start_time)).slice(0, 3);
  let plateau = "Not enough same-title history."; let pVal = "—";
  if (priors.length >= 2) {
    const vols = priors.map(p => working(evidenceSets(p)).reduce((a, s) => a + s.volumeLbs, 0));
    const avg = vols.reduce((a, b) => a + b, 0) / vols.length;
    const pct = avg ? ((volume - avg) / avg) * 100 : 0;
    pVal = `${pct >= 0 ? "+" : ""}${round(pct, 1)}% vs prior ${priors.length}`;
    plateau = Math.abs(pct) < 3 ? "Flat against recent same-title sessions — plateau signal, not a verdict." : pct > 0 ? "Above recent same-title average." : "Below recent same-title average. Check conditions before concluding.";
  }
  lines.push({ key: "plateau", label: "Plateau signal", value: pVal, note: plateau, evidence: work });
  return { workoutId: w.id, title: w.title, date: w.start_time, durationMin: round(durationMin), kind, lines, flags: [], totalVolumeLbs: Math.round(volume), workingSets: work.length, distanceMiles };
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
export function matchesMovement(title: string, patterns: string[]): string | null {
  const t = norm(title);
  for (const p of patterns) { const np = norm(p); if (np && (t.includes(np) || np.split(" ").every(word => t.includes(word)))) return p; }
  return null;
}

export function guardrailFlags(w: HevyWorkout, profile: ConstraintProfile): Flag[] {
  const flags: Flag[] = []; const all = evidenceSets(w); const work = working(all);
  for (const ex of w.exercises ?? []) {
    const title = ex.title ?? ex.exercise_template_id;
    const sets = all.filter(s => s.exercise === title);
    const avoid = matchesMovement(title, profile.avoid);
    if (avoid) flags.push({ level: "STOP", rule: "Avoid list", detail: `${title} matches your avoid entry “${avoid}”. Outside your stated limits.`, evidence: sets });
    const modify = matchesMovement(title, profile.modify);
    if (modify && !avoid) flags.push({ level: "CAUTION", rule: "Modify list", detail: `${title} matches your modify entry “${modify}”. Confirm the modification you intended was used.`, evidence: sets });
  }
  const overRpe = work.filter(s => s.rpe != null && s.rpe > profile.maxRpe);
  if (overRpe.length) flags.push({ level: "CAUTION", rule: `Max RPE ${profile.maxRpe}`, detail: `${overRpe.length} working set(s) stamped above your max RPE.`, evidence: overRpe });
  if (profile.noFailure) { const f = work.filter(s => s.type === "failure"); if (f.length) flags.push({ level: "STOP", rule: "No-failure rule", detail: `${f.length} set(s) logged as failure type.`, evidence: f }); }
  if (profile.equipmentLimitLbs != null) { const heavy = work.filter(s => s.weightLbs != null && s.weightLbs > profile.equipmentLimitLbs!); if (heavy.length) flags.push({ level: "NOTE", rule: `Equipment limit ${profile.equipmentLimitLbs} lbs`, detail: `${heavy.length} set(s) above your stated equipment limit — check whether that was a different implement.`, evidence: heavy }); }
  if (profile.valsalvaCaution) { const hard = work.filter(s => (s.rpe ?? 0) >= 9); if (hard.length) flags.push({ level: "CAUTION", rule: "Valsalva caution", detail: "RPE 9+ sets usually mean maximal bracing. Your profile flags breath-hold strain for review — this app cannot measure breathing.", evidence: hard }); }
  if (!flags.length) flags.push({ level: "NOTE", rule: "Guardrails", detail: "No flags. Within your stated limits on the data Hevy stamps — that is not a medical clearance.", evidence: [] });
  return flags;
}
export function gradeWithGuardrails(w: HevyWorkout, templates: Map<string, ExerciseTemplate>, profile: ConstraintProfile, history: HevyWorkout[] = []): SessionGrade {
  const g = gradeSession(w, templates, history); g.flags = guardrailFlags(w, profile); return g;
}
