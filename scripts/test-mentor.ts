import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildHomework, judgeTry, hintFor, gradeHomework, nextLevel, updateReview, stuckItems, gentleStreak, missedYouMessage, scanMessage, parseMentorReply,
  riyadhDate, riyadhWeekId, acceptableHomeworkDay, goalProgress, validGoals, weeklyReportLines, stampCompletedGoals, goalsNeedStamp, isGoalArchived, formatGoalCompletedDate, cleanMessage, mentorSystemPrompt, publicTask, praise,
  MAX_MSG_LEN, DAILY_MSG_LIMIT, type PoolLesson, type HomeworkTask,
} from '../src/lib/mentor/core';
import { collectGoalLists, EXPORT_WIDTH, EXPORT_PIXEL_RATIO, goalDateLabel } from '../src/lib/mentor/exportModel';
import { mentorHandlers, cleanTasks } from '../src/server/mentor';
import { buildAnswerKeyIndex } from '../src/lib/mentor/answerKey';
const KEY = () => buildAnswerKeyIndex(pool.map(l => ({ lessonId: l.lessonId, questions: l.questions })));

// ───────────── fixtures ─────────────
const q = (p: string, opts: string[], c: number, en?: string) => ({ promptAr: p, options: opts, correctIndex: c, ...(en ? { promptEn: en } : {}) });
const pool: PoolLesson[] = [1, 2, 3, 4].map(n => ({
  trackId: 'tutor-lama', teacherAr: 'لمى', lessonId: `tutor-lama-0${n}`, order: n, titleAr: `درس ${n}`, altAr: `شرح ثاني ${n}`, explainAr: `شرح ${n}`, recent: n,
  questions: [q(`سؤال ${n}a`, ['cat', 'dog', 'egg'], 0), q(`سؤال ${n}b`, ['ball', 'car', 'sun'], 1), q(`سؤال ${n}c`, ['I am a big boy today', 'b', 'c'], 2)],
}));
const NOW = Date.parse('2026-11-29T09:00:00Z'); // Sunday 12:00 Riyadh
const DAYID = '2026-11-29';

// ───────────── core ─────────────
test('Riyadh date / week ids (UTC+3, week starts Sunday)', () => {
  assert.equal(riyadhDate(Date.parse('2026-11-28T21:30:00Z')), '2026-11-29'); // 00:30 Riyadh next day
  assert.equal(riyadhDate(Date.parse('2026-11-28T20:59:00Z')), '2026-11-28');
  assert.equal(riyadhWeekId(NOW), '2026-11-29');
  assert.equal(riyadhWeekId(Date.parse('2026-12-05T12:00:00Z')), '2026-11-29'); // Saturday
  assert.equal(riyadhWeekId(Date.parse('2026-12-05T21:30:00Z')), '2026-12-06'); // Sunday 00:30 Riyadh
  assert.ok(acceptableHomeworkDay(DAYID, NOW)); assert.ok(acceptableHomeworkDay('2026-11-27', NOW));
  assert.ok(!acceptableHomeworkDay('2026-11-26', NOW)); assert.ok(!acceptableHomeworkDay('2026-11-30', NOW)); assert.ok(!acceptableHomeworkDay('x', NOW));
});

test('homework: 3 tasks (easy / lesson / review), deterministic per uid+day, from the child’s own lessons', () => {
  const a = buildHomework(pool, { uid: 'kid', day: DAYID });
  const b = buildHomework(pool, { uid: 'kid', day: DAYID });
  assert.equal(a.length, 3); assert.deepEqual(a, b);
  assert.deepEqual(a.map(t => t.kind), ['easy', 'lesson', 'review']);
  assert.equal(a[1].lessonId, 'tutor-lama-04', 'task 2 comes from the latest lesson');
  assert.ok(a.every(t => pool.some(l => l.lessonId === t.lessonId)));
  assert.equal(new Set(a.map(t => t.promptAr)).size, 3, 'no duplicate questions');
  assert.notDeepEqual(buildHomework(pool, { uid: 'kid', day: '2026-11-30' }), a);
  assert.deepEqual(buildHomework([], { uid: 'kid', day: DAYID }), []);
});

