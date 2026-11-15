import { angleDeg, LM } from '../utils/geometry';
import { EXERCISES, ExerciseId, FEATURE_NAMES, FEATURE_TRIPLETS, FEATURE_VECTOR_ORDER } from '../data/exercises';
import { MIN_REP_MS, MIN_VISIBILITY, SMOOTHING_ALPHA } from './models';

export type Features = Record<string, number | null>;
export type Evaluation = { ok: boolean; messages: string[]; badJoints: Set<number>; visible: boolean };

/** `aspect` = view width / height, because landmarks are normalized to the view box. */
export function computeFeatures(lms: LM[], aspect: number): Features {
  const f: Features = {};
  for (const name of FEATURE_NAMES) {
    const [a, b, c] = FEATURE_TRIPLETS[name];
    for (const [side, off] of [['l', 0], ['r', 1]] as const) {
      const p = [lms[a + off], lms[b + off], lms[c + off]];
      f[`${name}_${side}`] = p.every(q => q.v >= MIN_VISIBILITY) ? angleDeg(p[0], p[1], p[2], aspect) : null;
    }
    if (f[`${name}_l`] == null) f[`${name}_l`] = f[`${name}_r`];
    if (f[`${name}_r`] == null) f[`${name}_r`] = f[`${name}_l`];
  }
  return f;
}

export const avgFeature = (f: Features, name: string): number | null => {
  const l = f[`${name}_l`], r = f[`${name}_r`];
  return l == null || r == null ? null : (l + r) / 2;
};

export function buildPostureInput(f: Features, exId: ExerciseId, exIds: string[]): Float32Array {
  const v = new Float32Array(FEATURE_VECTOR_ORDER.length + exIds.length);
  FEATURE_VECTOR_ORDER.forEach((k, i) => (v[i] = (f[k] ?? 90) / 180));
  v[FEATURE_VECTOR_ORDER.length + exIds.indexOf(exId)] = 1;
  return v;
}

export function evaluateRules(exId: ExerciseId, f: Features, lms: LM[]): Evaluation {
  const need = ['bicep_curls', 'shoulder_press'].includes(exId) ? [11, 12, 13, 14, 23, 24] : [11, 12, 23, 24, 25, 26, 27, 28];
  if (Math.min(...need.map(i => lms[i].v)) < MIN_VISIBILITY) {
    return { ok: false, messages: ['Step back so your full body is in frame'], badJoints: new Set(), visible: false };
  }
  const messages: string[] = [];
  const bad = new Set<number>();
  for (const rule of EXERCISES[exId].rules) {
    const [a, b, c] = FEATURE_TRIPLETS[rule.feature];
    let violated = false;
    for (const [side, off] of [['l', 0], ['r', 1]] as const) {
      const val = f[`${rule.feature}_${side}`];
      if (val == null) continue;
      if ((rule.min != null && val < rule.min) || (rule.max != null && val > rule.max)) {
        violated = true;
        [a, b, c].forEach(i => bad.add(i + off));
      }
    }
    if (violated) messages.push(rule.msg);
  }
  return { ok: messages.length === 0, messages, badJoints: bad, visible: true };
}

/** Requires N consecutive bad frames before reporting "bad" (stops colour flicker). */
export class Debouncer {
  private bad = 0;
  constructor(private n = 3) {}
  push(isBad: boolean) { this.bad = isBad ? this.bad + 1 : 0; return this.bad >= this.n; }
  reset() { this.bad = 0; }
}

/** Exponential moving average on landmark positions: removes jitter so angles and reps are stable. */
export class Smoother {
  private prev: LM[] | null = null;
  apply(lms: LM[]): LM[] {
    const a = SMOOTHING_ALPHA;
    const out = lms.map((l, i) => {
      const p = this.prev?.[i];
      return p && p.v >= MIN_VISIBILITY && l.v >= MIN_VISIBILITY
        ? { x: p.x + a * (l.x - p.x), y: p.y + a * (l.y - p.y), v: l.v }
        : l;
    });
    this.prev = out;
    return out;
  }
  reset() { this.prev = null; }
}

export type RepEvent = 'rep' | 'shallow' | null;

/**
 * One rep = angle drops below `low`, then rises back above `high`.
 * Returns 'shallow' when the person dipped noticeably but never reached `low`.
 */
export class RepCounter {
  count = 0;
  private state: 'low' | 'high' | null = null;
  private minSeen = 999;
  private lastRepAt = 0;
  update(value: number | null, low: number, high: number, now: number): RepEvent {
    if (value == null) return null;
    this.minSeen = Math.min(this.minSeen, value);
    if (value < low) { this.state = 'low'; return null; }
    if (value > high) {
      let ev: RepEvent = null;
      if (this.state === 'low') {
        if (now - this.lastRepAt >= MIN_REP_MS) { this.count++; this.lastRepAt = now; ev = 'rep'; }
      } else if (this.state === 'high' && this.minSeen < high - 25 && this.minSeen >= low) {
        ev = 'shallow';
      }
      this.state = 'high';
      this.minSeen = 999;
      return ev;
    }
    return null;
  }
  reset() { this.count = 0; this.state = null; this.minSeen = 999; this.lastRepAt = 0; }
}
