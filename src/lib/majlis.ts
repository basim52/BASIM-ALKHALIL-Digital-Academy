/**
 * 🏡 مجلس سارة — local state + pure logic. Everything lives in localStorage under the `saraMajlis_v1:` prefix
 * (no Firestore, no XP, no lesson progress, no certificates).
 */
import { normalizeSpoken } from '../utils/speechAnswerCheck';
import { nearWordCredit } from '../utils/repeatMatch';
import { VOCAB_LESSONS } from '../data/saraTracks/vocabulary';
import LEXICON from '../data/spellingLexicon.json';
import { STORIES } from '../data/majlis/stories';
import type { MajlisLevel } from '../data/majlis/roleplays';
import type { MajlisLang } from './majlisLang';
export { LANG_EVT, readLang, saveLang, isEnOnly, type MajlisLang } from './majlisLang';

export const MAJLIS_PREFIX = 'saraMajlis_v1:';
export type LevelPick = MajlisLevel | 'all';
const k = (name: string) => MAJLIS_PREFIX + name;
export function readJSON<T>(name: string, fallback: T): T {
  try { const raw = localStorage.getItem(k(name)); return raw ? JSON.parse(raw) as T : fallback; } catch { return fallback; }
}
export function writeJSON(name: string, value: unknown) { try { localStorage.setItem(k(name), JSON.stringify(value)); } catch { /* storage full / blocked */ } }

/** Local calendar day number (so «today» flips at the student's midnight). */
export const dayNumber = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5);

export const readLevel = (): LevelPick => { const v = readJSON<string>('level', 'A1'); return (['A1', 'A2', 'B1', 'all'] as string[]).includes(v) ? v as LevelPick : 'A1'; };
export const saveLevel = (l: LevelPick) => writeJSON('level', l);
export const levelMatches = (pick: LevelPick, l: MajlisLevel) => pick === 'all' || pick === l;


// ───────────────────────── Smart review deck (Leitner boxes) ─────────────────────────
export type CardKind = 'word' | 'fix';
export type CardSource = 'story' | 'pron' | 'roleplay' | 'mission' | 'notebook' | 'starter';
export interface DeckCard {
  id: string; kind: CardKind;
  /** word: the English word · fix: the correct form */
  front: string;
  /** word: Arabic meaning ('' if unknown) · fix: the student's wrong form */
  back: string;
  note?: string; emoji?: string; example?: string;
  box: number; due: number; lapses: number; added: number; source: CardSource;
}
/** Days until the next review for each box (box 1 = tomorrow … box 5 = in 15 days). */
export const INTERVALS = [0, 1, 2, 4, 7, 15];
export const REVIEW_SECONDS = 300;
export const cardId = (kind: CardKind, front: string, back = '') => `${kind}:${front.trim().toLowerCase()}${kind === 'fix' ? `|${back.trim().toLowerCase()}` : ''}`;
export const readDeck = (): DeckCard[] => readJSON<DeckCard[]>('deck', []);
export const saveDeck = (d: DeckCard[]) => writeJSON('deck', d.slice(-600));

/** A mistake goes (back) into the deck: new cards start in box 1 and are due today; a known card drops back to box 1. */
export function addMistake(deck: DeckCard[], c: Omit<DeckCard, 'id' | 'box' | 'due' | 'lapses' | 'added'>, today = dayNumber()): DeckCard[] {
  const front = c.front.trim(); if (!front) return deck;
  const id = cardId(c.kind, front, c.back);
  const old = deck.find(x => x.id === id);
  if (old) return deck.map(x => x.id === id ? { ...x, box: 1, due: today, lapses: x.lapses + 1, back: x.back || c.back, note: c.note || x.note } : x);
  return [...deck, { ...c, front, id, box: 1, due: today, lapses: 1, added: today }];
}
export function gradeCard(deck: DeckCard[], id: string, ok: boolean, today = dayNumber()): DeckCard[] {
  return deck.map(c => {
    if (c.id !== id) return c;
    if (!ok) return { ...c, box: 1, due: today + 1, lapses: c.lapses + 1 };
    const box = Math.min(5, c.box + 1);
    return { ...c, box, due: today + INTERVALS[box] };
  });
}
export const dueCards = (deck: DeckCard[], today = dayNumber()) => deck.filter(c => c.due <= today).sort((a, b) => a.due - b.due || a.box - b.box || b.lapses - a.lapses);

