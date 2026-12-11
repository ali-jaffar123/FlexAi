import React, { useEffect, useRef, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { REFERENCE_CUES, REFERENCE_PERIOD_MS, hasReference } from '../reference/kinematics';
import { EXERCISES, ExerciseId } from '../data/exercises';
import AvatarCanvas, { TARGETS } from './AvatarCanvas';

/** [moving toward the peak, moving back] */
const PHASES: Record<string, [string, string]> = {
  push_up: ['LOWER', 'PUSH UP'], squat: ['SIT DOWN', 'STAND UP'], lunges: ['STEP DOWN', 'DRIVE UP'],
  plank: ['HOLD', 'HOLD'], jumping_jacks: ['OPEN', 'CLOSE'], bicep_curls: ['CURL UP', 'LOWER SLOWLY'],
  shoulder_press: ['PRESS UP', 'LOWER'], deadlifts: ['HINGE DOWN', 'STAND TALL'],
  russian_twists: ['TWIST', 'TWIST BACK'], pull_ups: ['PULL UP', 'LOWER SLOWLY'],
};
const ANGLE_NAME: Record<string, string> = { elbow: 'Elbow', knee: 'Knee', hip: 'Hip', shoulder: 'Shoulder', body: 'Body' };

type Props = {
  exerciseId: string;
  /** space kept free at the bottom for the Start/Pause buttons */
  bottomInset?: number;
  /** the user's live angle for this exercise's key joint, so they can compare with the target range */
  liveAngle?: number | null;
};

/** Animated "correct form" coach. Loops start -> peak -> start so the user can copy the movement. */
export default function ReferenceAvatar({ exerciseId, bottomInset = 104, liveAngle }: Props) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [phase, setPhase] = useState(0); // 0..1 through one full cycle
  const [slow, setSlow] = useState(false);
  const slowRef = useRef(slow);
  slowRef.current = slow;

  useEffect(() => {
    const period = REFERENCE_PERIOD_MS[exerciseId] ?? 3000;
    let raf = 0;
    let acc = 0;
    let lastT = Date.now();
    let lastDraw = 0;
    const tick = () => {
      const now = Date.now();
      acc = (acc + ((now - lastT) * (slowRef.current ? 0.5 : 1)) / period) % 1; // accumulated, so toggling speed never jumps
      lastT = now;
      if (now - lastDraw >= 33) { lastDraw = now; setPhase(acc); } // ~30 fps is plenty
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [exerciseId]);

  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  if (!hasReference(exerciseId)) {
    return <View style={s.fill} onLayout={onLayout}><Text style={s.empty}>No reference for this exercise yet</Text></View>;
  }

  const u = 0.5 - 0.5 * Math.cos(2 * Math.PI * phase);
  const heading = phase < 0.5 ? 'peak' : 'start';
  const pulse = 0.5 + 0.5 * Math.sin(2 * Math.PI * phase * 2);
  const ex = EXERCISES[exerciseId as ExerciseId];
  const label = PHASES[exerciseId]?.[heading === 'peak' ? 0 : 1] ?? '';
  const feature = ex?.rep?.feature ?? ex?.rules?.[0]?.feature;
  const range = ex?.rep;
  const inRange = range && liveAngle != null ? liveAngle >= range.low - 12 && liveAngle <= range.high + 12 : null;

  return (
    <View style={s.fill} onLayout={onLayout} pointerEvents="box-none">
      {size.w > 0 && (
        <AvatarCanvas exerciseId={exerciseId} w={size.w} h={size.h} u={u} heading={heading} pulse={pulse} bottomInset={bottomInset} />
      )}

      <View style={s.header} pointerEvents="none">
        <Text style={s.label}>CORRECT FORM</Text>
        <Text style={s.cue}>{REFERENCE_CUES[exerciseId]}</Text>
        <Text style={s.target}>◉ {TARGETS[exerciseId]?.label}</Text>
      </View>

      <View style={s.topRight} pointerEvents="box-none">
        <View style={s.phaseChip}><Text style={s.phaseText}>{label}</Text></View>
        <Pressable onPress={() => setSlow(v => !v)} style={[s.speedChip, slow && s.speedOn]} hitSlop={8}>
          <Text style={s.speedText}>{slow ? '0.5× slow' : '1× speed'}</Text>
        </Pressable>
      </View>

      <View style={[s.footer, { bottom: bottomInset - 36 }]} pointerEvents="none">
        {range && feature ? (
          <View style={[s.angleChip, inRange === false && s.angleBad, inRange === true && s.angleGood]}>
            <Text style={s.angleText}>
              {ANGLE_NAME[feature] ?? 'Angle'} {range.low}°–{range.high}°
              {liveAngle != null ? `   ·   you ${Math.round(liveAngle)}°` : ''}
            </Text>
          </View>
        ) : null}
        <View style={s.track}><View style={[s.fillBar, { width: `${Math.round(u * 100)}%` }]} /></View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFillObject },
  header: { position: 'absolute', top: 8, left: 14, right: 130 },
  label: { color: '#38bdf8', fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  cue: { color: '#cbd5e1', fontSize: 13, lineHeight: 17, marginTop: 2 },
  target: { color: '#fbbf24', fontSize: 11, fontWeight: '700', marginTop: 4 },
  topRight: { position: 'absolute', top: 8, right: 12, alignItems: 'flex-end', gap: 6 },
  phaseChip: { backgroundColor: 'rgba(56,189,248,0.18)', borderColor: '#38bdf8', borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  phaseText: { color: '#e0f2fe', fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  speedChip: { backgroundColor: 'rgba(148,163,184,0.15)', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  speedOn: { backgroundColor: 'rgba(251,191,36,0.25)' },
  speedText: { color: '#e2e8f0', fontSize: 11, fontWeight: '700' },
  footer: { position: 'absolute', left: 16, right: 16, alignItems: 'center', gap: 8 },
  angleChip: { backgroundColor: 'rgba(30,41,59,0.9)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 5, borderWidth: 1, borderColor: '#334155' },
  angleGood: { borderColor: '#22c55e' },
  angleBad: { borderColor: '#f59e0b' },
  angleText: { color: '#e2e8f0', fontSize: 12, fontWeight: '700' },
  track: { alignSelf: 'stretch', height: 4, borderRadius: 2, backgroundColor: '#1f2937', overflow: 'hidden' },
  fillBar: { height: 4, backgroundColor: '#38bdf8' },
  empty: { color: '#9ca3af', textAlign: 'center', marginTop: 80 },
});
