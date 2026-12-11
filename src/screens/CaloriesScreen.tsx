import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppStore } from '../store/useAppStore';
import { ACTIVITY_MULT, Activity, bmr, tdee } from '../utils/calories';
import { EXERCISES } from '../data/exercises';
import { lastDays, relativeDay, streak } from '../utils/stats';
import { colors, font, radius, shadow } from '../theme';
import Gradient from '../ui/Gradient';
import Ring from '../ui/Ring';
import { BoltIcon, ClockIcon, FlameIcon, MinusIcon, PlusIcon, UserIcon } from '../ui/Icons';

const ACTIVITY_LABEL: Record<Activity, string> = {
  sedentary: 'Desk job', light: 'Light', moderate: 'Moderate', active: 'Active', very_active: 'Athlete',
};
const EMOJI: Record<string, string> = {
  push_up: '💪', squat: '🦵', lunges: '🏃', plank: '🧘', jumping_jacks: '🤸',
  bicep_curls: '🏋️', shoulder_press: '🙌', deadlifts: '⚡', russian_twists: '🌀', pull_ups: '🧗',
};

function Stepper({ label, unit, value, step = 1, min, max, onChange }: {
  label: string; unit: string; value: number; step?: number; min: number; max: number; onChange: (n: number) => void;
}) {
  const set = (n: number) => onChange(Math.max(min, Math.min(max, n)));
  return (
    <View style={s.stepper}>
      <Text style={s.stepLabel}>{label}</Text>
      <View style={s.stepRow}>
        <Pressable style={s.stepBtn} onPress={() => set(value - step)} hitSlop={6}><MinusIcon size={16} color={colors.text} stroke={2.5} /></Pressable>
        <View style={{ alignItems: 'center', minWidth: 52 }}>
          <Text style={s.stepVal}>{value}</Text>
          <Text style={s.stepUnit}>{unit}</Text>
        </View>
        <Pressable style={s.stepBtn} onPress={() => set(value + step)} hitSlop={6}><PlusIcon size={16} color={colors.text} stroke={2.5} /></Pressable>
      </View>
    </View>
  );
}

