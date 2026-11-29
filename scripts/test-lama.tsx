import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { TUTOR_TRACKS } from '../src/data/tutorTracks';
import { LAMA_LESSONS } from '../src/data/tutorTracks/lama';
import { LAMA_FILL_BLANK_LESSONS } from '../src/data/tutorTracks/fillBlankLama';
import { TUTOR_FILL_BLANK_TRACKS } from '../src/data/fillBlankTracks';
import {
  LAMA_WORDS, LAMA_WORD_EMOJI, LAMA_WORDS_READY, LAMA_PIC_SIZE, LAMA_PIC_MAX_BYTES, LETTER_STROKES, TRACE_DONE_SHARE,
  lamaListenItems, lamaTraceLetters, lamaFirstSound, strokeSamples, coverSamples, lamaBlankPic, lamaCardPic, lamaEmojiPic,
} from '../src/data/tutorTracks/lamaPhase1';
import { tutorProgressKey } from '../src/lib/tutorProgress';

const dom = new JSDOM('<html><body><div id="root"></div></body></html>', { url: 'http://localhost' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, localStorage: dom.window.localStorage, Audio: dom.window.Audio, IS_REACT_ACT_ENVIRONMENT: true });
Object.assign(globalThis, { requestAnimationFrame: (run: FrameRequestCallback) => setTimeout(() => run(Date.now()), 16), cancelAnimationFrame: (id: ReturnType<typeof setTimeout>) => clearTimeout(id) });
Object.assign(dom.window.HTMLMediaElement.prototype, { play() { return Promise.resolve(); }, pause() {}, load() {} });
Object.assign(dom.window.HTMLElement.prototype, { scrollIntoView() {} });
// Every voice request is recorded (and fails fast): the tests check WHAT Lama is asked to say.
const said: string[] = [];
Object.assign(globalThis, { fetch: async (u: string) => { const m = /[?&]t=([^&]+)/.exec(String(u)); if (m) said.push(decodeURIComponent(m[1])); return new Response('{}', { status: 500 }); } });
const { createRoot } = await import('react-dom/client');
const { TutorTrackPlayer } = await import('../src/components/TutorTrackPlayer');
const { FillBlankPlayer } = await import('../src/components/SaraFillBlankPlayer');

const LAMA = TUTOR_TRACKS.find(t => t.id === 'tutor-lama')!;
const LAMA_FB = TUTOR_FILL_BLANK_TRACKS.find(t => t.id === 'fill_blank_lama')!;
const host = document.getElementById('root')!;
const q = (sel: string) => host.querySelector(sel) as HTMLElement | null;
const qa = (sel: string) => Array.from(host.querySelectorAll(sel)) as HTMLButtonElement[];
const click = async (el: Element | null) => { assert.ok(el, 'element exists'); await act(async () => { (el as HTMLElement).click(); }); };
const settle = async (ms = 60) => { await act(async () => { await new Promise(r => setTimeout(r, ms)); }); };
async function withRoot(el: React.ReactElement, run: () => Promise<void> | void) {
  const root = createRoot(host);
  await act(async () => { root.render(el); });
  await act(async () => { await new Promise(r => setTimeout(r, 0)); });
  try { await run(); } finally { await act(async () => root.unmount()); localStorage.clear(); }
}
const waitSaid = async (w: string) => { for (let i = 0; i < 60 && !said.includes(w); i++) await settle(100); return said.includes(w); };
/** Finger path in screen px (jsdom: the pad box is 0×0, so 1 box unit = 1px with the 6-unit margin). */
const pointer = async (el: Element, type: string, x: number, y: number) => {
  await act(async () => { el.dispatchEvent(new dom.window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x + 6, clientY: y + 6 })); });
};
const traceAll = async (pad: Element, letter: string) => {
  for (const s of LETTER_STROKES[letter]) {
    const pts = strokeSamples(s, 2);
    await pointer(pad, 'pointerdown', pts[0][0], pts[0][1]);
    for (const [x, y] of pts.slice(1)) await pointer(pad, 'pointermove', x, y);
    await pointer(pad, 'pointerup', pts[pts.length - 1][0], pts[pts.length - 1][1]);
  }
};

