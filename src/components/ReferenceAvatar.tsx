import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import {
  HEAD_R, REFERENCE_CUES, REFERENCE_PERIOD_MS, getBounds, getFrame, hasReference,
} from '../reference/kinematics';

const NEAR = '#38bdf8';
const FAR = '#64748b';
const ACCENT = '#fbbf24';
const GROUND = '#334155';

type Props = { exerciseId: string; bottomInset?: number };

/** Animated "correct form" figure. Loops start -> peak -> start so the user can copy the movement. */
export default function ReferenceAvatar({ exerciseId, bottomInset = 84 }: Props) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [u, setU] = useState(0);

  useEffect(() => {
    const period = REFERENCE_PERIOD_MS[exerciseId] ?? 3000;
    const start = Date.now();
    let raf = 0;
    let last = 0;
    const tick = () => {
      const now = Date.now();
      if (now - last >= 33) { // ~30 fps is plenty for a stick figure
        last = now;
        setU(0.5 - 0.5 * Math.cos((2 * Math.PI * ((now - start) % period)) / period));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [exerciseId]);

  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  if (!hasReference(exerciseId)) {
    return <View style={s.fill} onLayout={onLayout}><Text style={s.empty}>No reference for this exercise yet</Text></View>;
  }

  const frame = getFrame(exerciseId, u);
  const b = getBounds(exerciseId);
  const bw = b.maxX - b.minX, bh = b.maxY - b.minY;
  const areaTop = 62;
  const areaH = Math.max(size.h - areaTop - bottomInset, 60);
  const areaW = Math.max(size.w - 32, 60);
  const scale = Math.min(areaW / bw, areaH / bh);
  const ox = (size.w - bw * scale) / 2;
  const oy = areaTop + (areaH - bh * scale) / 2;
  const sx = (x: number) => ox + (x - b.minX) * scale;
  const sy = (y: number) => oy + (b.maxY - y) * scale;

  const far = frame.bones.filter(x => x.far);
  const near = frame.bones.filter(x => !x.far);

  return (
    <View style={s.fill} onLayout={onLayout} pointerEvents="none">
      <Text style={s.label}>CORRECT FORM</Text>
      <Text style={s.cue}>{REFERENCE_CUES[exerciseId]}</Text>
      {size.w > 0 && (
        <Svg width={size.w} height={size.h} style={StyleSheet.absoluteFill}>
          {frame.groundY !== undefined && (
            <Line x1={16} x2={size.w - 16} y1={sy(frame.groundY)} y2={sy(frame.groundY)} stroke={GROUND} strokeWidth={3} />
          )}
          {frame.lines.map((l, i) => (
            <Line key={`l${i}`} x1={sx(l.a.x)} y1={sy(l.a.y)} x2={sx(l.b.x)} y2={sy(l.b.y)} stroke={ACCENT} strokeWidth={5} strokeLinecap="round" />
          ))}
          {far.map((bo, i) => (
            <Line key={`f${i}`} x1={sx(bo.a.x)} y1={sy(bo.a.y)} x2={sx(bo.b.x)} y2={sy(bo.b.y)} stroke={FAR} strokeWidth={5} strokeLinecap="round" />
          ))}
          {near.map((bo, i) => (
            <Line key={`n${i}`} x1={sx(bo.a.x)} y1={sy(bo.a.y)} x2={sx(bo.b.x)} y2={sy(bo.b.y)} stroke={NEAR} strokeWidth={6} strokeLinecap="round" />
          ))}
          {near.map((bo, i) => (
            <Circle key={`j${i}`} cx={sx(bo.b.x)} cy={sy(bo.b.y)} r={4.5} fill="#e0f2fe" />
          ))}
          <Circle cx={sx(frame.head.x)} cy={sy(frame.head.y)} r={HEAD_R * scale} stroke={NEAR} strokeWidth={5} fill="none" />
          {frame.rings.map((r, i) => (
            <Circle key={`r${i}`} cx={sx(r.c.x)} cy={sy(r.c.y)} r={r.r * scale} stroke={ACCENT} strokeWidth={5} fill="none" />
          ))}
        </Svg>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFillObject },
  label: { position: 'absolute', top: 8, left: 14, color: '#38bdf8', fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  cue: { position: 'absolute', top: 24, left: 14, right: 14, color: '#cbd5e1', fontSize: 13, lineHeight: 17 },
  empty: { color: '#9ca3af', textAlign: 'center', marginTop: 80 },
});
