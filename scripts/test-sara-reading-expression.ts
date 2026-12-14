/**
 * Tests for «القراءة والتعبير» (Sara): the «اقرأ معي» word scorer, the new progress key, the content,
 * and the «صِف الصورة» server route (auth, daily AI cap, input limits).
 * Run: npm run test:sara-reading-expression
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { numberToWords, readingTokens, sameWord, scoreReading, splitReadingWords, splitSentences, wordAtChar, starsForRatio, isSpeakableEnglish,
  readingExpressionKey, readReadingExpression, saveReadResult, saveDescribeResult, readingSummary } from '../src/lib/saraReadingExpression';
import { adventureKey, adventureFinished, chapterDone, chaptersOpen, readAdventureMarker, syncAdventureMarker } from '../src/lib/saraReadingAdventure';
import { READING_STORIES, DESCRIBE_PICTURES, ADVENTURE, chapterNumber } from '../src/data/saraReadingExpression';
import { describePictureHandler, parseDescribeInput, buildDescribePrompt, cleanDescribeReply, DESCRIBE_MAX_CHARS } from '../src/server/saraDescribe';
import { storyImageUrl, sentenceOfWords, sentenceForHeardTokens } from '../src/lib/saraReadingImages';
import { statSync } from 'node:fs';
import { classifyAiRequest, createDailyQuota } from '../src/server/aiQuota';

const memStore = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };

/* ── normalisation ── */
test('tokens: case, punctuation and quotes are ignored', () => {
  assert.deepEqual(readingTokens('Omar says, "Thank you very much!"'), ['omar', 'says', 'thank', 'you', 'very', 'much']);
  assert.deepEqual(readingTokens('up, up, up.'), ['up', 'up', 'up']);
  assert.deepEqual(readingTokens('—'), []);
});
test('tokens: contractions expand (curly apostrophes too)', () => {
  assert.deepEqual(readingTokens("Don't worry, it's safe"), ['do', 'not', 'worry', 'it', 'is', 'safe']);
  assert.deepEqual(readingTokens('couldn’t / can’t / won’t / I’m / let’s / they’re / we’ll'), ['could', 'not', 'can', 'not', 'will', 'not', 'i', 'am', 'let', 'us', 'they', 'are', 'we', 'will']);
  assert.deepEqual(readingTokens("Grandpa's house"), ['grandpas', 'house']);
});
test('tokens: numbers become words (digits, commas, ordinals, hyphens)', () => {
  assert.equal(numberToWords(2), 'two'); assert.equal(numberToWords(30), 'thirty'); assert.equal(numberToWords(21), 'twenty one');
  assert.equal(numberToWords(105), 'one hundred five'); assert.equal(numberToWords(2026), 'two thousand twenty six');
  assert.deepEqual(readingTokens('After 30 minutes'), ['after', 'thirty', 'minutes']);
  assert.deepEqual(readingTokens('1,200 stars on the 3rd night'), ['one', 'thousand', 'two', 'hundred', 'stars', 'on', 'the', 'third', 'night']);
  assert.deepEqual(readingTokens('twenty-one'), readingTokens('21'));
});
test('sameWord: homophones and small recognition slips on longer words only', () => {
  assert.ok(sameWord('two', 'too')); assert.ok(sameWord('flour', 'flower')); assert.ok(sameWord('eggs', 'egg'));
  assert.ok(sameWord('mishmish', 'mishmesh')); assert.ok(!sameWord('cat', 'cut')); assert.ok(!sameWord('he', 'she')); assert.ok(!sameWord('ball', 'wall')); assert.ok(!sameWord('name', 'game'));
});

