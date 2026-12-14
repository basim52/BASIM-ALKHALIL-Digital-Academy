/**
 * ✨ الفيديو التفاعلي — data + progress tests.
 * Run: npm run test:sara-interactive
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { SARA_INTERACTIVE_LESSONS, KIND_INSTRUCTION, lessonsOf, lessonVideo, lessonPoster, checkpointTime, checkpointRatio, checkpointSegment, clipPausePoints, lessonCheckpointTime, lessonPauseTimes, CP_MIN_SEC, CP_END_MARGIN_SEC, MIN_CP_SPACING_SEC } from '../src/data/saraInteractiveVideos';
import { SARA_CLIP_SPEECH_GAPS } from '../src/data/saraClipSpeechGaps';
import { SARA_VIDEO_SCENES } from '../src/data/saraVideoScenes';
import { crossedCheckpoint, interactiveKey, isLessonComplete, logCheckpointMistake, markCheckpoint, nextOpenCheckpoint, readInteractive, requestInteractiveVideos, starsFor, takeVideosMode, trackProgress } from '../src/lib/saraInteractiveProgress';
import { cardId, readDeck, srsKey } from '../src/lib/saraSpacedRepetition';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, m }; };
const PUBLIC = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../public');

const G = lessonsOf('grammar').length;
const P = lessonsOf('polite').length;
const N = SARA_INTERACTIVE_LESSONS.length;
const CPS = N * 3;

test('lessons per track are equal, ids unique, every clip used at most once per track, real clips + posters on disk', () => {
  assert.ok(G >= 25, 'grammar has at least 25 lessons');
  assert.equal(G, P, 'both tracks grow together');
  assert.ok(G <= SARA_VIDEO_SCENES.length, 'a track never needs more lessons than there are clips');
  assert.equal(N, G + P);
  assert.equal(new Set(SARA_INTERACTIVE_LESSONS.map(l => l.id)).size, N);
  for (const t of ['grammar', 'polite'] as const) {
    const ls = lessonsOf(t);
    assert.equal(new Set(ls.map(l => l.clipId)).size, ls.length, t + ': every lesson uses its own distinct clip');
    assert.equal(new Set(ls.map(l => lessonVideo(l))).size, ls.length, t + ': unique video files');
    assert.equal(new Set(ls.map(l => lessonPoster(l))).size, ls.length, t + ': unique poster files');
  }
  assert.equal(SARA_INTERACTIVE_LESSONS.reduce((n, l) => n + l.checkpoints.length, 0), CPS, CPS + ' checkpoints in total');
  for (const l of SARA_INTERACTIVE_LESSONS) {
    assert.ok(SARA_VIDEO_SCENES.some(s => s.id === l.clipId), l.id + ' clip ' + l.clipId + ' is one of the 50 scenes');
    assert.ok(fs.existsSync(path.join(PUBLIC, lessonVideo(l))), l.id + ' mp4 exists: ' + lessonVideo(l));
    assert.ok(fs.existsSync(path.join(PUBLIC, lessonPoster(l))), l.id + ' poster exists');
    assert.ok(l.titleAr && l.titleEn && l.tag && l.ruleAr && l.ruleEn && l.example && l.icon, l.id + ' lesson texts (AR + EN)');
  }
});

test('lessons 16+ come in batches of 10 per track, numbered in order, on clips not yet used in that track', () => {
  const firstClips = { grammar: new Set(lessonsOf('grammar').slice(0, 15).map(l => l.clipId)), polite: new Set(lessonsOf('polite').slice(0, 15).map(l => l.clipId)) };
  for (const t of ['grammar', 'polite'] as const) {
    const ls = lessonsOf(t);
    assert.ok((ls.length - 15) % 10 === 0 || ls.length === 50, t + ' grows in whole batches (got ' + ls.length + ')');
    ls.slice(15).forEach((l, i) => { assert.equal(l.id.split('-')[0], (t === 'grammar' ? 'g' : 'p') + (16 + i)); assert.ok(!firstClips[t].has(l.clipId), l.id + ' uses a clip new to ' + t); });
  }
});

test('complete set: 50 lessons per track, each of the 50 clips used exactly once per track, 300 checkpoints', () => {
  assert.equal(G, 50); assert.equal(P, 50); assert.equal(N, 100); assert.equal(CPS, 300);
  const all = new Set(SARA_VIDEO_SCENES.map(s => s.id));
  for (const t of ['grammar', 'polite'] as const) assert.deepEqual(new Set(lessonsOf(t).map(l => l.clipId)), all, t + ' uses all 50 clips');
});

test('a clip used in both tracks pauses at different moments in each (no repeated checkpoint times)', () => {
  for (const g of lessonsOf('grammar')) {
    const p = lessonsOf('polite').find(x => x.clipId === g.clipId); if (!p) continue;
    const a = lessonPauseTimes(g)!; const b = lessonPauseTimes(p)!;
    assert.notDeepEqual(a, b, g.id + ' & ' + p.id + ' share clip ' + g.clipId + ' but must not pause at the very same three moments');
  }
});

test('the first 10 lessons keep their original ids and clips (existing progress keys untouched)', () => {
  const first: [string, string][] = [['g1-he-she-s', '30-little-brother'], ['g2-present-continuous', '44-shoes-park'], ['g3-articles', '47-ice-cream'], ['g4-do-does', '26-school-day'], ['g5-prepositions', '38-laundry'], ['p1-polite-requests', '35-pass-salt'], ['p2-excuse-me', '45-stay-close'], ['p3-sorry', '16-sorry'], ['p4-thanks', '18-thanks-gift'], ['p5-permission', '17-another-piece']];
  for (const [id, clip] of first) assert.equal(SARA_INTERACTIVE_LESSONS.find(l => l.id === id)?.clipId, clip, id);
  assert.deepEqual(lessonsOf('grammar').map(l => l.id.split('-')[0]), Array.from({ length: G }, (_, i) => 'g' + (i + 1)));
  assert.deepEqual(lessonsOf('polite').map(l => l.id.split('-')[0]), Array.from({ length: P }, (_, i) => 'p' + (i + 1)));
});

test('each lesson has exactly 3 valid, ordered checkpoints of the right kinds', () => {
  for (const l of SARA_INTERACTIVE_LESSONS) {
    assert.equal(l.checkpoints.length, 3, l.id);
    assert.equal(new Set(l.checkpoints.map(c => c.id)).size, 3, l.id + ' unique checkpoint ids');
    let prev = 0;
    for (const c of l.checkpoints) {
      assert.ok(c.atRatio > 0 && c.atRatio < 1 && c.atRatio > prev, l.id + '/' + c.id + ' ratio ordered in (0,1)');
      prev = c.atRatio;
      assert.ok(c.promptAr && c.promptEn && c.tipAr && c.tipEn && c.say && c.srs.word, l.id + '/' + c.id + ' texts');
      if (l.track === 'grammar') assert.ok(c.kind === 'tap-mistake' || c.kind === 'live-blank', l.id + ' grammar kinds');
      else assert.ok(c.kind === 'polite-choice' || c.kind === 'live-blank', l.id + ' polite kinds');
      if (c.kind === 'polite-choice') { assert.equal(c.options.filter(o => o.ok).length, 1, 'one polite answer'); assert.ok(c.options.length >= 2 && c.options.length <= 3); assert.ok(c.options.some(o => o.ok && o.en === c.say)); }
      if (c.kind === 'tap-mistake') { assert.ok(c.wrongIndex >= 0 && c.wrongIndex < c.words.length); assert.ok(c.fixes.includes(c.fix)); assert.notEqual(c.words[c.wrongIndex].replace(/[.?!,]+$/, ''), c.fix); const fixed = c.words.map((w, i) => (i === c.wrongIndex ? c.fix + (w.match(/[.?!,]+$/)?.[0] || '') : w)).join(' '); assert.equal(fixed, c.say, l.id + ' corrected sentence = say'); }
      if (c.kind === 'live-blank') { assert.ok(c.options.includes(c.answer)); assert.equal(c.options.length, 3); assert.equal(new Set(c.options).size, 3); const filled = [c.before, c.answer, c.after].filter(Boolean).join(' ').replace(/\s+([.?!,])/g, '$1'); assert.equal(filled, c.say, l.id + '/' + c.id + ' filled blank = say'); }
    }
    assert.ok(new Set(l.checkpoints.map(c => c.kind)).size >= 2, l.id + ' mixes two interaction types');
  }
});

test('every checkpoint has its own Smart Review card (no normalised key collisions)', () => {
  const ids = SARA_INTERACTIVE_LESSONS.flatMap(l => l.checkpoints.map(c => cardId(c.srs.word)));
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.equal(ids.length, CPS);
  assert.deepEqual(dup, [], 'duplicate SRS keys: ' + dup.join(', '));
});

test('checkpointTime is clamped inside (0.8s, duration-0.5s) for 5–19s clips', () => {
  for (const d of [5, 6, 8, 12, 15, 17.71, 19]) for (const l of SARA_INTERACTIVE_LESSONS) for (const c of l.checkpoints) {
    const t = checkpointTime(c.atRatio, d);
    assert.ok(t >= CP_MIN_SEC && t <= d - CP_END_MARGIN_SEC, d + 's ' + t);
  }
  assert.equal(checkpointTime(0.01, 10), CP_MIN_SEC);
  assert.equal(checkpointTime(0.99, 10), 10 - CP_END_MARGIN_SEC);
  assert.equal(checkpointTime(0.5, 1), 0.5);
  assert.equal(checkpointTime(0.5, NaN), 0);
  assert.ok(Math.abs(checkpointRatio(0.58, 15) - 0.58) < 1e-9);
  // real clip lengths (data) keep the three checkpoints distinct and ordered
  for (const l of SARA_INTERACTIVE_LESSONS) { const d = SARA_VIDEO_SCENES.find(s => s.id === l.clipId)!.duration; const ts = l.checkpoints.map(c => checkpointTime(c.atRatio, d)); assert.ok(ts[0] < ts[1] && ts[1] < ts[2], l.id); }
});

test('crossedCheckpoint fires once when the playhead crosses an unanswered checkpoint', () => {
  const l = SARA_INTERACTIVE_LESSONS[0]; const d = SARA_CLIP_SPEECH_GAPS[l.clipId].duration; const t0 = lessonCheckpointTime(l, l.checkpoints[0], d);
  assert.equal(crossedCheckpoint(l, 0, t0 - 0.1, d, new Set()), null);
  assert.equal(crossedCheckpoint(l, t0 - 0.2, t0 + 0.05, d, new Set())?.id, 'c1');
  assert.equal(crossedCheckpoint(l, t0 - 0.2, t0 + 0.05, d, new Set(['c1'])), null);
  assert.equal(crossedCheckpoint(l, t0 + 0.05, t0 + 0.3, d, new Set()), null, 'already past: no re-trigger');
  assert.equal(crossedCheckpoint(l, 5, 4, d, new Set()), null, 'seeking backwards never triggers');
  assert.equal(nextOpenCheckpoint(l, new Set(['c1'])).id, 'c2');
  assert.equal(nextOpenCheckpoint(l, new Set(['c1', 'c2', 'c3'])).id, 'c1');
});

test('progress: stars per checkpoint, completion, track X/15, persistence under the additive key', () => {
  const st = mem(); const l = lessonsOf('polite')[0]; const now = 1_800_000_000_000;
  assert.equal(starsFor([]), 0); assert.equal(starsFor(['a', 'a', 'b']), 2); assert.equal(starsFor(['a', 'b', 'c', 'd']), 3);
  markCheckpoint('kid1', l, 'c1', true, now, st);
  markCheckpoint('kid1', l, 'c1', false, now, st); // idempotent
  let s = readInteractive('kid1', st);
  assert.equal(s.lessons[l.id].stars, 1);
  assert.deepEqual(s.lessons[l.id].firstTry, ['c1']);
  assert.equal(isLessonComplete(s, l), false);
  markCheckpoint('kid1', l, 'c2', false, now, st);
  markCheckpoint('kid1', l, 'c3', true, now + 5, st);
  markCheckpoint('kid1', l, 'nope', true, now, st); // unknown checkpoint ignored
  s = readInteractive('kid1', st);
  assert.equal(s.lessons[l.id].stars, 3);
  assert.equal(s.lessons[l.id].completedAt, now + 5);
  assert.deepEqual(s.lessons[l.id].firstTry.sort(), ['c1', 'c3']);
  assert.ok(isLessonComplete(s, l));
  assert.deepEqual(trackProgress(s, 'polite'), { done: 1, total: P, stars: 3 });
  assert.deepEqual(trackProgress(s, 'grammar'), { done: 0, total: G, stars: 0 });
  assert.equal(interactiveKey('kid1'), 'sara_interactive_videos_v1_kid1');
  assert.ok(st.m.has('sara_interactive_videos_v1_kid1'));
  assert.equal(st.m.size, 1, 'only the additive key is written');
  assert.deepEqual(readInteractive('other', st).lessons, {}, 'per-user');
  st.setItem(interactiveKey('bad'), '{oops'); assert.deepEqual(readInteractive('bad', st).lessons, {}, 'corrupt data is ignored');
});

test('a wrong first try logs the key phrase into Smart Review', () => {
  const st = mem(); const cp = lessonsOf('grammar')[0].checkpoints[0];
  logCheckpointMistake('kid2', cp, 1000, st);
  const deck = readDeck('kid2', st);
  const card = Object.values(deck.cards)[0];
  assert.ok(st.m.has(srsKey('kid2')));
  assert.equal(card.word, cp.srs.word); assert.equal(card.source, 'mistake'); assert.equal(card.meaning, cp.srs.meaning); assert.equal(card.context, cp.say); assert.ok(card.due <= 1000);
});

test('hub shortcut opens the interactive tab once', () => {
  assert.equal(takeVideosMode(), 'classic');
  requestInteractiveVideos();
  assert.equal(takeVideosMode(), 'interactive');
  assert.equal(takeVideosMode(), 'classic');
});

test('batch 3 keeps lessons 11–20 ids/clips and adds 10 advanced lessons on 10 previously unused clips', () => {
  const prev: [string, string][] = [['g6-past-simple', '41-finished-homework'], ['g7-plurals-countables', '23-brush-teeth'], ['g8-possessives', '19-share-toys'], ['g9-comparatives', '34-try-again'], ['g10-modals', '43-sleep-early'], ['p6-greetings-hosting', '14-missed-grandma'], ['p7-offering-help', '22-carry-bags'], ['p8-polite-disagreement', '31-bored'], ['p9-table-manners', '37-bismillah'], ['p10-comforting', '48-dont-cry-brother']];
  for (const [id, clip] of prev) assert.equal(SARA_INTERACTIVE_LESSONS.find(l => l.id === id)?.clipId, clip, id);
  const b3: [string, string][] = [['g11-advanced-conditionals', '11-dont-be-afraid'], ['g12-passive-voice', '12-broken-toy'], ['g13-reported-speech', '50-missed-dad'], ['g14-past-modals', '32-calm-down'], ['g15-relative-clauses', '27-homework-dad'], ['p11-indirect-questions', '33-excited-trip'], ['p12-hypothetical-requests', '15-may-i-come-in'], ['p13-polite-preferences', '29-swing'], ['p14-hedged-feedback', '42-read-aloud'], ['p15-declining-invitations', '05-sit-with-me']];
  for (const [id, clip] of b3) assert.equal(SARA_INTERACTIVE_LESSONS.find(l => l.id === id)?.clipId, clip, id);
  const kinds = new Set(SARA_INTERACTIVE_LESSONS.filter(l => b3.some(([id]) => id === l.id)).flatMap(l => l.checkpoints.map(c => c.kind)));
  assert.deepEqual([...kinds].sort(), ['live-blank', 'polite-choice', 'tap-mistake'], 'batch 3 uses all three checkpoint types');
});

/* ───────── audio / video consistency ───────── */
test('speech-gap data covers all 50 clips and matches their real lengths', () => {
  for (const s of SARA_VIDEO_SCENES) {
    const g = SARA_CLIP_SPEECH_GAPS[s.id];
    assert.ok(g, s.id + ' has measured speech gaps');
    assert.ok(Math.abs(g.duration - s.duration) <= 1, s.id + ' measured length ' + g.duration + ' ≈ ' + s.duration);
    let prev = 0;
    for (const [a, b] of g.gaps) { assert.ok(a >= prev && b > a && b <= g.duration + 0.01, s.id + ' gaps ordered'); prev = b; }
  }
});

