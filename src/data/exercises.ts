import CFG from '../config/exercise_config.json';

export type ExerciseId = keyof typeof CFG.exercises;
export type Rule = { feature: string; min?: number; max?: number; msg: string };
export type RepCfg = { feature: string; low: number; high: number } | null;
export type Exercise = { id: ExerciseId; name: string; met: number; hold: boolean; rep: RepCfg; rules: Rule[] };

export const FEATURE_NAMES: string[] = CFG.feature_order;
export const FEATURE_TRIPLETS = CFG.features as Record<string, number[]>;
/** Must match training: elbow_l, elbow_r, shoulder_l, shoulder_r, ... */
export const FEATURE_VECTOR_ORDER: string[] = CFG.feature_order.flatMap(n => [`${n}_l`, `${n}_r`]);
export const EXERCISE_IDS = Object.keys(CFG.exercises) as ExerciseId[];
export const EXERCISES: Record<ExerciseId, Exercise> = Object.fromEntries(
  EXERCISE_IDS.map(id => [id, { id, ...(CFG.exercises as any)[id] }]),
) as any;

/** Put trainer clips in assets/reference and register them, e.g. squat: require('../../assets/reference/squat.mp4') */
export const REFERENCE_VIDEOS: Record<ExerciseId, any | null> = {
  push_up: null, squat: null, lunges: null, plank: null, jumping_jacks: null,
  bicep_curls: null, shoulder_press: null, deadlifts: null, russian_twists: null, pull_ups: null,
};