test('ids, orders and the track id are unchanged (progress keeps its meaning)', () => {
  assert.equal(LAMA.lessons.length, 120);
  assert.deepEqual(LAMA.lessons.map(l => l.id), Array.from({ length: 120 }, (_, i) => `lama-${String(i + 1).padStart(2, '0')}`));
  assert.deepEqual(LAMA.lessons.map(l => l.order), Array.from({ length: 120 }, (_, i) => i + 1));
  assert.equal(LAMA_FB.lessons.length, 120);
  assert.equal(tutorProgressKey('tutor-lama', 'u1'), 'tutor_track_tutor-lama_u1');
  assert.equal(tutorProgressKey('fill_blank_lama', 'u1'), 'tutor_track_fill_blank_lama_u1');
});

test('the 50 picture words are exactly the board words of lessons 1–5 (same emoji)', () => {
  const cards = LAMA_LESSONS.slice(0, 5).flatMap(l => l.kids!.cards);
  assert.deepEqual([...LAMA_WORDS], cards.map(c => c.en));
  assert.equal(new Set(LAMA_WORDS).size, 50);
  for (const c of cards) assert.equal(LAMA_WORD_EMOJI[c.en], c.emoji, c.en);
});

test('word pictures: every ready word has a 768×768 webp inside the size budget; the list matches the folder', () => {
  const dir = 'public/lama/words';
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.webp')).map(f => f.slice(0, -5)).sort() : [];
  assert.deepEqual([...LAMA_WORDS_READY].sort(), files, 'lamaWordsReady.ts lists exactly the pictures in the folder');
  for (const w of files) {
    assert.ok(LAMA_WORDS.includes(w), `${w} is one of the 50 words`);
    const b = fs.readFileSync(`${dir}/${w}.webp`);
    assert.equal(b.toString('ascii', 0, 4), 'RIFF'); assert.equal(b.toString('ascii', 8, 12), 'WEBP', `${w} is webp`);
    const kind = b.toString('ascii', 12, 16);
    const [W, H] = kind === 'VP8X' ? [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]
      : kind === 'VP8 ' ? [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
      : [1 + (b.readUInt32LE(21) & 0x3fff), 1 + ((b.readUInt32LE(21) >> 14) & 0x3fff)];
    assert.deepEqual([W, H], [LAMA_PIC_SIZE, LAMA_PIC_SIZE], `${w} is ${W}x${H}`);
    assert.ok(b.length <= LAMA_PIC_MAX_BYTES, `${w}: ${b.length} bytes > budget`);
  }
  // missing pictures keep the emoji
  for (const w of LAMA_WORDS) assert.equal(!!lamaCardPic({ emoji: '', en: w, ar: '' }), LAMA_WORDS_READY.has(w), w);
  assert.equal(lamaCardPic({ emoji: '🐱', en: 'cat and hat', ar: '' }), undefined, 'a rhyme card is not the word «cat»');
});

test('«أكمل الكلمة» picture match: same emoji AND the sentence has the word', () => {
  const fake = { emoji: '🐱', en: 'I see a cat' };
  assert.equal(lamaBlankPic(fake), LAMA_WORDS_READY.has('cat') ? '/lama/words/cat.webp' : undefined);
  assert.equal(lamaBlankPic({ emoji: '🐱', en: 'I have a pet' }), undefined);
  assert.equal(lamaBlankPic({ emoji: '🍕', en: 'I see a cat' }), undefined);
  assert.equal(lamaEmojiPic('🐶'), LAMA_WORDS_READY.has('dog') ? '/lama/words/dog.webp' : undefined);
  const matches = LAMA_FILL_BLANK_LESSONS.flatMap(l => l.cards).filter(c => c.emoji && LAMA_WORDS.some(w => LAMA_WORD_EMOJI[w] === c.emoji && new RegExp(`\\b${w}\\b`, 'i').test(c.en)));
  assert.ok(matches.length >= 80, `${matches.length} «أكمل الكلمة» cards can use a lesson 1–5 picture`);
});

test('«اسمع واختر الحرف»: 3 items in every level-1 lesson, from its own board words, never after level 1', () => {
  for (const l of LAMA_LESSONS) {
    const items = lamaListenItems(l);
    if (l.order > 30) { assert.equal(items.length, 0, l.id); continue; }
    assert.equal(items.length, 3, l.id);
    const words = l.kids!.cards.map(c => c.en.split(' ')[0].toLowerCase());
    for (const it of items) {
      assert.ok(words.includes(it.word.toLowerCase()), `${l.id}: ${it.word} is on the board`);
      assert.equal(it.answer, lamaFirstSound(it.word));
      assert.equal(it.options.length, 3); assert.equal(new Set(it.options).size, 3, `${l.id} ${it.options}`);
      assert.ok(it.options.includes(it.answer));
      assert.ok(it.options.every(o => /^[A-Z]{1,2}$/.test(o)));
      if (it.answer === 'C') assert.ok(!it.options.includes('K') && !it.options.includes('S'), 'C never sits with a letter that has its sound');
      if (it.answer === 'K') assert.ok(!it.options.includes('C'));
    }
    assert.equal(new Set(items.map(i => i.word)).size, 3, l.id);
  }
  assert.equal(lamaFirstSound('ship'), 'SH'); assert.equal(lamaFirstSound('chair'), 'CH'); assert.equal(lamaFirstSound('three'), 'TH');
  assert.ok(!lamaListenItems(LAMA_LESSONS[17]).some(i => i.word === 'phone'), 'phone (ph = «ف») is never asked');
});

test('«تتبّع الحرف»: lessons 1–5 cover A–Z once, review 30 has its review letters, every letter can be finished by following it', () => {
  const all = [1, 2, 3, 4, 5].flatMap(n => lamaTraceLetters(LAMA_LESSONS[n - 1]));
  assert.deepEqual(all, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''));
  assert.deepEqual(lamaTraceLetters(LAMA_LESSONS[29]), ['A', 'S', 'C', 'T', 'D', 'B', 'M']);
  for (const n of [6, 15, 29, 31, 90]) assert.deepEqual(lamaTraceLetters(LAMA_LESSONS[n - 1]), [], `lesson ${n}`);
  for (const L of Object.keys(LETTER_STROKES)) {
    for (const s of LETTER_STROKES[L]) {
      const smp = strokeSamples(s); const hit = smp.map(() => false);
      for (let i = 1; i < smp.length; i++) coverSamples(smp, hit, smp[i - 1], smp[i]);
      assert.ok(hit.filter(Boolean).length / smp.length >= TRACE_DONE_SHARE, `${L} stroke can be finished`);
      for (const [x, y] of s) assert.ok(x >= 0 && x <= 100 && y >= 0 && y <= 100, `${L} inside the box`);
    }
  }
  // a scribble somewhere else does not finish a stroke
  const smp = strokeSamples(LETTER_STROKES.O[0]); const hit = smp.map(() => false);
  coverSamples(smp, hit, [50, 20], [50, 80]);
  assert.ok(hit.filter(Boolean).length / smp.length < TRACE_DONE_SHARE);
});

