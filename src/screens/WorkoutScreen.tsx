import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { useCameraPermission } from 'react-native-vision-camera';
import {
  Delegate, MediapipeCamera, RunningMode, usePoseDetection,
  type DetectionError, type PoseDetectionResultBundle, type ViewCoordinator,
} from 'react-native-mediapipe';
import Video from 'react-native-video';
import ReferenceAvatar from '../components/ReferenceAvatar';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import SkeletonOverlay from '../components/SkeletonOverlay';
import { usePoseEngine } from '../hooks/usePoseEngine';
import { POSE_TASK_FILE, TARGET_FPS } from '../ml/models';
import {
  Debouncer, RepCounter, Smoother, avgFeature, buildPostureInput, computeFeatures, evaluateRules,
} from '../ml/postureEvaluator';
import { EXERCISES, EXERCISE_IDS, ExerciseId, REFERENCE_VIDEOS } from '../data/exercises';
import { useAppStore } from '../store/useAppStore';
import { workoutKcal } from '../utils/calories';
import type { LM } from '../utils/geometry';
import type { ExercisesStackParams } from '../navigation/RootNavigator';

type Feedback = { landmarks: LM[]; ok: boolean; visible: boolean; messages: string[]; bad: Set<number>; reps: number; score: number | null };
const EMPTY: Feedback = { landmarks: [], ok: true, visible: false, messages: [], bad: new Set(), reps: 0, score: null };

