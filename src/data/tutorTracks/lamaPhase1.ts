/**
 * 🔤 لمى — المرحلة 1 (display/practice only: no lesson ids, orders, counters or Firebase fields change).
 * - Word pictures: one square 3D webp per word of lessons 1–5 in /public/lama/words/<word>.webp (emoji stays as the fallback).
 * - «اسمع واختر الحرف»: 3 hidden-word items per level-1 lesson (lama-01 … lama-30), built from the lesson's own board words.
 * - «تتبّع الحرف»: capital letters A–Z drawn in code, traced in lessons 1–5 and the review lesson 30.
 */
import type { TutorLesson, KidsCard } from './nouraL1';
import { LAMA_WORDS_READY_LIST } from './lamaWordsReady';

export const LAMA_TRACK_ID = 'tutor-lama';
export const LAMA_FILL_BLANK_ID = 'fill_blank_lama';

/** The 50 words of lessons 1–5 (one picture each). */
export const LAMA_WORDS: readonly string[] = [
  'apple', 'ant', 'ball', 'banana', 'cat', 'car', 'dog', 'duck', 'egg', 'elephant',
  'fish', 'fork', 'goat', 'grapes', 'hat', 'house', 'insect', 'ink', 'juice', 'jacket',
  'key', 'kite', 'lion', 'lemon', 'moon', 'milk', 'nose', 'net', 'orange', 'octopus',
  'pen', 'pizza', 'queen', 'question', 'rabbit', 'rain', 'sun', 'sock', 'tree', 'tomato',
  'umbrella', 'up', 'vest', 'volleyball', 'water', 'watch', 'box', 'fox', 'yellow', 'zebra',
];
/**
 * Words whose picture file is in the repo. A word missing here keeps its emoji (and a picture that fails
 * to load falls back to the emoji at runtime too).
 */
export const LAMA_WORDS_READY: ReadonlySet<string> = new Set<string>(LAMA_WORDS_READY_LIST);
/** Every picture is a square 768×768 webp. */
export const LAMA_PIC_SIZE = 768;
/** Size budget for one picture (bytes): aim ~40–90KB, never above this. */
export const LAMA_PIC_MAX_BYTES = 110_000;

export const lamaWordPic = (word: string): string | undefined => {
  const w = word.trim().toLowerCase();
  return LAMA_WORDS_READY.has(w) ? `/lama/words/${w}.webp` : undefined;
};

/** The emoji each of the 50 words has on the lesson 1–5 boards (lama.ts); used to swap a picture-question emoji for the word's picture. */
export const LAMA_WORD_EMOJI: Readonly<Record<string, string>> = {
  apple: '🍎', ant: '🐜', ball: '⚽', banana: '🍌', cat: '🐱', car: '🚗', dog: '🐶', duck: '🦆', egg: '🥚', elephant: '🐘', fish: '🐟', fork: '🍴', goat: '🐐', grapes: '🍇', hat: '👒', house: '🏠', insect: '🐛', ink: '🖋️', juice: '🧃', jacket: '🧥', key: '🔑', kite: '🪁', lion: '🦁', lemon: '🍋', moon: '🌙', milk: '🥛', nose: '👃', net: '🥅', orange: '🍊', octopus: '🐙', pen: '🖊️', pizza: '🍕', queen: '👑', question: '❓', rabbit: '🐰', rain: '🌧️', sun: '☀️', sock: '🧦', tree: '🌳', tomato: '🍅', umbrella: '☂️', up: '⬆️', vest: '🦺', volleyball: '🏐', water: '💧', watch: '⌚', box: '📦', fox: '🦊', yellow: '💛', zebra: '🦓',
};
const emojiMap = new Map(Object.entries(LAMA_WORD_EMOJI).map(([w, e]) => [e, w]));
export const lamaEmojiWord = (emoji: string): string | undefined => emojiMap.get(emoji.trim());
/** Picture for a board card: the card's word itself must be one of the 50 words. */
export const lamaCardPic = (c: KidsCard): string | undefined => lamaWordPic(c.en);
/** Picture for an emoji answer option (picture questions). */
export const lamaEmojiPic = (emoji: string): string | undefined => { const w = lamaEmojiWord(emoji); return w ? lamaWordPic(w) : undefined; };
/** Picture for a «أكمل الكلمة» card: same emoji AND the sentence contains that word. */
export const lamaBlankPic = (c: { emoji?: string; en: string }): string | undefined => {
  if (!c.emoji) return undefined;
  const w = lamaEmojiWord(c.emoji);
  if (!w || !new RegExp(`\\b${w}\\b`, 'i').test(c.en)) return undefined;
  return lamaWordPic(w);
};