test('lesson 1 walk: board (tap a card = that word only) → listen ×3 (word hidden) → trace A–E by pointer → old questions → spelling → result saves the same counter', async () => {
  localStorage.setItem(tutorProgressKey('tutor-lama'), '1');
  await withRoot(<TutorTrackPlayer track={LAMA} onBack={() => {}} />, async () => {
    await click(q('[data-testid="sara-map-node-lama-01"]'));
    assert.ok(q('[data-testid="kids-board"]'));
    const cards = qa('[data-testid="kids-card"]');
    assert.equal(cards.length, 10);
    assert.ok(cards.every(c => c.tagName === 'BUTTON'), 'every card is a button');
    for (const img of qa('[data-testid="kids-card-pic"]')) {
      assert.equal(img.getAttribute('width'), '768'); assert.equal(img.getAttribute('height'), '768');
    }
    const imgs = qa('img[data-testid="kids-card-pic"]');
    imgs.forEach((img, i) => assert.equal(img.getAttribute('loading'), i === 0 && cards[0].querySelector('img') ? 'eager' : 'lazy'));
    said.length = 0;
    await click(cards[2]);
    assert.ok(await waitSaid('ball'), 'tapping card 3 asks for «ball» alone');
    assert.ok(!said.some(s => s.includes('Letters A to E')), 'not the whole board');
    await click(q('[data-testid="tutor-next"]'));

    const items = lamaListenItems(LAMA.lessons[0]);
    for (let i = 0; i < 3; i++) {
      assert.ok(q('[data-testid="lama-listen"]'), `listen ${i + 1}`);
      assert.ok(q('[data-testid="lama-listen-hidden"]'));
      assert.ok(!(q('[data-testid="lama-listen"]')!.textContent || '').toLowerCase().includes(items[i].word.toLowerCase()), 'the word is not written before the pick');
      assert.match(q('[data-testid="tutor-q"]')!.textContent || '', new RegExp(`${i + 1} من 11`));
      const opts = qa('[data-testid="lama-listen-option"]');
      assert.deepEqual(opts.map(o => o.textContent), items[i].options);
      assert.ok((q('[data-testid="tutor-next"]') as HTMLButtonElement).disabled, 'التالي waits for a pick');
      await click(opts[items[i].options.indexOf(items[i].answer)]);
      assert.ok(q('[data-testid="lama-listen-reveal"]'));
      assert.match(q('[data-testid="lama-listen-feedback"]')!.textContent || '', /صح/);
      await click(q('[data-testid="tutor-next"]'));
    }

    for (const L of 'ABCDE') {
      const pad = q('[data-testid="lama-trace-pad"]')!;
      assert.equal(pad.getAttribute('data-letter'), L);
      assert.equal((pad as unknown as SVGElement).style.touchAction, 'none', 'a finger draws instead of scrolling');
      assert.equal(pad.getAttribute('data-done'), '0');
      assert.ok((q('[data-testid="tutor-next"]') as HTMLButtonElement).disabled);
      await traceAll(pad, L);
      assert.equal(q('[data-testid="lama-trace-pad"]')!.getAttribute('data-done'), '1', `${L} traced`);
      await click(q('[data-testid="tutor-next"]'));
    }

    const c = LAMA.lessons[0].content!;
    for (const [i, qq] of [c.check, ...c.exercises].entries()) {
      assert.match(q('[data-testid="tutor-q"]')!.textContent || '', new RegExp(`${4 + i} من 11`));
      const opts = qa('[data-testid="tutor-option"]');
      if (q('[data-testid="lama-pic-options"]')) opts.forEach((o, k) => { assert.equal(o.getAttribute('aria-label'), `الخيار ${k + 1}`); const im = o.querySelector('img'); if (im) assert.equal(im.getAttribute('alt'), `الخيار ${k + 1}`, 'alt never gives the answer'); });
      await click(opts[qq.correctIndex]);
      await click(q('[data-testid="tutor-next"]'));
    }
    assert.equal(localStorage.getItem(tutorProgressKey('tutor-lama')), '1', 'nothing saved before the end');
    for (let k = 0; k < 6 && q('[data-testid="tutor-spell"]'); k++) {
      const inp = q('[data-testid="tutor-spell"] input') as HTMLInputElement;
      const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!;
      await act(async () => { setter.call(inp, 'zzzzzzzzzz'); inp.dispatchEvent(new dom.window.Event('input', { bubbles: true })); });
      await click(qa('[data-testid="tutor-spell"] button').find(b => b.textContent === 'تحقّق')!);
      await click(qa('[data-testid="tutor-spell"] button').find(b => b.textContent === 'كمّل')!);
    }
    assert.ok(q('[data-testid="tutor-result-screen"]'));
    assert.match(q('[data-testid="tutor-result"]')!.textContent || '', /جاوبت 7 من 11/);
    assert.equal(localStorage.getItem(tutorProgressKey('tutor-lama')), '2', 'same counter, same meaning: lesson 2 opens');
  });
});

