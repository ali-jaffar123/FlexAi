import React, { useEffect, useRef, useState } from 'react';
import {
  Animated, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChatMsg, askCoach } from '../services/gemini';
import { colors, radius } from '../theme';
import Gradient from '../ui/Gradient';
import { SendIcon, SparkIcon } from '../ui/Icons';

const GREETING: ChatMsg = { role: 'model', text: "Hi! I'm your fitness coach 💪 Ask me about form, workouts or nutrition." };
const SUGGESTIONS = [
  'How do I squat correctly?', 'Best post-workout meal?', 'Give me a beginner plan', 'How many calories does a push-up burn?',
  'How much protein do I need?', 'How do I recover faster?',
];

function Typing() {
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0.3))).current;
  useEffect(() => {
    const loops = dots.map((d, i) =>
      Animated.loop(Animated.sequence([
        Animated.delay(i * 160),
        Animated.timing(d, { toValue: 1, duration: 350, useNativeDriver: true }),
        Animated.timing(d, { toValue: 0.3, duration: 350, useNativeDriver: true }),
      ])));
    loops.forEach(l => l.start());
    return () => loops.forEach(l => l.stop());
  }, [dots]);
  return (
    <View style={[s.bubble, s.bot, { flexDirection: 'row', gap: 5, paddingVertical: 14 }]}>
      {dots.map((d, i) => <Animated.View key={i} style={[s.dot, { opacity: d }]} />)}
    </View>
  );
}

export default function ChatbotScreen() {
  const insets = useSafeAreaInsets();
  const [msgs, setMsgs] = useState<ChatMsg[]>([GREETING]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | undefined>();
  const [online, setOnline] = useState<boolean | null>(null);
  const list = useRef<FlatList>(null);

  const send = async (override?: string) => {
    const text = (override ?? input).trim();
    if (!text || busy) return;
    const next = [...msgs, { role: 'user', text } as ChatMsg];
    setMsgs(next); setInput(''); setBusy(true);
    // Gemini requires the history to start with a user turn -> drop the greeting
    const reply = await askCoach(next.filter((m, i) => !(i === 0 && m.role === 'model')));
    setMsgs([...next, { role: 'model', text: reply.text }]);
    setProblem(reply.problem);
    setOnline(!reply.offline);
    setBusy(false);
  };

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <Gradient colors={['#1D4ED8', '#7C3AED']} style={s.header}>
        <View style={s.avatar}><SparkIcon size={22} color="#fff" /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>Athletix Coach</Text>
          <View style={s.statusRow}>
            <View style={[s.statusDot, { backgroundColor: online === false ? colors.amber : colors.green }]} />
            <Text style={s.status}>{online === false ? 'Offline mode' : online ? 'AI coach online' : 'Ready'}</Text>
          </View>
        </View>
      </Gradient>

      {problem ? (
        <View style={s.notice}>
          <Text style={s.noticeText}>⚠️  {problem}</Text>
        </View>
      ) : null}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          ref={list}
          data={msgs}
          keyExtractor={(_, i) => String(i)}
          contentContainerStyle={{ padding: 14, gap: 10 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          ListFooterComponent={busy ? <Typing /> : null}
          renderItem={({ item }) =>
            item.role === 'user' ? (
              <Gradient colors={['#2563EB', '#38BDF8']} style={[s.bubble, s.user]}>
                <Text style={s.userText}>{item.text}</Text>
              </Gradient>
            ) : (
              <View style={[s.bubble, s.bot]}>
                <Text style={s.botText}>{item.text}</Text>
              </View>
            )
          }
        />

        {msgs.length === 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipsScroll} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">
            {SUGGESTIONS.map(q => (
              <Pressable key={q} style={s.chip} onPress={() => send(q)}>
                <Text style={s.chipText}>{q}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        <View style={s.bar}>
          <TextInput
            style={s.input}
            value={input}
            onChangeText={setInput}
            placeholder="Ask about form, workouts, nutrition…"
            placeholderTextColor={colors.faint}
            selectionColor={colors.primary}
            multiline
            returnKeyType="send"
            blurOnSubmit
            onSubmitEditing={() => send()}
          />
          <Pressable onPress={() => send()} disabled={busy || !input.trim()} style={({ pressed }) => [{ opacity: busy || !input.trim() ? 0.4 : pressed ? 0.8 : 1 }]}>
            <Gradient colors={['#22C55E', '#16A34A']} style={s.send}>
              <SendIcon size={20} color="#fff" />
            </Gradient>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  title: { color: '#fff', fontSize: 18, fontWeight: '800' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  status: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '600' },
  notice: { backgroundColor: 'rgba(251,191,36,0.14)', borderBottomWidth: 1, borderColor: 'rgba(251,191,36,0.35)', paddingHorizontal: 14, paddingVertical: 8 },
  noticeText: { color: colors.amber, fontSize: 12, lineHeight: 17 },
  bubble: { maxWidth: '86%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
  user: { alignSelf: 'flex-end', borderBottomRightRadius: 5 },
  bot: { alignSelf: 'flex-start', backgroundColor: colors.surface2, borderBottomLeftRadius: 5, borderWidth: 1, borderColor: colors.border },
  userText: { color: '#fff', fontSize: 15, lineHeight: 21 },
  botText: { color: colors.text, fontSize: 15, lineHeight: 21 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.muted },
  chipsScroll: { flexGrow: 0, flexShrink: 0 }, // a horizontal ScrollView would otherwise grow to fill the screen
  chips: { paddingHorizontal: 12, paddingBottom: 8, gap: 8, alignItems: 'center' },
  chip: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9 },
  chipText: { color: colors.primary, fontSize: 13, fontWeight: '600' },
  bar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 10, borderTopWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  input: {
    flex: 1, maxHeight: 110, minHeight: 44, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border,
    borderRadius: 22, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11, color: colors.text, fontSize: 15,
  },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
