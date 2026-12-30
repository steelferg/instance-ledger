export interface HevySet { index?: number; type?: string; weight_kg?: number | null; reps?: number | null; distance_meters?: number | null; duration_seconds?: number | null; rpe?: number | null; rep_range?: { start: number; end: number } | null; custom_metric?: number | null }
export interface HevyExercise { index?: number; title?: string; notes?: string | null; exercise_template_id: string; supersets_id?: number | null; superset_id?: number | null; rest_seconds?: number | null; sets: HevySet[] }
export interface HevyWorkout { id: string; title: string; description?: string | null; start_time: string; end_time: string; exercises: HevyExercise[]; routine_id?: string | null }
export interface HevyRoutine { id: string; title: string; exercises: HevyExercise[]; folder_id?: number | null }
export interface ExerciseTemplate { id: string; title: string; type?: string; primary_muscle_group?: string; secondary_muscle_groups?: string[]; equipment?: string; equipment_category?: string; is_custom?: boolean }
export interface ConstraintProfile {
  tags: string[]; avoid: string[]; modify: string[]; maxRpe: number; noFailure: boolean;
  valsalvaCaution: boolean; restFloorSeconds: number; symptomStopRules: string[];
  equipmentLimitLbs: number | null; soloRule: boolean; clinicianSet: boolean;
}
export const defaultProfile: ConstraintProfile = {
  tags: ["hernia-aware", "heart-condition-aware"], avoid: [], modify: ["overhead press"],
  maxRpe: 8, noFailure: true, valsalvaCaution: true, restFloorSeconds: 90,
  symptomStopRules: ["Chest pain or pressure", "Dizziness or near-faint", "Sharp groin/abdominal pain or a bulge that will not reduce", "Unusual shortness of breath"],
  equipmentLimitLbs: 64, soloRule: true, clinicianSet: false,
};
export interface EvidenceSet { exercise: string; setIndex: number; type: string; weightLbs: number | null; reps: number | null; rpe: number | null; volumeLbs: number; distanceMiles: number | null; durationSeconds: number | null }
export type SessionKind = "lifting" | "cardio" | "mixed";
export interface GradeLine { key: string; label: string; value: string; note: string; evidence: EvidenceSet[] }
export interface Flag { level: "STOP" | "CAUTION" | "NOTE"; rule: string; detail: string; evidence: EvidenceSet[] }
export interface SessionGrade { workoutId: string; title: string; date: string; durationMin: number; kind: SessionKind; lines: GradeLine[]; flags: Flag[]; totalVolumeLbs: number; workingSets: number; distanceMiles: number }
