import { collection, doc, getDoc, getDocs, limit, orderBy, query, setDoc, startAfter, type QueryDocumentSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { loadSaraReport, type SaraReport } from '../saraReportData';
import { loadLevelTestAttempts } from '../saraLevelTests';
import { FOUNDATIONS_TRACK, type SaraTrack } from '../../data/saraTracks/foundations';
import { ADVANCED_TRACK } from '../../data/saraTracks/advanced';
import { CONVERSATION_TRACK } from '../../data/saraTracks/conversation';
import { READING_TRACK } from '../../data/saraTracks/reading';
import { WRITING_TRACK } from '../../data/saraTracks/writing';
import { NEW_SKILL_TRACKS } from '../saraSkills';
import { TUTOR_TRACKS } from '../../data/tutorTracks';
import {
  buildHomework, levelSummary, riyadhDate, riyadhWeekId, type AnswerLog, type HomeworkTask, type PoolLesson, type ReviewItem, type WeeklyGoal,
} from './core';

/**
 * «المرشد» browser side. READ-ONLY on all existing progress (loadSaraReport, level tests): nothing here writes
 * progress, XP or certificates. Mentor data is written by the server (/api/mentor/*); the only client write is the
 * parent's weekly goals doc (mentor/{child}/goals/{weekId}, allowed for linked parents by firestore.rules).
 */
export const PERSONA_AR: Record<string, string> = { sara: 'سارة', grammar: 'نورة', business: 'محمد', exams: 'علي', roselina: 'روزلينا', lama: 'لمى', reem: 'ريم', haya: 'هيا', jana: 'جنى', lina: 'لينا' };
export const PERSONA_IMG: Record<string, string> = { sara: 'sara', grammar: 'grammar', business: 'business', exams: 'exams', roselina: 'roselina', lama: 'lama', reem: 'reem', haya: 'haya', jana: 'jana', lina: 'lina' };
interface AnyTrack { id: string; titleAr: string; personaId: string; lessons: SaraTrack['lessons'] }
const SARA_LIST: SaraTrack[] = [FOUNDATIONS_TRACK, ADVANCED_TRACK, CONVERSATION_TRACK, READING_TRACK, WRITING_TRACK, ...NEW_SKILL_TRACKS];
/** Every teacher/section a goal or homework can come from (Sara's tracks + all specialty teachers). */
export const ALL_TRACKS: AnyTrack[] = [...SARA_LIST.map(t => ({ id: t.id, titleAr: t.titleAr, personaId: 'sara', lessons: t.lessons })), ...TUTOR_TRACKS.map(t => ({ id: t.id, titleAr: t.titleAr, personaId: t.personaId, lessons: t.lessons }))];
export const trackById = (id: string) => ALL_TRACKS.find(t => t.id === id);

export interface ChildProgress {
  report: SaraReport | null; passedByTrack: Record<string, number>;
  rows: { trackId: string; teacherAr: string; personaId: string; trackAr: string; passed: number; total: number }[];
  pool: PoolLesson[]; weakLessonIds: string[]; weakTitles: string[]; lastLessonAr?: string; lastTeacherAr?: string;
}
/** Read the child's progress (own device or linked parent). Read only. */
export async function loadChildProgress(uid: string): Promise<ChildProgress> {
  const [report, tests] = await Promise.all([loadSaraReport(uid).catch(() => null), loadLevelTestAttempts(uid).catch(() => [])]);
  const passedByTrack: Record<string, number> = {};
  for (const r of [...(report?.sara || []), ...(report?.tutors || [])]) passedByTrack[r.id] = r.passed;
  const rows = ALL_TRACKS.map(t => ({ trackId: t.id, teacherAr: PERSONA_AR[t.personaId] || 'سارة', personaId: t.personaId, trackAr: t.titleAr, passed: passedByTrack[t.id] || 0, total: t.lessons.length }))
    .filter(r => r.passed > 0).sort((a, b) => b.passed / Math.max(1, b.total) - a.passed / Math.max(1, a.total));
  const pool: PoolLesson[] = [];
  const lastTrack = report?.lastTrack || null;
  for (const t of ALL_TRACKS) {
    const passed = passedByTrack[t.id] || 0; if (!passed) continue;
    const reached = t.lessons.filter(l => l.content && l.order <= passed).sort((a, b) => b.order - a.order).slice(0, 6);
    for (const l of reached) pool.push({ trackId: t.id, teacherAr: PERSONA_AR[t.personaId] || 'سارة', lessonId: l.id, order: l.order, titleAr: l.titleAr,
      altAr: l.content!.altExplanationAr, explainAr: l.content!.explanationAr, questions: [l.content!.check, ...l.content!.exercises], recent: (t.id === lastTrack ? 1e6 : 0) + l.order });
  }
  const latestTests = new Map<string, any>();
  for (const a of tests) { const k = `${a.trackId}:${a.levelId}`; const c = latestTests.get(k); if (!c || a.createdAtMs > c.createdAtMs) latestTests.set(k, a); }
  const weak = [...latestTests.values()].flatMap(a => (a.weakLessons || []) as { id: string; titleAr: string }[]);
  const top = pool.slice().sort((a, b) => (b.recent || 0) - (a.recent || 0))[0];
  return { report, passedByTrack, rows, pool, weakLessonIds: weak.map(w => w.id), weakTitles: weak.map(w => w.titleAr), lastLessonAr: top?.titleAr, lastTeacherAr: top?.teacherAr };
}

// ───────────── server calls ─────────────
async function post<T = any>(path: string, body: unknown): Promise<{ ok: boolean; status: number; data: T }> {
  try {
    const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    let data: any = null; try { data = await r.json(); } catch { /* empty */ }
    return { ok: r.ok, status: r.status, data };
  } catch { return { ok: false, status: 0, data: null as any }; }
}
export interface SeenInfo { today: string; daysAway: number; streak: number; stars: number; level: number; review: ReviewItem[] }
export const mentorSeen = () => post<SeenInfo>('/api/mentor/seen', {});
export const mentorChat = (b: { text: string; mode: string; name: string; summary: string; recent: { from: string; text: string }[] }) => post<{ reply: string; voice: string; concern: boolean; ease?: boolean; left?: number; error?: string }>('/api/mentor/chat', b);
export const mentorMood = (missStreak: number) => post('/api/mentor/mood', { missStreak });

// ───────────── local cache + offline queue ─────────────
const lsGet = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const lsSet = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* blocked */ } };
export interface LocalHomework { day: string; tasks: HomeworkTask[]; answers: AnswerLog[]; issued: boolean; result: { stars: number; level: number; graded: { taskId: string; stars: number; correct: boolean }[] } | null; pending: boolean }
const hwKey = (uid: string, day: string) => `mentor_hw_${uid}_${day}`;
export const readLocalHomework = (uid: string, day: string) => lsGet<LocalHomework | null>(hwKey(uid, day), null);
export const saveLocalHomework = (uid: string, h: LocalHomework) => lsSet(hwKey(uid, h.day), h);
export const readLocalSeen = (uid: string) => lsGet<SeenInfo | null>(`mentor_seen_${uid}`, null);
export const saveLocalSeen = (uid: string, s: SeenInfo) => lsSet(`mentor_seen_${uid}`, s);

