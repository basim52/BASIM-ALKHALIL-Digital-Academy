/**
 * 🗺️ «عمر والمفتاح الذهبي» — chapter order/unlock helpers for the 10 «اقرأ معي» chapters (pure, no React).
 * Chapter i+1 opens once chapter i has at least one star. The highest chapter ever opened is remembered under a NEW
 * additive localStorage key sara_reading_adventure_v1_<uid>, so a chapter never locks again. Existing progress keys,
 * XP, certificates and scoring are never touched; this file only reads the reading progress.
 */
import type { ReadingExpressionState } from './saraReadingExpression';

export const ADVENTURE_KEY_PREFIX = 'sara_reading_adventure_v1_';
export const adventureKey = (uid?: string | null) => ADVENTURE_KEY_PREFIX + (uid || 'guest');

type KV = Pick<Storage, 'getItem' | 'setItem'>;
const ls = (): KV | null => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } };

export interface AdventureMarker { v: 1; opened: number; finished: boolean }

const clampOpen = (n: unknown, total: number) => Math.max(1, Math.min(total, Math.floor(Number(n)) || 1));

export const readAdventureMarker = (uid: string | null | undefined, total: number, store: KV | null = ls()): AdventureMarker => {
  try {
    const o = JSON.parse(store?.getItem(adventureKey(uid)) || 'null');
    if (o && typeof o === 'object') return { v: 1, opened: clampOpen(o.opened, total), finished: o.finished === true };
  } catch { /* ignore */ }
  return { v: 1, opened: 1, finished: false };
};

/** How many chapters are open right now (>= 1): consecutive finished chapters + 1, never lower than the saved marker. */
export const chaptersOpen = (ids: string[], prog: ReadingExpressionState, marker: AdventureMarker): number => {
  let k = 0;
  while (k < ids.length && (prog.read[ids[k]]?.best || 0) >= 1) k++;
  return Math.max(1, Math.min(ids.length, Math.max(k + 1, marker.opened)));
};
export const chapterDone = (id: string, prog: ReadingExpressionState) => (prog.read[id]?.best || 0) >= 1;
export const adventureFinished = (ids: string[], prog: ReadingExpressionState, marker: AdventureMarker) => marker.finished || (ids.length > 0 && ids.every(id => chapterDone(id, prog)));

/** Remember the furthest open chapter (and a finished adventure). Returns the marker; safe if storage is unavailable. */
export const syncAdventureMarker = (uid: string | null | undefined, ids: string[], prog: ReadingExpressionState, store: KV | null = ls()): AdventureMarker => {
  const cur = readAdventureMarker(uid, ids.length, store);
  const next: AdventureMarker = { v: 1, opened: chaptersOpen(ids, prog, cur), finished: adventureFinished(ids, prog, cur) };
  if (next.opened !== cur.opened || next.finished !== cur.finished) { try { store?.setItem(adventureKey(uid), JSON.stringify(next)); } catch { /* quota / private mode */ } }
  return next;
};