/* ── scorer ── */
const CH2 = READING_STORIES.find(s => s.id === 'adv-02-grandma')!.text;
test('scoreReading: perfect reading with digits read as words and contractions spoken out', () => {
  const s = scoreReading(CH2, 'on friday the family visits grandma and grandpa grandma makes eggs bread and sweet tea omar eats two eggs and mariam eats cheese omar shows the golden key to grandpa grandpa says this key opens my old blue box it is hidden near the big tree in the park he says');
  assert.equal(s.correct, s.total); assert.equal(s.stars, 3); assert.equal(s.ratio, 1);
  const n = scoreReading(READING_STORIES.find(x => x.id === 'adv-06-rain-tent')!.text, "On the morning of the trip rain is falling on the window. Dad says we can not drive in this rain today. Omar feels a little sad but Mariam has an idea. They build a tent with blankets in the living room. Inside the tent they open the map and use a flashlight. Suddenly tiny silver stars shine on the map! The treasure is under the brightest star whispers Omar");
  assert.equal(n.stars, 3, JSON.stringify(n.words.filter(w => !w.ok)));
});
test('scoreReading: skipped and misread words are orange, the rest still lines up', () => {
  const text = 'I have a little cat. Her name is Mishmish.';
  const s = scoreReading(text, 'I have a cat her game is mishmish');
  const miss = s.words.filter(w => !w.ok).map(w => w.text);
  assert.deepEqual(miss, ['little', 'name']);
  assert.equal(s.correct, 7); assert.equal(s.total, 9);
});
test('scoreReading: a contraction word is green only when all its parts were heard', () => {
  const s = scoreReading("Sami can't play outside.", 'sami can play outside');
  assert.deepEqual(s.words.map(w => w.ok), [true, false, true, true]);
});
test('scoreReading: nothing heard → 0 stars; alternatives array accepted; stars thresholds', () => {
  const s = scoreReading('It is a sunny day.', ''); assert.equal(s.stars, 0); assert.equal(s.heardCount, 0); assert.equal(s.correct, 0);
  assert.equal(scoreReading('It is a sunny day.', ['it is a', 'sunny day']).stars, 3);
  assert.equal(starsForRatio(0.95), 3); assert.equal(starsForRatio(0.75), 2); assert.equal(starsForRatio(0.5), 1); assert.equal(starsForRatio(0.2), 0);
});
test('words + sentences keep offsets for highlighting', () => {
  const t = READING_STORIES[0].text; const w = splitReadingWords(t);
  assert.equal(w[0].text, 'Omar'); assert.equal(t.slice(w[3].start, w[3].end), 'little');
  assert.equal(wordAtChar(w, w[5].start + 1), 5); assert.equal(wordAtChar(w, 0), 0);
  const ss = splitSentences(t); assert.equal(ss.length, 6); assert.equal(t.slice(ss[1].start, ss[1].start + ss[1].text.length), ss[1].text);
  const q = splitSentences('Grandma smiles and says, "Eat well, my dear!" Then we go.'); assert.equal(q.length, 2);
});
test('English-only voice guard', () => {
  assert.ok(isSpeakableEnglish('Hello Sara')); assert.ok(!isSpeakableEnglish('مرحبا')); assert.ok(!isSpeakableEnglish('kite طيارة')); assert.ok(!isSpeakableEnglish(''));
});

/* ── progress keys ── */
test('progress: new additive key per uid; existing Sara keys are never touched', () => {
  const st = memStore();
  st.setItem('sara_interactive_videos_v1_u1', '{"v":1,"lessons":{"x":{"stars":3}}}');
  assert.equal(readingExpressionKey('u1'), 'sara_reading_expression_v1_u1'); assert.equal(readingExpressionKey(null), 'sara_reading_expression_v1_guest');
  saveReadResult('u1', 'adv-01-key', 2, 1000, st); saveReadResult('u1', 'adv-01-key', 1, 2000, st); saveReadResult('u1', 'adv-02-grandma', 9, 3000, st);
  const s = readReadingExpression('u1', st);
  assert.deepEqual(s.read['adv-01-key'], { best: 2, last: 1, tries: 2, at: 2000 });
  assert.equal(s.read['adv-02-grandma'].best, 3);
  saveDescribeResult('u1', 'park', 'picnic', 4000, st); saveDescribeResult('u1', 'park', 'Picnic', 5000, st); saveDescribeResult('u1', 'park', 'pond', 6000, st);
  assert.deepEqual(readReadingExpression('u1', st).describe.park, { count: 3, words: ['picnic', 'pond'], at: 6000 });
  assert.deepEqual(readingSummary(readReadingExpression('u1', st)), { storiesRead: 2, stars: 5, picturesDescribed: 1, newWords: 2 });
  assert.equal(st.m.get('sara_interactive_videos_v1_u1'), '{"v":1,"lessons":{"x":{"stars":3}}}');
  assert.deepEqual([...st.m.keys()].sort(), ['sara_interactive_videos_v1_u1', 'sara_reading_expression_v1_u1']);
  assert.deepEqual(readReadingExpression('u2', st), { v: 1, read: {}, describe: {} });
  st.setItem('sara_reading_expression_v1_bad', 'not json'); assert.deepEqual(readReadingExpression('bad', st), { v: 1, read: {}, describe: {} });
});