const VOCAB_LEVEL: Record<MajlisLevel, string[]> = { A1: ['a'], A2: ['b'], B1: ['c', 'd'] };
export const vocabFor = (pick: LevelPick) => VOCAB_LESSONS.filter(l => pick === 'all' || VOCAB_LEVEL[pick].includes(l.levelId)).flatMap(l => l.words);
/** New words for a light deck: real words from Sara's vocabulary track at the student's level (rotates by day). */
export function starterCards(pick: LevelPick, n: number, deck: DeckCard[], today = dayNumber()): DeckCard[] {
  const pool = vocabFor(pick); if (!pool.length || n <= 0) return [];
  const have = new Set(deck.map(c => c.id)); const out: DeckCard[] = [];
  for (let i = 0; i < pool.length && out.length < n; i++) {
    const w = pool[(today * 7 + i) % pool.length];
    const id = cardId('word', w.en); if (have.has(id)) continue; have.add(id);
    out.push({ id, kind: 'word', front: w.en, back: w.ar, emoji: w.emoji, example: w.example, box: 0, due: today, lapses: 0, added: today, source: 'starter' });
  }
  return out;
}

export type ReviewQ =
  | { type: 'meaning'; card: DeckCard; prompt: string; options: string[]; correct: number }
  | { type: 'english'; card: DeckCard; prompt: string; options: string[]; correct: number }
  | { type: 'listen'; card: DeckCard; options: string[]; correct: number }
  | { type: 'fix'; card: DeckCard; options: string[]; correct: number };
const shuffle = <T,>(a: T[], rnd: () => number) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
/** One question per card: meaning (en→ar), English (ar→en), listen (hear → pick spelling) or fix (pick the correct form).
 *  English-only mode never shows Arabic options: meaning and Arabic-prompt cards become listen (hear the word, pick the spelling). */
export function buildReviewQ(card: DeckCard, pool: { en: string; ar: string }[], rnd: () => number = Math.random, lang: MajlisLang = 'all'): ReviewQ {
  if (card.kind === 'fix') {
    const opts = shuffle([card.front, card.back].filter((v, i, a) => v && a.indexOf(v) === i), rnd);
    return { type: 'fix', card, options: opts, correct: opts.indexOf(card.front) };
  }
  const others = shuffle(pool.filter(p => p.en.toLowerCase() !== card.front.toLowerCase()), rnd);
  const listen = (): ReviewQ => {
    const opts = shuffle([card.front, ...others.map(o => o.en).filter((v, i, a) => a.indexOf(v) === i).slice(0, 3)], rnd);
    return { type: 'listen', card, options: opts, correct: opts.indexOf(card.front) };
  };
  if (!card.back || lang === 'en') return listen();
  if (card.box >= 3 && rnd() < 0.5) {
    const opts = shuffle([card.front, ...others.map(o => o.en).filter((v, i, a) => a.indexOf(v) === i && v !== card.front).slice(0, 3)], rnd);
    return { type: 'english', card, prompt: card.back, options: opts, correct: opts.indexOf(card.front) };
  }
  const ars = others.map(o => o.ar).filter((v, i, a) => v && v !== card.back && a.indexOf(v) === i).slice(0, 3);
  const opts = shuffle([card.back, ...ars], rnd);
  return { type: 'meaning', card, prompt: card.front, options: opts, correct: opts.indexOf(card.back) };
}

export interface ReviewStats { lastDay: number; streak: number; sessions: number; best: number }
export const readReviewStats = (): ReviewStats => readJSON<ReviewStats>('review', { lastDay: 0, streak: 0, sessions: 0, best: 0 });
export function finishReviewDay(s: ReviewStats, correct: number, today = dayNumber()): ReviewStats {
  const streak = s.lastDay === today ? s.streak : s.lastDay === today - 1 ? s.streak + 1 : 1;
  const next = { lastDay: today, streak, sessions: s.sessions + 1, best: Math.max(s.best, correct) };
  writeJSON('review', next); return next;
}

