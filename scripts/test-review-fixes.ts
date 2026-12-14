/**
 * Tests for the code-review fixes of 2026-12-14 (M1 M3 L2 L3 L4 + static checks for M2 M5 L1 L5 L6 L7 L8).
 * Run: npm run test:review-fixes
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildHomework, DAILY_MSG_LIMIT, scanMessage, type PoolLesson } from '../src/lib/mentor/core';
import { buildAnswerKeyIndex, verifiedCorrectIndex } from '../src/lib/mentor/answerKey';
import { ALL_TRACKS } from '../src/lib/mentor/tracks';
import { mentorHandlers, cleanTasks, missStreakFrom } from '../src/server/mentor';
import { MENTOR_ANSWER_KEY } from '../src/server/generated/mentorAnswerKey';
import { mentorKeyLessons, renderAnswerKeyModule, ANSWER_KEY_PATH } from './build-mentor-answer-key';
import { arabicNumberWords, checkParentGate, makeParentGate, normalizeDigits } from '../src/lib/parentGate';
import { cleanSaraSnapshot, mergeSaraSnapshots } from '../src/lib/saraStatsCore';

const NOW = Date.parse('2026-12-14T08:00:00Z'); const DAY = '2026-12-14';

/** Fake Admin Firestore whose transactions run one at a time (like real Firestore's serialisable transactions). */
function fakeDb() {
  const store = new Map<string, any>(); let auto = 0; let chain: Promise<unknown> = Promise.resolve();
  const snap = (path: string) => ({ exists: store.has(path), data: () => (store.has(path) ? structuredClone(store.get(path)) : undefined), ref: docRef(path), id: path.split('/').pop() });
  const set = (path: string, v: any, o?: { merge?: boolean }) => { store.set(path, o?.merge && store.has(path) ? { ...store.get(path), ...structuredClone(v) } : structuredClone(v)); };
  function docRef(path: string): any { return { path, get: async () => snap(path), set: async (v: any, o?: any) => set(path, v, o), delete: async () => { store.delete(path); }, collection: (c: string) => colRef(path + '/' + c) }; }
  function colRef(path: string): any {
    const docs = () => [...store.keys()].filter(k => k.startsWith(path + '/') && !k.slice(path.length + 1).includes('/'));
    return { doc: (id: string) => docRef(path + '/' + id), add: async (v: any) => { const id = 'a' + (++auto); set(path + '/' + id, v); return docRef(path + '/' + id); },
      where: (f: string, op: string, val: any) => ({ limit: (n: number) => ({ get: async () => ({ docs: docs().filter(k => op === '<' && store.get(k)[f] < val).slice(0, n).map(snap) }) }) }) };
  }
  const db = { collection: (c: string) => colRef(c), runTransaction: (fn: any) => { const run = chain.then(async () => { await new Promise(r => setTimeout(r, 2)); return fn({ get: async (r: any) => r.get(), set: (r: any, v: any, o?: any) => set(r.path, v, o) }); }); chain = run.catch(() => {}); return run; } };
  return { db, store };
}
function call(h: any, body: any, uid = 'kid') {
  return new Promise<{ status: number; body: any }>(resolve => {
    let status = 200; const res: any = { setHeader() {}, status(s: number) { status = s; return res; }, json(b: any) { resolve({ status, body: b }); return res; } };
    void h({ body, authUid: uid } as any, res);
  });
}
/** A pool built exactly like the browser does (src/lib/mentor/client.ts loadChildProgress), from the real lesson data. */
function realPool(): PoolLesson[] {
  const out: PoolLesson[] = [];
  for (const t of ALL_TRACKS.slice(0, 6)) for (const l of t.lessons.filter(x => x.content).slice(0, 4)) out.push({ trackId: t.id, teacherAr: 'سارة', lessonId: l.id, order: l.order, titleAr: l.titleAr, altAr: l.content!.altExplanationAr, explainAr: l.content!.explanationAr, questions: [l.content!.check, ...l.content!.exercises], recent: l.order });
  return out;
}