test('every one of the checkpoints pauses inside a silent gap between voice lines (never mid-word)', () => {
  for (const l of SARA_INTERACTIVE_LESSONS) {
    const g = SARA_CLIP_SPEECH_GAPS[l.clipId];
    const ts = lessonPauseTimes(l);
    assert.ok(ts, l.id + ' has 3 natural pause points');
    const real = l.checkpoints.map(c => lessonCheckpointTime(l, c, g.duration));
    assert.deepEqual(real, ts, l.id + ' player uses the natural pause points');
    real.forEach((t, i) => {
      assert.ok(g.gaps.some(([a, b]) => t > a && t < b), l.id + '/c' + (i + 1) + ' at ' + t + 's is inside a silent gap');
      assert.ok(t >= CP_MIN_SEC && t <= g.duration - 0.3, l.id + ' inside the clip');
    });
    assert.ok(real[1] - real[0] >= MIN_CP_SPACING_SEC && real[2] - real[1] >= MIN_CP_SPACING_SEC, l.id + ' checkpoints spaced apart');
    // «أعيدي المشهد» replays the part leading to each challenge
    l.checkpoints.forEach((c, i) => { const [s, e] = checkpointSegment(l, c, g.duration); assert.equal(e, real[i]); assert.ok(s >= 0 && s < e, l.id + ' segment'); });
  }
  assert.deepEqual(clipPausePoints('no-such-clip'), []);
});

