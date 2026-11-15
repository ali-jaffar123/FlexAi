export type Sex = 'male' | 'female';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';

export const ACTIVITY_MULT: Record<Activity, number> = {
  sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9,
};

/** Mifflin-St Jeor */
export function bmr(weightKg: number, heightCm: number, age: number, sex: Sex): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
}
export const tdee = (bmrVal: number, a: Activity) => bmrVal * ACTIVITY_MULT[a];

/** kcal = MET x kg x hours */
export const workoutKcal = (met: number, weightKg: number, seconds: number) =>
  met * weightKg * (seconds / 3600);
