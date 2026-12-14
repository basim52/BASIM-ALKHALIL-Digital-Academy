/**
 * 📖🗣️ «القراءة والتعبير» — pure helpers (no React, no Firebase):
 *  • the «اقرأ معي» word scorer: what the browser's SpeechRecognition heard vs. the story text, word by word
 *    (case, punctuation, contractions, numbers and common homophones are forgiven);
 *  • the section's own progress, saved under a NEW additive localStorage key sara_reading_expression_v1_<uid>.
 *    Never touches XP, certificates, lesson progress, other Sara keys or Firestore.
 */

/* ───────── normalisation ───────── */
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const ORDINALS: Record<string, string> = { '1st': 'first', '2nd': 'second', '3rd': 'third', '4th': 'fourth', '5th': 'fifth', '6th': 'sixth', '7th': 'seventh', '8th': 'eighth', '9th': 'ninth', '10th': 'tenth' };

/** 0–9999 as English words ("21" → "twenty one", "100" → "one hundred"); larger numbers stay digits. */
export const numberToWords = (n: number): string => {
  if (!Number.isInteger(n) || n < 0 || n > 9999) return String(n);
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
  if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + numberToWords(n % 100) : '');
  return numberToWords(Math.floor(n / 1000)) + ' thousand' + (n % 1000 ? ' ' + numberToWords(n % 1000) : '');
};