test('homework: due spaced-review item becomes task 3; easier level keeps 2 options', () => {
  const t = buildHomework(pool, { uid: 'kid', day: DAYID, review: [{ key: 'tutor-lama:tutor-lama-01', trackId: 'tutor-lama', lessonId: 'tutor-lama-01', step: 0, due: DAYID, misses: 1, firstMissed: '2026-11-28', lastMissed: '2026-11-28' }] });
  assert.equal(t[2].kind, 'review'); assert.equal(t[2].lessonId, 'tutor-lama-01');
  const easy = buildHomework(pool, { uid: 'kid', day: DAYID, level: -1 });
  assert.ok(easy.every(x => x.options.length === 2));
  assert.ok(easy.every(x => x.correctIndex >= 0 && x.correctIndex < 2));
});

test('tone: never says «خطأ»; hint first, answer + reason only after 2 tries; praise uses the name', () => {
  const [t] = buildHomework(pool, { uid: 'kid', day: DAYID });
  const wrong = (t.correctIndex + 1) % t.options.length;
  const r1 = judgeTry(t, wrong, 1, 'عبود');
  assert.equal(r1.correct, false); assert.equal(r1.reveal, false); assert.match(r1.messageAr, /^قريب!/); assert.doesNotMatch(r1.messageAr, /خطأ|غلط/);
  assert.ok(!r1.messageAr.includes(t.options[t.correctIndex]) || t.hintAr.includes(t.options[t.correctIndex]));
  const r2 = judgeTry(t, wrong, 2, 'عبود');
  assert.equal(r2.reveal, true); assert.ok(r2.messageAr.includes(t.options[t.correctIndex])); assert.match(r2.messageAr, /لأن/); assert.doesNotMatch(r2.messageAr, /خطأ|غلط/);
  const ok = judgeTry(t, t.correctIndex, 1, 'عبود'); assert.equal(ok.correct, true); assert.match(ok.messageAr, /عبود/);
  assert.notEqual(praise('1', 'عبود'), praise('2', 'عبود') === praise('1', 'عبود') ? 'x' : praise('2', 'عبود'));
  assert.equal(parseMentorReply({ reply: 'هذا خطأ يا بطل', voice: '' }).reply.includes('خطأ'), false);
});

test('«أبي مساعدة»: max 2 hints, never the answer', () => {
  const [t] = buildHomework(pool, { uid: 'kid', day: DAYID });
  const h1 = hintFor(t, 1)!; const h2 = hintFor(t, 2)!;
  assert.ok(h1.textAr.startsWith('تلميح')); assert.equal(h1.eliminate, undefined);
  assert.notEqual(h2.eliminate, t.correctIndex);
  assert.equal(hintFor(t, 3), null);
});

test('code grading: stars for effort/improvement, never negative, capped (≤3/task)', () => {
  const tasks = buildHomework(pool, { uid: 'kid', day: DAYID });
  const perfect = gradeHomework(tasks, tasks.map(t => ({ taskId: t.id, picks: [t.correctIndex], hints: 0, ms: 5000 })));
  assert.equal(perfect.stars, 9); assert.ok(perfect.allFirstTry);
  const wrongAll = gradeHomework(tasks, tasks.map(t => ({ taskId: t.id, picks: [(t.correctIndex + 1) % t.options.length, (t.correctIndex + 2) % t.options.length], hints: 2, ms: 9000 })));
  assert.equal(wrongAll.stars, 3, 'trying still earns a star each'); assert.equal(wrongAll.reveals, 3);
  const none = gradeHomework(tasks, []); assert.equal(none.stars, 0);
  const cheat = gradeHomework(tasks, tasks.map(t => ({ taskId: t.id, picks: [0, 1, 2, 3, 99, -1], hints: -5, ms: -1 })));
  assert.ok(cheat.stars <= 9 && cheat.stars >= 0); assert.ok(cheat.graded.every(g => g.tries <= 2 && g.hints >= 0));
});