// ───────────────────────── Arabic meaning lookup ─────────────────────────
let LOOKUP: Map<string, { ar: string; emoji?: string; example?: string }> | null = null;
export function lookupWord(en: string): { ar: string; emoji?: string; example?: string } | null {
  if (!LOOKUP) {
    LOOKUP = new Map();
    for (const [w, ar] of Object.entries(LEXICON as Record<string, string>)) LOOKUP.set(w.toLowerCase(), { ar });
    for (const l of VOCAB_LESSONS) for (const w of l.words) LOOKUP.set(w.en.toLowerCase(), { ar: w.ar, emoji: w.emoji, example: w.example });
    for (const s of STORIES) for (const w of s.words) LOOKUP.set(w.en.toLowerCase(), { ar: w.ar, emoji: w.emoji, example: w.example });
  }
  const key = en.trim().toLowerCase().replace(/[^a-z' -]/g, '');
  for (const v of [key, key.replace(/ies$/, 'y'), key.replace(/s$/, ''), key.replace(/es$/, ''), key.replace(/ed$/, ''), key.replace(/d$/, ''), key.replace(/ing$/, ''), key.replace(/ing$/, 'e')]) { const hit = LOOKUP.get(v); if (hit) return hit; }
  return null;
}

// ───────────────────────── Notebook (دفتر كلماتي) ─────────────────────────
export interface NoteWord { en: string; ar: string; example: string; emoji: string; img?: string; source: CardSource; added: number }
export const readNotebook = (): NoteWord[] => readJSON<NoteWord[]>('notebook', []);
export const saveNotebook = (n: NoteWord[]) => writeJSON('notebook', n.slice(-500));
export const inNotebook = (n: NoteWord[], en: string) => n.some(w => w.en.toLowerCase() === en.trim().toLowerCase());
export function addNote(n: NoteWord[], w: Omit<NoteWord, 'added'>, today = dayNumber()): NoteWord[] {
  const en = w.en.trim(); if (!en || inNotebook(n, en)) return n;
  return [{ ...w, en, added: today }, ...n];
}
export const removeNote = (n: NoteWord[], en: string) => n.filter(w => w.en.toLowerCase() !== en.toLowerCase());

// ───────────────────────── Stories / pronunciation / missions records ─────────────────────────
export type StoryRecord = Record<string, { score: number; total: number; day: number }>;
export const readStories = (): StoryRecord => readJSON<StoryRecord>('stories', {});
export const saveStoryResult = (id: string, score: number, total: number) => { const r = readStories(); const old = r[id]; r[id] = { score: Math.max(score, old?.score || 0), total, day: dayNumber() }; writeJSON('stories', r); return r; };
/** Today's story at a level: rotates through that level's stories by day. */
export function storyOfDay<T extends { level: MajlisLevel }>(list: T[], pick: LevelPick, today = dayNumber()): T {
  const pool = list.filter(s => levelMatches(pick, s.level)); return pool[today % pool.length] || list[0];
}

export type PronRecord = Record<string, number>; // item id → best stars (0..3)
export const readPron = (): PronRecord => readJSON<PronRecord>('pron', {});
export const savePronStars = (id: string, stars: number) => { const r = readPron(); r[id] = Math.max(stars, r[id] || 0); writeJSON('pron', r); return r; };

export interface MissionEntry { missionId: string; level: MajlisLevel; text: string; day: number; words: number; covered: boolean[]; corrected?: string; mistakes?: { wrong: string; right: string; reasonAr: string }[] }
export type MissionRecord = Record<string, MissionEntry>; // week key → entry
export const readMissions = (): MissionRecord => readJSON<MissionRecord>('missions', {});
export const saveMission = (week: string, e: MissionEntry) => { const r = readMissions(); r[week] = e; writeJSON('missions', r); return r; };

// ───────────────────────── Pronunciation marking ─────────────────────────
export type WordMark = { text: string; status: 'ok' | 'near' | 'miss' };
/** Marks each word of the target sentence against what the recognizer heard (LCS + near-sound credit). */
export function markWords(expected: string, heard: string): { marks: WordMark[]; accuracy: number } {
  const tokens = expected.split(/\s+/).filter(Boolean);
  const owners: number[] = []; const tgt: string[] = [];
  tokens.forEach((t, i) => normalizeSpoken(t).forEach(w => { tgt.push(w); owners.push(i); }));
  const h = normalizeSpoken(heard);
  const n = tgt.length, m = h.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = tgt[i] === h[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const st: ('ok' | 'near' | 'miss')[] = new Array(n).fill('miss');
  const usedH = new Set<number>();
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (tgt[i] === h[j] && dp[i][j] === 1 + dp[i + 1][j + 1]) { st[i] = 'ok'; usedH.add(j); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++;
  }
  // near-sound credit for a missed word against a leftover heard word nearby
  for (let a = 0; a < n; a++) {
    if (st[a] !== 'miss') continue;
    for (let b = 0; b < m; b++) { if (usedH.has(b)) continue; if (nearWordCredit(h[b], tgt[a]) > 0) { st[a] = 'near'; usedH.add(b); break; } }
  }
  const marks: WordMark[] = tokens.map((text, t) => {
    const mine = st.filter((_, x) => owners[x] === t);
    const status = !mine.length || mine.every(s => s === 'ok') ? 'ok' : mine.some(s => s !== 'miss') ? 'near' : 'miss';
    return { text, status };
  });
  const score = n ? st.reduce((s, v) => s + (v === 'ok' ? 1 : v === 'near' ? 0.5 : 0), 0) / n : 0;
  return { marks, accuracy: h.length ? score : 0 };
}
export const starsFor = (accuracy: number) => accuracy >= 0.9 ? 3 : accuracy >= 0.7 ? 2 : accuracy >= 0.4 ? 1 : 0;

// ───────────────────────── Mic consent (one-time, grown-up) ─────────────────────────
export const MIC_KEY = 'micConsent';
export const micConsented = () => readJSON<string>(MIC_KEY, '') === '1';
export const saveMicConsent = (on: boolean) => { if (on) writeJSON(MIC_KEY, '1'); else { try { localStorage.removeItem(k(MIC_KEY)); } catch { /* ignore */ } } };

// ───────────────────────── Sara's grammar check (existing /api/sara/grammar-check) ─────────────────────────
export interface GrammarResult { isCorrect: boolean; corrected: string; mistakes: { wrong: string; right: string; reasonAr: string }[] }
export async function saraGrammarCheck(sentence: string, level: string, lang: 'ar' | 'en' = 'ar'): Promise<GrammarResult | null> {
  const s = sentence.replace(/\s+/g, ' ').trim().slice(0, 400);
  if (s.length < 2 || !/[A-Za-z]/.test(s)) return null;
  try {
    const r = await fetch('/api/sara/grammar-check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sentence: s, level, lang }) });
    if (!r.ok) return null;
    const j = await r.json();
    if (!j || typeof j.corrected !== 'string' || !Array.isArray(j.mistakes)) return null;
    return { isCorrect: !!j.isCorrect, corrected: j.corrected, mistakes: j.mistakes };
  } catch { return null; }
}
/** Splits a long text into ≤400-char pieces on sentence ends (the grammar route takes up to 400 chars). */
export function chunkText(text: string, max = 400, limit = 3): string[] {
  const sents = text.replace(/\s+/g, ' ').trim().match(/[^.!?]+[.!?]*/g) || [];
  const out: string[] = []; let cur = '';
  for (const s of sents.map(x => x.trim()).filter(Boolean)) {
    if ((cur + ' ' + s).trim().length > max) { if (cur) out.push(cur); cur = s.slice(0, max); } else cur = (cur + ' ' + s).trim();
  }
  if (cur) out.push(cur);
  return out.slice(0, limit);
}
