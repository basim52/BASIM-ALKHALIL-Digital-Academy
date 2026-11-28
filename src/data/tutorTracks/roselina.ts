import type { TutorLesson } from './nouraL1';
import type { SaraChoiceQuestion } from '../saraTracks/foundations';
import type { BoardAction } from '../../lib/boardActions';
import { ROSELINA_UNITS_PRE_A1 } from './roselinaUnitsA';
import { ROSELINA_UNITS_A2_B1 } from './roselinaUnitsB';

/**
 * روزلينا — English «على نهج مناهج أكسفورد» (Oxford-style course structure: CEFR levels, themed units, every skill per unit,
 * unit review and an end-of-level test). Every text, story, dialogue and exercise here is ORIGINAL; no book text, characters
 * or images are used and the course is not affiliated with or endorsed by Oxford University Press.
 *
 * 4 levels (Pre-A1 → A1 → A2 → B1) × 3 units × 8 lessons (vocabulary, grammar, phonics/pronunciation, reading, listening,
 * speaking, writing, review) + 1 end-of-level test per level = 100 lessons. Each level builds on the one before
 * (be → have/has, present simple → past simple → going to/will → should, present perfect, first conditional).
 * Progress uses the existing tutor counter (tutor_track_tutor-roselina_*); the level test only lets the counter move on at 70%.
 */
export type RoseLevelId = 'pre' | 'a1' | 'a2' | 'b1';
/** [English, Arabic] */
export type P = [string, string];
/** [Arabic, English] explanation text (the English one is served as the lesson's English view). */
export type Txt = [string, string];
/** Short Arabic instruction shown above each English question (and its English version for the English-only view). */
export const INS = {
  w: ['اختر الكلمة المناسبة للجملة', 'Choose the right word.'],
  c: ['أكمل الجملة بالقاعدة الصحيحة', 'Complete the sentence.'],
  s: ['اختر الجملة الصحيحة', 'Choose the correct sentence.'],
  p: ['ركّز على الصوت والنطق', 'Think about the sound.'],
  r: ['حسب القصة، اختر الجواب', 'Answer from the story.'],
  l: ['حسب المحادثة، اختر الجواب', 'Answer from the conversation.'],
  y: ['اختر الرد المناسب', 'Choose the best reply.'],
  k: ['انتبه لطريقة الكتابة', 'Check the writing.'],
} as const;
/** [instruction, English question, 3 options, correct index] */
export type RQ = [keyof typeof INS, string, [string, string, string], number];
interface Taught { nameAr: string; nameEn: string; intro: Txt; alt: Txt; ex: P[]; qs: RQ[]; rule: string }
export interface RoseUnit {
  n: number; level: RoseLevelId; icon: string; themeAr: string; themeEn: string;
  /** 6 themed words (the first 4 go on the board). */
  words: P[]; vocabQs: RQ[];
  grammar: Taught & { wrong: string; right: string };
  phonics: Taught;
  reading: { titleAr: string; titleEn: string; lines: P[]; qs: RQ[] };
  listening: { titleAr: string; titleEn: string; aboutAr: string; aboutEn: string; lines: P[]; qs: RQ[] };
  speaking: { titleAr: string; titleEn: string; goalAr: string; goalEn: string; phrases: P[]; qs: RQ[] };
  writing: Taught & { wrong: string; right: string };
  review: RQ[];
}
export interface RoseLevel { id: RoseLevelId; cefr: string; titleAr: string; titleEn: string; shortAr: string; shortEn: string }
export const ROSELINA_LEVELS: RoseLevel[] = [
  { id: 'pre', cefr: 'Pre-A1', titleAr: 'المستوى التمهيدي (Pre-A1): أنا وعالمي', titleEn: 'Starter (Pre-A1): Me and My World', shortAr: 'المستوى التمهيدي', shortEn: 'the Starter level' },
  { id: 'a1', cefr: 'A1', titleAr: 'المستوى الأول (A1): بيتي ويومي', titleEn: 'Level 1 (A1): My Home and My Day', shortAr: 'المستوى الأول', shortEn: 'Level 1' },
  { id: 'a2', cefr: 'A2', titleAr: 'المستوى الثاني (A2): أماكن وتجارب', titleEn: 'Level 2 (A2): Places and Experiences', shortAr: 'المستوى الثاني', shortEn: 'Level 2' },
  { id: 'b1', cefr: 'B1', titleAr: 'المستوى الثالث (B1): أفكار وعالم أكبر', titleEn: 'Level 3 (B1): Ideas and a Bigger World', shortAr: 'المستوى الثالث', shortEn: 'Level 3' },
];
export const ROSELINA_UNITS: RoseUnit[] = [...ROSELINA_UNITS_PRE_A1, ...ROSELINA_UNITS_A2_B1];
/** Level test: questions per test and the pass mark (70%). */
export const ROSELINA_TEST_SIZE = 12;
export const ROSELINA_PASS = 0.7;
export const roselinaPassMark = (total: number) => Math.ceil(total * ROSELINA_PASS);