// ---------- «اسمع واختر الحرف» ----------
export type LamaListenItem = { word: string; answer: string; options: string[] };
const DIGRAPHS = ['SH', 'CH', 'TH'];
/** Close-sounding distractors. C never meets K/S and K never meets C, so the heard sound has one right letter. */
const NEAR: Record<string, [string, string]> = {
  A: ['E', 'O'], B: ['P', 'D'], C: ['G', 'D'], D: ['B', 'T'], E: ['A', 'I'], F: ['V', 'P'], G: ['K', 'D'], H: ['K', 'N'],
  I: ['E', 'A'], J: ['Y', 'D'], K: ['G', 'T'], L: ['R', 'N'], M: ['N', 'B'], N: ['M', 'L'], O: ['A', 'U'], P: ['B', 'F'],
  Q: ['G', 'P'], R: ['L', 'W'], S: ['Z', 'T'], T: ['D', 'P'], U: ['O', 'A'], V: ['F', 'W'], W: ['V', 'Y'], X: ['Z', 'K'],
  Y: ['J', 'W'], Z: ['S', 'X'], SH: ['S', 'CH'], CH: ['SH', 'K'], TH: ['T', 'F'],
};
/** First letters that do not match the first sound (phone = «ف»…): never asked. */
const SKIP = new Set(['phone', 'knife', 'hour', 'one', 'who', 'wrist']);
const hash = (s: string) => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
export const lamaFirstSound = (word: string): string => {
  const w = word.toUpperCase();
  return DIGRAPHS.find(d => w.startsWith(d)) || w[0];
};
/** 3 items for lessons 1–30 (none after level 1). Words come from the lesson's own board cards. */
export const lamaListenItems = (lesson: Pick<TutorLesson, 'id' | 'order' | 'kids'>): LamaListenItem[] => {
  if (lesson.order < 1 || lesson.order > 30 || !lesson.kids) return [];
  const single = lesson.kids.cards.map(c => c.en.trim()).filter(w => /^[A-Za-z]+$/.test(w) && !SKIP.has(w.toLowerCase()));
  // «cat and hat» rhyme cards: the first word of each pair
  const pool = single.length >= 3 ? single : lesson.kids.cards.map(c => c.en.trim().split(/\s+/)[0]).filter(w => /^[A-Za-z]+$/.test(w) && !SKIP.has(w.toLowerCase()));
  const order = [...pool].sort((a, b) => hash(lesson.id + a) - hash(lesson.id + b));
  const out: LamaListenItem[] = []; const used = new Set<string>();
  for (const pass of [0, 1]) for (const w of order) {
    if (out.length >= 3) break;
    const a = lamaFirstSound(w);
    if (out.some(x => x.word === w) || (pass === 0 && used.has(a))) continue;
    used.add(a);
    const opts = [a, ...NEAR[a]];
    const rot = hash(lesson.id + w + 'o') % 3;
    out.push({ word: w, answer: a, options: [...opts.slice(rot), ...opts.slice(0, rot)] });
  }
  return out;
};

// ---------- «تتبّع الحرف» ----------
/** Lessons 1–5 = the 26 capital letters in their groups; lesson 30 (review) = first letters of its review words. */
export const lamaTraceLetters = (lesson: Pick<TutorLesson, 'order' | 'kids'>): string[] => {
  const groups: Record<number, string> = { 1: 'ABCDE', 2: 'FGHIJ', 3: 'KLMNO', 4: 'PQRST', 5: 'UVWXYZ' };
  if (groups[lesson.order]) return groups[lesson.order].split('');
  if (lesson.order === 30 && lesson.kids) return [...new Set(lesson.kids.cards.map(c => c.en.trim()[0].toUpperCase()))].filter(ch => /[A-Z]/.test(ch));
  return [];
};
/** A word on this lesson's board that starts with the letter (said by «اسمع»), else the letter itself. */
export const lamaTraceWord = (letter: string, cards: KidsCard[] = []): string =>
  cards.find(c => c.en.trim().toUpperCase().startsWith(letter) && /^[A-Za-z]+$/.test(c.en.trim()))?.en.trim() || letter;

