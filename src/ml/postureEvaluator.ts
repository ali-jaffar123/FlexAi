import { angleDeg, LM } from '../utils/geometry';
import { ExerciseId, FEATURE_NAMES, FEATURE_TRIPLETS, FEATURE_VECTOR_ORDER } from '../data/exercises';
import { MIN_REP_MS, MIN_VISIBILITY, SMOOTHING_ALPHA, TOLERANCE } from './models';

export type Features = Record<string, number | null>;

/* ------------------------------------------------------------------------------------------------
 * Joint angles (unchanged) - used by the rep counter, the avatar comparison and the posture model
 * ---------------------------------------------------------------------------------------------- */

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

/* ------------------------------------------------------------------------------------------------
 * Body metrics: everything the form checks need, computed once per frame.
 * Beyond the 5 joint angles this adds: trunk lean, shoulder tilt, upper-arm tilt, wrist side-of-body
 * (catches crossed arms), knee cave-in, hip sag/pike, left/right symmetry...
 * ---------------------------------------------------------------------------------------------- */

type P = { x: number; y: number };
const pt = (l: LM, aspect: number): P => ({ x: l.x * aspect, y: l.y });
const mid = (a: P, b: P): P => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
const deg = (r: number) => (r * 180) / Math.PI;
const seen = (lms: LM[], ...ids: number[]) => ids.every(i => lms[i].v >= MIN_VISIBILITY);

type Pair = [number | null, number | null]; // [left (landmark 11/13/15...), right (12/14/16...)]

export type Metrics = {
  f: Features;
  /** 'front' = person faces the camera, 'side' = camera sees them from the side */
  view: 'front' | 'side';
  /** torso angle from vertical (front view: sideways lean, side view: forward/back lean) */
  trunkLean: number | null;
  /** shoulder line angle from horizontal */
  shoulderTilt: number | null;
  /** upper arm angle from straight-down (0 = elbow pinned to the side) */
  upperArmTilt: Pair;
  /** projected upper-arm length / shoulder width. Drops when the elbow swings toward/away from the camera */
  upperArmRatio: Pair;
  /** wrist position relative to the body midline in shoulder-widths. ~0.5 = over own shoulder, <0 = crossed over */
  wristSide: Pair;
  /** |wrist.x - elbow.x| in shoulder-widths (forearm vertical => ~0) */
  forearmLean: Pair;
  /** knee distance / ankle distance. Small = knees caving in */
  kneeRatio: number | null;
  /** hip height vs the shoulder-ankle line, as a fraction of body length. + = piking up, - = sagging */
  hipLineDev: number | null;
};

export function computeMetrics(lms: LM[], aspect: number, f: Features): Metrics {
  const P = (i: number) => pt(lms[i], aspect);
  const hasSh = seen(lms, 11, 12);
  const hasHip = seen(lms, 23, 24);
  const shoulderW = hasSh ? dist(P(11), P(12)) : null;

  // ---- which way is the person facing the camera? ----
  let view: 'front' | 'side' = 'front';
  if (shoulderW != null && hasHip) {
    const torso = dist(mid(P(11), P(12)), mid(P(23), P(24)));
    view = torso > 0 && shoulderW / torso >= 0.5 ? 'front' : 'side';
  } else if (shoulderW != null) {
    view = shoulderW >= 0.09 ? 'front' : 'side';
  }

  // ---- torso lean ----
  let trunkLean: number | null = null;
  if (hasSh && hasHip) {
    const s = mid(P(11), P(12)), h = mid(P(23), P(24));
    trunkLean = deg(Math.atan2(Math.abs(s.x - h.x), h.y - s.y));
  }

  // ---- shoulder tilt ----
  let shoulderTilt: number | null = null;
  if (hasSh) {
    const a = Math.abs(deg(Math.atan2(P(12).y - P(11).y, P(12).x - P(11).x)));
    shoulderTilt = a > 90 ? 180 - a : a;
  }

  // ---- per-arm metrics ----
  const upperArmTilt: Pair = [null, null];
  const upperArmRatio: Pair = [null, null];
  const wristSide: Pair = [null, null];
  const forearmLean: Pair = [null, null];
  const orient = hasSh ? (P(11).x >= P(12).x ? 1 : -1) : 1; // +1 when landmark 11 is on the image's right
  const midX = hasSh ? (P(11).x + P(12).x) / 2 : 0;
  ([0, 1] as const).forEach(s => {
    const sh = 11 + s, el = 13 + s, wr = 15 + s;
    if (seen(lms, sh, el)) {
      const v = { x: P(el).x - P(sh).x, y: P(el).y - P(sh).y };
      const len = Math.hypot(v.x, v.y);
      if (len > 0) upperArmTilt[s] = deg(Math.acos(Math.max(-1, Math.min(1, v.y / len))));
      if (shoulderW) upperArmRatio[s] = len / shoulderW;
    }
    if (seen(lms, wr) && shoulderW) {
      const sign = s === 0 ? orient : -orient;
      wristSide[s] = (sign * (P(wr).x - midX)) / shoulderW;
    }
    if (seen(lms, el, wr) && shoulderW) forearmLean[s] = Math.abs(P(wr).x - P(el).x) / shoulderW;
  });

  // ---- knees caving in (needs a real stance width to be meaningful) ----
  let kneeRatio: number | null = null;
  if (seen(lms, 25, 26, 27, 28) && shoulderW) {
    const ankleW = dist(P(27), P(28));
    if (ankleW > 0.5 * shoulderW) kneeRatio = dist(P(25), P(26)) / ankleW;
  }

  // ---- hips sagging / piking (horizontal-body exercises) ----
  let hipLineDev: number | null = null;
  if (seen(lms, 11, 12, 23, 24, 27, 28)) {
    const S = mid(P(11), P(12)), H = mid(P(23), P(24)), A = mid(P(27), P(28));
    const body = dist(S, A);
    if (body > 0 && Math.abs(A.x - S.x) > 0.6 * body) {
      const yLine = S.y + ((H.x - S.x) * (A.y - S.y)) / (A.x - S.x);
      hipLineDev = (yLine - H.y) / body;
    }
  }

  return { f, view, trunkLean, shoulderTilt, upperArmTilt, upperArmRatio, wristSide, forearmLean, kneeRatio, hipLineDev };
}