const CONTRACTIONS: [RegExp, string][] = [
  [/\bwon't\b/g, 'will not'], [/\bcan't\b/g, 'can not'], [/\bcannot\b/g, 'can not'], [/\bshan't\b/g, 'shall not'], [/\bain't\b/g, 'is not'],
  [/\blet's\b/g, 'let us'], [/\bi'm\b/g, 'i am'],
  [/\b([a-z]+)n't\b/g, '$1 not'],
  [/\b(i|you|we|they|he|she|it|that|there|what|who)'ll\b/g, '$1 will'],
  [/\b(you|we|they|what|who|there)'re\b/g, '$1 are'],
  [/\b(i|you|we|they|could|would|should|might|must)'ve\b/g, '$1 have'],
  [/\b(i|you|we|they|he|she|it)'d\b/g, '$1 would'],
  [/\b(it|he|she|that|there|what|who|where|here|how)'s\b/g, '$1 is'],
];
const SYNONYMS: Record<string, string> = { mum: 'mom', mommy: 'mom', mummy: 'mom', mama: 'mom', daddy: 'dad', ok: 'okay', mr: 'mister', neighbour: 'neighbor', colour: 'color', favourite: 'favorite', grey: 'gray' };

/** Normalised comparison tokens for any English text ("Don't worry, it's 30!" → do not worry it is thirty). */
export const readingTokens = (s: string): string[] => {
  let t = String(s || '').toLowerCase().replace(/[’‘`´]/g, "'");
  for (const [re, rep] of CONTRACTIONS) t = t.replace(re, rep);
  t = t.replace(/(\d),(\d{3})\b/g, '$1$2')
    .replace(/\b(\d+)(st|nd|rd|th)\b/g, m => ORDINALS[m] ?? m.replace(/\D/g, ''))
    .replace(/\b\d+\b/g, d => numberToWords(Number(d)))
    .replace(/[^a-z0-9' ]+/g, ' ').replace(/'/g, '');
  return t.split(/\s+/).filter(Boolean).map(w => SYNONYMS[w] ?? w);
};

const HOMOPHONES = [
  ['to', 'two', 'too'], ['for', 'four'], ['there', 'their', 'theyre'], ['see', 'sea'], ['son', 'sun'], ['eight', 'ate'], ['one', 'won'],
  ['by', 'buy', 'bye'], ['no', 'know'], ['right', 'write'], ['here', 'hear'], ['blue', 'blew'], ['red', 'read'], ['new', 'knew'],
  ['meat', 'meet'], ['week', 'weak'], ['flour', 'flower'], ['tail', 'tale'], ['dear', 'deer'], ['pair', 'pear'], ['night', 'knight'],
  ['i', 'eye'], ['be', 'bee'], ['would', 'wood'], ['made', 'maid'], ['hole', 'whole'], ['ball', 'bawl'], ['wait', 'weight'],
];
const HOMO = new Map<string, number>(); HOMOPHONES.forEach((g, i) => g.forEach(w => HOMO.set(w, i)));

const editDistance = (a: string, b: string): number => {
  const dp = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0]; dp[0] = i;
    for (let j = 1; j <= b.length; j++) { const tmp = dp[j]; dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = tmp; }
  }
  return dp[b.length];
};

/** Same word for reading purposes: exact, a homophone, or a small recognition slip on a longer word (eggs/egg, mishmish/mishmesh; never name/game). */
export const sameWord = (target: string, heard: string): boolean => {
  if (target === heard) return true;
  const ga = HOMO.get(target); if (ga !== undefined && ga === HOMO.get(heard)) return true;
  if (target + 's' === heard || heard + 's' === target) return target.length >= 3 && heard.length >= 3; // egg / eggs
  const len = Math.max(target.length, heard.length);
  if (Math.min(target.length, heard.length) < 4) return false;
  const d = editDistance(target, heard);
  return len >= 8 ? d <= 2 : len >= 5 ? d <= 1 : false; // short words must match exactly (name ≠ game)
};

/* ───────── story words + scoring ───────── */
export interface ReadingWord { index: number; raw: string; text: string; start: number; end: number; tokens: string[] }

/** Story words in display order with their character offsets (for highlighting) and comparison tokens. */
export const splitReadingWords = (text: string): ReadingWord[] => {
  const out: ReadingWord[] = []; const re = /\S+/g; let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const raw = m[0];
    const clean = raw.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '');
    out.push({ index: out.length, raw, text: clean || raw, start: m.index, end: m.index + raw.length, tokens: readingTokens(raw) });
  }
  return out;
};

/** Index of the word being spoken at a character offset (speech «boundary» events). */
export const wordAtChar = (words: ReadingWord[], charIndex: number): number => {
  let k = 0; for (const w of words) { if (w.start <= charIndex) k = w.index; else break; }
  return k;
};

export interface ReadingScore { words: { index: number; text: string; ok: boolean }[]; correct: number; total: number; ratio: number; stars: 0 | 1 | 2 | 3; heardCount: number }

export const starsForRatio = (ratio: number): 0 | 1 | 2 | 3 => (ratio >= 0.9 ? 3 : ratio >= 0.7 ? 2 : ratio >= 0.4 ? 1 : 0);

/**
 * Compare what was heard with the story, in order (longest common subsequence with forgiving word equality),
 * so a skipped or misread word turns orange while the rest still lines up. A display word is green only when
 * all of its tokens were heard ("don't" needs "do not" / "don't").
 */
export const scoreReading = (text: string, heard: string | string[]): ReadingScore => {
  const words = splitReadingWords(text);
  const target: { w: number; t: string }[] = [];
  words.forEach(w => w.tokens.forEach(t => target.push({ w: w.index, t })));
  const h = (Array.isArray(heard) ? heard.join(' ') : heard || '');
  const said = readingTokens(h).slice(0, 600);
  const n = target.length, m = said.length;
  const dp: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    dp[i][j] = sameWord(target[i].t, said[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  }
  const hit = new Array<boolean>(n).fill(false);
  for (let i = 0, j = 0; i < n && j < m;) {
    if (sameWord(target[i].t, said[j]) && dp[i][j] === dp[i + 1][j + 1] + 1) { hit[i] = true; i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++;
  }
  const okByWord = new Map<number, boolean>();
  target.forEach((x, i) => okByWord.set(x.w, (okByWord.get(x.w) ?? true) && hit[i]));
  const scored = words.filter(w => w.tokens.length).map(w => ({ index: w.index, text: w.text, ok: !!okByWord.get(w.index) }));
  const correct = scored.filter(w => w.ok).length; const total = scored.length;
  const ratio = total ? correct / total : 0;
  return { words: scored, correct, total, ratio, stars: m ? starsForRatio(ratio) : 0, heardCount: m };
};

/** Split a story into sentences (spoken one at a time so long texts never get cut off), keeping offsets. */
export const splitSentences = (text: string): { text: string; start: number }[] => {
  const out: { text: string; start: number }[] = []; const re = /[^.!?]+[.!?]+["”]?\s*|[^.!?]+$/g; let m: RegExpExecArray | null;
  while ((m = re.exec(text))) { const t = m[0].trim(); if (t) out.push({ text: t, start: m.index + (m[0].length - m[0].trimStart().length) }); }
  return out;
};

/** Arabic letters never go to the English voice (owner's rule: spoken audio is English only). */
export const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
export const isSpeakableEnglish = (s: string) => !!s && /[A-Za-z]/.test(s) && !ARABIC_RE.test(s);

/* ───────── progress (new additive key) ───────── */
type KV = { getItem(k: string): string | null; setItem(k: string, v: string): void };
const ls = (): KV | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };

export interface ReadProgress { best: number; last: number; tries: number; at: number }
export interface DescribeProgress { count: number; words: string[]; at: number }
export interface ReadingExpressionState { v: 1; read: Record<string, ReadProgress>; describe: Record<string, DescribeProgress> }

export const READING_EXPRESSION_KEY_PREFIX = 'sara_reading_expression_v1_';
export const readingExpressionKey = (uid?: string | null) => READING_EXPRESSION_KEY_PREFIX + (uid || 'guest');

export const readReadingExpression = (uid?: string | null, store: KV | null = ls()): ReadingExpressionState => {
  try {
    const o = JSON.parse(store?.getItem(readingExpressionKey(uid)) || 'null');
    if (o && typeof o === 'object') return { v: 1, read: o.read && typeof o.read === 'object' ? o.read : {}, describe: o.describe && typeof o.describe === 'object' ? o.describe : {} };
  } catch { /* ignore */ }
  return { v: 1, read: {}, describe: {} };
};
const save = (uid: string | null | undefined, s: ReadingExpressionState, store: KV | null) => { try { store?.setItem(readingExpressionKey(uid), JSON.stringify(s)); } catch { /* quota / private mode */ } return s; };

/** One «اقرأ معي» attempt: keeps the best stars, the last result and the number of tries. */
export const saveReadResult = (uid: string | null | undefined, storyId: string, stars: number, now = Date.now(), store: KV | null = ls()): ReadingExpressionState => {
  const s = readReadingExpression(uid, store);
  const st = Math.max(0, Math.min(3, Math.round(Number(stars) || 0)));
  const cur = s.read[storyId];
  s.read[storyId] = { best: Math.max(cur?.best || 0, st), last: st, tries: (cur?.tries || 0) + 1, at: now };
  return save(uid, s, store);
};

/** One «صِف الصورة» reply from Sara: counts descriptions and remembers the new words (max 20, no duplicates). */
export const saveDescribeResult = (uid: string | null | undefined, pictureId: string, newWord: string, now = Date.now(), store: KV | null = ls()): ReadingExpressionState => {
  const s = readReadingExpression(uid, store);
  const cur = s.describe[pictureId] || { count: 0, words: [], at: now };
  const w = String(newWord || '').trim().slice(0, 40);
  const words = w && !cur.words.some(x => x.toLowerCase() === w.toLowerCase()) ? [...cur.words, w].slice(-20) : cur.words;
  s.describe[pictureId] = { count: cur.count + 1, words, at: now };
  return save(uid, s, store);
};

export const readingSummary = (s: ReadingExpressionState) => ({
  storiesRead: Object.keys(s.read).length,
  stars: Object.values(s.read).reduce((n, r) => n + (r.best || 0), 0),
  picturesDescribed: Object.keys(s.describe).length,
  newWords: Object.values(s.describe).reduce((n, d) => n + d.words.length, 0),
});
