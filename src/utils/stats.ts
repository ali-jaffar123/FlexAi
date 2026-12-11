import type { WorkoutLog } from '../store/useAppStore';

const key = (d: Date) => d.toDateString();
const DAY = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export type DayStat = { label: string; kcal: number; minutes: number; reps: number; count: number; today: boolean };

/** Per-day totals for the last n days (oldest first). */
export function lastDays(ws: WorkoutLog[], n = 7): DayStat[] {
  const out: DayStat[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const day = ws.filter(w => key(new Date(w.date)) === key(d));
    out.push({
      label: DAY[d.getDay()],
      kcal: day.reduce((a, w) => a + w.kcal, 0),
      minutes: Math.round(day.reduce((a, w) => a + w.seconds, 0) / 60),
      reps: day.reduce((a, w) => a + w.reps, 0),
      count: day.length,
      today: i === 0,
    });
  }
  return out;
}

/** Consecutive days (ending today or yesterday) with at least one workout. */
export function streak(ws: WorkoutLog[]): number {
  const days = new Set(ws.map(w => key(new Date(w.date))));
  const d = new Date();
  if (!days.has(key(d))) d.setDate(d.getDate() - 1);
  let s = 0;
  while (days.has(key(d))) { s++; d.setDate(d.getDate() - 1); }
  return s;
}

export function relativeDay(iso: string): string {
  const d = new Date(iso);
  const t = new Date();
  if (key(d) === key(t)) return 'Today';
  t.setDate(t.getDate() - 1);
  if (key(d) === key(t)) return 'Yesterday';
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
