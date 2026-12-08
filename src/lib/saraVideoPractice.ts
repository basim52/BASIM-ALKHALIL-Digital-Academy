/**
 * مواقف بالفيديو — pure helpers for the student activities (no React, no Firebase):
 * text normalisation, speech scoring, word shuffling, quiz choices, and the per-user
 * «نجمة لكل موقف» store (localStorage only; never touches progress / XP / certificates / Firestore).
 */
export type PracticeLang = 'ar' | 'en';

const AR_MARKS = /[\u064B-\u0652\u0670\u0640]/g; // tashkeel, dagger alif, tatweel
const PUNCT = /[،؟!.,:;؛"«»?()[\]{}\-–—…]/g;
const AR_DIGITS: Record<string, string> = { '0': 'صفر', '1': 'واحد', '2': 'اثنين', '3': 'ثلاث', '4': 'اربع', '5': 'خمس', '6': 'ست', '7': 'سبع', '8': 'ثمان', '9': 'تسع', '10': 'عشر' };
const EN_DIGITS: Record<string, string> = { '0': 'zero', '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine', '10': 'ten' };
const EN_CONTRACTIONS: [RegExp, string][] = [
  [/\bi'm\b/g, 'i am'], [/\bdon't\b/g, 'do not'], [/\bdidn't\b/g, 'did not'], [/\bcan't\b/g, 'can not'], [/\bcannot\b/g, 'can not'], [/\bwon't\b/g, 'will not'],
  [/\bit's\b/g, 'it is'], [/\bwe'll\b/g, 'we will'], [/\blet's\b/g, 'let us'], [/\byou're\b/g, 'you are'], [/\bi'll\b/g, 'i will'], [/\bthat's\b/g, 'that is'], [/\bhe's\b/g, 'he is'], [/\bshe's\b/g, 'she is'],
];
const EN_SYNONYMS: Record<string, string> = { mum: 'mom', mommy: 'mom', mummy: 'mom', mama: 'mom', ok: 'okay', daddy: 'dad', granny: 'grandma', grandmother: 'grandma', seat: 'seat' };

/** Arabic for comparison: no diacritics, unified hamza/alif forms, ة→ه, ى→ي, no punctuation, digits as words. */
export const normalizeArabic = (s: string): string => s
  .replace(AR_MARKS, '')
  .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  .replace(PUNCT, ' ')
  .replace(/\b\d+\b/g, n => AR_DIGITS[n] ?? n)
  .replace(/\s+/g, ' ').trim();

/** English for comparison: lower case, contractions expanded, no punctuation, digits as words, mum→mom etc. */
export const normalizeEnglish = (s: string): string => {
  let t = s.toLowerCase().replace(/[’‘`]/g, "'");
  for (const [re, rep] of EN_CONTRACTIONS) t = t.replace(re, rep);
  t = t.replace(/[^a-z0-9' ]+/g, ' ').replace(/'/g, '').replace(/\b\d+\b/g, n => EN_DIGITS[n] ?? n);
  return t.split(/\s+/).filter(Boolean).map(w => EN_SYNONYMS[w] ?? w).join(' ');
};

export const normalizeText = (s: string, lang: PracticeLang) => (lang === 'ar' ? normalizeArabic(s) : normalizeEnglish(s));
export const tokens = (s: string, lang: PracticeLang) => normalizeText(s, lang).split(' ').filter(Boolean);

/** Key for the word-meaning map / word audio (one caption word, as displayed). */
export const wordKey = (w: string, lang: PracticeLang) => (lang === 'ar'
  ? normalizeArabic(w).replace(/\s+/g, '')
  : w.toLowerCase().replace(/[’‘`]/g, "'").replace(/[^a-z']/g, ''));

/** Caption words exactly as displayed (punctuation stripped from the ends). */
export const displayWords = (s: string) => s.split(/\s+/).map(w => w.replace(/^[«"(]+|[،؟!.,:;؛"»)?]+$/g, '')).filter(Boolean);

/** FNV-1a 32-bit over UTF-16 code units (matches tools/gen_words.py). */
export const fnv1a = (s: string): string => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
};
export const wordAudioUrl = (w: string, lang: PracticeLang) => `/sara-videos/words/${lang}-${fnv1a(wordKey(w, lang))}.mp3`;
export const lineAudioUrl = (sceneId: string, line: number, lang: PracticeLang) => `/sara-videos/lines/${sceneId}-${line}${lang}.mp3`;

const editDistance = (a: string, b: string): number => {
  const dp = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0]; dp[0] = i;
    for (let j = 1; j <= b.length; j++) { const tmp = dp[j]; dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = tmp; }
  }
  return dp[b.length];
};
/** Same word, allowing one slip in longer words (speech engines often drop or swap a letter). */
const sameWord = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 4 && editDistance(a, b) <= 1);