test('the player keeps one voice at a time and never auto-resumes over Sara’s voice', () => {
  const src = fs.readFileSync(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../src/components/SaraInteractiveVideoPlayer.tsx'), 'utf8');
  assert.match(src, /onPlay=\{\(\) => \{[^}]*stopSpeech\(\)/, 'starting the clip stops any speech');
  assert.match(src, /const playVideo = \(\) => \{[\s\S]{0,200}silence\(\)/, 'playVideo silences Sara first');
  assert.match(src, /const hear = \(text: string\) => \{\s*pauseVideo\(\)/, 'speaking pauses the clip');
  assert.match(src, /return \(\) => \{ clearTimers\(\); stopSpeech\(\);/, 'unmount clears timers + speech');
  assert.doesNotMatch(src, /setTimeout\(\(\) => resume\(/, 'no timed auto-resume that could overlap the spoken sentence');
  assert.match(src, /lessonCheckpointTime/, 'player pauses at the natural pause points');
  assert.doesNotMatch(src, /line-clamp/, 'challenge text is never cut off');
});

/* ───────── question clarity ───────── */
test('all challenges are self-explanatory: full situation, clear instruction, meaning, distinct full options', () => {
  for (const k of Object.values(KIND_INSTRUCTION)) { assert.ok(k.ar.length >= 40 && k.en.length >= 40, 'instruction is a full sentence'); }
  const okPos: number[] = [];
  for (const l of SARA_INTERACTIVE_LESSONS) for (const c of l.checkpoints) {
    const id = l.id + '/' + c.id;
    assert.ok(c.promptAr.length >= 40, id + ' Arabic situation is a full sentence: ' + c.promptAr);
    assert.ok(c.promptEn.length >= 40, id + ' English situation is a full sentence');
    assert.ok(!/…\s*(أكملي|المسي|وش تقولين)?\s*$/.test(c.promptAr), id + ' prompt does not trail off: ' + c.promptAr);
    assert.ok(c.sayAr.trim().length >= 6, id + ' Arabic meaning');
    assert.ok(c.tipAr.length >= 15 && c.tipEn.length >= 15, id + ' explanation');
    if (c.kind === 'polite-choice') {
      assert.equal(c.options.length, 3, id + ' three choices');
      assert.equal(new Set(c.options.map(o => o.en)).size, 3, id + ' distinct choices');
      for (const o of c.options) assert.ok(o.en.trim().split(/\s+/).length >= 2, id + ' choice is a phrase, not a 1-word fragment: ' + o.en);
      okPos.push(c.options.findIndex(o => o.ok));
    }
    if (c.kind === 'tap-mistake') assert.ok(c.words.length >= 3, id + ' sentence long enough to make sense');
    if (c.kind === 'live-blank') assert.ok((c.before + ' ' + c.after).trim().split(/\s+/).length >= 3, id + ' blank sentence has context');
  }
  assert.ok(okPos.length >= 20);
});