test('lesson 6 (B and P): listen step, no tracing; lesson 31: neither (level 2 unchanged)', async () => {
  localStorage.setItem(tutorProgressKey('tutor-lama'), '40');
  await withRoot(<TutorTrackPlayer track={LAMA} onBack={() => {}} mockLessonOrder={6} />, async () => {
    await click(q('[data-testid="tutor-next"]'));
    for (let i = 0; i < 3; i++) { assert.ok(q('[data-testid="lama-listen"]')); await click(qa('[data-testid="lama-listen-option"]')[0]); await click(q('[data-testid="tutor-next"]')); }
    assert.ok(!q('[data-testid="lama-trace"]'));
    assert.ok(q('[data-testid="kids-question"]'), 'then the old questions');
  });
  await withRoot(<TutorTrackPlayer track={LAMA} onBack={() => {}} mockLessonOrder={31} />, async () => {
    await click(q('[data-testid="tutor-next"]'));
    assert.ok(!q('[data-testid="lama-listen"]')); assert.ok(q('[data-testid="kids-question"]'));
    assert.match(q('[data-testid="tutor-q"]')!.textContent || '', /سؤال 1 من/);
  });
});

test('other kids teachers keep their board and flow (no Lama steps, cards are not buttons)', async () => {
  const reem = TUTOR_TRACKS.find(t => t.id === 'tutor-reem')!;
  await withRoot(<TutorTrackPlayer track={reem} onBack={() => {}} mockLessonOrder={1} />, async () => {
    assert.ok(qa('[data-testid="kids-card"]').every(c => c.tagName !== 'BUTTON'));
    await click(q('[data-testid="tutor-next"]'));
    assert.ok(!q('[data-testid="lama-listen"]')); assert.ok(q('[data-testid="kids-question"]'));
  });
});