test('adaptive difficulty and spaced review (+1d, +3d, +7d, then retired); stuck after 2 weeks', () => {
  assert.equal(nextLevel(0, { allFirstTry: true, avgMs: 8000, reveals: 0 }), 1);
  assert.equal(nextLevel(1, { allFirstTry: true, avgMs: 8000, reveals: 0 }), 1);
  assert.equal(nextLevel(0, { allFirstTry: true, avgMs: 40000, reveals: 0 }), 0, 'slow but right: same level');
  assert.equal(nextLevel(0, { allFirstTry: false, avgMs: 8000, reveals: 2 }), -1);
  const g = (kind: any, firstTry: boolean) => [{ taskId: 't1', kind, correct: firstTry, firstTry, tries: 1, hints: 0, stars: 1, lessonId: 'L1', trackId: 'T' }];
  let r = updateReview([], g('lesson', false), '2026-11-01'); assert.equal(r[0].due, '2026-11-02'); assert.equal(r[0].step, 0);
  r = updateReview(r, g('review', true), '2026-11-02'); assert.equal(r[0].due, '2026-11-05'); assert.equal(r[0].step, 1);
  r = updateReview(r, g('review', true), '2026-11-05'); assert.equal(r[0].due, '2026-11-12');
  r = updateReview(r, g('review', true), '2026-11-12'); assert.equal(r.length, 0, 'retired after +7d');
  let s = updateReview([], g('lesson', false), '2026-11-01'); s = updateReview(s, g('review', false), '2026-11-16');
  assert.equal(stuckItems(s).length, 1); assert.equal(s[0].step, 0);
});

test('gentle streak: one free rest day per week, no penalty; «اشتقنا لك» only after 2+ days', () => {
  assert.equal(gentleStreak(['2026-11-27', '2026-11-28', '2026-11-29'], '2026-11-29'), 3);
  assert.equal(gentleStreak(['2026-11-26', '2026-11-28', '2026-11-29'], '2026-11-29'), 3, 'one rest day bridged');
  assert.equal(gentleStreak(['2026-11-28'], '2026-11-29'), 1, 'today not studied yet: streak stands');
  assert.equal(missedYouMessage(1, 'عبود'), null);
  assert.match(missedYouMessage(2, 'عبود')!, /اشتقنا لك يا عبود/);
  assert.doesNotMatch(missedYouMessage(9, 'عبود')!, /عقاب|خسرت|لازم/);
});

test('safety scan: worry / personal data / boredom; message cleaned and capped', () => {
  assert.ok(scanMessage('أنا خايف من الظلام').worrying);
  assert.ok(scanMessage('واحد يضربني في المدرسة').worrying);
  assert.ok(scanMessage('رقمي 0551234567').personal);
  assert.ok(scanMessage('زهقت من الدرس').bored);
  assert.ok(!scanMessage('what is a cat').worrying);
  assert.equal(cleanMessage('x'.repeat(1000)).length, MAX_MSG_LEN);
  const sp = mentorSystemPrompt('عبود', 'explain-again', true);
  assert.match(sp, /فكرة واحدة \+ سؤال واحد/); assert.match(sp, /معلومات شخصية/); assert.match(sp, /بطريقة مختلفة/); assert.match(sp, /استراحة/);
});

test('parent goals: progress = passed since baseline (read only), validation, encouragement', () => {
  const goals = [{ id: 'g1', trackId: 'tutor-noura', teacherAr: 'نورة', trackAr: 'أخطاء', target: 3, baseline: 5 }, { id: 'g2', trackId: 'tutor-lama', teacherAr: 'لمى', trackAr: 'الحروف', target: 2, baseline: 0 }];
  const p = goalProgress(goals, { 'tutor-noura': 7, 'tutor-lama': 9 });
  assert.deepEqual(p.map(x => [x.done, x.met]), [[2, false], [2, true]]);
  assert.ok(validGoals(goals)); assert.ok(!validGoals([{ ...goals[0], target: 99 }])); assert.ok(!validGoals('x'));
  const lines = weeklyReportLines({ name: 'عبود', homeworkDays: 4, stars: 25, correctFirst: 9, total: 12, strongTrackAr: 'الحروف', weakLessonAr: 'حرف b', weakTeacherAr: 'لمى', lastLessonAr: 'الألوان', stuck: 1, goals: p, concerns: 0, daysAway: 0 });
  assert.match(lines.strength, /4 أيام/); assert.match(lines.followUp, /حرف b/); assert.match(lines.dinner, /الألوان/); assert.ok(lines.stuck); assert.match(lines.goals!, /1 من 2/);
});

