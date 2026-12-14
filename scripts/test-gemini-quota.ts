import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

// Gemini credit protection: 401 without token, 200 with token, 429 after the daily cap, Abboud exempt.
// No real Gemini or Firebase: API keys are removed (routes answer without calling Gemini) and the Admin SDK
// instances get in-memory fakes for verifyIdToken + Firestore.
for (const k of Object.keys(process.env)) if (/API_KEY|GEMINI|GOOGLE_GENAI|FIREBASE_SERVICE_ACCOUNT/.test(k)) delete process.env[k];
process.env.TTS_DAILY_USER_LIMIT = '3';
process.env.AI_DAILY_USER_LIMIT = '2';
process.env.AI_DAILY_IP_LIMIT = '1000';
process.env.ANON_TTS_DAILY_IP_LIMIT = '2';
process.env.UNLIMITED_EMAILS = 'abboud.env@example.com';

const express = (await import('express')).default;
const { getAdminAuth, getAdminDb } = await import('../src/server/firebaseAdmin.ts');
const { registerRoutes } = await import('../src/server/routes.ts');
const { classifyAiRequest, createDailyQuota, loadQuotaConfig, riyadhDay } = await import('../src/server/aiQuota.ts');

const users: Record<string, { uid: string; email: string }> = {
  'tok-student': { uid: 'student1', email: 'student1@example.com' },
  'tok-student2': { uid: 'student2', email: 'student2@example.com' },
  'tok-abboud': { uid: 'abboudUid', email: 'abboud@example.com' },       // host of an abboudClasses doc
  'tok-abboud-env': { uid: 'abboudEnv', email: 'abboud.env@example.com' }, // UNLIMITED_EMAILS
};
const docs = new Map<string, any>();
docs.set('abboudClasses/abboudUid', { hostUid: 'abboudUid', hostName: 'عبود' });
const auth: any = getAdminAuth();
auth.verifyIdToken = async (tok: string) => { const u = users[tok]; if (!u) { const e: any = new Error('bad'); e.code = 'auth/argument-error'; throw e; } return { uid: u.uid, email: u.email }; };
const db: any = getAdminDb();
const ref = (path: string) => ({ path, get: async () => ({ exists: docs.has(path), data: () => docs.get(path) }) });
db.collection = (name: string) => ({ doc: (id: string) => ref(name + '/' + id) });
db.runTransaction = async (fn: any) => fn({ get: (r: any) => r.get(), set: (r: any, v: any) => { docs.set(r.path, { ...(docs.get(r.path) || {}), ...v }); } });

let url = ''; let server: any;
before(async () => {
  const app = express(); app.use(express.json());
  registerRoutes(app);
  server = app.listen(0, '127.0.0.1'); await new Promise(r => server.once('listening', r));
  url = 'http://127.0.0.1:' + server.address().port;
});
after(() => new Promise(r => server.close(r)));

const post = (p: string, body: any, tok?: string, ip = '10.0.0.1') => fetch(url + p, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip, ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) });
const abboudBody = { sessionId: 1, stage: 'explain', teacherSpeech: 'hello class', history: [] };

test('no token → 401 on Gemini routes (incl. formerly-anonymous abboud-teacher and free-form TTS)', async () => {
  for (const [p, b] of [['/api/sara/chat', { message: 'hi' }], ['/api/sara/call-turn', { message: 'hi' }], ['/api/tts', { text: 'Tell me a secret story about dragons and money' }], ['/api/sara/abboud-teacher', abboudBody], ['/api/ai/instant-tutor', { q: 'x' }], ['/api/mentor/chat', { text: 'x' }]] as const) {
    const r = await post(p, b); assert.equal(r.status, 401, p); assert.equal((await r.json()).error, 'UNAUTHORIZED');
  }
  const bad = await post('/api/tts', { text: 'hello' }, 'forged'); assert.equal(bad.status, 401);
  const g = await fetch(url + '/api/tts/lesson?t=' + encodeURIComponent('free form text that is not in any lesson at all, zebra quantum')); assert.equal(g.status, 401);
});