test('M1: generated server answer key is up to date with the lesson data', () => {
  assert.equal(readFileSync(ANSWER_KEY_PATH, 'utf8'), renderAnswerKeyModule(buildAnswerKeyIndex(mentorKeyLessons())), 'run: npx tsx scripts/build-mentor-answer-key.ts');
  assert.ok(Object.keys(MENTOR_ANSWER_KEY).length > 1000);
});

test('M1: real homework is verified against lesson data; device correctIndex is ignored (normal and easy level)', () => {
  const pool = realPool(); assert.ok(pool.length >= 10);
  for (const level of [0, -1, 1]) for (const uid of ['kid', 'abood', 'x1']) {
    const tasks = buildHomework(pool, { uid, day: DAY, level }); assert.equal(tasks.length, 3);
    const clean = cleanTasks(tasks); assert.ok(clean, 'real tasks accepted');
    assert.deepEqual(clean!.map(t => t.correctIndex), tasks.map(t => t.correctIndex), 'server key = lesson data');
    const forged = cleanTasks(tasks.map(t => ({ ...t, correctIndex: (t.correctIndex + 1) % t.options.length })));
    assert.deepEqual(forged!.map(t => t.correctIndex), tasks.map(t => t.correctIndex), 'forged correctIndex ignored');
  }
  const t = buildHomework(pool, { uid: 'kid', day: DAY })[0];
  assert.equal(cleanTasks([{ ...t, promptAr: 'سؤال من عندي' }]), null, 'unknown question refused');
  assert.equal(cleanTasks([{ ...t, options: [...t.options.slice(0, -1), 'خيار مزوّر'] }]), null, 'invented option refused');
  const right = t.options[t.correctIndex];
  assert.equal(cleanTasks([{ ...t, options: t.options.filter(o => o !== right) }]), null, 'right answer removed → refused');
  assert.equal(verifiedCorrectIndex(MENTOR_ANSWER_KEY, { lessonId: t.lessonId, promptAr: t.promptAr, promptEn: t.promptEn, options: [right, right] }), null, 'duplicate options refused');
});

test('M1: forged issue + submit cannot buy stars (end to end, real key)', async () => {
  const { db, store } = fakeDb(); const m = mentorHandlers({ db: () => db, generate: async () => '{}', now: () => NOW });
  const tasks = buildHomework(realPool(), { uid: 'kid', day: DAY });
  const forged = tasks.map(t => ({ ...t, correctIndex: 0 }));
  assert.equal((await call(m.issue, { day: DAY, tasks: forged })).status, 200);
  assert.deepEqual(store.get('mentor/kid/private/' + DAY).tasks.map((x: any) => x.correctIndex), tasks.map(t => t.correctIndex));
  const r = await call(m.submit, { day: DAY, answers: tasks.map(t => ({ taskId: t.id, picks: [0], hints: 0, ms: 3000 })) });
  const honest = tasks.filter(t => t.correctIndex === 0).length;
  assert.equal(r.body.stars, tasks.length + honest * 2, 'stars only for answers that are really right');
  const d2 = '2026-12-13'; const t2 = buildHomework(realPool(), { uid: 'kid', day: d2 });
  const r2 = await call(m.submit, { day: d2, tasks: t2.map(t => ({ ...t, correctIndex: 0 })), answers: t2.map(t => ({ taskId: t.id, picks: [0], hints: 0, ms: 3000 })) });
  assert.equal(r2.body.stars, t2.length + t2.filter(t => t.correctIndex === 0).length * 2);
  assert.equal((await call(m.submit, { day: '2026-12-12', tasks: [{ ...t2[0], promptAr: 'مزوّر' }], answers: [{ taskId: 't1', picks: [0] }] })).status, 400);
});

