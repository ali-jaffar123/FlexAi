import Config from 'react-native-config';
import { GEMINI_API_KEY as LOCAL_KEY } from '../config/secrets';
import { EXERCISES, EXERCISE_IDS } from '../data/exercises';
import { REFERENCE_CUES } from '../reference/kinematics';

export type ChatMsg = { role: 'user' | 'model'; text: string };
/** `offline` = answered by the built-in coach; `problem` = why Gemini could not be used (shown to the user). */
export type CoachReply = { text: string; offline: boolean; problem?: string };

const BASE = 'https://generativelanguage.googleapis.com/v1beta';
let model = 'gemini-flash-latest'; // alias that Google keeps pointing at the current Flash model
const SYSTEM = `You are Athletix Coach, a concise, friendly fitness assistant inside a workout-form-tracking app.
Answer fitness, exercise form, nutrition and recovery questions. Keep answers short (under 150 words), practical and safe.
Suggest a doctor/physio for pain or injuries. Politely decline unrelated topics.`;

const apiKey = () => String((Config as any)?.GEMINI_API_KEY || LOCAL_KEY || '').trim();
type Problem = { problem: string };

/** If the model id is unknown (404), ask Google which Flash model this key can use. */
async function pickModel(k: string): Promise<string | null> {
  try {
    const res = await fetch(`${BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': k } });
    if (!res.ok) return null;
    const data = await res.json();
    const names: string[] = (data.models ?? [])
      .filter((m: any) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m: any) => String(m.name).replace('models/', ''));
    const flash = names.filter(n => /flash/.test(n) && !/(lite|image|tts|live|audio|thinking|exp|preview)/.test(n));
    flash.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    return flash[0] ?? names.find(n => /flash/.test(n)) ?? null;
  } catch { return null; }
}

async function callGemini(k: string, history: ChatMsg[], retried = false): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  let res: Response;
  try {
    res = await fetch(`${BASE}/models/${model}:generateContent`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': k },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: history.map(m => ({ role: m.role, parts: [{ text: m.text }] })),
      }),
    });
  } catch (e: any) {
    throw { problem: e?.name === 'AbortError' ? 'Gemini took too long to answer (timeout).' : "Can't reach Google - check the phone's internet connection." } as Problem;
  } finally { clearTimeout(timer); }

  if (res.status === 404 && !retried) {
    const m = await pickModel(k);
    if (m && m !== model) { model = m; return callGemini(k, history, true); }
  }
  if (!res.ok) {
    let detail = '';
    try { detail = (await res.json())?.error?.message ?? ''; } catch { /* ignore */ }
    if (res.status === 400 && /api key/i.test(detail)) throw { problem: 'The Gemini API key is invalid. Create a new one at aistudio.google.com/apikey.' } as Problem;
    if (res.status === 403) throw { problem: `Key rejected (403). ${detail.slice(0, 110)}` } as Problem;
    if (res.status === 429) throw { problem: 'Gemini quota/rate limit reached (429). Wait a minute and try again.' } as Problem;
    throw { problem: `Gemini error ${res.status}. ${detail.slice(0, 110)}` } as Problem;
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('').trim();
  return text || "I couldn't answer that one - try rephrasing your question.";
}

export async function askCoach(history: ChatMsg[]): Promise<CoachReply> {
  const lastUser = [...history].reverse().find(m => m.role === 'user')?.text ?? '';
  const k = apiKey();
  if (!k) {
    return {
      text: offlineCoach(lastUser), offline: true,
      problem: 'No Gemini API key found. Paste it into src/config/secrets.ts and reload.',
    };
  }
  try {
    return { text: await callGemini(k, history), offline: false };
  } catch (e: any) {
    return { text: offlineCoach(lastUser), offline: true, problem: e?.problem ?? 'Gemini is not reachable right now.' };
  }
}

/* ---------------------------------------------------------------------------------------------
 * Built-in coach: answers common questions with no internet / API key, so the chat never feels dead.
 * ------------------------------------------------------------------------------------------- */
const MISTAKES: Record<string, string> = {
  push_up: 'Common mistakes: hips sagging or piking, flaring elbows to 90 degrees, and not going down far enough.',
  squat: 'Common mistakes: knees caving in, heels lifting, chest dropping forward, and stopping well above parallel.',
  lunges: 'Common mistakes: leaning the torso forward, front knee collapsing inward, and a step that is too short.',
  plank: 'Common mistakes: hips sagging, hips too high, and looking up so the neck strains.',
  jumping_jacks: 'Common mistakes: bent arms, landing on stiff legs, and arms not reaching overhead.',
  bicep_curls: 'Common mistakes: swinging the body, letting elbows drift forward, and dropping the weight too fast.',
  shoulder_press: 'Common mistakes: arching the lower back, uneven arms, and not locking out overhead.',
  deadlifts: 'Common mistakes: rounding the back, squatting the weight instead of hinging, and the bar drifting away from the legs.',
  russian_twists: 'Common mistakes: rounding the back, moving only the arms, and rushing the rotation.',
  pull_ups: 'Common mistakes: kipping or swinging, half reps, and shrugging the shoulders up to the ears.',
};
const NAME_HINTS: Record<string, string[]> = {
  push_up: ['push', 'pushup'], squat: ['squat'], lunges: ['lunge'], plank: ['plank'], jumping_jacks: ['jumping', 'jack'],
  bicep_curls: ['bicep', 'curl'], shoulder_press: ['shoulder', 'overhead press'], deadlifts: ['deadlift'],
  russian_twists: ['russian', 'twist'], pull_ups: ['pull', 'chin-up', 'chinup'],
};

export function offlineCoach(q: string): string {
  const t = q.toLowerCase();
  const re = (r: RegExp) => r.test(t);

  if (re(/\b(pain|hurt|hurts|injur\w*|sprain\w*)\b/)) {
    return "I can't diagnose pain. Stop the exercise, rest, and see a doctor or physiotherapist if it is sharp, in a joint, or lasts more than a couple of days.";
  }
  if (re(/\b(calorie|calories|burn|burned|kcal)\b/)) {
    const ex10 = EXERCISE_IDS.slice(0, 4).map(id => `${EXERCISES[id].name} ${Math.round(EXERCISES[id].met * 70 * (10 / 60))}`).join(', ');
    return `Calories burned = MET x body weight (kg) x hours. For a 70 kg person, 10 minutes of: ${ex10} kcal. The Calories tab uses your own weight and logs every workout.`;
  }
  const ex = EXERCISE_IDS.find(id => NAME_HINTS[id].some(h => t.includes(h)));
  if (ex) {
    return `${EXERCISES[ex].name}: ${REFERENCE_CUES[ex].replace(/ • /g, '. ')}.\n\n${MISTAKES[ex]}\n\nOpen the exercise in the app and the coach will check your form live.`;
  }
  if (re(/\b(protein|diet|meal|meals|eat|food|nutrition|breakfast|dinner)\b/)) {
    return 'Aim for roughly 1.6-2.2 g of protein per kg of body weight, spread over 3-4 meals (eggs, chicken, fish, yoghurt, lentils, paneer). Add carbs (rice, oats, fruit) before training and a protein-rich meal within a couple of hours after. Drink water through the day.';
  }
  if (re(/\b(plan|routine|schedule|beginner|program|programme)\b/)) {
    return 'Simple beginner plan:\nDay 1 - Squats, Push-ups, Plank (3 sets)\nDay 2 - Rest or a walk\nDay 3 - Lunges, Shoulder Press, Bicep Curls (3 sets)\nDay 4 - Rest\nDay 5 - Deadlifts, Pull-ups, Jumping Jacks (3 sets)\nStart with 8-12 reps per set and add a rep each week.';
  }
  if (re(/\b(lose|loss|fat|slim|cutting)\b/)) {
    return 'Fat loss comes from a modest calorie deficit (about 300-500 kcal below maintenance - see TDEE in the Calories tab), enough protein, 7-9 hours of sleep and regular training. Aim for 0.25-0.75 kg per week.';
  }
  if (re(/\b(muscle|bulk|bulking|gain|mass)\b/)) {
    return 'To build muscle: train each muscle 2x per week, push close to failure with good form, eat 200-300 kcal above maintenance with plenty of protein, and sleep well. Progress slowly by adding reps before weight.';
  }
  if (re(/\b(sore|soreness|recover|recovery|rest|sleep)\b/)) {
    return 'Mild soreness is normal for 1-2 days. Help recovery with sleep (7-9 h), protein, water, easy walking and light stretching. Sharp or joint pain is different - stop and see a doctor or physio.';
  }
  if (re(/\b(hi|hello|hey|salam|assalam\w*)\b/)) {
    return "Hi! I'm your fitness coach. Ask me about exercise form, workout plans, calories or nutrition.";
  }
  return 'I can help with exercise form (try "how do I squat correctly?"), workout plans, calories and nutrition. Connect the Gemini key for open-ended answers.';
}