type P = [number, number];
const line = (x1: number, y1: number, x2: number, y2: number): P[] => [[x1, y1], [x2, y2]];
/** Elliptic arc from a0 to a1 degrees (0 = right, 90 = down; SVG y-down). */
const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number): P[] => {
  const n = Math.max(6, Math.ceil(Math.abs(a1 - a0) / 10)); const out: P[] = [];
  for (let i = 0; i <= n; i++) { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; out.push([+(cx + rx * Math.cos(a)).toFixed(1), +(cy + ry * Math.sin(a)).toFixed(1)]); }
  return out;
};
const join = (...parts: P[][]): P[] => parts.reduce<P[]>((a, p) => (a.length ? [...a, ...p.slice(1)] : [...p]), []);
const O = arc(50, 50, 32, 40, -90, -450);
/** Strokes (in writing order) of each capital letter, in a 100×100 box. */
export const LETTER_STROKES: Record<string, P[][]> = {
  A: [line(50, 10, 20, 90), line(50, 10, 80, 90), line(32, 62, 68, 62)],
  B: [line(28, 10, 28, 90), join(line(28, 10, 50, 10), arc(50, 29, 19, 19, -90, 90), line(50, 48, 28, 48)), join(line(28, 48, 54, 48), arc(54, 69, 21, 21, -90, 90), line(54, 90, 28, 90))],
  C: [arc(54, 50, 32, 40, -40, -320)],
  D: [line(28, 10, 28, 90), join(line(28, 10, 42, 10), arc(42, 50, 32, 40, -90, 90), line(42, 90, 28, 90))],
  E: [line(30, 10, 30, 90), line(30, 10, 72, 10), line(30, 50, 64, 50), line(30, 90, 72, 90)],
  F: [line(30, 10, 30, 90), line(30, 10, 72, 10), line(30, 50, 64, 50)],
  G: [join(arc(54, 50, 32, 40, -40, -360), line(86, 50, 60, 50))],
  H: [line(25, 10, 25, 90), line(75, 10, 75, 90), line(25, 50, 75, 50)],
  I: [line(50, 10, 50, 90), line(32, 10, 68, 10), line(32, 90, 68, 90)],
  J: [join(line(64, 10, 64, 66), arc(45, 66, 19, 22, 0, 180)), line(44, 10, 80, 10)],
  K: [line(28, 10, 28, 90), line(72, 10, 28, 56), line(42, 44, 74, 90)],
  L: [join(line(30, 10, 30, 90), line(30, 90, 72, 90))],
  M: [line(20, 90, 20, 10), join(line(20, 10, 50, 62), line(50, 62, 80, 10)), line(80, 10, 80, 90)],
  N: [line(25, 90, 25, 10), line(25, 10, 75, 90), line(75, 90, 75, 10)],
  O: [O],
  P: [line(28, 10, 28, 90), join(line(28, 10, 50, 10), arc(50, 30, 21, 20, -90, 90), line(50, 50, 28, 50))],
  Q: [O, line(56, 68, 84, 94)],
  R: [line(28, 10, 28, 90), join(line(28, 10, 50, 10), arc(50, 30, 21, 20, -90, 90), line(50, 50, 28, 50)), line(46, 50, 74, 90)],
  S: [join(arc(50, 30, 22, 20, -20, -270), arc(50, 70, 23, 20, -90, 160))],
  T: [line(20, 10, 80, 10), line(50, 10, 50, 90)],
  U: [join(line(25, 10, 25, 60), arc(50, 60, 25, 30, 180, 0), line(75, 60, 75, 10))],
  V: [join(line(20, 10, 50, 90), line(50, 90, 80, 10))],
  W: [join(line(14, 10, 32, 90), line(32, 90, 50, 36), line(50, 36, 68, 90), line(68, 90, 86, 10))],
  X: [line(22, 10, 78, 90), line(78, 10, 22, 90)],
  Y: [line(22, 10, 50, 50), line(78, 10, 50, 50), line(50, 50, 50, 90)],
  Z: [join(line(22, 10, 78, 10), line(78, 10, 22, 90), line(22, 90, 78, 90))],
};
/** Evenly spaced check points along a stroke (every ~3 units). */
export const strokeSamples = (s: P[], step = 3): P[] => {
  const out: P[] = [s[0]];
  for (let i = 1; i < s.length; i++) {
    const [x1, y1] = s[i - 1], [x2, y2] = s[i]; const d = Math.hypot(x2 - x1, y2 - y1); const n = Math.max(1, Math.round(d / step));
    for (let k = 1; k <= n; k++) out.push([x1 + ((x2 - x1) * k) / n, y1 + ((y2 - y1) * k) / n]);
  }
  return out;
};
/** Generous: a check point counts when the finger passes within this distance (box units). */
export const TRACE_TOLERANCE = 12;
/** A stroke is done when this share of its check points was covered. */
export const TRACE_DONE_SHARE = 0.85;
/** Mark the samples covered by the finger segment a→b; returns how many were newly covered. */
export const coverSamples = (samples: P[], hit: boolean[], a: P, b: P, tol = TRACE_TOLERANCE): number => {
  let n = 0; const dx = b[0] - a[0], dy = b[1] - a[1]; const len2 = dx * dx + dy * dy;
  samples.forEach(([x, y], i) => {
    if (hit[i]) return;
    const t = len2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / len2)) : 0;
    if (Math.hypot(x - (a[0] + t * dx), y - (a[1] + t * dy)) <= tol) { hit[i] = true; n++; }
  });
  return n;
};
export const pathOf = (s: P[]) => s.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ');