export default function CaloriesScreen() {
  const insets = useSafeAreaInsets();
  const { profile: p, setProfile, workouts } = useAppStore();
  const [editing, setEditing] = useState(false);

  const b = bmr(p.weightKg, p.heightCm, p.age, p.sex);
  const t = tdee(b, p.activity);
  const goal = p.goalKcal ?? 300;
  const week = useMemo(() => lastDays(workouts, 7), [workouts]);
  const today = week[week.length - 1];
  const weekKcal = week.reduce((a, d) => a + d.kcal, 0);
  const maxKcal = Math.max(...week.map(d => d.kcal), 1);
  const progress = today.kcal / goal;
  const days = streak(workouts);

  return (
    <ScrollView style={s.root} contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
      <View style={{ paddingHorizontal: 16, marginBottom: 14 }}>
        <Text style={font.muted}>Your numbers</Text>
        <Text style={font.h1}>Calories & progress</Text>
      </View>

      {/* ---- today ring ---- */}
      <View style={[s.card, s.ringCard, shadow]}>
        <Ring size={150} stroke={14} progress={progress} color={progress >= 1 ? colors.green : colors.orange}>
          <FlameIcon size={22} color={colors.orange} />
          <Text style={s.ringBig}>{Math.round(today.kcal)}</Text>
          <Text style={s.ringSmall}>of {goal} kcal</Text>
        </Ring>
        <View style={{ flex: 1, gap: 12 }}>
          <Text style={s.cardTitle}>{progress >= 1 ? 'Goal reached! 🎉' : "Today's burn"}</Text>
          <Row icon={<ClockIcon size={16} color={colors.primary} />} text={`${today.minutes} min active`} />
          <Row icon={<BoltIcon size={16} color={colors.amber} />} text={`${today.reps} reps · ${today.count} workouts`} />
          <Row icon={<FlameIcon size={16} color={colors.orange} />} text={`${days} day streak`} />
          <View style={s.goalRow}>
            <Text style={s.goalLabel}>Daily goal</Text>
            <Pressable style={s.goalBtn} onPress={() => setProfile({ goalKcal: Math.max(50, goal - 50) })} hitSlop={8}><MinusIcon size={14} color={colors.text} stroke={2.5} /></Pressable>
            <Text style={s.goalVal}>{goal}</Text>
            <Pressable style={s.goalBtn} onPress={() => setProfile({ goalKcal: Math.min(2000, goal + 50) })} hitSlop={8}><PlusIcon size={14} color={colors.text} stroke={2.5} /></Pressable>
          </View>
        </View>
      </View>

      {/* ---- BMR / TDEE ---- */}
      <View style={s.tiles}>
        <Gradient colors={['#2563EB', '#1D4ED8']} style={s.tile}>
          <Text style={s.tileLabel}>BMR</Text>
          <Text style={s.tileBig}>{Math.round(b)}</Text>
          <Text style={s.tileSub}>kcal at rest</Text>
        </Gradient>
        <Gradient colors={['#7C3AED', '#6D28D9']} style={s.tile}>
          <Text style={s.tileLabel}>TDEE</Text>
          <Text style={s.tileBig}>{Math.round(t)}</Text>
          <Text style={s.tileSub}>kcal / day maintenance</Text>
        </Gradient>
      </View>

      {/* ---- week chart ---- */}
      <View style={[s.card, { marginHorizontal: 16, marginTop: 12 }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Text style={s.cardTitle}>Last 7 days</Text>
          <Text style={font.muted}>{Math.round(weekKcal)} kcal</Text>
        </View>
        <View style={s.chart}>
          {week.map((d, i) => (
            <View key={i} style={s.chartCol}>
              <Text style={s.chartVal}>{d.kcal ? Math.round(d.kcal) : ''}</Text>
              <View style={s.chartTrack}>
                <Gradient colors={d.today ? ['#FB923C', '#EF4444'] : ['#38BDF8', '#2563EB']}
                  style={{ width: '100%', height: `${Math.max((d.kcal / maxKcal) * 100, d.kcal ? 6 : 0)}%`, borderRadius: 8 }} />
              </View>
              <Text style={[s.chartLabel, d.today && { color: colors.text, fontWeight: '800' }]}>{d.label}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* ---- profile ---- */}
      <View style={[s.card, { marginHorizontal: 16, marginTop: 12 }]}>
        <Pressable style={s.profileHead} onPress={() => setEditing(e => !e)}>
          <View style={s.profileIcon}><UserIcon size={18} color={colors.primary} /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.cardTitle}>Your profile</Text>
            <Text style={font.muted}>{p.heightCm} cm · {p.weightKg} kg · {p.age} yrs · {p.sex} · {ACTIVITY_LABEL[p.activity]}</Text>
          </View>
          <Text style={s.edit}>{editing ? 'Done' : 'Edit'}</Text>
        </Pressable>
        {editing && (
          <View style={{ marginTop: 14, gap: 14 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Stepper label="HEIGHT" unit="cm" value={p.heightCm} min={120} max={220} onChange={n => setProfile({ heightCm: n })} />
              <Stepper label="WEIGHT" unit="kg" value={p.weightKg} min={30} max={200} onChange={n => setProfile({ weightKg: n })} />
              <Stepper label="AGE" unit="yrs" value={p.age} min={12} max={90} onChange={n => setProfile({ age: n })} />
            </View>
            <View style={s.segment}>
              {(['male', 'female'] as const).map(x => (
                <Pressable key={x} style={[s.segBtn, p.sex === x && s.segOn]} onPress={() => setProfile({ sex: x })}>
                  <Text style={[s.segText, p.sex === x && { color: '#fff' }]}>{x === 'male' ? 'Male' : 'Female'}</Text>
                </Pressable>
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {(Object.keys(ACTIVITY_MULT) as Activity[]).map(a => (
                <Pressable key={a} style={[s.pill, p.activity === a && s.pillOn]} onPress={() => setProfile({ activity: a })}>
                  <Text style={[s.pillText, p.activity === a && { color: '#fff' }]}>{ACTIVITY_LABEL[a]} ×{ACTIVITY_MULT[a]}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </View>

      {/* ---- history ---- */}
      <Text style={[font.h2, { marginHorizontal: 16, marginTop: 22, marginBottom: 10 }]}>Workout history</Text>
      {workouts.length === 0 ? (
        <View style={[s.card, s.empty, { marginHorizontal: 16 }]}>
          <Text style={{ fontSize: 34 }}>🏁</Text>
          <Text style={s.cardTitle}>No workouts yet</Text>
          <Text style={[font.muted, { textAlign: 'center' }]}>Finish your first exercise and it will show up here.</Text>
        </View>
      ) : (
        <View style={{ paddingHorizontal: 16, gap: 10 }}>
          {workouts.slice(0, 30).map(w => (
            <View key={w.id} style={s.log}>
              <View style={s.logIcon}><Text style={{ fontSize: 20 }}>{EMOJI[w.exerciseId] ?? '🏋️'}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={s.logTitle}>{(EXERCISES as any)[w.exerciseId]?.name ?? w.exerciseId}</Text>
                <Text style={font.muted}>{relativeDay(w.date)} · {Math.max(1, Math.round(w.seconds / 60))} min · {w.reps} reps</Text>
              </View>
              <Text style={s.logKcal}>{w.kcal.toFixed(0)}<Text style={s.logUnit}> kcal</Text></Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const Row = ({ icon, text }: { icon: React.ReactNode; text: string }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
    {icon}
    <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '600' }}>{text}</Text>
  </View>
);

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 16, borderWidth: 1, borderColor: colors.border },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  ringCard: { marginHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 16 },
  ringBig: { color: colors.text, fontSize: 30, fontWeight: '800', lineHeight: 34 },
  ringSmall: { color: colors.muted, fontSize: 12 },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 },
  goalLabel: { color: colors.faint, fontSize: 12, fontWeight: '700', flex: 1 },
  goalBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  goalVal: { color: colors.text, fontWeight: '800', fontSize: 15, minWidth: 36, textAlign: 'center' },
  tiles: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, marginTop: 12 },
  tile: { flex: 1, borderRadius: radius.lg, padding: 16 },
  tileLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '800', letterSpacing: 1.3 },
  tileBig: { color: '#fff', fontSize: 32, fontWeight: '800', marginTop: 4 },
  tileSub: { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 2 },
  chart: { flexDirection: 'row', gap: 8, height: 130, marginTop: 12 },
  chartCol: { flex: 1, alignItems: 'center', gap: 4 },
  chartVal: { color: colors.faint, fontSize: 9, height: 12, fontWeight: '700' },
  chartTrack: { flex: 1, width: '100%', backgroundColor: colors.surface2, borderRadius: 8, justifyContent: 'flex-end', overflow: 'hidden' },
  chartLabel: { color: colors.faint, fontSize: 11, fontWeight: '700' },
  profileHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  profileIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  edit: { color: colors.primary, fontWeight: '800', fontSize: 14 },
  stepper: { flex: 1, backgroundColor: colors.surface2, borderRadius: radius.md, padding: 10, alignItems: 'center', gap: 8 },
  stepLabel: { color: colors.faint, fontSize: 10, fontWeight: '800', letterSpacing: 1.1 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stepBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  stepVal: { color: colors.text, fontSize: 18, fontWeight: '800' },
  stepUnit: { color: colors.faint, fontSize: 10 },
  segment: { flexDirection: 'row', backgroundColor: colors.surface2, borderRadius: radius.pill, padding: 4 },
  segBtn: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: radius.pill },
  segOn: { backgroundColor: colors.blue },
  segText: { color: colors.muted, fontWeight: '700' },
  pill: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surface2 },
  pillOn: { backgroundColor: colors.blue },
  pillText: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  empty: { alignItems: 'center', gap: 6, paddingVertical: 26 },
  log: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.md, padding: 12, borderWidth: 1, borderColor: colors.border },
  logIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  logTitle: { color: colors.text, fontWeight: '800', fontSize: 15, marginBottom: 2 },
  logKcal: { color: colors.orange, fontWeight: '800', fontSize: 17 },
  logUnit: { color: colors.faint, fontSize: 11, fontWeight: '600' },
});
