import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Activity, Sex } from '../utils/calories';

export type Profile = { heightCm: number; weightKg: number; age: number; sex: Sex; activity: Activity; /** daily workout kcal target */ goalKcal?: number };
export type WorkoutLog = { id: string; exerciseId: string; date: string; seconds: number; reps: number; kcal: number };

type State = {
  profile: Profile;
  workouts: WorkoutLog[];
  setProfile: (p: Partial<Profile>) => void;
  addWorkout: (w: WorkoutLog) => void;
};

export const useAppStore = create<State>()(
  persist(
    set => ({
      profile: { heightCm: 175, weightKg: 70, age: 22, sex: 'male', activity: 'moderate' },
      workouts: [],
      setProfile: p => set(s => ({ profile: { ...s.profile, ...p } })),
      addWorkout: w => set(s => ({ workouts: [w, ...s.workouts] })),
    }),
    { name: 'athletix-store', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