test('«أكمل الكلمة مع لمى»: the Arabic line is hidden until the answer shows; counter key unchanged', async () => {
  await withRoot(<FillBlankPlayer isOpen onClose={() => {}} track={LAMA_FB} />, async () => {
    await click(q('[data-testid="sara-map-node-lama-fb-01"]'));
    await click(q('[data-testid="fill-blank-start"]'));
    const cur = () => q('[data-current="1"]')!;
    assert.ok(cur());
    assert.equal(cur().querySelector('[data-testid="fill-blank-ar"]'), null, 'no Arabic while asking («كلمة ball تبدأ بحرف B» gives the answer)');
    assert.ok(!(cur().textContent || '').includes('تبدأ بحرف'));
    await click(qa('[data-testid="fill-blank-option"]').find(b => b.textContent === LAMA_FB.lessons[0].cards[0].answer)!);
    assert.ok(cur().querySelector('[data-testid="fill-blank-ar"]'), 'shown after the reveal');
    const pic = cur().querySelector('img[data-testid="fill-blank-pic"]');
    if (LAMA_WORDS_READY.has('ball')) { assert.ok(pic); assert.equal(pic!.getAttribute('width'), '768'); } else assert.ok(cur().querySelector('[data-testid="fill-blank-emoji"]'));
  });
});

