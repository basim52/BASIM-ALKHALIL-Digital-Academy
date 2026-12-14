import type { Request, Response } from 'express';
import {
  acceptableHomeworkDay, CHAT_MODES, CHAT_RETENTION_DAYS, cleanMessage, DAILY_MSG_LIMIT, gentleStreak, gradeHomework, GENTLE_WORRY_REPLY,
  HOMEWORK_TASKS, isDayId, mentorSystemPrompt, nextLevel, parseMentorReply, PERSONAL_REPLY, BORED_REPLY, publicTask, riyadhDate, riyadhWeekId,
  scanMessage, updateReview, daysAway, MAX_MSG_LEN, type AnswerLog, type ChatMode, type HomeworkTask, type ReviewItem,
} from '../lib/mentor/core.js';
import { verifiedCorrectIndex, type AnswerKeyIndex } from '../lib/mentor/answerKey.js';
import { MENTOR_ANSWER_KEY } from './generated/mentorAnswerKey.js';
import { cleanSaraSnapshot, mergeSaraSnapshots } from '../lib/saraStatsCore.js';

/**
 * «المرشد» server routes. Every write to mentor/{uid}/… happens HERE with the Admin SDK (rules: client write = false).
 * uid always comes from the verified Firebase ID token (req.authUid set by the POST /api/* middleware), never the body.
 * Data: mentor/{uid} (summary: stars, level, review, activeDays, usage) · homework/{YYYY-MM-DD} (public tasks + grade)
 * · private/{YYYY-MM-DD} (answer key, never client-readable) · chat/{id} (expireAt = +30d) · alerts/{id} (parent).
 * Existing progress / XP / certificates are never read or written here.
 */
export type Generate = (prompt: string, systemInstruction: string) => Promise<string>;
export interface MentorDeps {
  db: () => any | null; generate: Generate; now?: () => number; serverTimestamp?: () => unknown;
  /** Answer key built from the public lesson data (default: the generated index). Tests inject their own. */
  answerKey?: AnswerKeyIndex;
}

const DAY = 864e5;
const uidOf = (req: Request) => String((req as any).authUid || '');
const okUid = (u: string) => !!u && !u.startsWith('anon-') && /^[A-Za-z0-9_-]{1,128}$/.test(u);
const str = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');

/**
 * Validate client-built tasks (built from the public lesson data on the device). The answer key is NEVER taken from
 * the device: each question must exist in the lesson data (answerKey index) and the right option is worked out here.
 * A device-sent correctIndex is ignored completely (review fix M1: stars could be forged).
 */
export function cleanTasks(raw: unknown, index: AnswerKeyIndex = MENTOR_ANSWER_KEY): HomeworkTask[] | null {
  if (!Array.isArray(raw) || !raw.length || raw.length > HOMEWORK_TASKS) return null;
  const out: HomeworkTask[] = [];
  for (const [i, t] of raw.entries()) {
    if (!t || typeof t !== 'object') return null;
    const options = Array.isArray(t.options) ? t.options.slice(0, 4).map((o: unknown) => str(o, 160)) : [];
    if (options.length < 2 || options.some((o: string) => !o)) return null;
    if (!['easy', 'lesson', 'review'].includes(t.kind)) return null;
    const promptAr = str(t.promptAr, 300); if (!promptAr) return null;
    const lessonId = str(t.lessonId, 80); const promptEn = t.promptEn ? str(t.promptEn, 300) : '';
    const correctIndex = verifiedCorrectIndex(index, { lessonId, promptAr, promptEn, options });
    if (correctIndex === null) return null;
    const right = options[correctIndex]; let whyAr = str(t.whyAr, 300);
    if (!whyAr.includes(`«${right}»`)) whyAr = `الجواب «${right}».`;
    out.push({ id: `t${i + 1}`, kind: t.kind, trackId: str(t.trackId, 60), lessonId, teacherAr: str(t.teacherAr, 30), titleAr: str(t.titleAr, 160),
      promptAr, ...(promptEn ? { promptEn } : {}), options, correctIndex, hintAr: str(t.hintAr, 240), whyAr });
  }
  return out;
}
/** Consecutive first-try misses at the end of the answered tasks (server-side mood signal, review fix L2). */
export function missStreakFrom(tasks: HomeworkTask[], answers: AnswerLog[], start = 0): number {
  let n = Math.max(0, Math.min(10, Math.floor(start) || 0));
  for (const t of tasks) {
    const a = answers.find(x => x.taskId === t.id); if (!a || !a.picks.length) continue;
    n = a.picks[0] === t.correctIndex ? 0 : Math.min(10, n + 1);
  }
  return n;
}
function cleanAnswers(raw: unknown): AnswerLog[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, HOMEWORK_TASKS).map((a: any) => ({ taskId: str(a?.taskId, 4), picks: Array.isArray(a?.picks) ? a.picks.slice(0, 2).map((p: unknown) => Math.floor(Number(p))).filter((p: number) => Number.isInteger(p) && p >= 0 && p < 4) : [], hints: Math.max(0, Math.min(2, Math.floor(Number(a?.hints) || 0))), ms: Math.max(0, Math.min(600000, Math.floor(Number(a?.ms) || 0))) }));
}