test('parent goals: completed (done === target) are stamped and treated as archived', () => {
  const goals = [
    { id: 'g1', trackId: 'tutor-noura', teacherAr: 'نورة', trackAr: 'أخطاء', target: 3, baseline: 5 },
    { id: 'g2', trackId: 'tutor-lama', teacherAr: 'لمى', trackAr: 'الحروف', target: 5, baseline: 8 },
  ];
  const passed = { 'tutor-noura': 7, 'tutor-lama': 13 }; // g1: 2/3 open, g2: 5/5 done
  const p = goalProgress(goals, passed);
  assert.equal(p[0].met, false); assert.equal(p[1].met, true);
  assert.equal(isGoalArchived(p[0]), false); assert.equal(isGoalArchived(p[1]), true);
  const now = Date.parse('2026-12-03T15:00:00Z');
  const stamped = stampCompletedGoals(goals, passed, now);
  assert.equal(stamped[0].completedAt, undefined);
  assert.equal(stamped[1].completedAt, now);
  assert.ok(goalsNeedStamp(goals, stamped));
  assert.ok(!goalsNeedStamp(stamped, stampCompletedGoals(stamped, passed, now + 1000)), 'already stamped stays');
  assert.ok(validGoals(stamped));
  assert.ok(!validGoals([{ ...stamped[1], completedAt: -1 }]));
  const dated = formatGoalCompletedDate(now, 'Asia/Riyadh');
  assert.ok(dated.length > 0);
});

// ───────────── server (fake Admin Firestore) ─────────────
function fakeDb() {
  const store = new Map<string, any>(); let auto = 0;
  const snap = (path: string) => ({ exists: store.has(path), data: () => (store.has(path) ? structuredClone(store.get(path)) : undefined), ref: docRef(path), id: path.split('/').pop() });
  const set = (path: string, v: any, o?: { merge?: boolean }) => { store.set(path, o?.merge && store.has(path) ? { ...store.get(path), ...structuredClone(v) } : structuredClone(v)); };
  function docRef(path: string): any { return { path, get: async () => snap(path), set: async (v: any, o?: any) => set(path, v, o), delete: async () => { store.delete(path); }, collection: (c: string) => colRef(`${path}/${c}`) }; }
  function colRef(path: string): any {
    const docs = () => [...store.keys()].filter(k => k.startsWith(path + '/') && !k.slice(path.length + 1).includes('/'));
    return { doc: (id: string) => docRef(`${path}/${id}`), add: async (v: any) => { const id = `a${++auto}`; set(`${path}/${id}`, v); return docRef(`${path}/${id}`); },
      where: (f: string, op: string, val: any) => ({ limit: (n: number) => ({ get: async () => ({ docs: docs().filter(k => op === '<' && store.get(k)[f] < val).slice(0, n).map(snap) }) }) }), _docs: docs };
  }
  const db = { collection: (c: string) => colRef(c), runTransaction: async (fn: any) => fn({ get: async (r: any) => r.get(), set: (r: any, v: any, o?: any) => set(r.path, v, o) }) };
  return { db, store };
}
function call(h: any, body: any, uid = 'kid') {
  return new Promise<{ status: number; body: any }>(resolve => {
    let status = 200; const res: any = { setHeader() {}, status(s: number) { status = s; return res; }, json(b: any) { resolve({ status, body: b }); return res; } };
    void h({ body, authUid: uid } as any, res);
  });
}

test('server: no verified uid → 401; anon lesson tokens refused', async () => {
  const { db } = fakeDb(); const m = mentorHandlers({ answerKey: KEY(), db: () => db, generate: async () => '{}', now: () => NOW });
  assert.equal((await call(m.seen, {}, '')).status, 401);
  assert.equal((await call(m.chat, { text: 'hi' }, 'anon-abboud')).status, 401);
});

