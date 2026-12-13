/**
 * 🗓️ «خطة اليوم» الذكية — a 3-step (~10 minute) daily session for Sara with a real day streak.
 * 1) one 3D video situation (the next one not watched yet), 2) a 3-word smart review, 3) one quick exercise.
 * Local only, additive key sara_daily_plan_v1_<uid>. Never touches XP, progress, certificates or Firestore.
 */
import { SARA_VIDEO_SCENES, type SaraVideoScene } from '../data/saraVideoScenes';
import { displayWords, readStars } from './saraVideoPractice';
import { usefulWord } from './saraSpacedRepetition';

export type DailyStep = 'video' | 'review' | 'exercise';
export const DAILY_STEPS: DailyStep[] = ['video', 'review', 'exercise'];
export interface DailyPlanDay { date: string; sceneId: string; steps: Record<DailyStep, boolean>; doneAt?: number }
export interface DailyStreak { current: number; best: number; lastDate: string | null }
export interface DailyPlanStore { v: 1; days: Record<string, DailyPlanDay>; streak: DailyStreak }

type KV = { getItem(k: string): string | null; setItem(k: string, v: string): void };
const ls = (): KV | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };
export const dailyPlanKey = (uid?: string | null) => 'sara_daily_plan_v1_' + (uid || 'guest');

const pad = (n: number) => String(n).padStart(2, '0');
/** Local calendar day (the student's own midnight), YYYY-MM-DD. */
export const localDay = (t: number | Date = Date.now()) => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
export const addDays = (day: string, n: number) => { const [y, m, d] = day.split('-').map(Number); return localDay(new Date(y, m - 1, d + n, 12)); };

const empty = (): DailyPlanStore => ({ v: 1, days: {}, streak: { current: 0, best: 0, lastDate: null } });
export const readDailyPlan = (uid?: string | null, store: KV | null = ls()): DailyPlanStore => {
  try { const o = JSON.parse(store?.getItem(dailyPlanKey(uid)) || 'null'); if (o && o.days && o.streak) return o as DailyPlanStore; } catch { /* ignore */ }
  return empty();
};
const save = (uid: string | null | undefined, s: DailyPlanStore, store: KV | null) => { try { store?.setItem(dailyPlanKey(uid), JSON.stringify(s)); } catch { /* ignore */ } return s; };

/** The next clip she has not watched yet (in the gallery order); after all 50, rotate one per day. */
export const pickSceneForDay = (uid: string | null | undefined, day: string): SaraVideoScene => {
  const stars = readStars(uid);
  const next = SARA_VIDEO_SCENES.find(s => !stars[s.id]?.watched);
  if (next) return next;
  const [y, m, d] = day.split('-').map(Number); const n = Math.floor(new Date(y, m - 1, d).getTime() / 86400000);
  return SARA_VIDEO_SCENES[((n % SARA_VIDEO_SCENES.length) + SARA_VIDEO_SCENES.length) % SARA_VIDEO_SCENES.length];
};

/** Today's plan (created on first look and then fixed for the whole day). */
export const todayPlan = (uid?: string | null, now = Date.now(), store: KV | null = ls()): { store: DailyPlanStore; day: DailyPlanDay } => {
  const s = readDailyPlan(uid, store); const date = localDay(now);
  if (!s.days[date] || !SARA_VIDEO_SCENES.some(x => x.id === s.days[date].sceneId)) {
    s.days[date] = { date, sceneId: pickSceneForDay(uid, date).id, steps: { video: false, review: false, exercise: false } };
    // keep the store small: only the last 60 days
    const keys = Object.keys(s.days).sort(); while (keys.length > 60) delete s.days[keys.shift()!];
    save(uid, s, store);
  }
  return { store: s, day: s.days[date] };
};

/** Streak shown today: still alive if the last finished day was today or yesterday. */
export const liveStreak = (s: DailyPlanStore, now = Date.now()) => {
  const today = localDay(now);
  return s.streak.lastDate === today || s.streak.lastDate === addDays(today, -1) ? s.streak.current : 0;
};
export const stepsDone = (d: DailyPlanDay) => DAILY_STEPS.filter(k => d.steps[k]).length;

/** Mark one step; finishing all three the first time today extends the streak. */
export const markDailyStep = (uid: string | null | undefined, step: DailyStep, now = Date.now(), store: KV | null = ls()): { store: DailyPlanStore; day: DailyPlanDay; justFinished: boolean } => {
  const { store: s, day } = todayPlan(uid, now, store);
  day.steps[step] = true; let justFinished = false;
  if (!day.doneAt && stepsDone(day) === DAILY_STEPS.length) {
    day.doneAt = now; justFinished = true;
    const today = day.date; const st = s.streak;
    if (st.lastDate !== today) { st.current = st.lastDate === addDays(today, -1) ? st.current + 1 : 1; st.lastDate = today; st.best = Math.max(st.best, st.current); }
  }
  save(uid, s, store);
  return { store: s, day, justFinished };
};

/** Days finished in the last 7 days (today included). */
export const weekDoneDays = (s: DailyPlanStore, now = Date.now()) => { const today = localDay(now); let n = 0; for (let i = 0; i < 7; i++) if (s.days[addDays(today, -i)]?.doneAt) n++; return n; };

/** Quick fill-the-blank on the clip's sentence: the longest useful word is hidden; 2 distractors from other clips. */
export interface BlankExercise { line: string; before: string; after: string; answer: string; options: string[]; sceneId: string }
export const buildBlankExercise = (scene: SaraVideoScene, seed = 1): BlankExercise => {
  const line = scene.lines.find(l => displayWords(l.en).some(usefulWord))?.en || scene.lines[0].en;
  const words = displayWords(line);
  const candidates = words.filter(usefulWord);
  const answer = (candidates.length ? candidates : words).slice().sort((a, b) => b.length - a.length)[0];
  const raw = line.split(/\s+/); const idx = raw.findIndex(w => w.replace(/^[«"(]+|[،؟!.,:;؛"»)?]+$/g, '') === answer);
  const before = raw.slice(0, Math.max(0, idx)).join(' '); const after = raw.slice(idx + 1).join(' ');
  const tail = idx >= 0 ? raw[idx].slice(raw[idx].indexOf(answer) + answer.length) : '';
  const pool = SARA_VIDEO_SCENES.filter(s => s.id !== scene.id).flatMap(s => s.lines.flatMap(l => displayWords(l.en))).filter(w => usefulWord(w) && w.toLowerCase() !== answer.toLowerCase());
  const uniq = Array.from(new Set(pool.map(w => w.toLowerCase())));
  let x = seed * 9301 + 49297; const rnd = () => { x = (x * 9301 + 49297) % 233280; return x / 233280; };
  const ds: string[] = []; while (ds.length < 2 && uniq.length) ds.push(uniq.splice(Math.floor(rnd() * uniq.length), 1)[0]);
  const options = [answer, ...ds];
  for (let i = options.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [options[i], options[j]] = [options[j], options[i]]; }
  return { line, before, after: (tail + (after ? ' ' + after : '')).trim(), answer, options, sceneId: scene.id };
};
