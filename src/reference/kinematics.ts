/**
 * Procedural reference figures for the 10 exercises (no video assets needed).
 * Model space: x right, y UP, figure faces +x, ground at y = 0, ~1.75 units tall.
 * getFrame(exercise, u): u = 0 start position -> u = 1 peak of the movement.
 */
export type V = { x: number; y: number };
export type Bone = { a: V; b: V; far?: boolean };
export type Ring = { c: V; r: number };
export type Frame = { bones: Bone[]; head: V; rings: Ring[]; lines: Array<{ a: V; b: V }>; groundY?: number };

export const HEAD_R = 0.1;
const L = { torso: 0.52, thigh: 0.45, shin: 0.43, ua: 0.3, fa: 0.27, foot: 0.14, neck: 0.17 };
const D2R = Math.PI / 180;

const pol = (deg: number, len: number): V => ({ x: len * Math.cos(deg * D2R), y: len * Math.sin(deg * D2R) });
const add = (a: V, b: V): V => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a: V, b: V): V => ({ x: a.x - b.x, y: a.y - b.y });
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const lerpV = (a: V, b: V, u: number): V => ({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) });

/** Two-bone IK. bend=+1 puts the middle joint on the CCW side of root->target (knee forward for a leg pointing down). */
function ik(root: V, target: V, l1: number, l2: number, bend: 1 | -1): { mid: V; end: V } {
  const dx = target.x - root.x, dy = target.y - root.y;
  const dist = Math.max(Math.hypot(dx, dy), 1e-6);
  const d = Math.min(Math.max(dist, Math.abs(l1 - l2) + 1e-4), l1 + l2 - 1e-4);
  const ux = dx / dist, uy = dy / dist;
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
  return {
    mid: { x: root.x + ux * a - bend * uy * h, y: root.y + uy * a + bend * ux * h },
    end: { x: root.x + ux * d, y: root.y + uy * d },
  };
}

type ArmSpec = { ua: number; fa: number } | { target: V; bend: 1 | -1 };
function arm(shoulder: V, spec: ArmSpec): { elbow: V; wrist: V } {
  if ('ua' in spec) {
    const elbow = add(shoulder, pol(spec.ua, L.ua));
    return { elbow, wrist: add(elbow, pol(spec.fa, L.fa)) };
  }
  const r = ik(shoulder, spec.target, L.ua, L.fa, spec.bend);
  return { elbow: r.mid, wrist: r.end };
}

function leg(hip: V, ankle: V, far: boolean, bend: 1 | -1 = 1): Bone[] {
  const r = ik(hip, ankle, L.thigh, L.shin, bend);
  return [
    { a: hip, b: r.mid, far },
    { a: r.mid, b: r.end, far },
    { a: r.end, b: add(r.end, { x: L.foot, y: 0 }), far },
  ];
}

function limb(shoulder: V, spec: ArmSpec, far: boolean): { bones: Bone[]; wrist: V } {
  const { elbow, wrist } = arm(shoulder, spec);
  return { bones: [{ a: shoulder, b: elbow, far }, { a: elbow, b: wrist, far }], wrist };
}

interface SideSpec {
  pelvis: V; trunk: number; ankleN: V; ankleF: V; armN: ArmSpec; armF?: ArmSpec; plates?: boolean;
}
function sideFigure(s: SideSpec): Frame {
  const shoulder = add(s.pelvis, pol(s.trunk, L.torso));
  const head = add(shoulder, pol(s.trunk, L.neck));
  const far = limb(shoulder, s.armF ?? s.armN, true);
  const near = limb(shoulder, s.armN, false);
  const bones: Bone[] = [
    ...leg(s.pelvis, s.ankleF, true), ...far.bones,
    { a: s.pelvis, b: shoulder }, { a: shoulder, b: head },
    ...leg(s.pelvis, s.ankleN, false), ...near.bones,
  ];
  return { bones, head, rings: s.plates ? [{ c: near.wrist, r: 0.09 }] : [], lines: [], groundY: 0 };
}

const bone = (a: V, b: V, far = false): Bone => ({ a, b, far });

