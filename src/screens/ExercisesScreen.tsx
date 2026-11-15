import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { EXERCISE_IDS, EXERCISES } from '../data/exercises';
import type { ExercisesStackParams } from '../navigation/RootNavigator';

export default function ExercisesScreen({ navigation }: NativeStackScreenProps<ExercisesStackParams, 'ExerciseList'>) {
  return (
    <FlatList
      contentContainerStyle={{ padding: 16, gap: 10 }}
      data={EXERCISE_IDS}
      keyExtractor={id => id}
      renderItem={({ item }) => (
        <Pressable style={s.card} onPress={() => navigation.navigate('Workout', { exerciseId: item })}>
          <View>
            <Text style={s.title}>{EXERCISES[item].name}</Text>
            <Text style={s.sub}>MET {EXERCISES[item].met} · {EXERCISES[item].hold ? 'timed hold' : 'rep based'}</Text>
          </View>
          <Text style={s.go}>›</Text>
        </Pressable>
      )}
    />
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderRadius: 12, backgroundColor: '#f3f4f6' },
  title: { fontSize: 17, fontWeight: '600' },
  sub: { color: '#6b7280', marginTop: 2 },
  go: { fontSize: 26, color: '#9ca3af' },
});
