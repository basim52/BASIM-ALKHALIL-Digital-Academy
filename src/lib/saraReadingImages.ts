/**
 * 🖼️ «اقرأ معي» sentence pictures — pure helpers (no React). One picture per story sentence, stored as
 * /sara-reading/stories/<storyId>/<n>.webp where n is the index of the sentence from splitSentences().
 * Display only: scoring, speech and progress live in saraReadingExpression.ts and are untouched.
 */
import { readingTokens, splitSentences, type ReadingWord } from './saraReadingExpression';

export const storyImageUrl = (storyId: string, sentenceIdx: number) => '/sara-reading/stories/' + storyId + '/' + sentenceIdx + '.webp';

/** Sentence index for each story word (by character offset). */
export const sentenceOfWords = (text: string, words: ReadingWord[]): number[] => {
  const ss = splitSentences(text);
  return words.map(w => { let k = 0; for (let i = 0; i < ss.length; i++) if (ss[i].start <= w.start) k = i; else break; return k; });
};

/** Which sentence the child has reached after saying heardTokens comparison tokens (live recognition text). */
export const sentenceForHeardTokens = (words: ReadingWord[], wordSentence: number[], heardTokens: number): number => {
  if (!words.length) return 0;
  let acc = 0;
  for (const w of words) { acc += w.tokens.length; if (acc >= heardTokens) return wordSentence[w.index] ?? 0; }
  return wordSentence[words.length - 1] ?? 0;
};
export const heardTokenCount = (heard: string) => readingTokens(heard).length;