// ---------------- the 10 exercises ----------------
const FRAMES: Record<string, (u: number) => Frame> = {
  squat: u =>
    sideFigure({
      pelvis: lerpV({ x: 0, y: 0.875 }, { x: -0.3, y: 0.47 }, u),
      trunk: lerp(90, 52, u),
      ankleN: { x: 0, y: 0 }, ankleF: { x: -0.03, y: 0 },
      armN: { ua: 0, fa: 0 },
    }),

  lunges: u =>
    sideFigure({
      pelvis: lerpV({ x: 0, y: 0.8 }, { x: 0.0, y: 0.48 }, u),
      trunk: 88,
      ankleN: { x: 0.35, y: 0 }, ankleF: { x: -0.35, y: 0 },
      armN: { ua: -90, fa: -90 },
    }),

  bicep_curls: u =>
    sideFigure({
      pelvis: { x: 0, y: 0.875 }, trunk: 90,
      ankleN: { x: 0, y: 0 }, ankleF: { x: -0.03, y: 0 },
      armN: { ua: -88, fa: -88 + lerp(5, 150, u) },
    }),

  shoulder_press: u =>
    sideFigure({
      pelvis: { x: 0, y: 0.875 }, trunk: 90,
      ankleN: { x: 0, y: 0 }, ankleF: { x: -0.03, y: 0 },
      armN: { ua: lerp(-80, 88, u), fa: lerp(90, 92, u) },
    }),

  deadlifts: u =>
    sideFigure({
      pelvis: lerpV({ x: 0, y: 0.875 }, { x: -0.42, y: 0.72 }, u),
      trunk: lerp(90, 22, u),
      ankleN: { x: 0, y: 0 }, ankleF: { x: -0.03, y: 0 },
      armN: { ua: -90, fa: -90 }, plates: true,
    }),

  push_up: u => {
    const body = L.thigh + L.shin + L.torso;
    const ankle: V = { x: 0, y: 0.06 };
    const phiUp = Math.asin((L.ua + L.fa - ankle.y) / body) / D2R;
    const phiDown = Math.asin((0.17 - ankle.y) / body) / D2R;
    const phi = lerp(phiUp, phiDown, u);
    const knee = add(ankle, pol(phi, L.shin));
    const pelvis = add(ankle, pol(phi, L.shin + L.thigh));
    const shoulder = add(ankle, pol(phi, body));
    const head = add(shoulder, pol(phi, L.neck));
    const wristT: V = { x: body * Math.cos(phiUp * D2R), y: 0 };
    const far = limb(shoulder, { target: wristT, bend: -1 }, true);
    const near = limb(shoulder, { target: wristT, bend: -1 }, false);
    return {
      bones: [bone(ankle, knee), bone(knee, pelvis), bone(pelvis, shoulder), bone(shoulder, head), ...far.bones, ...near.bones],
      head, rings: [], lines: [], groundY: 0,
    };
  },

  plank: u => {
    const body = L.thigh + L.shin + L.torso;
    const ankle: V = { x: 0, y: 0.06 };
    const phi = 11.5 + 0.8 * u;
    const knee = add(ankle, pol(phi, L.shin));
    const pelvis = add(ankle, pol(phi, L.shin + L.thigh));
    const shoulder = add(ankle, pol(phi, body));
    const head = add(shoulder, pol(phi, L.neck));
    const elbow: V = { x: shoulder.x, y: shoulder.y - L.ua };
    const wrist: V = { x: elbow.x + L.fa, y: elbow.y };
    return {
      bones: [bone(ankle, knee), bone(knee, pelvis), bone(pelvis, shoulder), bone(shoulder, head), bone(shoulder, elbow), bone(elbow, wrist)],
      head, rings: [], lines: [], groundY: 0,
    };
  },

  jumping_jacks: u => {
    const stance = lerp(0.1, 0.34, u);
    const ankleR: V = { x: stance, y: 0 }, ankleL: V = { x: -stance, y: 0 };
    const hipR: V = { x: 0.09, y: 0 }, hipL: V = { x: -0.09, y: 0 };
    const reach = Math.sqrt(Math.pow(L.thigh + L.shin - 0.004, 2) - Math.pow(stance - 0.09, 2));
    hipR.y = reach; hipL.y = reach;
    const pelvis: V = { x: 0, y: reach };
    const neck: V = { x: 0, y: reach + L.torso };
    const head: V = { x: 0, y: neck.y + L.neck };
    const shR: V = { x: 0.19, y: neck.y - 0.03 }, shL: V = { x: -0.19, y: neck.y - 0.03 };
    const a = lerp(8, 165, u);
    const dirR = -90 + a, dirL = 270 - a;
    const armR = limb(shR, { ua: dirR, fa: dirR }, false);
    const armL = limb(shL, { ua: dirL, fa: dirL }, false);
    const legR = ik(hipR, ankleR, L.thigh, L.shin, 1);
    const legL = ik(hipL, ankleL, L.thigh, L.shin, -1);
    return {
      bones: [
        bone(pelvis, neck), bone(shL, shR), bone(hipL, hipR), bone(neck, head),
        ...armR.bones, ...armL.bones,
        bone(hipR, legR.mid), bone(legR.mid, legR.end), bone(hipL, legL.mid), bone(legL.mid, legL.end),
      ],
      head, rings: [], lines: [], groundY: 0,
    };
  },

  pull_ups: u => {
    const W: V = { x: 0.1, y: 2.0 };
    const shoulder: V = { x: 0, y: lerp(W.y - L.ua - L.fa, W.y - 0.14, u) };
    const trunk = lerp(90, 100, u);
    const pelvis = sub(shoulder, pol(trunk, L.torso));
    const head = add(shoulder, pol(trunk, L.neck));
    const far = limb(shoulder, { target: W, bend: -1 }, true);
    const near = limb(shoulder, { target: W, bend: -1 }, false);
    const ankle: V = { x: pelvis.x - 0.1, y: pelvis.y - 0.84 };
    const lr = ik(pelvis, ankle, L.thigh, L.shin, 1);
    return {
      bones: [
        ...far.bones, bone(pelvis, shoulder), bone(shoulder, head), ...near.bones,
        bone(pelvis, lr.mid), bone(lr.mid, lr.end), bone(lr.end, { x: lr.end.x + 0.05, y: lr.end.y - 0.1 }),
      ],
      head, rings: [{ c: W, r: 0.03 }], lines: [{ a: { x: W.x - 0.45, y: W.y }, b: { x: W.x + 0.45, y: W.y } }],
    };
  },

  russian_twists: u => {
    const tw = 2 * u - 1;
    const pelvis: V = { x: 0, y: 0.03 };
    const sh = add(pelvis, pol(130, L.torso));
    const shN: V = { x: sh.x + 0.1 * tw, y: sh.y }, shF: V = { x: sh.x - 0.1 * tw, y: sh.y };
    const head = add(sh, pol(108, L.neck));
    const hands: V = add(sh, { x: 0.3, y: -0.12 });
    const armN = limb(shN, { target: { x: hands.x + 0.05 * tw, y: hands.y }, bend: -1 }, false);
    const armF = limb(shF, { target: { x: hands.x - 0.05 * tw, y: hands.y }, bend: -1 }, true);
    const knee = add(pelvis, pol(55, L.thigh));
    const ankle = add(knee, pol(-15, L.shin));
    return {
      bones: [
        ...armF.bones, bone(pelvis, sh), bone(sh, head), bone(shF, shN),
        bone(pelvis, knee), bone(knee, ankle), bone(ankle, add(ankle, { x: 0.04, y: -0.1 })),
        ...armN.bones,
      ],
      head, rings: [], lines: [], groundY: -0.03,
    };
  },
};