const q = ([ins, en, opts, correctIndex]: RQ, prefixAr = ''): SaraChoiceQuestion => ({ promptAr: prefixAr + INS[ins][0], promptEn: en, options: [...opts], correctIndex });
const ex = (rows: P[]) => rows.map(([en, ar]) => ({ en, ar }));
const exBoard = (rows: P[]): BoardAction[] => rows.map(([en, ar]) => ({ kind: 'example' as const, en, ar }));
const SKILL_ICON = { vocab: '📚', grammar: '🧩', phonics: '🔊', reading: '📖', listening: '🎧', speaking: '🗣️', writing: '✍️', review: '🔁', test: '🏆' } as const;

function buildAll() {
  const lessons: TutorLesson[] = [];
  /** English view of each lesson: [explanation, alt, check prompt, ...exercise prompts] (same order as lessonTextsForEnglish). */
  const english: Record<string, string[]> = {};
  let order = 0;
  const add = (levelId: RoseLevelId, icon: string, titleAr: string, titleEn: string, intro: Txt, alt: Txt, examples: P[], qs: RQ[], board: BoardAction[], opts: { prefixAr?: string; prefixEn?: string; exam?: boolean } = {}) => {
    order++;
    const id = `roselina-${String(order).padStart(3, '0')}`;
    const [check, ...rest] = qs.map(x => q(x, opts.prefixAr));
    lessons.push({ id, order, levelId, titleAr, titleEn, icon, ...(opts.exam ? { exam: true } : {}),
      content: { explanationAr: intro[0], altExplanationAr: alt[0], example: ex(examples), check, exercises: rest },
      board: [{ kind: 'title', text: titleEn }, ...board] });
    english[id] = [intro[1], alt[1], ...qs.map(([ins]) => (opts.prefixEn || '') + INS[ins][1])];
  };
  for (const lv of ROSELINA_LEVELS) {
    const units = ROSELINA_UNITS.filter(u => u.level === lv.id);
    for (const u of units) {
      const U = `الوحدة ${u.n}`, UE = `Unit ${u.n}`;
      const list = u.words.map(w => w[0]).join(', ');
      // 1 · Vocabulary
      add(lv.id, SKILL_ICON.vocab, `${U} · مفردات: ${u.themeAr}`, `${UE} · Vocabulary: ${u.themeEn}`,
        [`${u.n === 1 ? 'أهلاً، أنا روزلينا! ' : ''}في الوحدة ${u.n} «${u.themeAr}» نتعلم ست كلمات جديدة: ${list}. اسمع كل كلمة وقلها معي بصوت واضح، وبعدها نستخدمها في جمل.`,
          `${u.n === 1 ? "Hello, I'm Roselina! " : ''}In Unit ${u.n}, ${u.themeEn}, we learn six new words: ${list}. Listen to each word, say it with me clearly, and then we use the words in sentences.`],
        [`خلّنا نربط كل كلمة بمعناها: ${u.words.map(([e, a]) => `${e} يعني ${a}`).join('، ')}. اقرأ الجملة كاملة وفكّر أي كلمة يناسب معناها.`,
          `Look at the six words again: ${list}. Read the whole sentence and think about which word makes sense.`],
        u.words.slice(0, 4), u.vocabQs, [{ kind: 'highlight', text: u.words.map(w => w[0]).join(' · ') }, ...exBoard(u.words.slice(0, 4))]);
      // 2 · Grammar
      const g = u.grammar;
      add(lv.id, SKILL_ICON.grammar, `${U} · قواعد: ${g.nameAr}`, `${UE} · Grammar: ${g.nameEn}`, g.intro, g.alt, g.ex, g.qs,
        [{ kind: 'fix', wrong: g.wrong, right: g.right }, { kind: 'highlight', text: g.rule }, ...exBoard(g.ex.slice(0, 3))]);
      // 3 · Phonics (Pre-A1, A1) / Pronunciation (A2, B1)
      const ph = u.phonics, early = lv.id === 'pre' || lv.id === 'a1';
      add(lv.id, SKILL_ICON.phonics, `${U} · ${early ? 'أصوات' : 'نطق'}: ${ph.nameAr}`, `${UE} · ${early ? 'Phonics' : 'Pronunciation'}: ${ph.nameEn}`, ph.intro, ph.alt, ph.ex, ph.qs,
        [{ kind: 'highlight', text: ph.rule }, ...exBoard(ph.ex.slice(0, 3))]);
      // 4 · Reading
      const r = u.reading;
      add(lv.id, SKILL_ICON.reading, `${U} · قراءة: ${r.titleAr}`, `${UE} · Reading: ${r.titleEn}`,
        [`اقرأ معي قصة «${r.titleAr}». اسمعها وأنت تتابع الكلمات، وركّز على: مين؟ وين؟ وش صار؟ وبعدها جاوب على الأسئلة.`,
          `Let's read the story ${r.titleEn} together. Listen and follow the words. Think about who, where and what happened, then answer the questions.`],
        [`معنى القصة بالعربي: ${r.lines.map(l => l[1]).join(' ')}`, `Here is the story again: ${r.lines.map(l => l[0]).join(' ')}`],
        r.lines, r.qs, [{ kind: 'highlight', text: `📖 ${r.titleEn}` }, ...exBoard(r.lines)]);
      // 5 · Listening
      const li = u.listening;
      add(lv.id, SKILL_ICON.listening, `${U} · استماع: ${li.titleAr}`, `${UE} · Listening: ${li.titleEn}`,
        [`اسمع المحادثة: ${li.aboutAr}. اسمعها مرتين قبل ما تقرأ: المرة الأولى للفكرة العامة، والثانية للتفاصيل.`,
          `Listen to the conversation: ${li.aboutEn}. Listen twice before you read: the first time for the main idea, the second time for the details.`],
        [`معنى المحادثة: ${li.lines.map(l => l[1]).join(' ')}`, `Here is what they say: ${li.lines.map(l => l[0]).join(' ')}`],
        li.lines, li.qs, [{ kind: 'highlight', text: `🎧 ${li.aboutEn}` }, ...exBoard(li.lines)]);
      // 6 · Speaking (then «محاورة روزلينا» to speak freely)
      const sp = u.speaking;
      add(lv.id, SKILL_ICON.speaking, `${U} · محادثة: ${sp.titleAr}`, `${UE} · Speaking: ${sp.titleEn}`,
        [`اليوم نتدرّب على الكلام: ${sp.goalAr}. قل كل جملة بصوت عالي بعدي، وبعد الأسئلة جرّب زر «محاورة روزلينا» وتكلم معي بنفسك.`,
          `Today we practise speaking: ${sp.goalEn}. Say each sentence out loud after me, and after the questions try the Talk with Roselina button and speak with me yourself.`],
        [`تذكّر الجمل المفيدة ومعناها: ${sp.phrases.map(([e, a]) => `${e} يعني ${a}`).join('، ')}.`, `Remember the useful phrases: ${sp.phrases.map(p => p[0]).join(' ')}`],
        sp.phrases, sp.qs, [{ kind: 'highlight', text: `🗣️ ${sp.goalEn}` }, ...exBoard(sp.phrases.slice(0, 3))]);
      // 7 · Writing
      const w = u.writing;
      add(lv.id, SKILL_ICON.writing, `${U} · كتابة: ${w.nameAr}`, `${UE} · Writing: ${w.nameEn}`, w.intro, w.alt, w.ex, w.qs,
        [{ kind: 'fix', wrong: w.wrong, right: w.right }, { kind: 'highlight', text: w.rule }, ...exBoard(w.ex.slice(0, 3))]);
      // 8 · Unit review
      add(lv.id, SKILL_ICON.review, `${U} · مراجعة الوحدة`, `${UE} · Review`,
        [`مراجعة الوحدة ${u.n}: نرجع لكلمات «${u.themeAr}»، وقاعدة ${g.nameAr}، و${ph.nameAr}، و${w.nameAr}. حاول تجاوب بدون ما ترجع للدروس.`,
          `Unit ${u.n} review: we go back to the words of ${u.themeEn}, the grammar point ${g.nameEn}, ${ph.nameEn} and ${w.nameEn}. Try to answer without looking back at the lessons.`],
        [`تذكّر قاعدة الوحدة: ${g.alt[0]}`, `Remember the unit's grammar: ${g.alt[1]}`],
        [g.ex[0], w.ex[0], r.lines[0]], u.review,
        [{ kind: 'fix', wrong: g.wrong, right: g.right }, { kind: 'highlight', text: g.rule }, ...exBoard([g.ex[0], w.ex[0], r.lines[0]])]);
    }
    // End-of-level test: 12 questions (vocabulary, grammar, reading, writing from every unit); 70% opens the next level.
    const next = ROSELINA_LEVELS[ROSELINA_LEVELS.indexOf(lv) + 1];
    const pass = roselinaPassMark(ROSELINA_TEST_SIZE);
    const testQs = units.flatMap(u => [u.vocabQs[1], u.grammar.qs[1], u.reading.qs[2], u.writing.qs[0]]);
    add(lv.id, SKILL_ICON.test, `اختبار نهاية ${lv.shortAr} (${lv.cefr})`, `End-of-level test: ${lv.cefr}`,
      [`هذا اختبار نهاية ${lv.shortAr}. فيه ${ROSELINA_TEST_SIZE} سؤال من الوحدات الثلاث: كلمات وقواعد وقراءة وكتابة. تحتاج ${pass} إجابات صحيحة أو أكثر عشان تنجح${next ? ' وينفتح لك المستوى التالي' : ' وتختم المنهج'}.`,
        `This is the end-of-level test for ${lv.shortEn}. It has ${ROSELINA_TEST_SIZE} questions from the three units: words, grammar, reading and writing. You need ${pass} correct answers or more to pass${next ? ' and open the next level' : ' and finish the course'}.`],
      [`خذ وقتك. اقرأ الجملة كاملة قبل ما تختار، وتذكّر قواعد المستوى: ${units.map(u => u.grammar.nameAr).join('، ')}.`,
        `Take your time. Read the whole sentence before you choose, and remember the grammar of this level: ${units.map(u => u.grammar.nameEn).join(', ')}.`],
      units.map(u => u.reading.lines[0]), testQs,
      [{ kind: 'highlight', text: `${ROSELINA_TEST_SIZE} questions · pass mark ${pass}` }, ...exBoard(units.map(u => u.reading.lines[0]))],
      { prefixAr: 'اختبار المستوى · ', prefixEn: 'Level test: ', exam: true });
  }
  return { lessons, english };
}
const built = buildAll();
export const ROSELINA_LESSONS: TutorLesson[] = built.lessons;
/** Hand-written English view per lesson id (also stored in public/lesson-en/all.json by scripts/build-roselina-english.ts). */
export const ROSELINA_ENGLISH: Record<string, string[]> = built.english;
export const roselinaLevelOf = (levelId: string) => ROSELINA_LEVELS.find(l => l.id === levelId);
