/**
 * 🧠 مراجعة ذكية — a tiny Leitner / SM-2-style spaced-repetition deck for Sara (local only, per signed-in user).
 * Cards come from the student's word notebook, from words she missed in exercises (logged here), and — when
 * the deck is still empty — from the vocabulary of the 3D video clips she watched.
 * Intervals: 1 day → 3 days → 7 days → 14 days. Additive storage key only (sara_srs_v1_<uid>);
 * never touches progress, XP, certificates or Firestore.
 */
import { SARA_VIDEO_SCENES } from '../data/saraVideoScenes';
import { EN_WORD_MEANING } from '../data/saraVideoWords';
import { displayWords, readStars, wordKey } from './saraVideoPractice';

export type SrsSource = 'notebook' | 'mistake' | 'video';
export type SrsRating = 'easy' | 'hard' | 'forgot';
export interface SrsCard {
  id: string;            // normalised English word
  word: string;          // as shown
  meaning?: string;      // Arabic meaning when known
  context?: string;      // sentence it came from
  source: SrsSource;
  box: number;           // 0 = new · 1 = 1 day · 2 = 3 days · 3 = 7 days · 4 = 14 days
  due: number;           // ms epoch
  reps: number;
  lapses: number;
  addedAt: number;
  lastAt?: number;
}
export interface SrsDeck { v: 1; cards: Record<string, SrsCard> }

export const DAY = 24 * 60 * 60 * 1000;
/** Days until the next review for each box (box 0 = a new card, reviewed today). */
export const SRS_INTERVAL_DAYS = [0, 1, 3, 7, 14] as const;
export const SRS_MAX_BOX = 4;
/** A card counts as "mastered" once it reached the 7-day box. */
export const SRS_MASTERED_BOX = 3;

type KV = { getItem(k: string): string | null; setItem(k: string, v: string): void };
const ls = (): KV | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };
export const srsKey = (uid?: string | null) => `sara_srs_v1_${uid || 'guest'}`;

export const cardId = (w: string) => wordKey(w, 'en');

export const readDeck = (uid?: string | null, store: KV | null = ls()): SrsDeck => {
  try { const o = JSON.parse(store?.getItem(srsKey(uid)) || 'null'); if (o && typeof o === 'object' && o.cards && typeof o.cards === 'object') return { v: 1, cards: o.cards }; } catch { /* ignore */ }
  return { v: 1, cards: {} };
};
export const saveDeck = (uid: string | null | undefined, deck: SrsDeck, store: KV | null = ls()) => { try { store?.setItem(srsKey(uid), JSON.stringify(deck)); } catch { /* quota / private mode */ } return deck; };

export const meaningOf = (w: string): string | undefined => EN_WORD_MEANING[cardId(w)];