test('valid token → 200, then 429 DAILY_LIMIT (Arabic message) after the per-user cap; other users unaffected', async () => {
  for (let i = 0; i < 3; i++) { const r = await post('/api/tts', { text: 'hello number ' + i }, 'tok-student'); assert.equal(r.status, 200); assert.equal((await r.json()).fallback, true); }
  const r = await post('/api/tts', { text: 'one more' }, 'tok-student');
  assert.equal(r.status, 429);
  const j = await r.json();
  assert.equal(j.error, 'DAILY_LIMIT'); assert.equal(j.dailyLimit, true); assert.equal(j.scope, 'user'); assert.match(j.message, /للحد اليومي/);
  assert.ok(Number(r.headers.get('retry-after')) > 0);
  const day = riyadhDay();
  const counter = [...docs.entries()].find(([k, v]) => k.startsWith('aiDailyUsage/' + day) && v.kind === 'tts');
  assert.ok(counter && counter[1].count === 3, 'Firestore counter stops at the cap (denied calls do not consume)');
  // ai bucket is separate: abboud-teacher passes the gate (503 = no Gemini key in tests), cap 2
  assert.equal((await post('/api/sara/abboud-teacher', abboudBody, 'tok-student')).status, 503);
  assert.equal((await post('/api/sara/abboud-teacher', abboudBody, 'tok-student')).status, 503);
  assert.equal((await post('/api/sara/abboud-teacher', abboudBody, 'tok-student')).status, 429);
  // another student is not affected
  assert.equal((await post('/api/tts', { text: 'hi' }, 'tok-student2', '10.0.0.2')).status, 200);
  // warm-up ping and non-AI routes do not count
  for (let i = 0; i < 5; i++) assert.equal((await post('/api/sara/call-turn', { warm: true }, 'tok-student2', '10.0.0.2')).status, 200);
});

test('Abboud is exempt (abboudClasses host, and UNLIMITED_EMAILS), but still needs a token', async () => {
  for (const tok of ['tok-abboud', 'tok-abboud-env']) {
    for (let i = 0; i < 8; i++) assert.equal((await post('/api/tts', { text: 'abboud ' + i }, tok, '10.0.0.9')).status, 200, tok);
    for (let i = 0; i < 4; i++) assert.equal((await post('/api/sara/abboud-teacher', abboudBody, tok, '10.0.0.9')).status, 503, tok);
  }
  assert.equal((await post('/api/sara/abboud-teacher', abboudBody, undefined, '10.0.0.9')).status, 401);
});

test('logged-out curriculum narration is kept, but only under the anonymous per-IP daily cap', async () => {
  const lesson = 'Did you know that half of all startups fail in the first year? What would you do if you had unlimited resources?';
  assert.equal((await post('/api/tts', { text: lesson }, undefined, '10.9.9.9')).status, 200);
  assert.equal((await post('/api/tts', { text: lesson }, undefined, '10.9.9.9')).status, 200);
  const r = await post('/api/tts', { text: lesson }, undefined, '10.9.9.9');
  assert.equal(r.status, 429); assert.equal((await r.json()).dailyLimit, true);
  assert.equal((await post('/api/tts', { text: lesson }, undefined, '10.9.9.8')).status, 200);
});

test('per-IP daily cap across many accounts', async () => {
  const q = createDailyQuota({ db: () => null });
  assert.equal((await q.consume('ip:1.1.1.1', 2)).ok, true);
  assert.equal((await q.consume('ip:1.1.1.1', 2)).ok, true);
  assert.equal((await q.consume('ip:1.1.1.1', 2)).ok, false);
  assert.equal((await q.consume('ip:2.2.2.2', 2)).ok, true);
});

test('daily counters reset on the next Riyadh day', async () => {
  let now = Date.parse('2026-12-14T20:00:00Z'); // 23:00 Riyadh
  const q = createDailyQuota({ db: () => null, now: () => now });
  assert.equal((await q.consume('k', 1)).ok, true); assert.equal((await q.consume('k', 1)).ok, false);
  now += 2 * 3600 * 1000; // 01:00 next day Riyadh
  assert.equal((await q.consume('k', 1)).ok, true);
});

test('route classification and env config', () => {
  assert.equal(classifyAiRequest('POST', '/api/sara/chat'), 'ai');
  assert.equal(classifyAiRequest('POST', '/api/tts'), 'tts');
  assert.equal(classifyAiRequest('GET', '/api/tts/lesson'), 'tts');
  assert.equal(classifyAiRequest('POST', '/api/sara/call-turn', { warm: true }), null);
  assert.equal(classifyAiRequest('POST', '/api/vouchers/redeem'), null);
  assert.equal(classifyAiRequest('POST', '/api/parent-link/code'), null);
  assert.equal(classifyAiRequest('POST', '/api/mentor/chat'), 'ai');
  assert.equal(classifyAiRequest('POST', '/api/mentor/seen'), null);
  assert.equal(classifyAiRequest('GET', '/api/health'), null);
  const c = loadQuotaConfig({ UNLIMITED_UIDS: 'a, b', UNLIMITED_EMAILS: 'X@Y.com' });
  assert.deepEqual([...c.unlimitedUids], ['a', 'b']); assert.ok(c.unlimitedEmails.has('x@y.com'));
  assert.equal(c.userDaily.ai, 300); assert.equal(c.userDaily.tts, 300); assert.equal(c.ipDaily, 1500); assert.equal(c.anonIpDaily, 200);
});
