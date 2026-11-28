import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';

const dom = new JSDOM('<html><body><div id="root"></div></body></html>', { url: 'http://localhost' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, localStorage: dom.window.localStorage, Audio: dom.window.Audio, IS_REACT_ACT_ENVIRONMENT: true });
Object.assign(dom.window.HTMLMediaElement.prototype, { play() { return Promise.resolve(); }, pause() {}, load() {} });
(dom.window.HTMLElement.prototype as any).scrollIntoView = () => {};

// fetch stub: grammar check + streamed role-play reply; everything else (TTS) is "unavailable"
const calls: { url: string; body: any }[] = [];
const enc = new TextEncoder();
Object.assign(globalThis, {
  fetch: async (u: string, init?: any) => {
    const body = init?.body ? JSON.parse(init.body) : null; calls.push({ url: u, body });
    if (u === '/api/sara/grammar-check') {
      const wrong = /\bI goed\b/.test(body.sentence);
      return { ok: true, json: async () => wrong ? { isCorrect: false, corrected: body.sentence.replace('I goed', 'I went'), mistakes: [{ wrong: 'I goed', right: 'I went', reasonAr: 'الماضي من go هو went' }], practice: [] } : { isCorrect: true, corrected: body.sentence, mistakes: [], practice: [] } };
    }
    if (u === '/api/sara/call-turn') {
      const lines = [JSON.stringify({ t: 's', i: 0, text: 'Great choice!' }), JSON.stringify({ t: 'a', i: 0, audio: null }), JSON.stringify({ t: 's', i: 1, text: 'Anything to drink?' }), JSON.stringify({ t: 'a', i: 1, audio: null }), JSON.stringify({ t: 'done' })].join('\n') + '\n';
      return { ok: true, body: new ReadableStream({ start(c) { c.enqueue(enc.encode(lines)); c.close(); } }) };
    }
    return { ok: false, status: 503, headers: new Headers(), json: async () => ({}) };
  },
});

const { createRoot } = await import('react-dom/client');
const M = await import('../src/lib/majlis');
const { ROLEPLAYS, MAJLIS_LEVELS, rolePlayScenario } = await import('../src/data/majlis/roleplays');
const { STORIES } = await import('../src/data/majlis/stories');
const { PRON_ITEMS, SOUND_TIPS } = await import('../src/data/majlis/pronunciation');
const { MISSIONS, coveredPoints, wordCount, missionForDate, weekKey } = await import('../src/data/majlis/missions');
const { SaraMajlis, MAJLIS_NAME } = await import('../src/components/SaraMajlis');

const tick = (ms = 0) => new Promise(r => setTimeout(r, ms));
async function mount(el: React.ReactElement) {
  const host = document.createElement('div'); document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => { root.render(el); });
  return { host, root, q: (s: string) => host.querySelector(s) as HTMLElement | null, qa: (s: string) => Array.from(host.querySelectorAll(s)) as HTMLElement[] };
}
const click = async (el: Element | null) => { assert.ok(el, 'element exists'); await act(async () => { (el as HTMLElement).click(); await tick(); }); };
const type = async (el: Element | null, v: string) => {
  assert.ok(el); const proto = el instanceof dom.window.HTMLTextAreaElement ? dom.window.HTMLTextAreaElement.prototype : dom.window.HTMLInputElement.prototype;
  await act(async () => { Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, v); el.dispatchEvent(new dom.window.Event('input', { bubbles: true })); });
};

// ───────── content ─────────
test('school name and content counts are real and multi-level', () => {
  assert.equal(MAJLIS_NAME.ar, 'مجلس سارة');
  assert.ok(ROLEPLAYS.length >= 12); assert.ok(STORIES.length >= 12); assert.ok(PRON_ITEMS.length >= 45); assert.ok(MISSIONS.length >= 12);
  for (const l of MAJLIS_LEVELS) {
    assert.ok(STORIES.filter(s => s.level === l).length >= 4, `stories ${l}`);
    assert.ok(PRON_ITEMS.filter(p => p.level === l).length >= 15, `pron ${l}`);
  }
});

