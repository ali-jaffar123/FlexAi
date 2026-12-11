import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { EXERCISE_IDS, EXERCISES, ExerciseId } from '../data/exercises';
import type { ExercisesStackParams } from '../navigation/RootNavigator';
import { useAppStore } from '../store/useAppStore';
import { lastDays, streak } from '../utils/stats';
import { colors, font, radius, shadow } from '../theme';
import Gradient from '../ui/Gradient';
import { BoltIcon, ChevronIcon, FlameIcon } from '../ui/Icons';

type Group = 'Upper' | 'Lower' | 'Core' | 'Cardio';
const GROUPS: ('All' | Group)[] = ['All', 'Upper', 'Lower', 'Core', 'Cardio'];

const META: Record<ExerciseId, { emoji: string; group: Group; level: string; muscles: string; color: string }> = {
  push_up: { emoji: '💪', group: 'Upper', level: 'Beginner', muscles: 'Chest · Triceps · Core', color: colors.primary },
  squat: { emoji: '🦵', group: 'Lower', level: 'Beginner', muscles: 'Quads · Glutes', color: colors.green },
  lunges: { emoji: '🏃', group: 'Lower', level: 'Beginner', muscles: 'Quads · Glutes · Balance', color: colors.green },
  plank: { emoji: '🧘', group: 'Core', level: 'Beginner', muscles: 'Core · Shoulders', color: colors.amber },
  jumping_jacks: { emoji: '🤸', group: 'Cardio', level: 'Beginner', muscles: 'Full body cardio', color: colors.orange },
  bicep_curls: { emoji: '🏋️', group: 'Upper', level: 'Beginner', muscles: 'Biceps', color: colors.primary },
  shoulder_press: { emoji: '🙌', group: 'Upper', level: 'Intermediate', muscles: 'Shoulders · Triceps', color: colors.violet },
  deadlifts: { emoji: '⚡', group: 'Lower', level: 'Advanced', muscles: 'Hamstrings · Glutes · Back', color: colors.red },
  russian_twists: { emoji: '🌀', group: 'Core', level: 'Intermediate', muscles: 'Obliques · Core', color: colors.amber },
  pull_ups: { emoji: '🧗', group: 'Upper', level: 'Advanced', muscles: 'Back · Biceps', color: colors.pink },
};
const LEVEL_COLOR: Record<string, string> = { Beginner: colors.green, Intermediate: colors.amber, Advanced: colors.red };

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export default function ExercisesScreen({ navigation }: NativeStackScreenProps<ExercisesStackParams, 'ExerciseList'>) {
  const insets = useSafeAreaInsets();
  const { workouts, profile } = useAppStore();
  const [group, setGroup] = useState<'All' | Group>('All');

  const week = useMemo(() => lastDays(workouts, 7), [workouts]);
  const today = week[week.length - 1];
  const maxKcal = Math.max(...week.map(d => d.kcal), 1);
  const days = streak(workouts);
  const best = useMemo(() => {
    const m: Record<string, number> = {};
    workouts.forEach(w => { m[w.exerciseId] = Math.max(m[w.exerciseId] ?? 0, w.reps); });
    return m;
  }, [workouts]);
  const list = EXERCISE_IDS.filter(id => group === 'All' || META[id].group === group);

  return (
    <ScrollView style={s.root} contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 28 }} showsVerticalScrollIndicator={false}>
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Text style={font.muted}>{greeting()} 👋</Text>
          <Text style={font.h1}>Let's train</Text>
        </View>
        <View style={s.streak}>
          <FlameIcon size={16} color={colors.orange} />
          <Text style={s.streakText}>{days} day{days === 1 ? '' : 's'}</Text>
        </View>
      </View>

      {/* ---- today hero ---- */}
      <Gradient colors={['#2563EB', '#7C3AED']} style={[s.hero, shadow]}>
        <Text style={s.heroLabel}>TODAY</Text>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
          <Text style={s.heroBig}>{Math.round(today.kcal)}</Text>
          <Text style={s.heroUnit}>kcal burned</Text>
        </View>
        <View style={s.heroStats}>
          <Stat value={String(today.minutes)} label="min" />
          <Stat value={String(today.reps)} label="reps" />
          <Stat value={String(today.count)} label="workouts" />
        </View>
        <View style={s.bars}>
          {week.map((d, i) => (
            <View key={i} style={s.barCol}>
              <View style={s.barTrack}>
                <View style={[s.barFill, { height: `${Math.max((d.kcal / maxKcal) * 100, d.kcal ? 8 : 0)}%`, backgroundColor: d.today ? '#fff' : 'rgba(255,255,255,0.55)' }]} />
              </View>
              <Text style={[s.barLabel, d.today && { color: '#fff', fontWeight: '800' }]}>{d.label}</Text>
            </View>
          ))}
        </View>
      </Gradient>

      {/* ---- AI badge ---- */}
      <View style={s.ai}>
        <BoltIcon size={16} color={colors.primary} />
        <Text style={s.aiText}>AI form coach watches your camera and shows <Text style={{ color: colors.green }}>green</Text> / <Text style={{ color: colors.amber }}>amber</Text> / <Text style={{ color: colors.red }}>red</Text> live.</Text>
      </View>

      {/* ---- filters ---- */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={s.chips}>
        {GROUPS.map(g => (
          <Pressable key={g} onPress={() => setGroup(g)} style={[s.chip, group === g && s.chipOn]}>
            <Text style={[s.chipText, group === g && { color: '#fff' }]}>{g}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* ---- exercise cards ---- */}
      <View style={{ paddingHorizontal: 16, gap: 12 }}>
        {list.map(id => {
          const ex = EXERCISES[id], m = META[id];
          const kcal10 = Math.round(ex.met * profile.weightKg * (10 / 60));
          return (
            <Pressable key={id} onPress={() => navigation.navigate('Workout', { exerciseId: id })}
              style={({ pressed }) => [s.card, pressed && { transform: [{ scale: 0.98 }], opacity: 0.9 }]}>
              <View style={[s.emoji, { backgroundColor: m.color + '26', borderColor: m.color + '66' }]}>
                <Text style={{ fontSize: 26 }}>{m.emoji}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.cardTitle}>{ex.name}</Text>
                <Text style={s.cardSub}>{m.muscles}</Text>
                <View style={s.tags}>
                  <Tag text={ex.hold ? 'Timed hold' : 'Reps'} color={colors.primary} />
                  <Tag text={m.level} color={LEVEL_COLOR[m.level]} />
                  <Tag text={`~${kcal10} kcal / 10 min`} color={colors.orange} />
                  {best[id] ? <Tag text={`Best ${best[id]} reps`} color={colors.green} /> : null}
                </View>
              </View>
              <Gradient colors={['#2563EB', '#38BDF8']} style={s.go}>
                <ChevronIcon size={20} color="#fff" stroke={2.5} />
              </Gradient>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const Stat = ({ value, label }: { value: string; label: string }) => (
  <View>
    <Text style={s.statV}>{value}</Text>
    <Text style={s.statL}>{label}</Text>
  </View>
);
const Tag = ({ text, color }: { text: string; color: string }) => (
  <View style={[s.tag, { backgroundColor: color + '22' }]}>
    <Text style={[s.tagText, { color }]}>{text}</Text>
  </View>
);

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, marginBottom: 14 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8 },
  streakText: { color: colors.text, fontWeight: '800', fontSize: 13 },
  hero: { marginHorizontal: 16, borderRadius: radius.lg, padding: 18 },
  heroLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '800', letterSpacing: 1.4 },
  heroBig: { color: '#fff', fontSize: 46, fontWeight: '800', lineHeight: 52 },
  heroUnit: { color: 'rgba(255,255,255,0.8)', fontSize: 14, marginBottom: 8, fontWeight: '600' },
  heroStats: { flexDirection: 'row', gap: 28, marginTop: 6 },
  statV: { color: '#fff', fontSize: 20, fontWeight: '800' },
  statL: { color: 'rgba(255,255,255,0.7)', fontSize: 12 },
  bars: { flexDirection: 'row', gap: 8, marginTop: 16, height: 70 },
  barCol: { flex: 1, alignItems: 'center', gap: 4 },
  barTrack: { flex: 1, width: '100%', borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.14)', justifyContent: 'flex-end', overflow: 'hidden' },
  barFill: { width: '100%', borderRadius: 6 },
  barLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 11, fontWeight: '600' },
  ai: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginTop: 14, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  aiText: { flex: 1, color: colors.muted, fontSize: 12, lineHeight: 17 },
  chips: { paddingHorizontal: 16, paddingVertical: 16, gap: 8 },
  chip: { paddingHorizontal: 18, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: colors.blue, borderColor: colors.blue },
  chipText: { color: colors.muted, fontWeight: '700', fontSize: 13 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  emoji: { width: 58, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '800' },
  cardSub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  tag: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  tagText: { fontSize: 11, fontWeight: '700' },
  go: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
