import type { SaraTrack } from './foundations';
import { ADVANCED_P2_U1 } from './advancedP2U1';
import { ADVANCED_P2_U2 } from './advancedP2U2';
import { ADVANCED_P2_U3 } from './advancedP2U3';
import { ADVANCED_P2_U4 } from './advancedP2U4';

/**
 * Advanced grammar — Part 2 (continues the 150 lessons of ADVANCED_TRACK: foundations 30 + B1–C2 120).
 * New structures not covered in Part 1, taught with new formats (sentence building, error detective, story scenes,
 * transform & unit challenges) on the same lesson page, board, «اسأل سارة» and «حاور سارة».
 * Units 1–4 (60 lessons); plan in docs/sara-advanced-grammar-part2.md. Opens only after Part 1 is completed (gated additively in SaraTracksHub).
 */
export const ADVANCED_PART2_TRACK: SaraTrack = {
  id: 'advanced_p2',
  titleAr: 'القواعد المتقدمة — الجزء الثاني',
  titleEn: 'Advanced Grammar — Part 2',
  levels: [
    { id: 'u1', titleAr: 'الوحدة ١: ورشة بناء الجمل', titleEn: 'Unit 1: Sentence Workshop' },
    { id: 'u2', titleAr: 'الوحدة ٢: مخبر الأخطاء وقصص القواعد', titleEn: 'Unit 2: Error Detective & Grammar Stories' },
    { id: 'u3', titleAr: 'الوحدة ٣: القواعد في المواقف', titleEn: 'Unit 3: Grammar in Real Situations' },
    { id: 'u4', titleAr: 'الوحدة ٤: تحديات الإتقان', titleEn: 'Unit 4: Mastery Challenges' }
  ],
  lessons: [...ADVANCED_P2_U1, ...ADVANCED_P2_U2, ...ADVANCED_P2_U3, ...ADVANCED_P2_U4]
};