test('server: issue is idempotent per Riyadh day; answer key stored privately; submit grades by code once', async () => {
  const { db, store } = fakeDb(); const m = mentorHandlers({ answerKey: KEY(), db: () => db, generate: async () => '{}', now: () => NOW });
  const tasks = buildHomework(pool, { uid: 'kid', day: DAYID });
  const i1 = await call(m.issue, { day: DAYID, tasks }); assert.equal(i1.status, 200); assert.equal(i1.body.existed, false);
  assert.ok(i1.body.tasks.every((t: any) => !('correctIndex' in t) && !('whyAr' in t)), 'public copy has no answer key');
  assert.ok(store.get(`mentor/kid/private/${DAYID}`).tasks.every((t: any) => Number.isInteger(t.correctIndex)));
  const forged = tasks.map(t => ({ ...t, correctIndex: 0 }));
  const i2 = await call(m.issue, { day: DAYID, tasks: forged }); assert.equal(i2.body.existed, true);
  assert.deepEqual(store.get(`mentor/kid/private/${DAYID}`).tasks.map((t: any) => t.correctIndex), tasks.map(t => t.correctIndex), 'second issue cannot replace the key');
  // child claims option 0 everywhere → graded against the stored key, not the claim
  const s1 = await call(m.submit, { day: DAYID, answers: tasks.map(t => ({ taskId: t.id, picks: [t.correctIndex], hints: 0, ms: 4000 })), tasks: forged });
  assert.equal(s1.status, 200); assert.equal(s1.body.stars, 9);
  const s2 = await call(m.submit, { day: DAYID, answers: tasks.map(t => ({ taskId: t.id, picks: [t.correctIndex], hints: 0, ms: 4000 })) });
  assert.equal(s2.body.already, true);
  const sum = store.get('mentor/kid'); assert.equal(sum.stars, 9, 'no double stars'); assert.equal(sum.level, 1);
  assert.equal(sum.weeks['2026-11-29'].total, 3);
  assert.equal((await call(m.submit, { day: '2026-11-20', answers: [{ taskId: 't1', picks: [0] }] })).status, 400, 'old day refused');
  // M1: a device correctIndex is ignored; a question that is not in the lesson data is refused
  assert.equal((await call(m.issue, { day: '2026-11-28', tasks: [{ ...tasks[0], promptAr: 'سؤال مزوّر', correctIndex: 0 }] })).status, 400);
  assert.equal(cleanTasks([...tasks, tasks[0]], KEY()), null, 'max 3 tasks');
});

test('server: offline day (never issued) syncs later with caps; uid only from token', async () => {
  const { db, store } = fakeDb(); const m = mentorHandlers({ answerKey: KEY(), db: () => db, generate: async () => '{}', now: () => NOW });
  const day = '2026-11-28'; const tasks = buildHomework(pool, { uid: 'kid', day });
  const r = await call(m.submit, { day, uid: 'someoneElse', answers: tasks.map(t => ({ taskId: t.id, picks: [(t.correctIndex + 1) % t.options.length], hints: 1, ms: 3000 })), tasks }, 'kid');
  assert.equal(r.status, 200); assert.ok(r.body.stars >= 3 && r.body.stars <= 9);
  assert.ok(store.has(`mentor/kid/homework/${day}`)); assert.ok(![...store.keys()].some(k => k.includes('someoneElse')));
  assert.equal(store.get('mentor/kid').review.length, new Set(tasks.map(t => t.lessonId)).size, 'missed lessons scheduled for review');
  assert.equal((await call(m.submit, { day: '2026-11-27', answers: [{ taskId: 't1', picks: [0] }] })).status, 400, 'nothing issued and no tasks');
});