test('role-plays: every place has all three levels with an opening, a goal and helpful phrases', () => {
  const ids = new Set<string>();
  for (const rp of ROLEPLAYS) {
    assert.ok(!ids.has(rp.id)); ids.add(rp.id);
    for (const l of MAJLIS_LEVELS) {
      const lv = rp.levels[l];
      assert.ok(/[?.!]$/.test(lv.opening) && lv.opening.length > 10, `${rp.id} ${l} opening`);
      assert.ok(lv.goalAr && lv.goalEn, rp.id);
      assert.ok(lv.phrases.length >= 3 && lv.phrases.every(p => p.en && /[\u0600-\u06FF]/.test(p.ar)), `${rp.id} ${l} phrases`);
      const sc = rolePlayScenario(rp, l);
      assert.ok(sc.includes(rp.saraRole) && sc.includes(`CEFR ${l}`) && sc.length < 600, 'scenario fits the route');
    }
  }
});

test('stories: leveled, translated line by line, words + questions well-formed', () => {
  const ids = new Set<string>();
  for (const s of STORIES) {
    assert.ok(!ids.has(s.id)); ids.add(s.id);
    assert.ok(s.lines.length >= 7, `${s.id} length`);
    for (const l of s.lines) { assert.ok(/[A-Za-z]/.test(l.en)); assert.ok(/[\u0600-\u06FF]/.test(l.ar), `${s.id} Arabic line`); }
    assert.equal(s.words.length, 5);
    const text = s.lines.map(l => l.en.toLowerCase()).join(' ');
    for (const w of s.words) { assert.ok(w.emoji && w.ar && w.example); assert.ok(text.includes(w.en.split(' ')[0].slice(0, 4).toLowerCase()), `${s.id}: word ${w.en} appears in the story`); }
    assert.equal(s.questions.length, 4);
    for (const q of s.questions) {
      assert.ok(q.correct >= 0 && q.correct < q.options.length); assert.equal(new Set(q.options).size, q.options.length);
      if (q.w !== undefined) assert.ok(q.w >= 0 && q.w < s.words.length);
      assert.ok(q.whyAr && q.whyEn && q.qAr);
    }
  }
});

test('pronunciation: every sentence has a sound focus with a tip and an Arabic meaning', () => {
  const ids = new Set(PRON_ITEMS.map(p => p.id)); assert.equal(ids.size, PRON_ITEMS.length);
  for (const p of PRON_ITEMS) { assert.ok(SOUND_TIPS[p.focus]); assert.ok(/[\u0600-\u06FF]/.test(p.ar)); assert.ok(p.en.split(' ').length >= 3, p.id); }
  for (const f of Object.keys(SOUND_TIPS)) assert.ok(PRON_ITEMS.some(p => p.focus === f), `focus ${f} used`);
});

test('missions: each level\'s model answer meets its own checklist and length goal', () => {
  for (const m of MISSIONS) for (const l of MAJLIS_LEVELS) {
    const lv = m.levels[l];
    const cov = coveredPoints(lv.model, lv.points);
    assert.ok(cov.every(Boolean), `${m.id} ${l}: model covers ${lv.points.filter((_, i) => !cov[i]).map(p => p.en).join(', ')}`);
    assert.ok(wordCount(lv.model) >= lv.minWords, `${m.id} ${l}: model ${wordCount(lv.model)} >= ${lv.minWords}`);
    assert.equal(coveredPoints('hello', lv.points).filter(Boolean).length < lv.points.length, true, `${m.id} ${l}: an empty answer does not pass`);
  }
});

