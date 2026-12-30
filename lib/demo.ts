import type { ExerciseTemplate, HevyWorkout } from "./types";
const lbs = (n: number) => n / 2.2046226218;
export const demoTemplates: ExerciseTemplate[] = [
  { id: "DEMO-BENCH", title: "Bench Press (Dumbbell)", primary_muscle_group: "chest", secondary_muscle_groups: ["triceps", "shoulders"] },
  { id: "DEMO-ROW", title: "Chest Supported Row (Dumbbell)", primary_muscle_group: "upper_back", secondary_muscle_groups: ["biceps"] },
  { id: "DEMO-OHP", title: "Seated Overhead Press (Dumbbell)", primary_muscle_group: "shoulders", secondary_muscle_groups: ["triceps"] },
  { id: "DEMO-CURL", title: "Bicep Curl (Dumbbell)", primary_muscle_group: "biceps", secondary_muscle_groups: [] },
  { id: "DEMO-WALK", title: "Walking", type: "cardio", primary_muscle_group: "cardio", secondary_muscle_groups: [] },
];
function session(id: string, daysAgo: number, bench: number, rpeLast: number): HevyWorkout {
  const start = new Date(Date.now() - daysAgo * 864e5); start.setHours(20, 0, 0, 0);
  const end = new Date(start.getTime() + 34 * 60000);
  return { id, title: "Upper — guardrail-aware", start_time: start.toISOString(), end_time: end.toISOString(), exercises: [
    { title: "Bench Press (Dumbbell)", exercise_template_id: "DEMO-BENCH", sets: [
      { type: "warmup", weight_kg: lbs(40), reps: 10, rpe: 6 },
      { type: "normal", weight_kg: lbs(bench), reps: 10, rpe: 7 },
      { type: "normal", weight_kg: lbs(bench), reps: 10, rpe: 7.5 },
      { type: "normal", weight_kg: lbs(bench), reps: 9, rpe: rpeLast }] },
    { title: "Chest Supported Row (Dumbbell)", exercise_template_id: "DEMO-ROW", sets: [
      { type: "normal", weight_kg: lbs(64), reps: 12, rpe: 7 },
      { type: "normal", weight_kg: lbs(64), reps: 12, rpe: 7.5 },
      { type: "normal", weight_kg: lbs(64), reps: 11, rpe: 8 }] },
    { title: "Seated Overhead Press (Dumbbell)", exercise_template_id: "DEMO-OHP", sets: [
      { type: "normal", weight_kg: lbs(40), reps: 10, rpe: 7 },
      { type: "normal", weight_kg: lbs(40), reps: 10, rpe: 8.5 }] },
    { title: "Bicep Curl (Dumbbell)", exercise_template_id: "DEMO-CURL", sets: [
      { type: "normal", weight_kg: lbs(30), reps: 12, rpe: 7 },
      { type: "normal", weight_kg: lbs(30), reps: 12, rpe: 7.5 }] },
  ] };
}
function walk(id: string, daysAgo: number, miles: number, minutes: number): HevyWorkout {
  const start = new Date(Date.now() - daysAgo * 864e5); start.setHours(7, 30, 0, 0);
  return { id, title: "Walking Silvia", start_time: start.toISOString(), end_time: new Date(start.getTime() + minutes * 60000).toISOString(),
    exercises: [{ title: "Walking", exercise_template_id: "DEMO-WALK", sets: [{ type: "normal", distance_meters: miles * 1609.344, duration_seconds: minutes * 60 }] }] };
}
export const demoWorkouts: HevyWorkout[] = [session("demo-3", 1, 64, 8.5), walk("demo-walk-2", 2, 1.19, 31), walk("demo-walk-1", 5, 1.05, 29), session("demo-2", 4, 64, 8), session("demo-1", 8, 60, 8), session("demo-0", 12, 60, 7.5)];
