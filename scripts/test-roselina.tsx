import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { ROSELINA_TRACK, NOURA_TRACK, TUTOR_TRACKS } from '../src/data/tutorTracks';
import { ROSELINA_LESSONS, ROSELINA_LEVELS, ROSELINA_UNITS, ROSELINA_ENGLISH, ROSELINA_TEST_SIZE, roselinaPassMark } from '../src/data/tutorTracks/roselina';
import { BOARD_PERSONAS, personaById } from '../src/data/saraBoardPersonas';
import { tutorProgressKey } from '../src/lib/tutorProgress';
import { lessonTextsForEnglish, lessonSig } from '../src/lib/lessonEnglishKeys';

const dom = new JSDOM('<html><body><div id="root"></div></body></html>', { url: 'http://localhost' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, localStorage: dom.window.localStorage, Audio: dom.window.Audio, IS_REACT_ACT_ENVIRONMENT: true });
Object.assign(globalThis, { requestAnimationFrame: (run: FrameRequestCallback) => setTimeout(() => run(Date.now()), 16), cancelAnimationFrame: (id: ReturnType<typeof setTimeout>) => clearTimeout(id) });
Object.assign(globalThis, { fetch: async () => { throw new Error('offline in tests'); } });
Object.assign(dom.window.HTMLMediaElement.prototype, { play() { return Promise.resolve(); }, pause() {}, load() {} });
Object.assign(dom.window.HTMLElement.prototype, { scrollIntoView() {} });
const { createRoot } = await import('react-dom/client');
const { TutorTrackPlayer } = await import('../src/components/TutorTrackPlayer');

const host = document.getElementById('root')!;
const q = (sel: string) => host.querySelector(sel) as HTMLElement | null;
const qa = (sel: string) => Array.from(host.querySelectorAll(sel)) as HTMLButtonElement[];
const click = async (el: Element | null) => { assert.ok(el, 'element exists'); await act(async () => { (el as HTMLElement).click(); }); };
async function withRoot(el: React.ReactElement, run: () => Promise<void> | void) {
  const root = createRoot(host);
  await act(async () => { root.render(el); });
  await act(async () => { await new Promise(r => setTimeout(r, 0)); });
  try { await run(); } finally { await act(async () => root.unmount()); localStorage.clear(); }
}
const key = tutorProgressKey(ROSELINA_TRACK.id);
const AR = /[\u0600-\u06FF]/;

test('Roselina: female teacher in the main «فصل المعلمين» row, own portrait (small webp), distinct allowed voice', () => {
  const p = personaById('roselina');
  assert.equal(p.id, 'roselina'); assert.equal(p.nameAr, 'روزلينا'); assert.equal(p.gender, 'female'); assert.ok(!p.kids, 'main row, not the kids row');
  assert.equal(p.roleAr, 'على نهج مناهج أكسفورد');
  assert.equal(BOARD_PERSONAS.filter(x => x.voice === p.voice).length, 1, 'no other teacher uses her voice');
  assert.match(fs.readFileSync('src/server/routes.ts', 'utf8'), new RegExp(`ALLOWED_VOICES = new Set\\(\\[[^\\]]*"${p.voice}"`));
  assert.ok(fs.statSync('public/tutors/roselina.webp').size < 80_000);
  assert.ok(TUTOR_TRACKS.includes(ROSELINA_TRACK)); assert.equal(ROSELINA_TRACK.personaId, 'roselina');
});

test('Course: 4 CEFR levels × 3 units × 8 skills + one 12-question test per level = 100 lessons', () => {
  assert.deepEqual(ROSELINA_LEVELS.map(l => l.cefr), ['Pre-A1', 'A1', 'A2', 'B1']);
  assert.equal(ROSELINA_UNITS.length, 12);
  assert.equal(ROSELINA_TRACK.lessons.length, 100);
  assert.deepEqual(ROSELINA_TRACK.lessons.map(l => l.order), Array.from({ length: 100 }, (_, i) => i + 1));
  assert.equal(new Set(ROSELINA_TRACK.lessons.map(l => l.id)).size, 100);
  const skills = ['Vocabulary', 'Grammar', 'Pronunciation|Phonics', 'Reading', 'Listening', 'Speaking', 'Writing', 'Review'];
  for (const lv of ROSELINA_LEVELS) {
    const ls = ROSELINA_LESSONS.filter(l => l.levelId === lv.id);
    assert.equal(ls.length, 25, lv.id);
    const exam = ls.filter(l => l.exam); assert.equal(exam.length, 1, `${lv.id} has one test`); assert.equal(ls[24], exam[0], 'test is the last lesson');
    assert.equal(1 + exam[0].content!.exercises.length, ROSELINA_TEST_SIZE);
    for (let u = 0; u < 3; u++) skills.forEach((s, i) => assert.match(ls[u * 8 + i].titleEn, new RegExp(s), `${lv.id} unit ${u + 1} skill ${s}`));
  }
  for (const l of ROSELINA_TRACK.lessons) for (const e of [l.content!.check, ...l.content!.exercises]) {
    assert.equal(e.options.length, 3, l.id); assert.ok(e.correctIndex >= 0 && e.correctIndex < 3, l.id);
  }
  assert.equal(roselinaPassMark(12), 9);
});