test('weekly mission rotates by ISO week and stays fixed inside a week', () => {
  const mon = new Date(2026, 10, 23), sun = new Date(2026, 10, 29), next = new Date(2026, 10, 30);
  assert.equal(weekKey(mon), weekKey(sun)); assert.notEqual(weekKey(sun), weekKey(next));
  assert.equal(missionForDate(mon).id, missionForDate(sun).id); assert.notEqual(missionForDate(sun).id, missionForDate(next).id);
  const seen = new Set<string>(); for (let w = 0; w < MISSIONS.length; w++) seen.add(missionForDate(new Date(2026, 0, 5 + w * 7)).id);
  assert.equal(seen.size, MISSIONS.length, 'all missions come round');
});

// ───────── logic ─────────
test('Leitner deck: mistakes start in box 1, right answers wait 2, 4, 7, 15 days, a miss drops back', () => {
  const d0 = 1000;
  let deck = M.addMistake([], { kind: 'word', front: 'window', back: 'شباك', source: 'story' }, d0);
  assert.equal(deck.length, 1); assert.equal(deck[0].box, 1); assert.equal(deck[0].due, d0);
  deck = M.addMistake(deck, { kind: 'word', front: 'Window ', back: 'شباك', source: 'pron' }, d0);
  assert.equal(deck.length, 1, 'same word is not duplicated'); assert.equal(deck[0].lapses, 2);
  const id = deck[0].id; const dues: number[] = [];
  for (let i = 0; i < 4; i++) { deck = M.gradeCard(deck, id, true, d0); dues.push(deck[0].due - d0); }
  assert.deepEqual(dues, [2, 4, 7, 15]);
  deck = M.gradeCard(deck, id, false, d0); assert.equal(deck[0].box, 1); assert.equal(deck[0].due, d0 + 1);
  assert.equal(M.dueCards(deck, d0).length, 0); assert.equal(M.dueCards(deck, d0 + 1).length, 1);
});

test('review questions: one right answer, real distractors, fix cards compare right vs wrong', () => {
  const pool = M.vocabFor('A1'); assert.ok(pool.length > 100);
  const w = { id: 'word:apple', kind: 'word' as const, front: 'apple', back: 'تفاحة', box: 1, due: 0, lapses: 1, added: 0, source: 'story' as const };
  for (let i = 0; i < 30; i++) {
    const q = M.buildReviewQ({ ...w, box: i % 5 + 1 }, pool);
    assert.equal(new Set(q.options).size, q.options.length);
    assert.equal(q.options[q.correct], q.type === 'meaning' ? 'تفاحة' : 'apple');
  }
  const f = M.buildReviewQ({ ...w, id: 'fix:x', kind: 'fix', front: 'I went home.', back: 'I goed home.' }, pool);
  assert.equal(f.type, 'fix'); assert.equal(f.options.length, 2); assert.equal(f.options[f.correct], 'I went home.');
  const l = M.buildReviewQ({ ...w, back: '' }, pool); assert.equal(l.type, 'listen'); assert.equal(l.options[l.correct], 'apple');
  for (let i = 0; i < 20; i++) {
    const q = M.buildReviewQ({ ...w, box: i % 5 + 1 }, pool, Math.random, 'en');
    assert.equal(q.type, 'listen', 'English-only review never asks for an Arabic meaning');
    assert.ok(q.options.every((o: string) => !/[\u0600-\u06FF]/.test(o)), q.options.join('|'));
    assert.equal(q.options[q.correct], 'apple');
  }
  const st = M.starterCards('A2', 5, [], 77); assert.equal(st.length, 5); assert.ok(st.every(c => c.source === 'starter' && c.back));
});

test('pronunciation marking: right words green, near sounds orange, missed words red; stars follow accuracy', () => {
  const ok = M.markWords('I think there are three birds.', 'i think there are three birds');
  assert.equal(ok.accuracy, 1); assert.ok(ok.marks.every(m => m.status === 'ok')); assert.equal(M.starsFor(ok.accuracy), 3);
  const miss = M.markWords('I think there are three birds.', 'i sink there are birds');
  const by = Object.fromEntries(miss.marks.map(m => [m.text, m.status]));
  assert.equal(by['three'], 'miss'); assert.equal(by['birds.'], 'ok'); assert.notEqual(by['think'], 'ok');
  assert.ok(miss.accuracy < 0.9 && miss.accuracy > 0.4);
  assert.equal(M.markWords('It isn’t healthy.', 'it is not healthy').accuracy, 1, 'contractions count');
  assert.equal(M.markWords('Hello there.', '').accuracy, 0);
  assert.deepEqual([0.95, 0.75, 0.5, 0.1].map(M.starsFor), [3, 2, 1, 0]);
});