/** Short function words are not worth a flashcard. */
const STOP = new Set(['a', 'an', 'the', 'to', 'of', 'and', 'or', 'is', 'am', 'are', 'it', 'i', 'you', 'me', 'my', 'we', 'he', 'she', 'in', 'on', 'at', 'for', 'with', 'do', 'be', 'so', 'oh', 'yes', 'no', 'its', 'im', 'your', 'our', 'can', 'will', 'this', 'that']);
export const usefulWord = (w: string) => { const k = cardId(w); return k.length >= 3 && !STOP.has(k.replace(/'/g, '')); };

export interface NewWord { word: string; meaning?: string; context?: string }
/** Add words that are not in the deck yet (due now). Existing cards are kept as they are. */
export const addWords = (uid: string | null | undefined, words: NewWord[], source: SrsSource, now = Date.now(), store: KV | null = ls()): SrsDeck => {
  const deck = readDeck(uid, store); let changed = false;
  for (const n of words) {
    const id = cardId(n.word); if (!id || deck.cards[id]) continue;
    deck.cards[id] = { id, word: n.word.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, '') || n.word, meaning: n.meaning || meaningOf(n.word), context: n.context, source, box: 0, due: now, reps: 0, lapses: 0, addedAt: now };
    changed = true;
  }
  return changed ? saveDeck(uid, deck, store) : deck;
};

/**
 * Lightweight, non-breaking mistake logger: call it whenever a student misses a word in an exercise.
 * A known card goes back to box 1 (due tomorrow at the latest); an unknown word becomes a new card due now.
 */
export const logMistakeWords = (uid: string | null | undefined, words: string[], context?: string, now = Date.now(), store: KV | null = ls()): SrsDeck => {
  const deck = readDeck(uid, store); let changed = false;
  for (const w of words) {
    if (!usefulWord(w)) continue;
    const id = cardId(w); const c = deck.cards[id];
    if (c) { if (c.box > 1) { c.box = 1; c.due = Math.min(c.due, now + DAY); c.lapses += 1; changed = true; } continue; }
    deck.cards[id] = { id, word: w.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, '') || w, meaning: meaningOf(w), context, source: 'mistake', box: 0, due: now, reps: 0, lapses: 1, addedAt: now };
    changed = true;
  }
  return changed ? saveDeck(uid, deck, store) : deck;
};

/** One missed word/phrase with its known Arabic meaning (vocabulary / daily-life exercises). */
export const logMistakeWord = (uid: string | null | undefined, word: string, meaning?: string, context?: string, now = Date.now(), store: KV | null = ls()): SrsDeck => {
  const id = cardId(word); if (!id || id.length < 2) return readDeck(uid, store);
  const deck = readDeck(uid, store); const c = deck.cards[id];
  if (c) { if (c.box > 1) { c.box = 1; c.due = Math.min(c.due, now + DAY); c.lapses += 1; } if (!c.meaning && meaning) c.meaning = meaning; return saveDeck(uid, deck, store); }
  deck.cards[id] = { id, word: word.trim(), meaning: meaning || meaningOf(word), context, source: 'mistake', box: 0, due: now, reps: 0, lapses: 1, addedAt: now };
  return saveDeck(uid, deck, store);
};

/** Pure scheduling step (Leitner boxes with SM-2-like grading). */
export const scheduleCard = (c: SrsCard, rating: SrsRating, now = Date.now()): SrsCard => {
  let box = c.box;
  if (rating === 'easy') box = Math.min(SRS_MAX_BOX, box + 1);
  else if (rating === 'hard') box = Math.max(1, box);
  else box = 1;
  return { ...c, box, due: now + SRS_INTERVAL_DAYS[box] * DAY, reps: c.reps + 1, lapses: c.lapses + (rating === 'forgot' ? 1 : 0), lastAt: now };
};
export const reviewCard = (uid: string | null | undefined, id: string, rating: SrsRating, now = Date.now(), store: KV | null = ls()): SrsCard | null => {
  const deck = readDeck(uid, store); const c = deck.cards[id]; if (!c) return null;
  const next = scheduleCard(c, rating, now); deck.cards[id] = next; saveDeck(uid, deck, store); return next;
};

/** Due cards, mistakes first, then the most overdue. */
export const dueCards = (deck: SrsDeck, now = Date.now()): SrsCard[] => Object.values(deck.cards)
  .filter(c => c.due <= now)
  .sort((a, b) => (a.source === 'mistake' ? 0 : 1) - (b.source === 'mistake' ? 0 : 1) || a.due - b.due || a.addedAt - b.addedAt);

export interface SrsStats { total: number; due: number; mastered: number; learning: number; fresh: number; masteredThisWeek: number; reviewedThisWeek: number }
export const deckStats = (deck: SrsDeck, now = Date.now()): SrsStats => {
  const all = Object.values(deck.cards); const weekAgo = now - 7 * DAY;
  return {
    total: all.length,
    due: all.filter(c => c.due <= now).length,
    mastered: all.filter(c => c.box >= SRS_MASTERED_BOX).length,
    learning: all.filter(c => c.box > 0 && c.box < SRS_MASTERED_BOX).length,
    fresh: all.filter(c => c.box === 0).length,
    masteredThisWeek: all.filter(c => c.box >= SRS_MASTERED_BOX && (c.lastAt || 0) >= weekAgo).length,
    reviewedThisWeek: all.filter(c => (c.lastAt || 0) >= weekAgo).length,
  };
};

/** Useful words (with meanings) from one 3D video clip. */
export const sceneWords = (sceneId: string): NewWord[] => {
  const s = SARA_VIDEO_SCENES.find(x => x.id === sceneId); if (!s) return [];
  const seen = new Set<string>(); const out: NewWord[] = [];
  for (const l of s.lines) for (const w of displayWords(l.en)) {
    const id = cardId(w); if (!usefulWord(w) || seen.has(id)) continue; seen.add(id);
    out.push({ word: w, meaning: meaningOf(w), context: l.en });
  }
  return out;
};

/**
 * Make sure there is something to review: notebook words first, then (only while the deck is still empty)
 * words from watched clips — or the first clips when nothing was watched yet.
 */
export const seedDeck = (uid: string | null | undefined, notebookWords: string[] = [], now = Date.now(), store: KV | null = ls()): SrsDeck => {
  let deck = notebookWords.length ? addWords(uid, notebookWords.filter(usefulWord).map(w => ({ word: w })), 'notebook', now, store) : readDeck(uid, store);
  if (Object.keys(deck.cards).length) return deck;
  const stars = readStars(uid);
  const watched = SARA_VIDEO_SCENES.filter(s => stars[s.id]?.watched).slice(-4);
  const pool = (watched.length ? watched : SARA_VIDEO_SCENES.slice(0, 3)).flatMap(s => sceneWords(s.id));
  deck = addWords(uid, pool.slice(0, 12), 'video', now, store);
  return deck;
};