/** Today's homework: from the device cache (works offline), else built from the child's own lessons; issued to the server when online. */
export async function prepareHomework(uid: string, progress: ChildProgress, seen: SeenInfo | null, now = Date.now()): Promise<LocalHomework | null> {
  const day = riyadhDate(now);
  let h = readLocalHomework(uid, day);
  if (!h) {
    const tasks = buildHomework(progress.pool, { uid, day, level: seen?.level || 0, review: seen?.review || [], weakLessonIds: progress.weakLessonIds });
    if (!tasks.length) return null;
    h = { day, tasks, answers: [], issued: false, result: null, pending: false };
    saveLocalHomework(uid, h);
  }
  if (!h.issued && typeof navigator !== 'undefined' && navigator.onLine !== false) {
    const r = await post<{ tasks: unknown; status: string }>('/api/mentor/homework/issue', { day, tasks: h.tasks });
    if (r.ok) { h = { ...h, issued: true }; saveLocalHomework(uid, h); }
  }
  return h;
}
/** Send answers (or keep them queued when offline; flushed by flushPending on the next open / «online»). */
export async function submitHomework(uid: string, h: LocalHomework): Promise<LocalHomework> {
  const r = await post<any>('/api/mentor/homework/submit', { day: h.day, answers: h.answers, tasks: h.tasks });
  const next: LocalHomework = r.ok && r.data ? { ...h, issued: true, pending: false, result: { stars: Number(r.data.stars) || 0, level: Number(r.data.level) || 0, graded: (r.data.graded || []).map((g: any) => ({ taskId: g.taskId, stars: g.stars, correct: !!g.correct })) } } : { ...h, pending: true };
  saveLocalHomework(uid, next);
  if (next.pending) { const q = lsGet<string[]>(`mentor_pending_${uid}`, []); if (!q.includes(h.day)) lsSet(`mentor_pending_${uid}`, [...q, h.day].slice(-5)); }
  return next;
}
export async function flushPending(uid: string): Promise<number> {
  const q = lsGet<string[]>(`mentor_pending_${uid}`, []); let sent = 0; const left: string[] = [];
  for (const day of q) { const h = readLocalHomework(uid, day); if (!h || !h.pending) continue; const r = await submitHomework(uid, h); if (r.pending) left.push(day); else sent++; }
  lsSet(`mentor_pending_${uid}`, left); return sent;
}