export interface SpeechScore { stars: 0 | 1 | 2 | 3; ratio: number; missing: string[] }
/** Compare what she said with the sentence: in-order word matches (LCS) / sentence words → 0–3 stars. */
export const scoreSpeech = (target: string, heard: string, lang: PracticeLang): SpeechScore => {
  const t = tokens(target, lang); const h = tokens(heard, lang);
  if (!t.length) return { stars: 0, ratio: 0, missing: [] };
  const dp = Array.from({ length: t.length + 1 }, () => new Array<number>(h.length + 1).fill(0));
  for (let i = 1; i <= t.length; i++) for (let j = 1; j <= h.length; j++) dp[i][j] = sameWord(t[i - 1], h[j - 1]) ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  const matched = new Set<number>();
  for (let i = t.length, j = h.length; i > 0 && j > 0;) {
    if (sameWord(t[i - 1], h[j - 1]) && dp[i][j] === dp[i - 1][j - 1] + 1) { matched.add(i - 1); i--; j--; } else if (dp[i - 1][j] >= dp[i][j - 1]) i--; else j--;
  }
  const ratio = dp[t.length][h.length] / t.length;
  const stars = (ratio >= 0.85 ? 3 : ratio >= 0.6 ? 2 : ratio >= 0.3 ? 1 : 0) as SpeechScore['stars'];
  return { stars, ratio, missing: t.filter((_, i) => !matched.has(i)) };
};
/** Best score over the recogniser's alternatives. */
export const scoreBest = (target: string, heard: string[], lang: PracticeLang): SpeechScore =>
  heard.reduce<SpeechScore>((best, h) => { const s = scoreSpeech(target, h, lang); return s.ratio > best.ratio ? s : best; }, { stars: 0, ratio: 0, missing: tokens(target, lang) });

export const speechFeedback = (stars: number, lang: 'ar' | 'en') => {
  const ar = ['قربتِ! استمعي مرة ثانية وجرّبي 💛', 'بداية حلوة! ردّديها مرة ثانية 🌱', 'أحسنتِ! باقي كلمة أو كلمتين ✨', 'ممتاز! نطقتِها كاملة 🌟'];
  const en = ['Nearly! Listen once more and try again 💛', 'Nice start! Say it once more 🌱', 'Well done! Just a word or two left ✨', 'Excellent! You said all of it 🌟'];
  return (lang === 'en' ? en : ar)[Math.max(0, Math.min(3, stars))];
};

export interface Tile { id: number; text: string }
/** Shuffle the words into tiles; never returns the original order when there are 2+ different words. */
export const shuffleWords = (words: string[], rng: () => number = Math.random): Tile[] => {
  const tiles = words.map((text, id) => ({ id, text }));
  for (let i = tiles.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [tiles[i], tiles[j]] = [tiles[j], tiles[i]]; }
  if (new Set(words).size > 1 && tiles.every((t, i) => t.text === words[i])) tiles.push(tiles.shift()!);
  return tiles;
};
/** Placed tiles spell the sentence (duplicates of the same word are interchangeable). */
export const isOrderCorrect = (placed: Tile[], words: string[]) => placed.length === words.length && placed.every((t, i) => t.text === words[i]);

/** 3 choices: the correct line + 2 distractors from other scenes (same category first), shuffled. */
export const pickChoices = <T extends { id: string; cat: string }>(scene: T, all: T[], text: (s: T) => string, rng: () => number = Math.random): T[] => {
  const pool = all.filter(s => s.id !== scene.id && text(s) !== text(scene));
  const same = pool.filter(s => s.cat === scene.cat); const other = pool.filter(s => s.cat !== scene.cat);
  const pick = (arr: T[], n: number) => { const a = arr.slice(); const out: T[] = []; while (a.length && out.length < n) out.push(a.splice(Math.floor(rng() * a.length), 1)[0]); return out; };
  const d = pick(same, 1); d.push(...pick(other.concat(same.filter(s => !d.includes(s))), 2 - d.length));
  const choices = [scene, ...d];
  for (let i = choices.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [choices[i], choices[j]] = [choices[j], choices[i]]; }
  return choices;
};

/* ───────── «نجمة لكل موقف» — local, per signed-in user ───────── */
export interface SceneStars { watched?: boolean; quiz?: boolean; order?: boolean; repeat?: number; role?: number }
export type StarsMap = Record<string, SceneStars>;
type KV = { getItem(k: string): string | null; setItem(k: string, v: string): void };
const ls = (): KV | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };
export const starsKey = (uid?: string | null) => `saraVideoStars:v1:${uid || 'guest'}`;
/** 0–3: ⭐ watched to the end · ⭐ quiz or word order right · ⭐ said it well (repeat / my turn ≥ 2 stars). */
export const masteryStars = (r?: SceneStars): number => (r ? Math.min(3, (r.watched ? 1 : 0) + (r.quiz || r.order ? 1 : 0) + (Math.max(r.repeat || 0, r.role || 0) >= 2 ? 1 : 0)) : 0);
export const readStars = (uid?: string | null, store: KV | null = ls()): StarsMap => {
  try { const v = store?.getItem(starsKey(uid)); const o = v ? JSON.parse(v) : {}; return o && typeof o === 'object' ? o as StarsMap : {}; } catch { return {}; }
};
/** Merge a result (booleans stay true, scores keep the best) and save. */
export const saveSceneStars = (uid: string | null | undefined, sceneId: string, patch: SceneStars, store: KV | null = ls()): StarsMap => {
  const all = readStars(uid, store); const cur = all[sceneId] || {};
  const next: SceneStars = {
    watched: cur.watched || patch.watched || undefined, quiz: cur.quiz || patch.quiz || undefined, order: cur.order || patch.order || undefined,
    repeat: Math.max(cur.repeat || 0, patch.repeat || 0) || undefined, role: Math.max(cur.role || 0, patch.role || 0) || undefined,
  };
  all[sceneId] = JSON.parse(JSON.stringify(next));
  try { store?.setItem(starsKey(uid), JSON.stringify(all)); } catch { /* quota / private mode */ }
  return all;
};