test('L2: miss streak is computed on the server from its key; the device number is ignored', async () => {
  const { db, store } = fakeDb(); const m = mentorHandlers({ db: () => db, generate: async () => '{}', now: () => NOW });
  const tasks = buildHomework(realPool(), { uid: 'kid', day: DAY });
  await call(m.issue, { day: DAY, tasks });
  const wrong = (t: any) => (t.correctIndex + 1) % t.options.length;
  const r1 = await call(m.mood, { day: DAY, missStreak: 10, answers: [{ taskId: 't1', picks: [wrong(tasks[0])] }, { taskId: 't2', picks: [wrong(tasks[1])] }] });
  assert.equal(r1.body.missStreak, 2); assert.equal(store.get('mentor/kid').missStreak, 2);
  const r2 = await call(m.mood, { day: DAY, missStreak: 10, answers: [{ taskId: 't1', picks: [wrong(tasks[0])] }, { taskId: 't2', picks: [tasks[1].correctIndex] }] });
  assert.equal(r2.body.missStreak, 0, 'a right answer resets');
  const r3 = await call(m.mood, { missStreak: 9 }); assert.equal(r3.body.missStreak, 0, 'bare number ignored');
  assert.equal(missStreakFrom(tasks, [{ taskId: 't1', picks: [wrong(tasks[0])], hints: 0, ms: 0 }]), 1);
});

test('L2: the daily message limit holds under parallel requests; a failed model call gives the message back', async () => {
  const { db, store } = fakeDb(); let calls = 0;
  const m = mentorHandlers({ db: () => db, generate: async () => { calls++; await new Promise(r => setTimeout(r, 5)); return JSON.stringify({ reply: 'أحسنت! وش معنى cat؟', voice: 'أحسنت', concern: false }); }, now: () => NOW });
  store.set('mentor/kid', { usage: { day: DAY, msgs: DAILY_MSG_LIMIT - 2 } });
  const rs = await Promise.all(Array.from({ length: 6 }, (_, i) => call(m.chat, { text: 'وش معنى dog ' + i, name: 'عبود' })));
  assert.equal(rs.filter(r => r.status === 200).length, 2); assert.equal(rs.filter(r => r.status === 429).length, 4);
  assert.equal(store.get('mentor/kid').usage.msgs, DAILY_MSG_LIMIT); assert.equal(calls, 2);
  const { db: db2, store: s2 } = fakeDb(); s2.set('mentor/kid', { usage: { day: DAY, msgs: 5 } });
  const bad = mentorHandlers({ db: () => db2, generate: async () => { throw new Error('down'); }, now: () => NOW });
  assert.equal((await call(bad.chat, { text: 'hello', name: 'عبود' })).status, 503);
  assert.equal(s2.get('mentor/kid').usage.msgs, 5, 'refunded');
});

test('L3: past-tense hitting words are caught as worrying', () => {
  for (const t of ['ضربني أخوي', 'ضربوني في المدرسة', 'يضربني', 'يضربوني']) assert.ok(scanMessage(t).worrying, t);
  assert.ok(!scanMessage('ضرب الكرة بقوة').worrying);
});

test('L4: parent gate = a 3-digit number written in Arabic words', () => {
  assert.equal(arabicNumberWords(437), 'أربعمئة وسبعة وثلاثون');
  assert.equal(arabicNumberWords(215), 'مئتان وخمسة عشر');
  assert.equal(arabicNumberWords(960), 'تسعمئة وستون');
  assert.equal(normalizeDigits('٤٣٧'), '437');
  let r = 0; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 300; i++) {
    const g = makeParentGate(rnd);
    assert.ok(g.answer >= 121 && g.answer <= 999 && g.answer % 10 !== 0);
    assert.ok(!/\d/.test(g.words), 'no digits shown'); assert.match(g.promptAr, /اكتب هذا الرقم بالأرقام/);
    assert.ok(checkParentGate(g, String(g.answer))); assert.ok(!checkParentGate(g, String(g.answer + 1))); assert.ok(!checkParentGate(g, ''));
  }
});