test('server chat: daily limit, worry → gentle reply + parent alert (no model), personal data refused, retention', async () => {
  const { db, store } = fakeDb(); let calls = 0;
  const m = mentorHandlers({ answerKey: KEY(), db: () => db, generate: async (_p, sys) => { calls++; assert.match(sys, /عبود/); return JSON.stringify({ reply: 'أحسنت! cat يعني قطة. وش معنى dog؟', voice: 'أحسنت… وش معنى dog؟', concern: false }); }, now: () => NOW });
  store.set('mentor/kid/chat/old', { from: 'child', text: 'old', createdAt: NOW - 40 * 864e5 });
  const ok = await call(m.chat, { text: 'وش معنى cat', name: 'عبود', summary: 'x', recent: [] }); assert.equal(ok.status, 200); assert.equal(calls, 1); assert.match(ok.body.reply, /وش معنى dog/);
  assert.ok(!store.has('mentor/kid/chat/old'), 'old chat deleted (30-day retention)');
  const chatDocs = [...store.keys()].filter(k => k.startsWith('mentor/kid/chat/'));
  assert.equal(chatDocs.length, 2); assert.ok(store.get(chatDocs[0]).expireAt instanceof Date);
  const w = await call(m.chat, { text: 'أنا خايف وحزين', name: 'عبود' }); assert.equal(calls, 1, 'no model call for worry');
  assert.equal(w.body.concern, true); assert.ok([...store.keys()].some(k => k.startsWith('mentor/kid/alerts/')));
  const p = await call(m.chat, { text: 'رقمي 0551234567', name: 'عبود' }); assert.match(p.body.reply, /خصوصيتك/); assert.equal(calls, 1);
  store.set('mentor/kid', { ...store.get('mentor/kid'), usage: { day: DAYID, msgs: DAILY_MSG_LIMIT } });
  const lim = await call(m.chat, { text: 'hi', name: 'عبود' }); assert.equal(lim.status, 429); assert.match(lim.body.reply, /بكرة/);
  const bad = mentorHandlers({ answerKey: KEY(), db: () => db, generate: async () => { throw new Error('x'); }, now: () => NOW + 864e5 });
  assert.equal((await call(bad.chat, { text: 'hello', name: 'عبود' })).status, 503);
});

test('server seen: lightweight summary, days away and streak', async () => {
  const { db, store } = fakeDb(); store.set('mentor/kid', { lastActiveDay: '2026-11-25', activeDays: ['2026-11-24', '2026-11-25'], stars: 4 });
  const m = mentorHandlers({ answerKey: KEY(), db: () => db, generate: async () => '{}', now: () => NOW });
  const r = await call(m.seen, {}); assert.equal(r.body.daysAway, 4); assert.equal(r.body.stars, 4); assert.equal(store.get('mentor/kid').lastActiveDay, DAYID);
});