test('helpers: daily story rotates within the level, long text is split for the grammar route, Arabic lookup works', () => {
  const a = M.storyOfDay(STORIES, 'A2', 10), b = M.storyOfDay(STORIES, 'A2', 11);
  assert.equal(a.level, 'A2'); assert.notEqual(a.id, b.id);
  const long = Array.from({ length: 30 }, (_, i) => `This is sentence number ${i + 1}.`).join(' ');
  const parts = M.chunkText(long); assert.ok(parts.length >= 2 && parts.length <= 3 && parts.every(p => p.length <= 400));
  assert.equal(M.lookupWord('window')?.ar, 'شباك'); assert.ok(M.lookupWord('apples'));
});

test('storage: everything is under the saraMajlis_v1: prefix', () => {
  localStorage.clear();
  M.saveLevel('B1'); M.saveLang('en'); M.saveDeck([]); M.saveNotebook([]); M.saveStoryResult('a1-cat', 3, 4); M.savePronStars('a1-1', 2); M.saveMission('2026-W48', { missionId: 'home', level: 'A1', text: 'x', day: 1, words: 1, covered: [] }); M.saveMicConsent(true);
  const keys = Object.keys(localStorage); assert.ok(keys.length >= 6);
  for (const k of keys) assert.ok(k.startsWith('saraMajlis_v1:'), k);
  assert.equal(M.readLevel(), 'B1'); assert.equal(M.readLang(), 'en'); M.saveMicConsent(false); assert.equal(M.micConsented(), false);
  localStorage.clear();
});

test('code guard: no Firestore, XP, progress, certificates, Sara-call or auth imports in the school', () => {
  const files = ['src/components/SaraMajlis.tsx', 'src/lib/majlis.ts', ...fs.readdirSync('src/components/majlis').map(f => `src/components/majlis/${f}`), ...fs.readdirSync('src/data/majlis').map(f => `src/data/majlis/${f}`)];
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    const imports = [...src.matchAll(/from\s+['"]([^'"]+)['"]/g)].map(m => m[1]);
    for (const i of imports) assert.ok(!/firebase|firestore|gamify|tutorProgress|saraProgressSync|certificate|SaraPhoneCall|SaraCall|apiAuth|payment/i.test(i), `${f} imports ${i}`);
    assert.ok(!/addXP|awardXp|setDoc|updateDoc|localStorage\.setItem\(\s*['"`](?!saraMajlis)/.test(src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')), `${f} writes only its own keys`);
  }
  assert.ok(fs.existsSync('public/majlis/banner.webp') && fs.statSync('public/majlis/banner.webp').size < 60000, 'banner is a small webp');
});

// ───────── UI ─────────
test('home shows the six features and «الجميع» in the level picker; each section opens and comes back', async () => {
  localStorage.clear();
  const { q, qa, root } = await mount(<SaraMajlis />);
  assert.ok(q('[data-testid="majlis-title"]')?.textContent?.includes('مجلس سارة'));
  for (const id of ['roleplay', 'story', 'review', 'pron', 'notebook', 'mission']) assert.ok(q(`[data-testid="majlis-open-${id}"]`), id);
  assert.ok(q('[data-testid="majlis-level-all"]')?.textContent?.includes('الجميع'));
  for (const id of ['roleplay', 'story', 'review', 'pron', 'notebook', 'mission']) {
    await click(q(`[data-testid="majlis-open-${id}"]`));
    assert.ok(!q('[data-testid="majlis-home"]'), `${id} opened`);
    await click(q('[data-testid="majlis-back"]'));
    assert.ok(q('[data-testid="majlis-home"]'), `${id} back home`);
  }
  await click(q('[data-testid="majlis-level-A2"]'));
  assert.equal(M.readLevel(), 'A2'); assert.equal(qa('[data-testid="majlis-levels"] [aria-checked="true"]').length, 1);
  await act(async () => root.unmount());
});

