import { arabicNumberWords } from '../../src/lib/parentGate';
/** Preview/test helper: the number a parent would type for a gate written in words. */
export const parentGateWordsToNumber = (words: string) => { for (let i = 100; i < 1000; i++) if (arabicNumberWords(i) === words) return i; return -1; };
