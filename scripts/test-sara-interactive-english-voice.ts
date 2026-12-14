/**
 * ✨ الفيديو التفاعلي — spoken audio is ENGLISH ONLY (Arabic stays on screen).
 * Proves: (1) no Arabic text / Arabic language is ever sent to speech or audio playback for any of the 100 lessons,
 * (2) the clip each lesson plays is the English-voice-only copy, (3) the engine source has no Arabic voice path.
 * Run: npm run test:sara-interactive-voice
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const PUBLIC = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../public');
const SRC = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../src');

// ── a recording stand-in for the browser's speech + audio, installed BEFORE the engine modules load ──
const spoken: { kind: 'tts' | 'audio'; text?: string; lang?: string; url?: string }[] = [];
const g = globalThis as unknown as Record<string, unknown>;
g.window = globalThis;
g.speechSynthesis = { speak: (u: { text: string; lang: string; onend?: () => void }) => { spoken.push({ kind: 'tts', text: u.text, lang: u.lang }); setTimeout(() => u.onend?.(), 0); }, cancel: () => {}, getVoices: () => [] };
g.SpeechSynthesisUtterance = class { text: string; lang = ''; rate = 1; voice: unknown = null; onend: (() => void) | null = null; onerror: (() => void) | null = null; constructor(t: string) { this.text = t; } };
g.Audio = class { src = ''; onended: (() => void) | null = null; onerror: (() => void) | null = null; pause() {} play() { spoken.push({ kind: 'audio', url: this.src }); setTimeout(() => this.onended?.(), 0); return Promise.resolve(); } };

const { SARA_INTERACTIVE_LESSONS, lessonVideo, lessonScene } = await import('../src/data/saraInteractiveVideos');
const { SARA_VIDEO_SCENES, sceneVideo } = await import('../src/data/saraVideoScenes');
const { sayEnglish, sayLine, hasArabic } = await import('../src/lib/saraInteractiveSpeech');

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

test('every spoken sentence of the 100 lessons is pure English (no Arabic letters in say / options / words / fixes)', () => {
  assert.equal(SARA_INTERACTIVE_LESSONS.length, 100);
  for (const l of SARA_INTERACTIVE_LESSONS) for (const c of l.checkpoints) {
    const id = l.id + '/' + c.id;
    assert.ok(c.say.trim() && !ARABIC.test(c.say), id + ' say is English: ' + c.say);
    if (c.kind === 'polite-choice') for (const o of c.options) assert.ok(!ARABIC.test(o.en), id + ' option is English');
    if (c.kind === 'tap-mistake') for (const w of [...c.words, ...c.fixes, c.fix]) assert.ok(!ARABIC.test(w), id + ' word is English');
    if (c.kind === 'live-blank') for (const w of [c.before, c.after, c.answer, ...c.options]) assert.ok(!ARABIC.test(w), id + ' blank text is English');
    assert.ok(ARABIC.test(c.sayAr) && ARABIC.test(c.promptAr), id + ' Arabic meaning + situation are still on screen');
  }
});

test('sayEnglish / sayLine send only English text, en-US voice and English line recordings to TTS/audio — for all 300 checkpoints and all scene lines', async () => {
  spoken.length = 0;
  for (const l of SARA_INTERACTIVE_LESSONS) {
    for (const c of l.checkpoints) {
      await sayEnglish(l, c.say);
      if (c.kind === 'polite-choice') for (const o of c.options) await sayEnglish(l, o.en);
    }
    const sc = lessonScene(l)!;
    for (let i = 0; i < sc.lines.length; i++) await sayLine(sc.id, i, sc.lines[i].en);
  }
  assert.ok(spoken.length > 700, 'spoke a lot of items (' + spoken.length + ')');
  for (const s of spoken) {
    if (s.kind === 'tts') { assert.ok(!ARABIC.test(s.text || ''), 'TTS text has no Arabic: ' + s.text); assert.equal(s.lang, 'en-US'); }
    else assert.match(s.url || '', /\/sara-videos\/lines\/[0-9a-z-]+-\d+en\.mp3$/, 'audio is an English line recording: ' + s.url);
  }
  assert.ok(spoken.some(s => s.kind === 'audio') && spoken.some(s => s.kind === 'tts'), 'both the clip-line and device-voice paths were exercised');
});

test('Arabic text is refused: nothing reaches TTS or audio', async () => {
  spoken.length = 0;
  const l = SARA_INTERACTIVE_LESSONS[0]; const sc = lessonScene(l)!;
  await sayEnglish(l, l.checkpoints[0].sayAr);
  await sayEnglish(l, sc.lines[0].ar);
  await sayEnglish(l, 'Hello مرحبا');
  await sayLine(sc.id, 0, sc.lines[0].ar);
  await sayEnglish(l, '');
  assert.deepEqual(spoken, []);
  assert.ok(hasArabic('مرحبا') && !hasArabic('Hello'));
});

test('each lesson plays the English-voice-only clip, which exists, is a different file from the original and is not empty', () => {
  for (const l of SARA_INTERACTIVE_LESSONS) {
    const v = lessonVideo(l); const sc = lessonScene(l)!;
    assert.equal(v, '/sara-videos/en-only/' + sc.id + '.mp4');
    assert.notEqual(v, sceneVideo(sc));
    const f = path.join(PUBLIC, v); assert.ok(fs.existsSync(f), 'exists ' + v);
    const orig = fs.statSync(path.join(PUBLIC, sceneVideo(sc))).size; const eo = fs.statSync(f).size;
    assert.ok(eo > 100_000 && eo < orig * 1.2, v + ' is a real clip of similar size (' + eo + ' vs ' + orig + ')');
  }
  assert.equal(fs.readdirSync(path.join(PUBLIC, 'sara-videos/en-only')).filter(f => f.endsWith('.mp4')).length, SARA_VIDEO_SCENES.length);
});

test('engine source has no Arabic voice path (no ar-SA, no lang "ar" passed to playClip/sayLine, no direct TTS in the player)', () => {
  const speech = fs.readFileSync(path.join(SRC, 'lib/saraInteractiveSpeech.ts'), 'utf8');
  const player = fs.readFileSync(path.join(SRC, 'components/SaraInteractiveVideoPlayer.tsx'), 'utf8');
  assert.ok(!/ar-SA|ar-EG|'ar'\s*\)/.test(speech.replace(/^\s*\*.*$/gm, '')), 'speech lib never selects an Arabic voice');
  assert.ok(!/SpeechSynthesisUtterance|speechSynthesis|playClip|new Audio|lineAudioUrl/.test(player), 'the player speaks only through saraInteractiveSpeech');
  assert.ok(!/تسمعينه بالعربي/.test(player), 'no text promises an Arabic voice');
  assert.ok(/sayLine\(scene\.id, i, ln\.en\)/.test(player), 'scene line buttons play the English line');
});
