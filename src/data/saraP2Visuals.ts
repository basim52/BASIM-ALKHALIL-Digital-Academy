/** Part 2 of Sara's advanced grammar: lesson format badge + one illustrated scene per example sentence (keyed by lesson id). */
export type P2Format = 'build' | 'detective' | 'story' | 'challenge' | 'transform' | 'situation' | 'edit' | 'register' | 'exam';
export const P2_FORMAT_LABEL: Record<P2Format, { ar: string; en: string }> = {
  build: { ar: '🧱 ورشة بناء', en: '🧱 Build it' },
  detective: { ar: '🕵️ مخبر الأخطاء', en: '🕵️ Error detective' },
  story: { ar: '📖 قصة مصوّرة', en: '📖 Picture story' },
  challenge: { ar: '⚡ تحدي', en: '⚡ Challenge' },
  transform: { ar: '🔄 حوّل الجملة', en: '🔄 Transform' },
  situation: { ar: '🎤 موقف حقيقي', en: '🎤 Real situation' },
  edit: { ar: '✏️ حرّر الفقرة', en: '✏️ Edit it' },
  register: { ar: '🎩 غيّر الأسلوب', en: '🎩 Switch register' },
  exam: { ar: '🏆 الاختبار النهائي', en: '🏆 Final exam' }
};

const U1: P2Format[] = ['build', 'story', 'build', 'detective', 'story', 'transform', 'build', 'story', 'transform', 'story', 'build', 'story', 'build', 'detective', 'challenge'];
const U2: P2Format[] = ['story', 'story', 'build', 'transform', 'build', 'detective', 'story', 'story', 'story', 'detective', 'build', 'detective', 'detective', 'transform', 'challenge'];

const U3: P2Format[] = ['situation', 'situation', 'situation', 'situation', 'situation', 'situation', 'situation', 'situation', 'story', 'build', 'build', 'situation', 'situation', 'transform', 'challenge'];
const U4: P2Format[] = ['transform', 'transform', 'transform', 'transform', 'edit', 'edit', 'register', 'register', 'challenge', 'detective', 'situation', 'build', 'detective', 'story', 'exam'];

const entries = (unit: 'u1' | 'u2' | 'u3' | 'u4', fmts: P2Format[]) =>
  fmts.map((format, i) => { const id = `advp2-${unit}-${String(i + 1).padStart(2, '0')}`; return [id, { format, images: [0, 1].map(k => `/visuals/grammar-p2/${id}/e${k}.webp`) }] as const; });

export const SARA_P2_VISUALS: Record<string, { format: P2Format; images: string[] }> = Object.fromEntries([...entries('u1', U1), ...entries('u2', U2), ...entries('u3', U3), ...entries('u4', U4)]);
export const p2VisualFor = (lessonId: string) => SARA_P2_VISUALS[lessonId] || null;