/* ── content ── */
test('content: 10 chapters (easy → medium, English only text) and 10 pictures with webp files', () => {
  assert.equal(READING_STORIES.length, 10); assert.equal(DESCRIBE_PICTURES.length, 10);
  assert.equal(new Set(READING_STORIES.map(s => s.id)).size, 10); assert.equal(new Set(DESCRIBE_PICTURES.map(p => p.id)).size, 10);
  assert.deepEqual(READING_STORIES.map(s => s.level), ['easy', 'easy', 'easy', 'easy', 'easy', 'medium', 'medium', 'medium', 'medium', 'medium']);
  for (const s of READING_STORIES) { assert.ok(isSpeakableEnglish(s.text), s.id); assert.ok(/[\u0600-\u06FF]/.test(s.meaningAr), s.id); const n = splitReadingWords(s.text).length; assert.ok(n >= 30 && n <= 80, s.id + ' ' + n); }
  for (const p of DESCRIBE_PICTURES) { assert.ok(existsSync('public' + p.src), p.src); assert.match(p.src, /\.webp$/); assert.ok(isSpeakableEnglish(p.sceneEn) && isSpeakableEnglish(p.starterEn)); }
});

/* ── server route ── */
test('input: picture id, length limits, English check (all before any AI call)', () => {
  assert.deepEqual(parseDescribeInput({ pictureId: 'nope', text: 'I can see a park.' }), { ok: false, status: 400, error: 'BAD_PICTURE' });
  assert.equal((parseDescribeInput({ pictureId: 'park', text: 'hi' }) as any).error, 'TOO_SHORT');
  assert.equal((parseDescribeInput({ pictureId: 'park', text: 'a'.repeat(DESCRIBE_MAX_CHARS + 1) }) as any).status, 413);
  assert.equal((parseDescribeInput({ pictureId: 'park', text: 'x'.repeat(5000) }) as any).error, 'TOO_LONG');
  assert.equal((parseDescribeInput({ pictureId: 'park', text: 'أشوف عائلة في الحديقة' }) as any).error, 'NOT_ENGLISH');
  const ok = parseDescribeInput({ pictureId: 'park', text: '  I  see a family.\n They fly a kite. ' });
  assert.ok(ok.ok); assert.equal((ok as any).text, 'I see a family. They fly a kite.');
  const prompt = buildDescribePrompt((ok as any).sceneEn, (ok as any).text);
  assert.ok(prompt.length < 1200, 'prompt stays short: ' + prompt.length);
  assert.equal(cleanDescribeReply({ better: 'مرحبا' }), null);
  assert.deepEqual(cleanDescribeReply({ better: ' I can **see** a family. ', newWord: 'picnic', newWordAr: 'نزهة', noteAr: 'أحسنت', noteEn: 'Well done' }), { better: 'I can see a family.', newWord: 'picnic', newWordAr: 'نزهة', noteAr: 'أحسنت', noteEn: 'Well done' });
});

test('route: registered behind the global auth + daily AI cap ("ai" bucket), never in the non-AI list', () => {
  assert.equal(classifyAiRequest('POST', '/api/sara/describe-picture', {}), 'ai');
  const routes = readFileSync('src/server/routes.ts', 'utf8');
  const at = routes.indexOf('app.post("/api/sara/describe-picture"');
  assert.ok(at > 0);
  assert.ok(routes.indexOf('// 🔐 Every POST /api/* needs a Firebase ID token') < at && routes.indexOf('// 📅 Daily Gemini caps for every POST /api/* route') < at, 'auth + daily-cap middleware run before the route');
  assert.ok(!/GEMINI|API_KEY/.test(readFileSync('src/components/SaraReadingExpression.tsx', 'utf8')), 'no key in the client');
});