test('story: wrong answer sends the story word to Smart review, saving a word fills the notebook, result is stored', async () => {
  localStorage.clear(); M.saveLevel('A1');
  const { q, root } = await mount(<SaraMajlis initial="story" />);
  await click(q('[data-testid="majlis-story-open-a1-cat"]'));
  assert.ok(q('[data-testid="majlis-story-text"]')?.textContent?.includes('Lulu is a little cat.'));
  await click(q('[data-testid="majlis-save-word"]'));
  assert.equal(M.readNotebook()[0].en, 'window');
  await click(q('[data-testid="majlis-story-tab-quiz"]'));
  await click(q('[data-testid="majlis-q0-o0"]')); // right
  await click(q('[data-testid="majlis-q1-o0"]')); // wrong → "window"
  await click(q('[data-testid="majlis-q2-o1"]')); // right
  await click(q('[data-testid="majlis-q3-o1"]')); // right
  assert.ok(q('[data-testid="majlis-story-result"]')?.textContent?.includes('3/4'));
  assert.deepEqual(M.readDeck().map(c => c.front), ['window']);
  assert.equal(M.readStories()['a1-cat'].score, 3);
  await act(async () => root.unmount());
});

test('smart review: a session mixes due mistakes with new words, grades cards and records the streak', async () => {
  localStorage.clear(); M.saveLevel('A1');
  M.saveDeck(M.addMistake([], { kind: 'word', front: 'window', back: 'شباك', source: 'story' }));
  const { q, qa, root } = await mount(<SaraMajlis initial="review" />);
  assert.equal(q('[data-testid="majlis-due"]')?.textContent, '1');
  await click(q('[data-testid="majlis-review-start"]'));
  assert.ok(q('[data-testid="majlis-timer"]')?.textContent?.includes('5:00'));
  assert.equal(M.readDeck().length, 8, '1 mistake + 7 new words');
  // answer the first card correctly by finding the option that grades it right
  const first = M.readDeck().find(c => c.front === 'window')!;
  const opts = qa('[data-testid^="majlis-ro-"]'); assert.ok(opts.length >= 2);
  const right = opts.find(o => o.textContent === first.back || o.textContent === first.front)!;
  await click(right);
  assert.equal(M.readDeck().find(c => c.front === 'window')!.box, 2);
  await click(q('[data-testid="majlis-back"]')); // end early
  assert.ok(q('[data-testid="majlis-review-end"]'));
  assert.equal(M.readReviewStats().streak, 1);
  await act(async () => root.unmount());
});

test('notebook: add a typed word (Arabic filled from Sara\'s list), flashcard «ما عرفتها» sends it to review', async () => {
  localStorage.clear();
  const { q, root } = await mount(<SaraMajlis initial="notebook" />);
  await click(q('[data-testid="majlis-nb-tab-add"]'));
  await type(q('[data-testid="majlis-nb-en"]'), 'apple');
  assert.ok((q('[data-testid="majlis-nb-ar"]') as HTMLInputElement).value.length > 0, 'Arabic meaning suggested');
  await click(q('[data-testid="majlis-nb-add"]'));
  assert.equal(M.readNotebook()[0].en, 'apple');
  await click(q('[data-testid="majlis-nb-tab-cards"]'));
  await click(q('[data-testid="majlis-fc-card"]'));
  assert.equal(q('[data-testid="majlis-fc-card"]')?.getAttribute('data-flipped'), 'true');
  await click(q('[data-testid="majlis-fc-again"]'));
  assert.ok(q('[data-testid="majlis-fc-end"]'));
  assert.equal(M.readDeck()[0].front, 'apple'); assert.equal(M.readDeck()[0].source, 'notebook');
  await act(async () => root.unmount());
});

