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
  FormStatus, RepCounter, Smoother, StatusFilter, avgFeature, buildPostureInput, computeFeatures, evaluateForm,
} from '../ml/postureEvaluator';
import { EXERCISES, EXERCISE_IDS, ExerciseId, FEATURE_TRIPLETS, REFERENCE_VIDEOS } from '../data/exercises';
import { useAppStore } from '../store/useAppStore';
import { workoutKcal } from '../utils/calories';
import type { LM } from '../utils/geometry';
import type { ExercisesStackParams } from '../navigation/RootNavigator';

type Feedback = {
  landmarks: LM[]; status: FormStatus; messages: string[]; bad: Set<number>; warn: Set<number>;
  reps: number; formScore: number | null; angle: number | null;
};
const EMPTY: Feedback = { landmarks: [], status: 'good', messages: [], bad: new Set(), warn: new Set(), reps: 0, formScore: null, angle: null };
const STATUS_COLOR: Record<FormStatus, string> = {
  good: 'rgba(34,197,94,0.85)', warn: 'rgba(245,158,11,0.92)', bad: 'rgba(239,68,68,0.9)', unseen: 'rgba(239,68,68,0.9)',
};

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
  const filter = useRef(new StatusFilter());
  const lastIssue = useRef<{ messages: string[]; bad: Set<number>; warn: Set<number> }>({ messages: [], bad: new Set(), warn: new Set() });
  const smoother = useRef(new Smoother());
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shallowUntil = useRef(0); // after a half-rep the skeleton stays amber for a moment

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
      filter.current.reset();
      setFb({ ...EMPTY, status: 'unseen', messages: ['No person detected - step into the frame'] });
      return;
    }
    const { w, h } = sizeRef.current;
    const frame = vc.getFrameDims(result);
    const lmsRaw: LM[] = raw.map(l => {
      const p = vc.convertPoint(frame, { x: l.x, y: l.y }); // rotation, mirroring and crop handled by the library
      const x = p.x / w, y = p.y / h;
      // MediaPipe happily "guesses" joints that are outside the picture and reports them as visible.
      // A joint that is not really inside the camera view is treated as not seen.
      const inView = true;
      return { x, y, v: inView ? (l.visibility ?? l.presence ?? 1) : 0 };
    });
    const lms = smoother.current.apply(lmsRaw);
    const feats = computeFeatures(lms, w / h);
    const ev = evaluateForm(exId, feats, lms, w / h);

    // The tiny posture-model is only an advisory signal now (it cannot see crossed arms etc.)
    let aiScore: number | null = null;
    if (postureModel && ev.visible) {
      const out = postureModel.runSync([buildPostureInput(feats, exId, EXERCISE_IDS)]);
      aiScore = (out[0] as Float32Array)[0];
    }
    let sev: 0 | 1 | 2 = ev.status === 'bad' ? 2 : ev.status === 'warn' ? 1 : 0;
    const messages = [...ev.messages];
    if (ev.visible && sev === 0 && aiScore != null && aiScore < 0.35) {
      sev = 1;
      messages.push('Form looks off - check your posture');
    }
    let formScore = ev.visible ? ev.score : null;
    if (formScore != null && aiScore != null && aiScore < 0.5) formScore = Math.min(formScore, 80);

    if (!ev.visible) {
      filter.current.reset();
      setFb({ landmarks: lms, status: 'unseen', messages, bad: new Set(), warn: new Set(), reps: reps.current.count, formScore: null, angle: null });
      return;
    }

    let shown = filter.current.push(sev); // needs a few consistent frames to change colour: no flicker
    if (messages.length) lastIssue.current = { messages, bad: ev.badJoints, warn: ev.warnJoints };
    let issue = shown > 0 ? lastIssue.current : { messages: [], bad: new Set<number>(), warn: new Set<number>() };

    const angle = ex.rep ? avgFeature(feats, ex.rep.feature) : null;
    if (runningRef.current && ex.rep) {
      const evRep = reps.current.update(angle, ex.rep.low, ex.rep.high, Date.now());
      if (evRep === 'shallow' && exId !== 'jumping_jacks') shallowUntil.current = Date.now() + 2500;
    }
    // Half-rep: not counted, and the working joints turn amber with a clear instruction
    if (ex.rep && Date.now() < shallowUntil.current && shown === 0) {
      const joints = new Set<number>();
      FEATURE_TRIPLETS[ex.rep.feature].forEach(i => { joints.add(i); joints.add(i + 1); });
      shown = 1;
      issue = { messages: ['Not deep enough - complete the full range of motion'], bad: new Set(), warn: joints };
    }
    setFb({
      landmarks: lms,
      status: shown === 2 ? 'bad' : shown === 1 ? 'warn' : 'good',
      messages: issue.messages.slice(0, 2),
      bad: shown === 2 ? issue.bad : new Set(),
      warn: shown >= 1 ? issue.warn : new Set(),
      reps: reps.current.count,
      formScore,
      angle,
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
  const flagged = fb.status !== 'good';
  const idle = !running || (!flagged && !ex.hold && fb.reps === 0);
  const banner = useMemo(() => {
    if (flagged) return fb.messages.join('\n');
    if (hint) return hint;
    if (!running) return 'Get into position, then press Start';
    if (idle) return 'Ready - start your first rep';
    return 'Good form ✓';
  }, [flagged, fb.messages, hint, running, idle]);
  const bannerColor = flagged ? STATUS_COLOR[fb.status] : hint ? 'rgba(245,158,11,0.9)' : idle ? 'rgba(75,85,99,0.9)' : STATUS_COLOR.good;

  if (!hasPermission) return <View style={s.center}><Text>Camera permission required.</Text></View>;
  if (loading) return <View style={s.center}><ActivityIndicator /><Text>Loading models…</Text></View>;
  if (error) return <View style={s.center}><Text>Model error: {String(error)}</Text></View>;

  return (
    <View style={s.root}>
      <View style={s.half} onLayout={onLayout}>
        <MediapipeCamera style={StyleSheet.absoluteFill} solution={solution} activeCamera="front" resizeMode="cover" />
        <SkeletonOverlay landmarks={fb.landmarks} width={size.w} height={size.h} status={fb.status} bad={fb.bad} warn={fb.warn} />
        <View style={[s.banner, { backgroundColor: bannerColor }]}>
          <Text style={s.bannerText}>{banner}</Text>
        </View>
        <View style={s.hud}>
          <Text style={s.hudText}>{mm}:{ss}</Text>
          {!ex.hold && <Text style={s.hudText}>Reps {fb.reps}</Text>}
          {fb.formScore != null && (
            <Text style={[s.hudSmall, { color: fb.formScore >= 85 ? '#86efac' : fb.formScore >= 60 ? '#fcd34d' : '#fca5a5' }]}>
              Form {fb.formScore}%
            </Text>
          )}
        </View>
      </View>

      <View style={[s.half, { backgroundColor: '#111' }]}>
        {refSrc ? (
          <Video source={refSrc} style={StyleSheet.absoluteFill} repeat muted resizeMode="contain" />
        ) : (
          <ReferenceAvatar exerciseId={exId} liveAngle={fb.angle} />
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
  hudSmall: { color: '#fff', fontSize: 14, fontWeight: '700', textShadowColor: '#000', textShadowRadius: 4 },
  controls: { position: 'absolute', bottom: 12, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 12 },
  btn: { paddingHorizontal: 22, paddingVertical: 12, borderRadius: 24 },
  btnText: { color: '#fff', fontWeight: '700' },
});