/* ------------------------------------------------------------------------------------------------
 * Grading helpers.  0 = good (green), 1 = slightly off (amber), 2 = wrong (red)
 * `good` is the edge of perfect form, `warn` the edge of "slightly off". The amber band is scaled by TOLERANCE.
 * ---------------------------------------------------------------------------------------------- */
type Sev = 0 | 1 | 2;
const atMost = (v: number, good: number, warn: number): Sev =>
  v <= good ? 0 : v <= good + (warn - good) * TOLERANCE ? 1 : 2;
const atLeast = (v: number, good: number, warn: number): Sev =>
  v >= good ? 0 : v >= good - (good - warn) * TOLERANCE ? 1 : 2;

type Add = (sev: Sev, msg: string, joints: number[]) => void;
type Check = (m: Metrics, add: Add) => void;

const SIDES = [0, 1] as const;
const ARM = (s: 0 | 1) => [11 + s, 13 + s, 15 + s];
const LEG = (s: 0 | 1) => [23 + s, 25 + s, 27 + s];
const TORSO = [11, 12, 23, 24];
const ALL_ARMS = [...ARM(0), ...ARM(1)];
const ALL_LEGS = [...LEG(0), ...LEG(1)];
const n = <T,>(v: T | null | undefined): v is T => v != null;

/** Shared checks ------------------------------------------------------------------------------- */
const leanCheck = (g: number, w: number, msg: string, sideMsg?: string): Check => (m, add) => {
  if (m.trunkLean == null) return;
  add(atMost(m.trunkLean, g, w), m.view === 'front' && sideMsg ? sideMsg : msg, TORSO);
};
const shouldersLevel = (g = 6, w = 12): Check => (m, add) => {
  if (m.shoulderTilt != null && m.view === 'front') add(atMost(m.shoulderTilt, g, w), 'Keep your shoulders level', [11, 12]);
};
const armsSymmetric = (g: number, w: number, msg: string): Check => (m, add) => {
  const l = m.f.elbow_l, r = m.f.elbow_r;
  if (m.view === 'front' && n(l) && n(r)) add(atMost(Math.abs(l - r), g, w), msg, ALL_ARMS);
};
const kneeCave: Check = (m, add) => {
  const k = avgFeature(m.f, 'knee');
  if (m.view === 'front' && m.kneeRatio != null && k != null && k < 168) { // front view foreshortens the knee angle, so only skip when legs are fully straight
    add(atLeast(m.kneeRatio, 0.85, 0.65), 'Knees caving in - push them out over your toes', [25, 26, 27, 28]);
  }
};
const kneesEven = (g: number, w: number): Check => (m, add) => {
  const l = m.f.knee_l, r = m.f.knee_r;
  if (m.view === 'front' && n(l) && n(r)) add(atMost(Math.abs(l - r), g, w), 'Keep your weight even - do not shift to one side', ALL_LEGS);
};
const bodyLine: Check = (m, add) => {
  const dev = m.hipLineDev;
  if (dev != null) {
    const s = atMost(Math.abs(dev), 0.04, 0.08);
    add(s, dev < 0 ? 'Hips sagging - squeeze your core and glutes' : 'Hips too high - lower them into one straight line', [11, 12, 23, 24, 27, 28]);
  } else {
    const hip = avgFeature(m.f, 'hip');
    if (hip != null) add(atLeast(hip, 165, 152), 'Keep your body in a straight line', [23, 24]);
  }
};
const legsStraight = (g = 160, w = 148): Check => (m, add) => {
  const k = avgFeature(m.f, 'knee');
  if (k != null) add(atLeast(k, g, w), 'Keep your legs straight', ALL_LEGS);
};

