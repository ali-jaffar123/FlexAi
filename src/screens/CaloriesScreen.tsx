import React from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import { useAppStore } from '../store/useAppStore';
import { ACTIVITY_MULT, Activity, bmr, tdee } from '../utils/calories';
import { EXERCISES } from '../data/exercises';

const num = (t: string) => (t === '' ? 0 : Number(t.replace(/[^0-9.]/g, '')) || 0);

export default function CaloriesScreen() {
  const { profile: p, setProfile, workouts } = useAppStore();
  const b = bmr(p.weightKg, p.heightCm, p.age, p.sex);
  const t = tdee(b, p.activity);
  const today = new Date().toDateString();
  const burnedToday = workouts.filter(w => new Date(w.date).toDateString() === today).reduce((a, w) => a + w.kcal, 0);

  const Field = ({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) => (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput style={s.input} keyboardType="numeric" value={String(value || '')} onChangeText={x => onChange(num(x))} />
    </View>
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <View style={s.row}>
        <Field label="Height (cm)" value={p.heightCm} onChange={n => setProfile({ heightCm: n })} />
        <Field label="Weight (kg)" value={p.weightKg} onChange={n => setProfile({ weightKg: n })} />
        <Field label="Age" value={p.age} onChange={n => setProfile({ age: n })} />
      </View>
      <View style={s.row}>
        {(['male', 'female'] as const).map(x => (
          <Pressable key={x} style={[s.chip, p.sex === x && s.chipOn]} onPress={() => setProfile({ sex: x })}>
            <Text style={p.sex === x ? s.chipTextOn : undefined}>{x}</Text>
          </Pressable>
        ))}
      </View>
      <View style={[s.row, { flexWrap: 'wrap' }]}>
        {(Object.keys(ACTIVITY_MULT) as Activity[]).map(a => (
          <Pressable key={a} style={[s.chip, p.activity === a && s.chipOn]} onPress={() => setProfile({ activity: a })}>
            <Text style={p.activity === a ? s.chipTextOn : undefined}>{a.replace('_', ' ')} ×{ACTIVITY_MULT[a]}</Text>
          </Pressable>
        ))}
      </View>

      <View style={s.card}><Text style={s.big}>{Math.round(b)} kcal</Text><Text>BMR (Mifflin-St Jeor)</Text></View>
      <View style={s.card}><Text style={s.big}>{Math.round(t)} kcal</Text><Text>TDEE (daily maintenance)</Text></View>
      <View style={s.card}><Text style={s.big}>{Math.round(burnedToday)} kcal</Text><Text>Burned in workouts today</Text></View>

      <Text style={s.h}>Workout history</Text>
      {workouts.length === 0 && <Text style={{ color: '#6b7280' }}>No workouts logged yet.</Text>}
      {workouts.slice(0, 30).map(w => (
        <View key={w.id} style={s.log}>
          <Text style={{ fontWeight: '600' }}>{(EXERCISES as any)[w.exerciseId]?.name ?? w.exerciseId}</Text>
          <Text>{new Date(w.date).toLocaleDateString()} · {Math.round(w.seconds / 60)} min · {w.reps} reps · {w.kcal.toFixed(0)} kcal</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  field: { flex: 1 }, label: { fontSize: 12, color: '#6b7280', marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, padding: 10 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, backgroundColor: '#f3f4f6' },
  chipOn: { backgroundColor: '#111827' }, chipTextOn: { color: '#fff' },
  card: { padding: 16, borderRadius: 12, backgroundColor: '#f3f4f6' },
  big: { fontSize: 26, fontWeight: '800' }, h: { fontSize: 18, fontWeight: '700', marginTop: 8 },
  log: { padding: 12, borderRadius: 10, backgroundColor: '#f9fafb' },
});
