import React, { useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ChatMsg, askCoach } from '../services/gemini';

export default function ChatbotScreen() {
  const [msgs, setMsgs] = useState<ChatMsg[]>([{ role: 'model', text: "Hi! I'm your fitness coach. Ask me about form, workouts or nutrition." }]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const list = useRef<FlatList>(null);

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    const next = [...msgs, { role: 'user', text } as ChatMsg];
    setMsgs(next); setInput(''); setBusy(true);
    try {
      // Gemini requires history to start with a user turn -> drop the greeting
      const reply = await askCoach(next.filter((m, i) => !(i === 0 && m.role === 'model')));
      setMsgs([...next, { role: 'model', text: reply }]);
    } catch {
      setMsgs([...next, { role: 'model', text: 'Something went wrong. Check your connection / API key.' }]);
    } finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <FlatList
        ref={list} data={msgs} keyExtractor={(_, i) => String(i)} contentContainerStyle={{ padding: 12, gap: 8 }}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        renderItem={({ item }) => (
          <View style={[s.bubble, item.role === 'user' ? s.user : s.bot]}>
            <Text style={item.role === 'user' ? { color: '#fff' } : undefined}>{item.text}</Text>
          </View>
        )}
      />
      {busy && <ActivityIndicator style={{ margin: 6 }} />}
      <View style={s.bar}>
        <TextInput style={s.input} value={input} onChangeText={setInput} placeholder="Ask about fitness…" onSubmitEditing={send} />
        <Pressable style={s.send} onPress={send}><Text style={{ color: '#fff', fontWeight: '700' }}>Send</Text></Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  bubble: { maxWidth: '85%', padding: 10, borderRadius: 14 },
  user: { alignSelf: 'flex-end', backgroundColor: '#111827' }, bot: { alignSelf: 'flex-start', backgroundColor: '#f3f4f6' },
  bar: { flexDirection: 'row', padding: 8, gap: 8, borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#d1d5db' },
  input: { flex: 1, borderWidth: 1, borderColor: '#d1d5db', borderRadius: 20, paddingHorizontal: 14 },
  send: { backgroundColor: '#22c55e', paddingHorizontal: 16, justifyContent: 'center', borderRadius: 20 },
});
