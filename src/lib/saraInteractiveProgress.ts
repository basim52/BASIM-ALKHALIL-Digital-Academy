/**
 * ✨ «الفيديو التفاعلي» progress — local only, additive key sara_interactive_videos_v1_<uid>.
 * Per lesson: the checkpoints answered correctly, the ones solved on the first try and 0–3 stars
 * (one star per checkpoint solved). Never touches XP, certificates, lesson progress or Firestore.
 * Wrong first tries are logged into Sara's Smart Review (saraSpacedRepetition.logMistakeWord).
 */
import { lessonCheckpointTime, lessonsOf, type InteractiveCheckpoint, type InteractiveLesson, type InteractiveTrack } from '../data/saraInteractiveVideos';
import { logMistakeWord } from './saraSpacedRepetition';

type KV = { getItem(k: string): string | null; setItem(k: string, v: string): void };
const ls = (): KV | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };

export interface InteractiveLessonProgress { done: string[]; firstTry: string[]; stars: number; completedAt?: number; at: number }
export interface InteractiveState { v: 1; lessons: Record<string, InteractiveLessonProgress> }

export const interactiveKey = (uid?: string | null) => 'sara_interactive_videos_v1_' + (uid || 'guest');

export const readInteractive = (uid?: string | null, store: KV | null = ls()): InteractiveState => {
  try {
    const o = JSON.parse(store?.getItem(interactiveKey(uid)) || 'null');
    if (o && typeof o === 'object' && o.lessons && typeof o.lessons === 'object') return { v: 1, lessons: o.lessons };
  } catch { /* ignore */ }
  return { v: 1, lessons: {} };
};
const save = (uid: string | null | undefined, s: InteractiveState, store: KV | null) => { try { store?.setItem(interactiveKey(uid), JSON.stringify(s)); } catch { /* quota / private mode */ } return s; };

/** Stars for a lesson: one per solved checkpoint (0–3). */
export const starsFor = (done: string[], total = 3) => Math.max(0, Math.min(3, Math.min(total, new Set(done).size)));
export const lessonStars = (s: InteractiveState, lessonId: string) => s.lessons[lessonId]?.stars || 0;
export const isLessonComplete = (s: InteractiveState, l: InteractiveLesson) => {
  const done = new Set(s.lessons[l.id]?.done || []);
  return l.checkpoints.every(c => done.has(c.id));
};
/** Completed lessons in a track, e.g. 2/5. */
export const trackProgress = (s: InteractiveState, t: InteractiveTrack) => {
  const ls = lessonsOf(t);
  return { done: ls.filter(l => isLessonComplete(s, l)).length, total: ls.length, stars: ls.reduce((n, l) => n + lessonStars(s, l.id), 0) };
};

/** Save one solved checkpoint (best result kept; idempotent). */
export const markCheckpoint = (uid: string | null | undefined, lesson: InteractiveLesson, cpId: string, firstTry: boolean, now = Date.now(), store: KV | null = ls()): InteractiveState => {
  const s = readInteractive(uid, store);
  if (!lesson.checkpoints.some(c => c.id === cpId)) return s;
  const cur = s.lessons[lesson.id] || { done: [], firstTry: [], stars: 0, at: now };
  const done = Array.from(new Set([...cur.done, cpId]));
  const firstTryIds = firstTry ? Array.from(new Set([...cur.firstTry, cpId])) : cur.firstTry;
  const stars = Math.max(cur.stars || 0, starsFor(done, lesson.checkpoints.length));
  const complete = lesson.checkpoints.every(c => done.includes(c.id));
  s.lessons[lesson.id] = { done, firstTry: firstTryIds, stars, at: now, completedAt: cur.completedAt || (complete ? now : undefined) };
  return save(uid, s, store);
};

/** Log a missed checkpoint (first wrong try only) into Smart Review. */
export const logCheckpointMistake = (uid: string | null | undefined, cp: InteractiveCheckpoint, now = Date.now(), store: KV | null = ls()) =>
  logMistakeWord(uid, cp.srs.word, cp.srs.meaning, cp.say, now, store);

/**
 * Engine step: the checkpoint the playhead has just crossed (prev < t ≤ cur) and that is not answered yet
 * in this viewing. Crossing-only, so jumping to a later dot never re-opens an earlier checkpoint at once.
 */
export const crossedCheckpoint = (lesson: InteractiveLesson, prevTime: number, curTime: number, duration: number, answered: ReadonlySet<string>): InteractiveCheckpoint | null => {
  if (!(curTime > prevTime)) return null;
  for (const c of lesson.checkpoints) {
    if (answered.has(c.id)) continue;
    const t = lessonCheckpointTime(lesson, c, duration);
    if (prevTime < t && t <= curTime) return c;
  }
  return null;
};
/** Next unanswered checkpoint (for «افتح التحدي الآن»). */
export const nextOpenCheckpoint = (lesson: InteractiveLesson, answered: ReadonlySet<string>): InteractiveCheckpoint => lesson.checkpoints.find(c => !answered.has(c.id)) || lesson.checkpoints[0];

/* One-shot hint so the «الفيديو التفاعلي» hub shortcut opens the Videos section on the interactive tab. */
let pendingMode: 'interactive' | null = null;
export const requestInteractiveVideos = () => { pendingMode = 'interactive'; };
export const takeVideosMode = (): 'classic' | 'interactive' => { const m = pendingMode; pendingMode = null; return m || 'classic'; };