/** Per-exercise checks ------------------------------------------------------------------------- */
const CHECKS: Record<ExerciseId, Check[]> = {
  bicep_curls: [
    // arms crossing the body (hands must stay on their own side)
    (m, add) => {
      if (m.view !== 'front') return;
      SIDES.forEach(s => {
        const w = m.wristSide[s];
        if (w != null) add(atLeast(w, 0.25, 0.1), 'Arms crossing - keep each hand on its own side', ARM(s));
      });
    },
    // elbow pinned to the side
    (m, add) => SIDES.forEach(s => {
      const t = m.upperArmTilt[s];
      if (t != null) add(atMost(t, 20, 32), 'Pin your elbows to your sides - do not swing', ARM(s));
    }),
    // elbow drifting toward the camera (front view foreshortens the upper arm)
    (m, add) => {
      if (m.view !== 'front') return;
      SIDES.forEach(s => {
        const r = m.upperArmRatio[s];
        if (r != null) add(Math.min(1, atLeast(r, 0.6, 0.45)) as Sev, 'Elbow drifting forward - keep it beside your ribs', ARM(s));
      });
    },
    leanCheck(8, 15, "Do not lean back - keep your torso still", 'Do not lean sideways - keep your torso still'),
    shouldersLevel(),
  ],

  shoulder_press: [
    leanCheck(8, 15, "Do not arch your back - brace your core", 'Do not lean sideways while pressing'),
    armsSymmetric(20, 35, 'Press both arms evenly'),
    (m, add) => {
      if (m.view !== 'front') return;
      SIDES.forEach(s => {
        const d = m.forearmLean[s];
        if (d != null) add(atMost(d, 0.25, 0.45), 'Keep your wrists stacked over your elbows', ARM(s));
      });
    },
    shouldersLevel(),
  ],

  squat: [
    leanCheck(50, 62, "Chest up - you are leaning too far forward", 'Do not lean or shift sideways'),
    (m, add) => {
      const k = avgFeature(m.f, 'knee');
      if (k != null) add(atLeast(k, 62, 50), 'Too deep - control the descent', ALL_LEGS);
    },
    kneeCave,
    kneesEven(15, 30),
  ],

  lunges: [
    leanCheck(10, 18, 'Keep your torso upright', 'Keep your torso upright - do not lean sideways'),
    (m, add) => {
      const l = m.f.knee_l, r = m.f.knee_r;
      if (n(l) && n(r)) add(atLeast(Math.min(l, r), 80, 65), 'Do not drop too low - stop around 90 degrees', ALL_LEGS);
    },
    kneeCave,
    shouldersLevel(8, 14),
  ],

  deadlifts: [
    (m, add) => {
      const k = avgFeature(m.f, 'knee');
      if (k != null) add(atLeast(k, 120, 105), 'Hinge at the hips - do not squat the weight', ALL_LEGS);
    },
    (m, add) => {
      if (m.view === 'front' && m.trunkLean != null) add(atMost(m.trunkLean, 8, 15), 'Do not lean sideways - keep the bar level', TORSO);
    },
    shouldersLevel(),
    kneesEven(15, 30),
  ],

  push_up: [
    bodyLine,
    legsStraight(),
    armsSymmetric(20, 35, 'Lower both arms evenly'),
  ],

  plank: [
    bodyLine,
    legsStraight(165, 155),
  ],

  jumping_jacks: [
    (m, add) => {
      const l = m.f.elbow_l, r = m.f.elbow_r;
      if (n(l) && n(r)) add(atLeast(Math.min(l, r), 155, 140), 'Keep your arms straight', ALL_ARMS);
    },
    (m, add) => {
      const l = m.f.shoulder_l, r = m.f.shoulder_r;
      if (m.view === 'front' && n(l) && n(r)) add(atMost(Math.abs(l - r), 20, 35), 'Raise both arms together', ALL_ARMS);
    },
    leanCheck(10, 18, 'Stay tall - do not lean forward', 'Stay tall - do not lean sideways'),
  ],

  russian_twists: [
    (m, add) => {
      const h = avgFeature(m.f, 'hip');
      if (h == null) return;
      if (h > 130) add(h <= 130 + (145 - 130) * TOLERANCE ? 1 : 2, 'Lean back a little more - hold the V-sit', [11, 12, 23, 24]);
      else if (h < 80) add(h >= 80 - (80 - 68) * TOLERANCE ? 1 : 2, 'Open your chest - do not hunch forward', [11, 12, 23, 24]);
      else add(0, '', []);
    },
  ],

  pull_ups: [
    (m, add) => {
      const h = avgFeature(m.f, 'hip');
      if (h != null) add(atLeast(h, 165, 150), 'Do not kip - keep your body straight', [23, 24, 25, 26]);
    },
    leanCheck(12, 22, 'Stop swinging - stay controlled', 'Stop swinging sideways'),
    armsSymmetric(25, 40, 'Pull evenly with both arms'),
    shouldersLevel(),
  ],
};