export function mentorHandlers(deps: MentorDeps) {
  const now = () => (deps.now ? deps.now() : Date.now());
  const keyIndex = deps.answerKey || MENTOR_ANSWER_KEY;
  const ts = () => (deps.serverTimestamp ? deps.serverTimestamp() : now());
  const guard = (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const uid = uidOf(req);
    if (!okUid(uid)) { res.status(401).json({ error: 'UNAUTHORIZED' }); return null; }
    const db = deps.db();
    if (!db) { res.status(503).json({ error: 'DB_UNAVAILABLE' }); return null; }
    return { uid, db, root: db.collection('mentor').doc(uid) };
  };

  /** Child opened the mentor: lightweight activity summary (for streak / «اشتقنا لك» / report — no full scans). */
  const seen = async (req: Request, res: Response) => {
    const g = guard(req, res); if (!g) return;
    try {
      const today = riyadhDate(now());
      const snap = await g.root.get(); const d = (snap.exists ? snap.data() : {}) || {};
      const prev = isDayId(d.lastActiveDay) ? d.lastActiveDay : null;
      const days: string[] = Array.isArray(d.activeDays) ? d.activeDays.filter(isDayId) : [];
      const activeDays = [...new Set([...days, today])].sort().slice(-60);
      await g.root.set({ lastActiveDay: today, activeDays, updatedAt: ts() }, { merge: true });
      return res.json({ ok: true, today, daysAway: daysAway(prev, today), streak: gentleStreak(activeDays, today), stars: Number(d.stars) || 0, level: Number(d.level) || 0, review: Array.isArray(d.review) ? d.review : [] });
    } catch { return res.status(500).json({ error: 'SEEN_FAILED' }); }
  };

  /** Store the day's tasks once (doc id = Riyadh date → idempotent). Answer key goes to private/{day}. */
  const issue = async (req: Request, res: Response) => {
    const g = guard(req, res); if (!g) return;
    const day = req.body?.day;
    if (!acceptableHomeworkDay(day, now())) return res.status(400).json({ error: 'BAD_DAY' });
    const tasks = cleanTasks(req.body?.tasks, keyIndex); if (!tasks) return res.status(400).json({ error: 'BAD_TASKS' });
    try {
      const hw = g.root.collection('homework').doc(day); const key = g.root.collection('private').doc(day);
      const result = await g.db.runTransaction(async (tx: any) => {
        const cur = await tx.get(hw);
        if (cur.exists) return { tasks: cur.data().tasks, status: cur.data().status, existed: true };
        tx.set(hw, { day, tasks: tasks.map(publicTask), status: 'open', createdAt: ts() });
        tx.set(key, { day, tasks, createdAt: ts() });
        return { tasks: tasks.map(publicTask), status: 'open', existed: false };
      });
      return res.json(result);
    } catch { return res.status(500).json({ error: 'ISSUE_FAILED' }); }
  };

  /** Grade by code against the stored key; stars only ever go up; a graded day is never graded twice. */
  const submit = async (req: Request, res: Response) => {
    const g = guard(req, res); if (!g) return;
    const day = req.body?.day;
    if (!acceptableHomeworkDay(day, now())) return res.status(400).json({ error: 'BAD_DAY' });
    const answers = cleanAnswers(req.body?.answers);
    if (!answers.length) return res.status(400).json({ error: 'NO_ANSWERS' });
    try {
      const hw = g.root.collection('homework').doc(day); const key = g.root.collection('private').doc(day);
      const out = await g.db.runTransaction(async (tx: any) => {
        const [h, k, s] = await Promise.all([tx.get(hw), tx.get(key), tx.get(g.root)]);
        if (h.exists && h.data().status === 'graded') return { ...h.data().result, already: true };
        // offline day: tasks were never issued online → accept the device copy now (same lesson-data key check, same caps)
        const tasks: HomeworkTask[] | null = k.exists ? k.data().tasks : cleanTasks(req.body?.tasks, keyIndex);
        if (!tasks) return null;
        const r = gradeHomework(tasks, answers);
        const sum = (s.exists ? s.data() : {}) || {};
        const level = nextLevel(Number(sum.level) || 0, r);
        const review = updateReview(Array.isArray(sum.review) ? (sum.review as ReviewItem[]) : [], r.graded, day);
        const week = riyadhWeekId(Date.parse(`${day}T09:00:00Z`));
        const ws = (sum.weeks && sum.weeks[week]) || {};
        const hwDays = [...new Set([...(Array.isArray(ws.hwDays) ? ws.hwDays : []), day])].slice(-7);
        const result = { day, stars: r.stars, graded: r.graded, level, reveals: r.reveals, allFirstTry: r.allFirstTry };
        if (!k.exists) tx.set(key, { day, tasks, createdAt: ts() });
        tx.set(hw, { day, tasks: tasks.map(publicTask), status: 'graded', result, gradedAt: ts() }, { merge: true });
        const weeks = { ...(sum.weeks || {}) };
        weeks[week] = { stars: (Number(ws.stars) || 0) + r.stars, hwDays, correctFirst: (Number(ws.correctFirst) || 0) + r.graded.filter(x => x.firstTry).length, total: (Number(ws.total) || 0) + r.graded.length };
        for (const w of Object.keys(weeks).sort().slice(0, -8)) delete weeks[w]; // keep 8 weeks
        const missStreak = missStreakFrom(tasks, answers);
        tx.set(g.root, { stars: (Number(sum.stars) || 0) + Math.max(0, r.stars), level, review, weeks, lastHomeworkDay: day, missStreak, updatedAt: ts() }, { merge: true });
        return result;
      });
      if (!out) return res.status(400).json({ error: 'NOT_ISSUED' });
      return res.json(out);
    } catch { return res.status(500).json({ error: 'SUBMIT_FAILED' }); }
  };

  /** Chat (text or voice transcript). Deterministic safety first; the model only for ordinary study talk. */
  const chat = async (req: Request, res: Response) => {
    const g = guard(req, res); if (!g) return;
    const text = cleanMessage(req.body?.text);
    if (!text) return res.status(400).json({ error: 'EMPTY' });
    const mode: ChatMode = CHAT_MODES.includes(req.body?.mode) ? req.body.mode : 'chat';
    const name = cleanMessage(req.body?.name).slice(0, 30);
    const summary = cleanMessage(req.body?.summary).slice(0, MAX_MSG_LEN * 3);
    const recent = (Array.isArray(req.body?.recent) ? req.body.recent : []).slice(-6).map((m: any) => ({ from: m?.from === 'mentor' ? 'mentor' : 'child', text: cleanMessage(m?.text) })).filter((m: any) => m.text);
    const t = now(); const today = riyadhDate(t);
    try {
      // L2: reserve one message atomically (read + increment in one transaction) so parallel requests cannot pass the limit.
      const slot = await g.db.runTransaction(async (tx: any) => {
        const s = await tx.get(g.root); const sum = (s.exists ? s.data() : {}) || {};
        const used = sum.usage && sum.usage.day === today ? Number(sum.usage.msgs) || 0 : 0;
        if (used >= DAILY_MSG_LIMIT) return { over: true as const, used, sum };
        tx.set(g.root, { usage: { day: today, msgs: used + 1 }, updatedAt: ts() }, { merge: true });
        return { over: false as const, used, sum };
      });
      if (slot.over) return res.status(429).json({ error: 'DAILY_LIMIT', reply: `خلصنا رسائل اليوم${name ? ` يا ${name}` : ''} 🌙 ارتاح وبكرة نكمل، وتقدر تحل واجبك الحين.` });
      const { used, sum } = slot;
      // a failed model call gives the reserved message back (best effort, also atomic)
      const release = async () => { try { await g.db.runTransaction(async (tx: any) => { const s = await tx.get(g.root); const u = s.exists ? s.data()?.usage : null; if (u && u.day === today && Number(u.msgs) > 0) tx.set(g.root, { usage: { day: today, msgs: Number(u.msgs) - 1 } }, { merge: true }); }); } catch { /* best effort */ } };
      const scan = scanMessage(text);
      const missedTwice = Number(sum.missStreak) >= 2;
      let reply: { reply: string; voice: string; concern: boolean };
      if (scan.worrying) reply = { reply: GENTLE_WORRY_REPLY(name), voice: GENTLE_WORRY_REPLY(name), concern: true };
      else if (scan.personal) reply = { reply: PERSONAL_REPLY, voice: PERSONAL_REPLY, concern: false };
      else if (scan.bored && mode === 'chat') reply = { reply: BORED_REPLY(name), voice: BORED_REPLY(name), concern: false };
      else {
        const prompt = JSON.stringify({ summary, recent, message: text, mode });
        let raw: string;
        try { raw = await deps.generate(prompt, mentorSystemPrompt(name, mode, scan.bored || missedTwice)); }
        catch { await release(); return res.status(503).json({ error: 'AI_UNAVAILABLE', reply: 'المرشد يرتاح شوي، جرّب بعد دقيقة 🌿' }); }
        try { reply = parseMentorReply(JSON.parse(raw)); } catch { await release(); return res.status(502).json({ error: 'AI_INVALID', reply: 'ما وصلني الرد زين، نعيد؟' }); }
      }
      const chatCol = g.root.collection('chat'); const expireAt = new Date(t + CHAT_RETENTION_DAYS * DAY);
      await chatCol.add({ from: 'child', text, mode, createdAt: t, expireAt });
      await chatCol.add({ from: 'mentor', text: reply.reply, createdAt: t + 1, expireAt });
      if (reply.concern) await g.root.collection('alerts').add({ kind: 'worry', excerpt: text.slice(0, 120), createdAt: t, seen: false });
      if (scan.bored) await g.root.set({ easeUntil: today, updatedAt: ts() }, { merge: true });
      // retention: delete a few messages older than the window on each turn (Firestore TTL on expireAt can also be enabled)
      try { const old = await chatCol.where('createdAt', '<', t - CHAT_RETENTION_DAYS * DAY).limit(20).get(); await Promise.all(old.docs.map((d: any) => d.ref.delete())); } catch { /* best effort */ }
      return res.json({ ...reply, ease: scan.bored || missedTwice, left: DAILY_MSG_LIMIT - used - 1 });
    } catch { return res.status(500).json({ error: 'CHAT_FAILED' }); }
  };

  /**
   * Mood: two missed tasks in a row in the live homework → the chat eases (stars untouched). L2: the streak is worked
   * out HERE from the stored answer key and the answers so far; a number sent by the device is ignored.
   */
  const mood = async (req: Request, res: Response) => {
    const g = guard(req, res); if (!g) return;
    const day = req.body?.day;
    const answers = cleanAnswers(req.body?.answers);
    try {
      const current = async () => { const s = await g.root.get(); return Number((s.exists ? s.data() : {})?.missStreak) || 0; };
      if (!acceptableHomeworkDay(day, now()) || !answers.length) return res.json({ ok: true, missStreak: await current() });
      const k = await g.root.collection('private').doc(day).get();
      if (!k.exists) return res.json({ ok: true, missStreak: await current() });
      const missStreak = missStreakFrom(k.data().tasks as HomeworkTask[], answers);
      await g.root.set({ missStreak, updatedAt: ts() }, { merge: true });
      return res.json({ ok: true, missStreak });
    } catch { return res.status(500).json({ error: 'MOOD_FAILED' }); }
  };

  /**
   * Sara milestones summary (M3): the child's device sends its local numbers; the server merges them into
   * mentor/{uid}.saraStats (totals never go down) so the parent sees them from any device. Stars/XP untouched.
   */
  const saraStats = async (req: Request, res: Response) => {
    const g = guard(req, res); if (!g) return;
    const incoming = cleanSaraSnapshot(req.body?.stats);
    if (!incoming) return res.status(400).json({ error: 'BAD_STATS' });
    incoming.updatedAt = Math.min(incoming.updatedAt, now());
    try {
      const merged = await g.db.runTransaction(async (tx: any) => {
        const s = await tx.get(g.root); const cur = cleanSaraSnapshot(s.exists ? s.data()?.saraStats : null);
        const m = mergeSaraSnapshots(cur, incoming)!;
        tx.set(g.root, { saraStats: m, updatedAt: ts() }, { merge: true });
        return m;
      });
      return res.json({ ok: true, stats: merged });
    } catch { return res.status(500).json({ error: 'SARA_STATS_FAILED' }); }
  };

  return { seen, issue, submit, chat, mood, saraStats };
}
