/**
 * «المرشد» answer key (M1). Pure and dependency-free: imported by the server as native ESM and by the build script.
 * The server never trusts a correctIndex sent by the device. For every homework task it looks the question up in an
 * index built from the public lesson data (lessonId + prompt) and works out the right option itself.
 */
import type { ChoiceQ } from './core.js';

/** [canonical options, canonical correct index] */
export type KeyEntry = [string[], number];
/** questionKey(lessonId, promptAr, promptEn) → every lesson question with that id/prompt (prompts can repeat with different options). */
export type AnswerKeyIndex = Record<string, KeyEntry[]>;

/** 53-bit string hash (cyrb53). Keeps the generated index small; entries are still checked option-by-option. */
export function hash53(str: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
export const questionKey = (lessonId: string, promptAr: string, promptEn = '') => hash53(`${lessonId}|${promptAr}|${promptEn || ''}`);

/** Build the index from lessons ({ lessonId, questions }). Deterministic order → stable generated file. */
export function buildAnswerKeyIndex(lessons: { lessonId: string; questions: ChoiceQ[] }[]): AnswerKeyIndex {
  const out: AnswerKeyIndex = {};
  for (const l of lessons) for (const q of l.questions) {
    if (!q || !Array.isArray(q.options) || !Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex >= q.options.length) continue;
    const k = questionKey(l.lessonId, String(q.promptAr ?? ''), q.promptEn ? String(q.promptEn) : '');
    const entry: KeyEntry = [q.options.map(String), q.correctIndex];
    const list = (out[k] = out[k] || []);
    if (!list.some(e => e[1] === entry[1] && e[0].length === entry[0].length && e[0].every((o, i) => o === entry[0][i]))) list.push(entry);
  }
  return out;
}

/**
 * The right option index inside the options the device sent, decided from the lesson data only.
 * null when the question is unknown, the options are not a subset of a real question's options, the right
 * answer is missing, options repeat, or two real questions disagree (ambiguous). The device's correctIndex is ignored.
 */
export function verifiedCorrectIndex(index: AnswerKeyIndex, t: { lessonId: string; promptAr: string; promptEn?: string; options: string[] }): number | null {
  const list = index[questionKey(t.lessonId, t.promptAr, t.promptEn || '')];
  if (!list || !list.length) return null;
  if (new Set(t.options).size !== t.options.length) return null;
  const found = new Set<number>();
  for (const [opts, ci] of list) {
    if (!t.options.every(o => opts.includes(o))) continue;
    const at = t.options.indexOf(opts[ci]);
    if (at >= 0) found.add(at);
  }
  return found.size === 1 ? [...found][0] : null;
}