export function hasReference(id: string): boolean { return id in FRAMES; }
export function getFrame(id: string, u: number): Frame { return FRAMES[id](Math.min(1, Math.max(0, u))); }

const boundsCache: Record<string, { minX: number; maxX: number; minY: number; maxY: number }> = {};
export function getBounds(id: string) {
  if (boundsCache[id]) return boundsCache[id];
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  const touch = (p: V, pad = 0) => {
    minX = Math.min(minX, p.x - pad); maxX = Math.max(maxX, p.x + pad);
    minY = Math.min(minY, p.y - pad); maxY = Math.max(maxY, p.y + pad);
  };
  for (let i = 0; i <= 10; i++) {
    const f = getFrame(id, i / 10);
    f.bones.forEach(b => { touch(b.a); touch(b.b); });
    touch(f.head, HEAD_R);
    f.rings.forEach(r => touch(r.c, r.r));
    f.lines.forEach(l => { touch(l.a); touch(l.b); });
    if (f.groundY !== undefined) touch({ x: (minX + maxX) / 2, y: f.groundY });
  }
  return (boundsCache[id] = { minX, maxX, minY, maxY });
}

export const REFERENCE_CUES: Record<string, string> = {
  push_up: 'One straight line from head to heels • lower your chest to the floor',
  squat: 'Sit back • chest up • knees over toes • thighs parallel to floor',
  lunges: 'Torso upright • front knee about 90° • back knee near the floor',
  plank: 'Straight line head to heels • core tight • do not sag or pike',
  jumping_jacks: 'Arms fully overhead • feet wide • land softly',
  bicep_curls: 'Elbows pinned to your sides • no swinging • full range',
  shoulder_press: 'Core tight • do not arch your back • press fully overhead',
  deadlifts: 'Hinge at the hips • back flat • bar stays close to your legs',
  russian_twists: 'Lean back about 45° • chest lifted • rotate from the torso',
  pull_ups: 'Start from a full hang • chin over the bar • no kipping',
};

export const REFERENCE_PERIOD_MS: Record<string, number> = {
  push_up: 2800, squat: 3200, lunges: 3400, plank: 4000, jumping_jacks: 1200,
  bicep_curls: 2600, shoulder_press: 3000, deadlifts: 3400, russian_twists: 2400, pull_ups: 3200,
};
