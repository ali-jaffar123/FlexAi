import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { LM } from '../utils/geometry';
import type { FormStatus } from '../ml/postureEvaluator';

const CONNECTIONS: [number, number][] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32],
];
const GREEN = '#22c55e', AMBER = '#f59e0b', RED = '#ef4444', NEUTRAL = '#e5e7eb';

type Props = {
  landmarks: LM[]; width: number; height: number;
  status: FormStatus;
  /** joints that are clearly wrong (red) */
  bad: Set<number>;
  /** joints that are slightly off (amber) */
  warn: Set<number>;
};

/** Green = fine, amber = slightly off, red = wrong. Only the offending joints change colour. */
export default function SkeletonOverlay({ landmarks, width, height, status, bad, warn }: Props) {
  if (!landmarks.length) return null;
  // 0 = ok, 1 = amber, 2 = red
  const sev = (i: number) => (bad.has(i) ? 2 : warn.has(i) ? 1 : 0);
  const base = status === 'unseen' ? NEUTRAL : GREEN;
  const col = (s: number) => (s === 2 ? RED : s === 1 ? AMBER : base);
  const vis = (i: number) => landmarks[i].v > 0.3;
  return (
    <Svg style={StyleSheet.absoluteFill} width={width} height={height}>
      {CONNECTIONS.filter(([a, b]) => vis(a) && vis(b)).map(([a, b]) => (
        <Line key={`${a}-${b}`} x1={landmarks[a].x * width} y1={landmarks[a].y * height}
          x2={landmarks[b].x * width} y2={landmarks[b].y * height}
          stroke={col(Math.min(sev(a), sev(b)))} strokeWidth={4} strokeLinecap="round" />
      ))}
      {[0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].filter(vis).map(i => (
        <Circle key={i} cx={landmarks[i].x * width} cy={landmarks[i].y * height} r={sev(i) ? 8 : 6} fill={col(sev(i))} />
      ))}
    </Svg>
  );
}