const snap = (o: any) => cleanSaraSnapshot({ day: DAY, weekId: '2026-12-13', updatedAt: NOW, videosTotal: 50, ...o })!;
test('M3: Sara summary merge keeps the larger totals and the newer day/week numbers', () => {
  const a = snap({ watched: 10, mastered: 3, bestStreak: 4, streak: 2, weekDays: 2, repeatCount: 2, repeatAvg: 1.5 });
  const b = snap({ watched: 6, mastered: 5, bestStreak: 7, streak: 1, weekDays: 3, repeatCount: 8, repeatAvg: 2.5, day: '2026-12-13' });
  const m = mergeSaraSnapshots(a, b)!;
  assert.equal(m.watched, 10); assert.equal(m.mastered, 5); assert.equal(m.bestStreak, 7);
  assert.equal(m.streak, 2, 'newer day wins'); assert.equal(m.weekDays, 3, 'same week → max'); assert.equal(m.repeatAvg, 2.5, 'avg from the side with more data');
  assert.equal(cleanSaraSnapshot({ day: 'x' }), null); assert.equal(snap({ watched: -5, repeatAvg: 99 }).watched, 0); assert.equal(snap({ repeatAvg: 99 }).repeatAvg, 3);
});
test('M3: server merges the device summary into mentor/{uid}.saraStats (uid from token; never goes down)', async () => {
  const { db, store } = fakeDb(); const m = mentorHandlers({ db: () => db, generate: async () => '{}', now: () => NOW });
  store.set('mentor/kid', { stars: 12 });
  assert.equal((await call(m.saraStats, { stats: snap({ watched: 9, interactiveDone: 4 }) })).status, 200);
  const r = await call(m.saraStats, { stats: snap({ watched: 2, interactiveDone: 1 }), uid: 'other' });
  assert.equal(r.body.stats.watched, 9); assert.equal(store.get('mentor/kid').saraStats.interactiveDone, 4);
  assert.equal(store.get('mentor/kid').stars, 12, 'stars untouched'); assert.ok(!store.has('mentor/other'));
  assert.equal((await call(m.saraStats, { stats: { nope: 1 } })).status, 400);
  assert.equal((await call(m.saraStats, { stats: snap({}) }, '')).status, 401);
});

const src = (p: string) => readFileSync(p, 'utf8');
test('static: M2 consent gate before every Sara mic start, M5 disclosure, L5 slider keys, L6 dir=auto, M3 wiring', () => {
  const act = src('src/components/SaraVideoActivities.tsx');
  assert.match(act, /const listenOnce = async[\s\S]*?ensureMicConsent\(\)[\s\S]*?return listenNow\(lang\)/);
  const rev = src('src/components/SaraSmartReviewModal.tsx'); assert.ok(rev.indexOf('ensureMicConsent()') > 0 && rev.indexOf('ensureMicConsent()') < rev.indexOf('new SR()'));
  const tools = src('src/components/SaraTools.tsx'); const l = tools.indexOf('const listen = async'); assert.ok(l > 0 && tools.indexOf('ensureMicConsent()', l) < tools.indexOf('new SR()', l));
  const gate = src('src/components/MicConsentGate.tsx'); assert.match(gate, /MIC_DISCLOSURE_AR/); assert.match(gate, /checkParentGate/);
  const home = src('src/components/mentor/MentorHome.tsx'); assert.match(home, /MENTOR_AI_DISCLOSURE_AR/); assert.match(home, /\{MIC_DISCLOSURE_AR\}/);
  assert.match(src('src/lib/micConsent.ts'), /Google Gemini/);
  const p = src('src/components/SaraInteractiveVideoPlayer.tsx'); assert.match(p, /onKeyDown=\{onTimelineKey\} tabIndex=\{0\}/); for (const k of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) assert.ok(p.includes(k + ':'));
  assert.match(src('src/components/SaraTrackCertificateModal.tsx'), /data-testid="cert-name" dir="auto"/);
  assert.match(src('src/components/SaraWeeklySummary.tsx'), /useSaraStats\(uid/);
  assert.match(src('src/server/routes.ts'), /"\/api\/mentor\/sara-stats", mentor\.saraStats/);
});
test('static: L1 Firestore list needs limit; L7 storage videos owner/admin only; L8 split chunks', () => {
  const r = src('firestore.rules');
  for (const c of ['chat', 'alerts']) { const b = r.slice(r.indexOf('match /' + c + '/')); assert.match(b.slice(0, 400), /allow list: if [^;]*request\.query\.limit != null && request\.query\.limit <= 50;/); }
  assert.ok(!r.includes("!('limit' in request.query)"));
  const s = src('storage.rules'); assert.match(s, /match \/videos\/\{uid\}\/\{file\} \{[\s\S]*?allow read: if request\.auth != null && \(request\.auth\.uid == uid \|\| isAdmin\(\)\);/);
  const v = src('vite.config.ts'); assert.match(v, /'data-' \+/); assert.match(v, /vendor-tldraw-editor/);
});