/* ------------------------------------------------------------------------------------------------
 * Evaluation
 * ---------------------------------------------------------------------------------------------- */

export type FormStatus = 'good' | 'warn' | 'bad' | 'unseen';
export type Evaluation = {
  status: FormStatus;
  /** convenience: false when red or the body is not fully visible */
  ok: boolean;
  /** 0-100 */
  score: number;
  /** red issues first, then amber ones */
  messages: string[];
  badJoints: Set<number>;
  warnJoints: Set<number>;
  visible: boolean;
};

/** Joints that must be genuinely inside the camera view for this exercise to be judged. */
const UPPER = [11, 12, 13, 14, 15, 16];
const FULL = [11, 12, 23, 24, 25, 26, 27, 28];
const NEEDED: Record<ExerciseId, number[]> = {
  bicep_curls: UPPER,
  shoulder_press: UPPER,
  squat: FULL, lunges: FULL, deadlifts: FULL, push_up: FULL, plank: FULL, jumping_jacks: FULL,
  russian_twists: [11, 12, 23, 24, 25, 26], // seated: feet may be out of frame
  pull_ups: [11, 12, 23, 24, 25, 26],
};

export function evaluateForm(exId: ExerciseId, f: Features, lms: LM[], aspect: number): Evaluation {
  const missing = NEEDED[exId].filter(i => lms[i].v < MIN_VISIBILITY);
  if (missing.length) {
    // v is forced to 0 for joints outside the picture (see WorkoutScreen), so this also catches "feet cut off"
    const msg = missing.some(i => i >= 25) ? 'Step back - your knees and feet must be inside the camera view'
      : missing.some(i => i >= 23) ? 'Step back - your hips must be inside the camera view'
      : 'Keep your arms and shoulders in frame';
    return { status: 'unseen', ok: false, score: 0, messages: [msg], badJoints: new Set(), warnJoints: new Set(), visible: false };
  }

  const m = computeMetrics(lms, aspect, f);
  const issues = new Map<string, { sev: Sev; joints: number[] }>();
  const add: Add = (sev, msg, joints) => {
    if (sev === 0 || !msg) return;
    const prev = issues.get(msg);
    if (!prev || prev.sev < sev) issues.set(msg, { sev, joints });
  };
  CHECKS[exId].forEach(c => c(m, add));

  const bad = new Set<number>(), warn = new Set<number>();
  const red: string[] = [], amber: string[] = [];
  let penalty = 0;
  issues.forEach(({ sev, joints }, msg) => {
    if (sev === 2) { red.push(msg); penalty += 30; joints.forEach(j => bad.add(j)); }
    else { amber.push(msg); penalty += 12; joints.forEach(j => warn.add(j)); }
  });
  bad.forEach(j => warn.delete(j));

  const status: FormStatus = red.length ? 'bad' : amber.length ? 'warn' : 'good';
  return {
    status, ok: status !== 'bad', score: Math.max(0, 100 - penalty),
    messages: [...red, ...amber], badJoints: bad, warnJoints: warn, visible: true,
  };
}

/**
 * Stops the colour flickering: needs 3 consecutive worse frames to escalate (green->amber->red) and
 * 5 consecutive better frames to relax again. Severity: 0 good, 1 amber, 2 red.
 */
export class StatusFilter {
  current: Sev = 0;
  private cand: Sev = 0;
  private count = 0;
  push(sev: Sev): Sev {
    if (sev === this.current) { this.cand = sev; this.count = 0; return this.current; }
    if (sev === this.cand) this.count++; else { this.cand = sev; this.count = 1; }
    if (this.count >= (sev > this.current ? 3 : 5)) { this.current = sev; this.count = 0; }
    return this.current;
  }
  reset() { this.current = 0; this.cand = 0; this.count = 0; }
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
      } else if (this.state === 'high' && this.minSeen < high - 15 && this.minSeen >= low) {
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