// ───────────── reads (single docs / paged; no live listeners) ─────────────
export async function loadSummary(uid: string): Promise<any> { try { return (await getDoc(doc(db, 'mentor', uid))).data() || null; } catch { return null; } }
export const CHAT_PAGE = 20;
export async function loadChatPage(uid: string, after?: QueryDocumentSnapshot): Promise<{ items: { id: string; from: 'child' | 'mentor'; text: string; createdAt: number }[]; cursor?: QueryDocumentSnapshot }> {
  try {
    const q = after ? query(collection(db, 'mentor', uid, 'chat'), orderBy('createdAt', 'desc'), startAfter(after), limit(CHAT_PAGE)) : query(collection(db, 'mentor', uid, 'chat'), orderBy('createdAt', 'desc'), limit(CHAT_PAGE));
    const s = await getDocs(q);
    return { items: s.docs.map(d => ({ id: d.id, ...(d.data() as any) })).reverse(), cursor: s.docs.length === CHAT_PAGE ? s.docs[s.docs.length - 1] : undefined };
  } catch { return { items: [] }; }
}
export async function loadAlerts(uid: string): Promise<{ id: string; excerpt: string; createdAt: number }[]> {
  try { const s = await getDocs(query(collection(db, 'mentor', uid, 'alerts'), orderBy('createdAt', 'desc'), limit(10))); return s.docs.map(d => ({ id: d.id, ...(d.data() as any) })); } catch { return []; }
}
export async function loadGoals(uid: string, weekId = riyadhWeekId()): Promise<WeeklyGoal[]> {
  try { const d = (await getDoc(doc(db, 'mentor', uid, 'goals', weekId))).data(); return Array.isArray(d?.goals) ? (d!.goals as WeeklyGoal[]) : []; } catch { return []; }
}
/** Previous weeks' goal docs (read only), newest first — used to fill the parent archive. Skips the current week. */
export async function loadGoalHistory(uid: string, weeks = 8, now = Date.now()): Promise<{ weekId: string; goals: WeeklyGoal[] }[]> {
  const ids: string[] = [];
  for (let i = 1; i < weeks; i++) ids.push(riyadhWeekId(now - i * 7 * 864e5));
  try {
    const snaps = await Promise.all(ids.map(id => getDoc(doc(db, 'mentor', uid, 'goals', id))));
    return snaps.flatMap((s, i) => {
      const goals = Array.isArray(s.data()?.goals) ? (s.data()!.goals as WeeklyGoal[]) : [];
      return goals.length ? [{ weekId: ids[i], goals }] : [];
    });
  } catch { return []; }
}
/** Parent only (rules: linked parent, exact fields). */
export async function saveGoals(childUid: string, parentUid: string, goals: WeeklyGoal[], weekId = riyadhWeekId()): Promise<boolean> {
  try { await setDoc(doc(db, 'mentor', childUid, 'goals', weekId), { weekId, goals, setBy: parentUid, updatedAt: Date.now() }); return true; } catch (e) { console.debug('mentor goals save note:', e); return false; }
}
export const summaryFor = (name: string, p: ChildProgress, level = 0) => levelSummary({ name, tracks: p.rows, lastLessonAr: p.lastLessonAr, weak: p.weakTitles, level });

// ───────────── voice consent (same key and grown-up check as لينا) ─────────────
export const MIC_CONSENT_KEY = 'lina_mic_consent';
export const micConsented = () => { try { return localStorage.getItem(MIC_CONSENT_KEY) === '1'; } catch { return false; } };
export const saveMicConsent = () => { try { localStorage.setItem(MIC_CONSENT_KEY, '1'); return micConsented(); } catch { return false; } };
export const withdrawMicConsent = () => { try { localStorage.removeItem(MIC_CONSENT_KEY); } catch { /* ignore */ } };
export const makeParentGate = (rnd: () => number = Math.random) => { const a = 12 + Math.floor(rnd() * 18), b = 3 + Math.floor(rnd() * 7); return { a, b, answer: a * b }; };

// ───────────── daily time limit (device) ─────────────
export const readMinutes = (uid: string, day = riyadhDate()) => lsGet<number>(`mentor_min_${uid}_${day}`, 0);
export const addMinute = (uid: string, day = riyadhDate()) => { const n = readMinutes(uid, day) + 1; lsSet(`mentor_min_${uid}_${day}`, n); return n; };
export { markAppVisit } from './visit';

/** Injectable reads (tests / offline preview). Defaults are the real read-only loaders above. */
export interface MentorReaders { loadChildProgress: typeof loadChildProgress; loadGoals: typeof loadGoals; loadGoalHistory?: typeof loadGoalHistory; loadSummary: typeof loadSummary; loadAlerts: typeof loadAlerts; loadChatPage: typeof loadChatPage; saveGoals: typeof saveGoals }
export const REAL_READERS: MentorReaders = { loadChildProgress, loadGoals, loadGoalHistory, loadSummary, loadAlerts, loadChatPage, saveGoals };