test('weekly mission: checklist ticks live, Sara\'s grammar check gives corrections, entry is saved for the week', async () => {
  localStorage.clear(); M.saveLevel('A1'); calls.length = 0;
  const now = new Date(2026, 10, 26);
  const { Mission } = await import('../src/components/majlis/Mission');
  const { MajlisLangProvider } = await import('../src/components/majlis/ui');
  const mission = missionForDate(now);
  const { q, root } = await mount(<MajlisLangProvider><Mission level="A1" setLevel={() => {}} onBack={() => {}} now={now} /></MajlisLangProvider>);
  await type(q('[data-testid="majlis-mission-text"]'), mission.levels.A1.model + ' Yesterday I goed to the park.');
  assert.ok(q('[data-testid="majlis-mission-points"]')?.textContent);
  await click(q('[data-testid="majlis-mission-submit"]'));
  await act(async () => { await tick(10); });
  const fb = q('[data-testid="majlis-mission-feedback"]'); assert.ok(fb, 'feedback shown');
  assert.ok(fb!.textContent!.includes('I went'), 'correction shown');
  assert.ok(calls.some(c => c.url === '/api/sara/grammar-check'));
  const saved = M.readMissions()[weekKey(now)]; assert.equal(saved.missionId, mission.id); assert.ok(saved.covered.every(Boolean));
  assert.ok(M.readDeck().some(c => c.kind === 'fix' && c.front === 'I went'));
  await click(q('[data-testid="majlis-mission-model-btn"]'));
  assert.equal(q('[data-testid="majlis-mission-model"]')?.textContent, mission.levels.A1.model);
  await act(async () => root.unmount());
});

test('role-play: reply streams from the existing conversation route with the scene scenario; mistakes are corrected kindly', async () => {
  localStorage.clear(); calls.length = 0;
  const { q, qa, root } = await mount(<SaraMajlis initial="roleplay" />);
  await click(q('[data-testid="majlis-rp-restaurant-A1"]'));
  assert.ok(q('[data-testid="majlis-rp-lines"]')?.textContent?.includes('What would you like to eat?'));
  await type(q('[data-testid="majlis-rp-input"]'), 'Yesterday I goed here. I want a burger.');
  await click(q('[data-testid="majlis-rp-send"]'));
  await act(async () => { await tick(30); });
  const turn = calls.find(c => c.url === '/api/sara/call-turn'); assert.ok(turn);
  assert.ok(turn!.body.scenario.includes('waiter') && turn!.body.level === 'A1' && !turn!.body.persona, 'Sara (no tutor persona) in the restaurant scene');
  assert.ok(q('[data-testid="majlis-rp-lines"]')?.textContent?.includes('Great choice! Anything to drink?'));
  assert.ok(!q('[data-testid="majlis-rp-lines"]')?.textContent?.includes('burger. Great'), 'Sara\'s reply is its own bubble, not glued to the student\'s line');
  assert.ok(q('[data-testid="majlis-rp-fix"]')?.textContent?.includes('I went'));
  assert.ok(M.readDeck().some(c => c.source === 'roleplay'));
  assert.ok(qa('[data-testid="majlis-phrase"]').length >= 3);
  await act(async () => root.unmount());
});

test('mic never starts before the grown-up OK (consent card first)', async () => {
  localStorage.clear();
  let started = 0;
  (dom.window as any).webkitSpeechRecognition = class { lang = ''; start() { started++; } stop() {} abort() {} };
  const { q, root } = await mount(<SaraMajlis initial="pron" />);
  await click(q('[data-testid="majlis-pron-mic"]'));
  assert.ok(document.querySelector('[data-testid="majlis-mic-consent"]'), 'consent card shown');
  assert.equal(started, 0);
  await act(async () => root.unmount());
  delete (dom.window as any).webkitSpeechRecognition;
});


