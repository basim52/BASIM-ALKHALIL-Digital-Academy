import type { SaraTrack } from './foundations';
import { ADVANCED_P2_U1 } from './advancedP2U1';
import { ADVANCED_P2_U2 } from './advancedP2U2';

/**
 * Advanced grammar — Part 2 (continues the 150 lessons of ADVANCED_TRACK: foundations 30 + B1–C2 120).
 * New structures not covered in Part 1, taught with new formats (sentence building, error detective, story scenes,
 * transform & unit challenges) on the same lesson page, board, «اسأل سارة» and «حاور سارة».
 * Batch 1: units 1–2 (30 lessons). Units 3–4 are planned (docs/sara-advanced-grammar-part2.md).
 */
export const ADVANCED_PART2_TRACK: SaraTrack = {
  id: 'advanced_p2',
  titleAr: 'القواعد المتقدمة — الجزء الثاني',
  titleEn: 'Advanced Grammar — Part 2',
  levels: [
    { id: 'u1', titleAr: 'الوحدة ١: ورشة بناء الجمل', titleEn: 'Unit 1: Sentence Workshop' },
    { id: 'u2', titleAr: 'الوحدة ٢: مخبر الأخطاء وقصص القواعد', titleEn: 'Unit 2: Error Detective & Grammar Stories' }
  ],
  lessons: [...ADVANCED_P2_U1, ...ADVANCED_P2_U2]
};
