/**
 * Compact builders for the «الفيديو التفاعلي» lessons 16–50 of each track (batch 4).
 * Each builder derives the spoken sentence (say) from the exercise itself, so the corrected / filled /
 * chosen sentence can never drift from what Sara reads aloud. Checkpoint ids (c1–c3) and ratios are set here.
 */
import type { InteractiveCheckpoint, InteractiveLesson, LiveBlankCheckpoint, PoliteChoiceCheckpoint, TapMistakeCheckpoint } from './saraInteractiveVideos';

type Srs = [word: string, meaning: string];
type Draft = Omit<TapMistakeCheckpoint, 'id' | 'atRatio'> | Omit<LiveBlankCheckpoint, 'id' | 'atRatio'> | Omit<PoliteChoiceCheckpoint, 'id' | 'atRatio'>;

const PUNCT = /[.?!,]+$/;

/** Tap-the-mistake: give the correct sentence, the index of the word to break and the wrong form shown on screen. */
export const tm = (promptAr: string, promptEn: string, say: string, wrongIndex: number, wrong: string, fixes: [string, string, string], tipAr: string, tipEn: string, sayAr: string, srs: Srs): Draft => {
  const good = say.split(' ');
  const fix = good[wrongIndex].replace(PUNCT, '');
  const words = good.map((w, i) => (i === wrongIndex ? wrong + (w.match(PUNCT)?.[0] || '') : w));
  return { kind: 'tap-mistake', promptAr, promptEn, words, wrongIndex, fixes, fix, tipAr, tipEn, say, sayAr, srs: { word: srs[0], meaning: srs[1] } };
};

/** Fill-the-blank: before ___ after; the sentence is the filled-in version. */
export const lb = (promptAr: string, promptEn: string, before: string, after: string, options: [string, string, string], answer: string, tipAr: string, tipEn: string, sayAr: string, srs: Srs): Draft => {
  const say = [before, answer, after].filter(Boolean).join(' ').replace(/\s+([.?!,])/g, '$1');
  return { kind: 'live-blank', promptAr, promptEn, before, after, options, answer, tipAr, tipEn, say, sayAr, srs: { word: srs[0], meaning: srs[1] } };
};

/** Pick-the-polite-reply: three full sentences, ok = index of the right one (the player shuffles them stably). */
export const pc = (promptAr: string, promptEn: string, options: [string, string, string], ok: 0 | 1 | 2, tipAr: string, tipEn: string, sayAr: string, srs: Srs): Draft => ({
  kind: 'polite-choice', promptAr, promptEn, options: options.map((en, i) => ({ en, ok: i === ok })), tipAr, tipEn, say: options[ok], sayAr, srs: { word: srs[0], meaning: srs[1] },
});

/** Ratios for batch 4 (different from batch 1–3) so a clip used in both tracks pauses at different moments. */
export const RATIOS_G4 = [0.2, 0.5, 0.78] as const;
export const RATIOS_P4 = [0.32, 0.64, 0.92] as const;

export const lesson = (
  id: string, clipId: string, icon: string, titleAr: string, titleEn: string, tag: string,
  ruleAr: string, ruleEn: string, example: string, cps: [Draft, Draft, Draft],
  /** Optional ratios when the default ones would pause at the same moments as the other track's lesson on this clip. */
  custom?: readonly [number, number, number],
): InteractiveLesson => {
  const track = id.startsWith('g') ? 'grammar' : 'polite';
  const ratios = custom || (track === 'grammar' ? RATIOS_G4 : RATIOS_P4);
  const checkpoints = cps.map((c, i) => ({ ...c, id: 'c' + (i + 1), atRatio: ratios[i] }) as InteractiveCheckpoint) as InteractiveLesson['checkpoints'];
  return { id, track, clipId, icon, titleAr, titleEn, tag, ruleAr, ruleEn, example, checkpoints };
};