test('Originality: labelled «على نهج مناهج أكسفورد», never claims official affiliation', () => {
  const all = JSON.stringify(ROSELINA_TRACK);
  assert.doesNotMatch(all, /Oxford Discover|Oxford Phonics World|Let's Go|English Plus|Everybody Up|Project Explore|Biff|Chip|Kipper/i, 'no OUP series titles or characters');
  assert.doesNotMatch(all, /official(ly)? Oxford|معتمد من أكسفورد|رسمي من أكسفورد/i);
  assert.match(ROSELINA_TRACK.titleAr, /على نهج مناهج أكسفورد/);
  assert.match(fs.readFileSync('src/server/routes.ts', 'utf8'), /roselina[\s\S]{0,600}never (claim|say)[^"]*official/i, 'AI roles told not to claim affiliation');
});

test('English-only: every lesson has hand-written English with the matching signature in lesson-en/all.json, no Arabic left', () => {
  const store = JSON.parse(fs.readFileSync('public/lesson-en/all.json', 'utf8')) as Record<string, { sig: string; texts: string[] }>;
  for (const l of ROSELINA_TRACK.lessons) {
    const e = store[l.id]; assert.ok(e, l.id);
    assert.equal(e.sig, lessonSig(lessonTextsForEnglish(l)), `${l.id} sig`);
    assert.deepEqual(e.texts, ROSELINA_ENGLISH[l.id]);
    assert.ok(e.texts.every(t => t && !AR.test(t)), `${l.id} English only`);
  }
});

test('Map: Roselina level banner (CEFR + units + note) and only lesson 1 open on a fresh start', async () => {
  await withRoot(<TutorTrackPlayer track={ROSELINA_TRACK} onBack={() => {}} />, async () => {
    for (const lv of ROSELINA_LEVELS) {
      await click(q(`[data-testid="sara-map-tab-${lv.id}"]`));
      const b = q(`[data-testid="roselina-level-${lv.id}"]`)!; assert.ok(b, lv.id);
      assert.match(b.textContent!, new RegExp(lv.cefr)); for (const u of ROSELINA_UNITS.filter(x => x.level === lv.id)) assert.ok(b.textContent!.includes(u.themeAr), u.themeAr);
    }
    await click(q('[data-testid="sara-map-tab-pre"]'));
    assert.match(q('[data-testid="roselina-note"]')!.textContent!, /غير تابع لأكسفورد/);
    assert.equal(q('[data-testid="sara-map-node-roselina-001"]')!.getAttribute('data-state'), 'current');
    assert.equal(q('[data-testid="sara-map-node-roselina-002"]')!.getAttribute('data-state'), 'locked');
  });
});

async function runExam(right: number) {
  const l = ROSELINA_TRACK.lessons[24];
  await click(q(`[data-testid="sara-map-node-${l.id}"]`));
  await click(q('[data-testid="tutor-next"]')); // board → questions
  const qs = [l.content!.check, ...l.content!.exercises];
  for (let i = 0; i < qs.length; i++) {
    const opts = qa('[data-testid="tutor-option"]'); assert.equal(opts.length, 3);
    await click(opts[i < right ? qs[i].correctIndex : (qs[i].correctIndex + 1) % 3]);
    await click(q('[data-testid="tutor-next"]'));
  }
  assert.match(q('[data-testid="tutor-result"]')!.textContent!, new RegExp(`${right} من 12`));
  return q('[data-testid="tutor-exam-result"]')!;
}

test('End-of-level test: 8/12 does not open the next level; 9/12 (70%) does; other teachers untouched', async () => {
  const nouraKey = tutorProgressKey(NOURA_TRACK.id);
  localStorage.setItem(key, '25'); localStorage.setItem(nouraKey, '7');
  await withRoot(<TutorTrackPlayer track={ROSELINA_TRACK} onBack={() => {}} />, async () => {
    localStorage.setItem(nouraKey, '7');
    const r = await runExam(8);
    assert.equal(r.getAttribute('data-passed'), '0');
    assert.equal(localStorage.getItem(key), '25', 'counter unchanged after a failed test');
    assert.equal(localStorage.getItem(nouraKey), '7');
  });
  localStorage.setItem(key, '25'); localStorage.setItem(nouraKey, '7');
  await withRoot(<TutorTrackPlayer track={ROSELINA_TRACK} onBack={() => {}} />, async () => {
    localStorage.setItem(nouraKey, '7');
    const r = await runExam(9);
    assert.equal(r.getAttribute('data-passed'), '1');
    assert.equal(localStorage.getItem(key), '26', 'A1 opens after passing');
    assert.equal(localStorage.getItem(nouraKey), '7', "another teacher's progress is not touched");
  });
});

test('Normal unit lesson still unlocks the next lesson whatever the score (unchanged behaviour)', async () => {
  localStorage.setItem(key, '1');
  await withRoot(<TutorTrackPlayer track={ROSELINA_TRACK} onBack={() => {}} />, async () => {
    localStorage.setItem(key, '1');
    const l = ROSELINA_TRACK.lessons[0];
    await click(q('[data-testid="sara-map-node-roselina-001"]'));
    await click(q('[data-testid="tutor-next"]'));
    for (const e of [l.content!.check, ...l.content!.exercises]) { await click(qa('[data-testid="tutor-option"]')[(e.correctIndex + 1) % 3]); await click(q('[data-testid="tutor-next"]')); }
    while (!q('[data-testid="tutor-result"]')) {
      // spelling items: fill the blanks with the first tile, check, then «كمّل» / «التالي»
      const btn = (re: RegExp) => qa('button').find(x => re.test(x.textContent || '') && !x.disabled);
      const done = btn(/^كمّل$|التالي ←/); if (done) { await click(done); continue; }
      const chk = btn(/^تحقّق$/); if (chk) { await click(chk); continue; }
      const tile = qa('button').find(x => /^[a-z]{1,3}$/i.test(x.textContent || '') && x.className.includes('rounded-xl bg-[#002147]')); if (!tile) break; await click(tile);
    }
    assert.ok(q('[data-testid="tutor-result"]'));
    assert.equal(q('[data-testid="tutor-exam-result"]'), null);
    assert.equal(localStorage.getItem(key), '2');
  });
});