test('language choice is saved under saraMajlis_v1:lang and English-only switches the whole school', async () => {
  localStorage.clear();
  const { q, root } = await mount(<SaraMajlis />);
  assert.ok(q('[data-testid="majlis-lang-all"]'), 'bilingual chip');
  assert.ok(q('[data-testid="majlis-lang-en"]'), 'English chip');
  assert.ok(q('[data-testid="majlis-title"]')?.textContent?.includes('مجلس سارة'));
  assert.ok(q('[data-testid="majlis-open-roleplay"]')?.textContent?.includes('مواقف من الحياة'));
  await click(q('[data-testid="majlis-lang-en"]'));
  assert.equal(M.readLang(), 'en');
  const title = q('[data-testid="majlis-title"]')!.textContent || '';
  const card = q('[data-testid="majlis-open-roleplay"]')!.textContent || '';
  const hasAr = (t: string) => /[\u0600-\u06FF]/.test(t);
  assert.ok(title.includes('Sara') && title.includes('Majlis'), 'title: ' + title);
  assert.ok(!hasAr(title), 'title still has Arabic: ' + title);
  assert.ok(card.includes('Real-life role-plays'), 'card: ' + card);
  assert.ok(!hasAr(card), 'feature card still has Arabic: ' + card);
  assert.ok(q('[data-testid="majlis-level-all"]')?.textContent?.includes('All'));
  assert.equal(q('[data-testid="majlis-home"]')?.closest('[data-majlis-lang]')?.getAttribute('data-majlis-lang'), 'en');
  await act(async () => root.unmount());
});

test('English-only hides story translations and uses the English explanation', async () => {
  localStorage.clear(); M.saveLang('en'); M.saveLevel('A1');
  const { q, root } = await mount(<SaraMajlis initial="story" />);
  await click(q('[data-testid="majlis-story-open-a1-cat"]'));
  const text = q('[data-testid="majlis-story-text"]')!.textContent || '';
  assert.ok(text.includes('Lulu is a little cat.'));
  assert.ok(!text.includes('لولو'), 'Arabic lines hidden');
  await click(q('[data-testid="majlis-story-tab-quiz"]') || q('[data-testid="majlis-story-to-quiz"]'));
  const quiz = q('[data-testid="majlis-story-quiz"]')!.textContent || '';
  assert.ok(quiz.includes('What colour is Lulu?'));
  assert.ok(!quiz.includes('وش لون'), 'Arabic question hidden');
  await click(q('[data-testid="majlis-q0-o0"]'));
  const why = q('[data-testid="majlis-story-quiz"]')!.textContent || '';
  assert.ok(why.includes('The story says: She is white and grey.') || why.includes('She is white and grey'));
  assert.ok(!why.includes('القصة تقول'), 'Arabic explanation hidden');
  await act(async () => root.unmount());
});

test('English-only asks the grammar route for English reasons, and the role-play scene stays in English', async () => {
  localStorage.clear(); M.saveLang('en'); calls.length = 0;
  const { q, root } = await mount(<SaraMajlis initial="roleplay" />);
  assert.ok(q('[data-testid="majlis-rp-restaurant-A1"]')?.textContent?.includes('At a restaurant'));
  await click(q('[data-testid="majlis-rp-restaurant-A1"]'));
  await type(q('[data-testid="majlis-rp-input"]'), 'Yesterday I goed here. I want a burger.');
  await click(q('[data-testid="majlis-rp-send"]'));
  await act(async () => { await tick(40); });
  const g = calls.find(c => c.url === '/api/sara/grammar-check');
  assert.ok(g); assert.equal(g!.body.lang, 'en');
  assert.ok(q('[data-testid="majlis-rp-fix"]')?.textContent?.includes('I went'));
  assert.ok((q('[data-testid="majlis-rp-fix"]')?.textContent || '').includes('Sara suggests') || (q('[data-testid="majlis-rp-fix"]')?.textContent || '').includes('Better'));
  await act(async () => root.unmount());
});