test('route (HTTP): 401 without sign-in, input limits, counted against the daily cap, AI only for valid input', async () => {
  let aiCalls = 0;
  const handler = describePictureHandler(async () => { aiCalls++; return { better: 'I can see a happy family in the park.', newWord: 'picnic', newWordAr: 'نزهة', noteAr: 'وصف جميل!', noteEn: 'Nice description!' }; });
  const quota = createDailyQuota({ db: () => null }); const LIMIT = 3;
  const app = express(); app.use(express.json({ limit: '50kb' }));
  // same order as routes.ts: auth (stand-in for verifyIdToken) → daily cap (real classify + real quota) → route
  app.use((req, res, next) => { const t = String(req.headers.authorization || ''); if (req.method === 'POST' && !t.startsWith('Bearer ')) return res.status(401).json({ error: 'UNAUTHORIZED' }); (req as any).authUid = t.slice(7); next(); });
  app.use(async (req, res, next) => { const b = classifyAiRequest(req.method, req.path, req.body); if (!b) return next(); const r = await quota.consume(b + ':u:' + (req as any).authUid, LIMIT); if (!r.ok) return res.status(429).json({ error: 'DAILY_LIMIT', dailyLimit: true }); next(); });
  app.post('/api/sara/describe-picture', handler);
  const srv = app.listen(0); const port = (srv.address() as AddressInfo).port;
  const post = async (body: any, uid?: string) => { const r = await fetch('http://127.0.0.1:' + port + '/api/sara/describe-picture', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(uid ? { Authorization: 'Bearer ' + uid } : {}) }, body: JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
  try {
    assert.equal((await post({ pictureId: 'park', text: 'I see a family in the park.' })).status, 401);
    const ok = await post({ pictureId: 'park', text: 'I see a family in the park. They fly a kite.' }, 'kid1');
    assert.equal(ok.status, 200); assert.equal(ok.body.newWord, 'picnic'); assert.equal(aiCalls, 1);
    assert.equal((await post({ pictureId: 'park', text: 'a'.repeat(401) }, 'kid1')).status, 413);
    assert.equal((await post({ pictureId: 'park', text: 'hi' }, 'kid1')).status, 400);
    assert.equal(aiCalls, 1, 'rejected input never reaches the AI');
    const over = await post({ pictureId: 'park', text: 'The family has a picnic near the pond.' }, 'kid1');
    assert.equal(over.status, 429, 'every request counts: 3 used → the 4th is refused'); assert.equal(over.body.dailyLimit, true); assert.equal(aiCalls, 1);
    assert.equal((await post({ pictureId: 'beach', text: 'Two kids build a sandcastle on the beach.' }, 'kid2')).status, 200, 'another child has their own cap');
    const direct = await new Promise<number>(resolve => { const res: any = { setHeader() {}, status(s: number) { resolve(s); return res; }, json() { return res; } }; void handler({ body: { pictureId: 'park', text: 'I see a family.' } } as any, res); });
    assert.equal(direct, 401, 'the handler itself refuses a request without a signed-in uid');
  } finally { srv.close(); }
});

/* ── sentence pictures ── */
test('story pictures: one webp (≤ 80 KB) for every sentence of every story; word → sentence mapping', () => {
  let n = 0;
  for (const st of READING_STORIES) {
    const sents = splitSentences(st.text);
    for (let i = 0; i < sents.length; i++) { const f = 'public' + storyImageUrl(st.id, i); assert.ok(existsSync(f), f); assert.ok(statSync(f).size <= 80_000 && statSync(f).size >= 10_000, f + ' ' + statSync(f).size); n++; }
    assert.ok(!existsSync('public' + storyImageUrl(st.id, sents.length)), 'no extra picture for ' + st.id);
    const words = splitReadingWords(st.text); const ws = sentenceOfWords(st.text, words);
    assert.equal(ws[0], 0); assert.equal(ws[ws.length - 1], sents.length - 1); assert.ok(ws.every((v, i) => i === 0 || v >= ws[i - 1]));
  }
  assert.equal(n, 61);
  const t = READING_STORIES[0].text; const w = splitReadingWords(t); const ws = sentenceOfWords(t, w);
  assert.equal(sentenceForHeardTokens(w, ws, 0), 0); assert.equal(sentenceForHeardTokens(w, ws, 7), 1); assert.equal(sentenceForHeardTokens(w, ws, 999), 5);
  assert.equal(storyImageUrl('adv-01-key', 2), '/sara-reading/stories/adv-01-key/2.webp');
  assert.deepEqual(readdirSync('public/sara-reading/stories').sort(), READING_STORIES.map(s => s.id).sort(), 'no leftover pictures of the old stories');
});


/* ── one continuous adventure ── */
test('adventure: fixed cast, 10 ordered chapters, each with an Arabic recap and a teaser; the hero is in every chapter', () => {
  assert.equal(ADVENTURE.titleEn, 'Omar and the Golden Key'); assert.ok(/[\u0600-\u06FF]/.test(ADVENTURE.titleAr));
  assert.deepEqual(ADVENTURE.cast.map(c => c.name), ['Omar', 'Mariam', 'Fahad', 'Dad', 'Mom', 'Grandma', 'Grandpa', 'Mishmish']);
  assert.deepEqual(READING_STORIES.map(s => chapterNumber(s.id)), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); assert.equal(chapterNumber('nope'), 0);
  assert.equal(new Set(READING_STORIES.map(s => s.titleEn)).size, 10);
  const castNames: string[] = ADVENTURE.cast.map(c => c.name);
  for (const s of READING_STORIES) {
    assert.ok(/[\u0600-\u06FF]/.test(s.recapAr) && /[\u0600-\u06FF]/.test(s.teaserAr), s.id); assert.ok(s.text.includes('Omar') || s.text.includes('Mishmish'), s.id);
    const ns = splitSentences(s.text).length; assert.ok(ns >= 5 && ns <= 7, s.id + ' ' + ns);
    for (const c of s.text.match(/\b[A-Z][a-z]+\b/g) || []) if (!['On', 'It', 'Oh', 'After', 'At', 'Inside', 'Then', 'That', 'The', 'Back', 'Everyone', 'Suddenly', 'One', 'In', 'Her', 'She', 'He', 'We', 'They', 'This', 'I', 'Let', 'Friday', 'Saturday', 'Dad', 'Mom'].includes(c) && !castNames.includes(c) && c !== 'Dad') assert.fail(s.id + ' unknown name ' + c);
  }
  assert.ok(/Friday/.test(READING_STORIES[0].text) && /Friday/.test(READING_STORIES[1].text), 'chapter 1 ends with a hook that chapter 2 picks up');
  assert.ok(/Saturday/.test(READING_STORIES[4].text) && /rain/.test(READING_STORIES[5].text), 'the Saturday plan is interrupted by rain');
  assert.ok(/tall rock/.test(READING_STORIES[6].text) && /tall rock/.test(READING_STORIES[7].text) && /tall rock/.test(READING_STORIES[8].text));
});
test('adventure unlock: chapter n+1 opens after ≥ 1 star on chapter n; the marker is additive and never locks again', () => {
  const ids = READING_STORIES.map(s => s.id); const st = memStore();
  st.setItem('sara_interactive_videos_v1_u1', 'x'); st.setItem(readingExpressionKey('u1'), '{"v":1,"read":{"old-story":{"best":3}},"describe":{}}');
  assert.equal(adventureKey('u1'), 'sara_reading_adventure_v1_u1'); assert.equal(adventureKey(null), 'sara_reading_adventure_v1_guest');
  let prog = readReadingExpression('u1', st);
  assert.equal(chaptersOpen(ids, prog, readAdventureMarker('u1', 10, st)), 1, 'old story ids do not open chapters');
  assert.equal(chapterDone(ids[0], prog), false);
  prog = saveReadResult('u1', ids[0], 0, 1, st); assert.equal(chaptersOpen(ids, prog, readAdventureMarker('u1', 10, st)), 1, '0 stars does not unlock');
  prog = saveReadResult('u1', ids[0], 1, 2, st); assert.equal(syncAdventureMarker('u1', ids, prog, st).opened, 2);
  prog = saveReadResult('u1', ids[2], 3, 3, st); assert.equal(chaptersOpen(ids, prog, readAdventureMarker('u1', 10, st)), 2, 'a gap keeps later chapters locked');
  prog = saveReadResult('u1', ids[1], 2, 4, st); assert.equal(syncAdventureMarker('u1', ids, prog, st).opened, 4);
  assert.equal(chaptersOpen(ids, { v: 1, read: {}, describe: {} }, readAdventureMarker('u1', 10, st)), 4, 'the marker remembers the furthest chapter');
  for (const id of ids) prog = saveReadResult('u1', id, 1, 5, st);
  const m = syncAdventureMarker('u1', ids, prog, st); assert.deepEqual(m, { v: 1, opened: 10, finished: true }); assert.ok(adventureFinished(ids, prog, m));
  assert.equal(readAdventureMarker('u1', 10, memStore()).opened, 1);
  assert.equal(st.m.get('sara_interactive_videos_v1_u1'), 'x');
  assert.deepEqual([...st.m.keys()].sort(), ['sara_interactive_videos_v1_u1', 'sara_reading_adventure_v1_u1', 'sara_reading_expression_v1_u1']);
  assert.equal(JSON.parse(st.m.get(readingExpressionKey('u1'))!).read['old-story'].best, 3, 'old progress is kept, only ignored');
});
