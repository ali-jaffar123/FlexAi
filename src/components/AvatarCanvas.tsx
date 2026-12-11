import React from 'react';
import Svg, { Circle, Defs, Ellipse, G, Line, Path, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';
import { Bone, Frame, HEAD_R, V, getBounds, getFrame } from '../reference/kinematics';
import { EXERCISES, ExerciseId } from '../data/exercises';

/**
 * Pure drawing of the coaching avatar (no timers, no layout) so it is easy to tweak and test.
 *  - solid body with outline + highlight instead of a thin stick figure
 *  - muscles worked glow and pulse
 *  - a faint "ghost" shows the pose you are moving toward
 *  - live angle arc on the key joint
 */

type Kind = 'torso' | 'neck' | 'arm' | 'leg' | 'foot' | 'other';

// Segment lengths are constants in kinematics.ts, so a bone's length tells us what it is.
const near = (a: number, b: number, t: number) => Math.abs(a - b) < t;
function kindOf(b: Bone): Kind {
  const len = Math.hypot(b.b.x - b.a.x, b.b.y - b.a.y);
  if (near(len, 0.52, 0.03)) return 'torso';
  if (near(len, 0.17, 0.02)) return 'neck';
  if (near(len, 0.3, 0.02) || near(len, 0.27, 0.02)) return 'arm';
  if (near(len, 0.45, 0.03) || near(len, 0.43, 0.03)) return 'leg';
  if (near(len, 0.14, 0.015)) return 'foot';
  return 'other';
}
const WIDTH: Record<Kind, number> = { torso: 0.13, neck: 0.05, arm: 0.06, leg: 0.085, foot: 0.04, other: 0.03 };
const ORDER: Record<Kind, number> = { leg: 0, foot: 0, other: 1, torso: 2, neck: 2, arm: 3 };

export const TARGETS: Record<string, { kinds: Kind[]; label: string }> = {
  push_up: { kinds: ['arm', 'torso'], label: 'Chest · Triceps · Core' },
  squat: { kinds: ['leg'], label: 'Quads · Glutes' },
  lunges: { kinds: ['leg'], label: 'Quads · Glutes' },
  plank: { kinds: ['torso'], label: 'Core' },
  jumping_jacks: { kinds: ['arm', 'leg'], label: 'Full body cardio' },
  bicep_curls: { kinds: ['arm'], label: 'Biceps' },
  shoulder_press: { kinds: ['arm'], label: 'Shoulders · Triceps' },
  deadlifts: { kinds: ['leg', 'torso'], label: 'Hamstrings · Glutes · Back' },
  russian_twists: { kinds: ['torso'], label: 'Obliques · Core' },
  pull_ups: { kinds: ['arm', 'torso'], label: 'Back · Biceps' },
};

type Joint = { j: V; p1: V; p2: V };
/** The joint whose angle matters for this exercise (the one the rep counter watches). */
function keyJoint(frame: Frame, feature: string | undefined): Joint | null {
  const bones = frame.bones.filter(b => !b.far).map(b => ({ b, k: kindOf(b) }));
  const arms = bones.filter(x => x.k === 'arm');
  const legs = bones.filter(x => x.k === 'leg');
  const torso = bones.filter(x => x.k === 'torso');
  if (feature === 'elbow' && arms.length >= 2) return { j: arms[0].b.b, p1: arms[0].b.a, p2: arms[1].b.b };
  if (feature === 'knee' && legs.length >= 2) return { j: legs[0].b.b, p1: legs[0].b.a, p2: legs[1].b.b };
  if (feature === 'hip' && torso.length && legs.length) return { j: torso[0].b.a, p1: torso[0].b.b, p2: legs[0].b.b };
  if (feature === 'shoulder' && arms.length && torso.length) return { j: arms[0].b.a, p1: arms[0].b.b, p2: torso[0].b.a };
  return null;
}

const C = {
  near: '#38bdf8', nearHi: '#e0f2fe', far: '#64748b', outline: '#0b1220',
  accent: '#fbbf24', ghost: '#ffffff', ground: '#334155', head: '#bae6fd',
};

export type AvatarCanvasProps = {
  exerciseId: ExerciseId | string;
  w: number; h: number;
  /** 0 = start pose, 1 = peak pose */
  u: number;
  /** is the figure moving toward the peak (true) or back to the start (false) */
  heading: 'peak' | 'start';
  /** 0..1 pulse used for the muscle glow */
  pulse: number;
  topInset?: number; bottomInset?: number;
};

export default function AvatarCanvas({ exerciseId, w, h, u, heading, pulse, topInset = 78, bottomInset = 104 }: AvatarCanvasProps) {
  const id = exerciseId as ExerciseId;
  const frame = getFrame(id, u);
  const ghost = getFrame(id, heading === 'peak' ? 1 : 0);
  const b = getBounds(id);
  const bw = b.maxX - b.minX, bh = b.maxY - b.minY;
  const areaH = Math.max(h - topInset - bottomInset, 60);
  const areaW = Math.max(w - 40, 60);
  const scale = Math.min(areaW / bw, areaH / bh);
  const ox = (w - bw * scale) / 2;
  const oy = topInset + (areaH - bh * scale) / 2;
  const sx = (x: number) => ox + (x - b.minX) * scale;
  const sy = (y: number) => oy + (b.maxY - y) * scale;
  const wpx = (k: Kind) => Math.max(WIDTH[k] * scale, 3);

  const targets = TARGETS[exerciseId]?.kinds ?? [];
  const bones = frame.bones.map(bo => ({ bo, k: kindOf(bo) }));
  const far = bones.filter(x => x.bo.far).sort((a, c) => ORDER[a.k] - ORDER[c.k]);
  const front = bones.filter(x => !x.bo.far).sort((a, c) => ORDER[a.k] - ORDER[c.k]);
  const ghostBones = ghost.bones.filter(x => !x.far);

  const cfg = EXERCISES[id];
  const feature = cfg?.rep?.feature ?? cfg?.rules?.[0]?.feature;
  const kj = keyJoint(frame, feature);

  // ----- angle arc on the key joint -----
  let arc: React.ReactNode = null;
  if (kj) {
    const J = { x: sx(kj.j.x), y: sy(kj.j.y) };
    const A = { x: sx(kj.p1.x), y: sy(kj.p1.y) }, B = { x: sx(kj.p2.x), y: sy(kj.p2.y) };
    const a1 = Math.atan2(A.y - J.y, A.x - J.x);
    let d = Math.atan2(B.y - J.y, B.x - J.x) - a1;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const r = 30;
    const p = (ang: number, rad: number) => ({ x: J.x + rad * Math.cos(ang), y: J.y + rad * Math.sin(ang) });
    const s1 = p(a1, r), s2 = p(a1 + d, r), lbl = p(a1 + d / 2, r + 20);
    const degs = Math.round((Math.abs(d) * 180) / Math.PI);
    arc = (
      <G>
        <Path d={`M ${J.x} ${J.y} L ${s1.x} ${s1.y} A ${r} ${r} 0 0 ${d > 0 ? 1 : 0} ${s2.x} ${s2.y} Z`} fill={C.accent} fillOpacity={0.28} stroke={C.accent} strokeWidth={2} />
        <SvgText x={lbl.x} y={lbl.y + 5} fill={C.outline} stroke={C.outline} strokeWidth={4} fontSize={15} fontWeight="bold" textAnchor="middle">{`${degs}°`}</SvgText>
        <SvgText x={lbl.x} y={lbl.y + 5} fill="#fff" fontSize={15} fontWeight="bold" textAnchor="middle">{`${degs}°`}</SvgText>
      </G>
    );
  }

  const seg = (x: { bo: Bone; k: Kind }, i: number, tint: string, outline: string, glow: boolean) => {
    const wd = wpx(x.k);
    const x1 = sx(x.bo.a.x), y1 = sy(x.bo.a.y), x2 = sx(x.bo.b.x), y2 = sy(x.bo.b.y);
    return (
      <G key={i}>
        {glow && <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={C.accent} strokeOpacity={0.18 + 0.3 * pulse} strokeWidth={wd + 14} strokeLinecap="round" />}
        <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={outline} strokeWidth={wd + 5} strokeLinecap="round" />
        <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={glow ? C.accent : tint} strokeWidth={wd} strokeLinecap="round" />
        <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fff" strokeOpacity={0.28} strokeWidth={Math.max(wd * 0.28, 1.5)} strokeLinecap="round" />
      </G>
    );
  };

  const hx = sx(frame.head.x), hy = sy(frame.head.y), hr = HEAD_R * scale;
  const cx = (sx(b.minX) + sx(b.maxX)) / 2;

  return (
    <Svg width={w} height={h} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Defs>
        <RadialGradient id="shadow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#000" stopOpacity={0.55} />
          <Stop offset="1" stopColor="#000" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="spot" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#1e3a5f" stopOpacity={0.55} />
          <Stop offset="1" stopColor="#1e3a5f" stopOpacity={0} />
        </RadialGradient>
      </Defs>

      {/* spotlight behind the figure */}
      <Ellipse cx={w / 2} cy={oy + (bh * scale) / 2} rx={w * 0.5} ry={(bh * scale) * 0.62} fill="url(#spot)" />

      {/* floor + soft contact shadow */}
      {frame.groundY !== undefined && (
        <G>
          <Ellipse cx={cx} cy={sy(frame.groundY) + 4} rx={(bw * scale) * 0.55} ry={9} fill="url(#shadow)" />
          <Line x1={20} x2={w - 20} y1={sy(frame.groundY)} y2={sy(frame.groundY)} stroke={C.ground} strokeWidth={3} strokeLinecap="round" />
        </G>
      )}

      {/* ghost = where the movement is heading */}
      <G opacity={0.3}>
        {ghostBones.map((bo, i) => (
          <Line key={`g${i}`} x1={sx(bo.a.x)} y1={sy(bo.a.y)} x2={sx(bo.b.x)} y2={sy(bo.b.y)}
            stroke={C.ghost} strokeWidth={3} strokeDasharray="7 7" strokeLinecap="round" />
        ))}
        <Circle cx={sx(ghost.head.x)} cy={sy(ghost.head.y)} r={HEAD_R * scale} stroke={C.ghost} strokeWidth={3} strokeDasharray="7 7" fill="none" />
      </G>

      {/* pull-up bar / props */}
      {frame.lines.map((l, i) => (
        <G key={`l${i}`}>
          <Line x1={sx(l.a.x)} y1={sy(l.a.y)} x2={sx(l.b.x)} y2={sy(l.b.y)} stroke={C.outline} strokeWidth={11} strokeLinecap="round" />
          <Line x1={sx(l.a.x)} y1={sy(l.a.y)} x2={sx(l.b.x)} y2={sy(l.b.y)} stroke="#cbd5e1" strokeWidth={7} strokeLinecap="round" />
        </G>
      ))}

      {/* far-side limbs, then near-side body */}
      {far.map((x, i) => seg(x, i, C.far, '#0f172a', false))}
      {front.map((x, i) => seg(x, 100 + i, C.near, C.outline, targets.includes(x.k)))}

      {/* joint caps */}
      {front.filter(x => x.k === 'arm' || x.k === 'leg').map((x, i) => (
        <Circle key={`j${i}`} cx={sx(x.bo.b.x)} cy={sy(x.bo.b.y)} r={Math.max(wpx(x.k) * 0.36, 3.5)} fill={C.nearHi} stroke={C.outline} strokeWidth={1.5} />
      ))}

      {/* head */}
      <Circle cx={hx} cy={hy} r={hr + 2.5} fill={C.outline} />
      <Circle cx={hx} cy={hy} r={hr} fill={C.head} />
      <Circle cx={hx - hr * 0.25} cy={hy - hr * 0.3} r={hr * 0.35} fill="#fff" fillOpacity={0.45} />

      {/* weight plates / bar ends */}
      {frame.rings.map((r, i) => (
        <G key={`r${i}`}>
          <Circle cx={sx(r.c.x)} cy={sy(r.c.y)} r={r.r * scale + 3} fill={C.outline} />
          <Circle cx={sx(r.c.x)} cy={sy(r.c.y)} r={r.r * scale} fill="#334155" stroke={C.accent} strokeWidth={3} />
          <Circle cx={sx(r.c.x)} cy={sy(r.c.y)} r={Math.max(r.r * scale * 0.25, 2)} fill={C.accent} />
        </G>
      ))}

      {arc}
    </Svg>
  );
}