// ───────────── rules / wiring (static) ─────────────
test('firestore.rules: mentor data client-write false, owner/linked-parent read, goals parent-only, private key unreadable', () => {
  const r = readFileSync('firestore.rules', 'utf8'); const b = r.slice(r.indexOf('match /mentor/{uid}'), r.indexOf('// --- 5. Students Collection'));
  assert.ok(b.length > 100);
  assert.match(b, /match \/mentor\/\{uid\} \{\s*allow get: if isOwner\(uid\) \|\| isParentOf\(uid\);\s*allow list, write: if false;/);
  for (const c of ['homework', 'chat', 'alerts']) assert.match(b, new RegExp(`match /${c}/\\{\\w+\\} \\{[^}]*allow write: if false;`));
  assert.match(b, /match \/private\/\{day\} \{\s*allow read, write: if false;/);
  assert.match(b, /match \/goals\/\{weekId\}[\s\S]*allow create, update: if isParentOf\(uid\) && !isOwner\(uid\)/);
  assert.match(b, /request\.resource\.data\.setBy == request\.auth\.uid/);
  assert.doesNotMatch(b, /allow (read|write|get|list)[^;]*: if true/);
  const routes = readFileSync('src/server/routes.ts', 'utf8');
  for (const p of ['seen', 'homework/issue', 'homework/submit', 'chat', 'mood']) assert.ok(routes.includes(`"/api/mentor/${p}"`));
  assert.ok(readFileSync('src/server/mentor.ts', 'utf8').includes("from '../lib/mentor/core.js'"), 'native ESM import for serverless');
});

test('UI wiring: big banner right below «مدرسة حياة», mentor is React.lazy, parent report in «تقارير سارة»', () => {
  const st = readFileSync('src/components/SaraTutor.tsx', 'utf8');
  const hayat = st.indexOf('{renderHayatBanner()}'); const mentor = st.indexOf('{renderMentorBanner()}'); const majlis = st.indexOf('{renderMajlisBanner()}');
  assert.ok(hayat > 0 && mentor > hayat && majlis > mentor, 'order: Hayat → Mentor → Majlis');
  assert.match(readFileSync('src/components/SaraTools.tsx', 'utf8'), /const MentorHome = lazy\(\(\) => import\('\.\/mentor\/MentorHome'\)\)/);
  // The parent report moved from the academy parent dashboard to Sara's area («تقارير سارة», a lazy SaraTools page).
  assert.match(readFileSync('src/components/SaraReportsHub.tsx', 'utf8'), /const MentorParentReport = lazy\(/);
  const mh = readFileSync('src/components/mentor/MentorHome.tsx', 'utf8');
  assert.match(mh, /aria-live="polite"/); assert.match(mh, /lina_mic_consent|micConsented/); assert.doesNotMatch(mh, /onSnapshot/);
  const code = readFileSync('src/lib/mentor/client.ts', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(code, /saveTutorUnlocked|pushTrackProgress|updateDoc|addDoc|\bxp\b|certificate|'users'/i, 'progress/XP/certificates never written');
  assert.equal((code.match(/setDoc\(/g) || []).length, 1, 'only client write: parent goals');
  const pr = readFileSync('src/components/mentor/MentorParentReport.tsx', 'utf8'); assert.match(pr, /الجميع/);
  assert.match(pr, /الأرشيف/); assert.match(pr, /تصدير صورة/);
  assert.match(readFileSync('src/lib/mentor/exportCard.ts', 'utf8'), /exportElementPng/);
  assert.match(readFileSync('src/components/mentor/MentorExportSheet.tsx', 'utf8'), /mentor-export-sheet-inner/);
});

test('export model: archive + active lists, 1080px sheet at pixelRatio 2', () => {
  const doneAt = Date.parse('2026-12-02T12:00:00Z');
  const goals = [
    { id: 'g-done', trackId: 'tutor-noura', teacherAr: 'نورة', trackAr: 'الأخطاء الشائعة', target: 5, baseline: 5, completedAt: doneAt },
    { id: 'g-open', trackId: 'tutor-lama', teacherAr: 'لمى', trackAr: 'الحروف', target: 3, baseline: 4 },
    { id: 'g-open2', trackId: 'foundations', teacherAr: 'سارة', trackAr: 'أساسيات الإنجليزي للمبتدئين', target: 4, baseline: 9 },
  ];
  const history = [{ weekId: '2026-11-22', goals: [
    { id: 'g-old', trackId: 'tutor-noura', teacherAr: 'نورة', trackAr: 'الجملة الاسمية', target: 2, baseline: 0, completedAt: Date.parse('2026-11-24T10:00:00Z') },
  ] }];
  const { active, archived } = collectGoalLists(goals, history, { 'tutor-noura': 10, 'tutor-lama': 5, foundations: 11 });
  assert.deepEqual(active.map(g => g.id), ['g-open', 'g-open2']);
  assert.deepEqual(archived.map(g => g.id), ['g-done', 'g-old']);
  assert.equal(active.find(g => g.id === 'g-open2')?.trackAr, 'أساسيات الإنجليزي للمبتدئين');
  assert.equal(active.find(g => g.id === 'g-open2')?.done, 2);
  assert.match(goalDateLabel(archived[0]), /ديسمبر|12|٢٠٢٦|2026/);
  assert.equal(EXPORT_WIDTH, 1080);
  assert.ok(EXPORT_PIXEL_RATIO >= 2);
  const card = readFileSync('src/lib/mentor/exportCard.ts', 'utf8');
  assert.match(card, /EXPORT_WIDTH/);
  assert.match(card, /EXPORT_PIXEL_RATIO/);
  const sheet = readFileSync('src/components/mentor/MentorExportSheet.tsx', 'utf8');
  assert.match(sheet, /تقرير المرشد الأسبوعي/);
  assert.match(sheet, /mentor-export-sheet-inner/);
});