test('other fill-blank tracks still show their Arabic line while asking', async () => {
  const noura = TUTOR_FILL_BLANK_TRACKS.find(t => t.id !== 'fill_blank_lama' && t.lessons[0].cards[0].ar)!;
  await withRoot(<FillBlankPlayer isOpen onClose={() => {}} track={noura} />, async () => {
    await click(q(`[data-testid="sara-map-node-${noura.lessons[0].id}"]`));
    await click(q('[data-testid="fill-blank-start"]'));
    assert.ok(q('[data-current="1"] [data-testid="fill-blank-ar"]'));
  });
});

// Tablet landscape: matchMedia stubbed (jsdom has no layout); the real-height checks are the Playwright walk in the PR.
function fakeOrientation(landscape: boolean) {
  const listeners = new Set<() => void>();
  const state = { landscape };
  (dom.window as unknown as { matchMedia: unknown }).matchMedia = (query: string) => ({
    get matches() { return query.includes('landscape') && state.landscape; }, media: query,
    addEventListener: (_: string, f: () => void) => listeners.add(f), removeEventListener: (_: string, f: () => void) => listeners.delete(f),
  });
  return { rotate: async (to: boolean) => { state.landscape = to; await act(async () => { listeners.forEach(f => f()); dom.window.dispatchEvent(new dom.window.Event('resize')); }); } };
}

test('tablet landscape: map, board, listen, trace, questions and «أكمل الكلمة» are two columns; rotating switches live', async () => {
  const o = fakeOrientation(true);
  try {
    await withRoot(<TutorTrackPlayer track={LAMA} onBack={() => {}} />, async () => {
      assert.ok(q('[data-testid="sara-map-split"]'), 'map: side column + path');
      await click(q('[data-testid="sara-map-node-lama-01"]'));
      assert.ok(q('[data-testid="lama-board-split"]'));
      assert.equal(q('[data-testid="kids-cards"]')!.dataset.wide, '1', '5 cards across');
      await o.rotate(false);
      assert.ok(!q('[data-testid="lama-board-split"]') && q('[data-testid="kids-board"]'), 'portrait: stacked board');
      await o.rotate(true);
      await click(q('[data-testid="tutor-next"]'));
      assert.equal(q('[data-testid="lama-listen"]')!.dataset.layout, 'split');
      for (let i = 0; i < 3; i++) { await click(qa('[data-testid="lama-listen-option"]')[0]); await click(q('[data-testid="tutor-next"]')); }
      assert.equal(q('[data-testid="lama-trace"]')!.dataset.layout, 'split');
      for (let i = 0; i < 5; i++) await click(q('[data-testid="lama-trace-skip"]'));
      assert.equal(q('[data-testid="tutor-question-split"]')!.dataset.layout, 'split');
    });
    await withRoot(<FillBlankPlayer isOpen onClose={() => {}} track={LAMA_FB} />, async () => {
      assert.match(q('[data-testid="sara-fill-blank"]')!.className, /max-w-6xl/);
      assert.ok(q('[data-testid="sara-map-split"]'));
      await click(q('[data-testid="sara-map-node-lama-fb-01"]'));
      assert.equal(q('[data-testid="fill-blank-lesson"]')!.dataset.layout, 'split');
      await click(q('[data-testid="fill-blank-start"]'));
      assert.ok(q('[data-testid="fill-blank-current"] [data-testid="fill-blank-option"]'), 'options in the big current card');
    });
    // other fill-blank tracks keep their narrow column
    const other = TUTOR_FILL_BLANK_TRACKS.find(t => t.id !== 'fill_blank_lama')!;
    await withRoot(<FillBlankPlayer isOpen onClose={() => {}} track={other} />, async () => {
      assert.match(q('[data-testid="sara-fill-blank"]')!.className, /max-w-xl/);
      assert.ok(!q('[data-testid="sara-map-split"]'));
    });
  } finally { delete (dom.window as unknown as { matchMedia?: unknown }).matchMedia; }
});
