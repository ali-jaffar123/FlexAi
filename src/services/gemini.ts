import Config from 'react-native-config';

export type ChatMsg = { role: 'user' | 'model'; text: string };
const MODEL = 'gemini-2.5-flash';
const SYSTEM = `You are Athletix Coach, a concise, friendly fitness assistant. Answer fitness, exercise form,
nutrition and recovery questions. Give practical, safe advice, suggest a doctor/physio for pain or injuries,
and politely decline unrelated topics.`;

export async function askCoach(history: ChatMsg[]): Promise<string> {
  // For production, route through your own backend so the API key isn't shipped inside the app binary.
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${Config.GEMINI_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: history.map(m => ({ role: m.role, parts: [{ text: m.text }] })),
      }),
    },
  );
  if (!res.ok) throw new Error(`Gemini error ${res.status}`);
  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join('') ?? 'Sorry, no response.';
}