export default function WorkoutScreen({ route, navigation }: NativeStackScreenProps<ExercisesStackParams, 'Workout'>) {
  const exId = route.params.exerciseId as ExerciseId;
  const ex = EXERCISES[exId];
  const { hasPermission, requestPermission } = useCameraPermission();
  const { postureModel, loading, error } = usePoseEngine();
  const { profile, addWorkout } = useAppStore();

  const [fb, setFb] = useState<Feedback>(EMPTY);
  const [hint, setHint] = useState('');
  const [size, setSize] = useState({ w: 1, h: 1 });
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const [running, setRunning] = useState(false);
  const runningRef = useRef(false);
  runningRef.current = running;
  const [seconds, setSeconds] = useState(0);

  const reps = useRef(new RepCounter());
  const debounce = useRef(new Debouncer(3));
  const smoother = useRef(new Smoother());
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { if (!hasPermission) requestPermission(); }, [hasPermission, requestPermission]);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setSeconds(x => x + 1), 1000);
    return () => clearInterval(t);
  }, [running]);

  const showHint = (msg: string) => {
    setHint(msg);
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setHint(''), 1500);
  };

  // ---- Native MediaPipe result -> angles -> rules (+ posture model) -> UI ----
  const onResults = useCallback((result: PoseDetectionResultBundle, vc: ViewCoordinator) => {
    const raw = result.results?.[0]?.landmarks?.[0];
    if (!raw || raw.length < 33) {
      smoother.current.reset();
      setFb({ ...EMPTY, ok: false, messages: ['No person detected - step into the frame'] });
      return;
    }
    const { w, h } = sizeRef.current;
    const frame = vc.getFrameDims(result);
    const lmsRaw: LM[] = raw.map(l => {
      const p = vc.convertPoint(frame, { x: l.x, y: l.y }); // rotation, mirroring and crop handled by the library
      return { x: p.x / w, y: p.y / h, v: l.visibility ?? l.presence ?? 1 };
    });
    const lms = smoother.current.apply(lmsRaw);
    const feats = computeFeatures(lms, w / h);
    const rules = evaluateRules(exId, feats, lms);

    let score: number | null = null;
    if (postureModel && rules.visible) {
      const out = postureModel.runSync([buildPostureInput(feats, exId, EXERCISE_IDS)]);
      score = (out[0] as Float32Array)[0];
    }
    const aiBad = score != null && score < 0.35;
    const messages = [...rules.messages];
    if (aiBad && messages.length === 0) messages.push('Form looks off - check your posture');
    const isBad = rules.visible && (!rules.ok || aiBad);
    const confirmedBad = debounce.current.push(isBad);

    if (runningRef.current && ex.rep && rules.visible) {
      const ev = reps.current.update(avgFeature(feats, ex.rep.feature), ex.rep.low, ex.rep.high, Date.now());
      if (ev === 'shallow' && exId !== 'jumping_jacks') showHint('Go deeper - full range of motion');
    }
    setFb({
      landmarks: lms,
      visible: rules.visible,
      ok: !(confirmedBad || !rules.visible),
      messages: confirmedBad || !rules.visible ? messages : [],
      bad: confirmedBad ? rules.badJoints : new Set(),
      reps: reps.current.count,
      score,
    });
  }, [exId, ex, postureModel]);

  const onError = useCallback((e: DetectionError) => console.warn('Pose error', e.code, e.message), []);

  const solution = usePoseDetection(
    { onResults, onError },
    RunningMode.LIVE_STREAM,
    POSE_TASK_FILE,
    { numPoses: 1, delegate: Delegate.CPU, fpsMode: TARGET_FPS, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 },
  );

  const finish = () => {
    setRunning(false);
    if (seconds > 5) {
      addWorkout({
        id: String(Date.now()), exerciseId: exId, date: new Date().toISOString(),
        seconds, reps: reps.current.count, kcal: workoutKcal(ex.met, profile.weightKg, seconds),
      });
    }
    navigation.goBack();
  };

  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0'), ss = String(seconds % 60).padStart(2, '0');
  const refSrc = REFERENCE_VIDEOS[exId];
  const idle = !running || (fb.ok && !ex.hold && fb.reps === 0);
  const banner = useMemo(() => {
    if (!fb.ok) return fb.messages.join('\n');
    if (hint) return hint;
    if (!running) return 'Get your full body in frame, then press Start';
    if (idle) return 'Ready - start your first rep';
    return 'Good form ✓';
  }, [fb.ok, fb.messages, hint, running, idle]);

  if (!hasPermission) return <View style={s.center}><Text>Camera permission required.</Text></View>;
  if (loading) return <View style={s.center}><ActivityIndicator /><Text>Loading models…</Text></View>;
  if (error) return <View style={s.center}><Text>Model error: {String(error)}</Text></View>;

  return (
    <View style={s.root}>
      <View style={s.half} onLayout={onLayout}>
        <MediapipeCamera style={StyleSheet.absoluteFill} solution={solution} activeCamera="front" resizeMode="cover" />
        <SkeletonOverlay landmarks={fb.landmarks} width={size.w} height={size.h} ok={fb.ok} bad={fb.bad} />
        <View style={[s.banner, { backgroundColor: !fb.ok ? 'rgba(239,68,68,0.9)' : hint ? 'rgba(245,158,11,0.9)' : idle ? 'rgba(75,85,99,0.9)' : 'rgba(34,197,94,0.85)' }]}>
          <Text style={s.bannerText}>{banner}</Text>
        </View>
        <View style={s.hud}>
          <Text style={s.hudText}>{mm}:{ss}</Text>
          {!ex.hold && <Text style={s.hudText}>Reps {fb.reps}</Text>}
          {fb.score != null && <Text style={s.hudSmall}>AI {(fb.score * 100).toFixed(0)}%</Text>}
        </View>
      </View>

      <View style={[s.half, { backgroundColor: '#111' }]}>
        {refSrc ? (
          <Video source={refSrc} style={StyleSheet.absoluteFill} repeat muted resizeMode="contain" />
        ) : (
          <ReferenceAvatar exerciseId={exId} />
        )}
        <View style={s.controls}>
          <Pressable style={[s.btn, { backgroundColor: running ? '#f59e0b' : '#22c55e' }]} onPress={() => setRunning(r => !r)}>
            <Text style={s.btnText}>{running ? 'Pause' : seconds ? 'Resume' : 'Start'}</Text>
          </Pressable>
          <Pressable style={[s.btn, { backgroundColor: '#ef4444' }]} onPress={finish}>
            <Text style={s.btnText}>Finish</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  half: { flex: 1, overflow: 'hidden' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  banner: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 10 },
  bannerText: { color: '#fff', fontWeight: '700', textAlign: 'center' },
  hud: { position: 'absolute', top: 40, left: 12, gap: 2 },
  hudText: { color: '#fff', fontSize: 22, fontWeight: '800', textShadowColor: '#000', textShadowRadius: 4 },
  hudSmall: { color: '#fff', fontSize: 13 },
  controls: { position: 'absolute', bottom: 12, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 12 },
  btn: { paddingHorizontal: 22, paddingVertical: 12, borderRadius: 24 },
  btnText: { color: '#fff', fontWeight: '700' },
});
