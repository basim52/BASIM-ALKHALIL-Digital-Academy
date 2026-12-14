/**
 * ✨ «الفيديو التفاعلي» — on-screen interactive lessons built on the existing 3D clips (public/sara-videos/).
 * 50 lessons per track (100 total, 300 checkpoints). Counts are data-driven (lessonsOf(track).length);
 * within one track each of the 50 clips is used exactly once.
 * Lessons 16+ of each track live in saraInteractiveBatch*.ts (built with saraInteractiveBuild.ts).
 * Two tracks: «القواعد الحيّة» (Grammar in Action) and «التهذيب وذوق الكلام» (Polite English).
 * Each lesson has exactly 3 timed checkpoints stored as a normalised ratio of the clip length (atRatio);
 * checkpointTime() clamps them safely inside (0.8s, duration − 0.5s) so they always trigger.
 * Static content only: no Firestore, no XP. Progress lives in src/lib/saraInteractiveProgress.ts (additive key).
 */
import { SARA_VIDEO_SCENES, sceneEnglishOnlyVideo, scenePoster, type SaraVideoScene } from './saraVideoScenes';
import { SARA_CLIP_SPEECH_GAPS } from './saraClipSpeechGaps';
import { GRAMMAR_B4 } from './saraInteractiveBatch4Grammar';
import { POLITE_B4 } from './saraInteractiveBatch4Polite';
import { GRAMMAR_B5 } from './saraInteractiveBatch5Grammar';
import { POLITE_B5 } from './saraInteractiveBatch5Polite';
import { GRAMMAR_B6 } from './saraInteractiveBatch6Grammar';
import { POLITE_B6 } from './saraInteractiveBatch6Polite';
import { GRAMMAR_B7 } from './saraInteractiveBatch7Grammar';
import { POLITE_B7 } from './saraInteractiveBatch7Polite';

export type InteractiveTrack = 'grammar' | 'polite';
export type CheckpointKind = 'polite-choice' | 'tap-mistake' | 'live-blank';

interface CheckpointBase {
  id: string;
  /** Position inside the clip, 0–1 (converted with checkpointTime). */
  atRatio: number;
  promptAr: string;
  promptEn: string;
  /** One-line tip Sara shows after a wrong pick. */
  tipAr: string;
  tipEn: string;
  /** The correct English sentence (pronounced after a right answer). */
  say: string;
  /** Arabic meaning of the sentence (shown under it). */
  sayAr: string;
  /** Key word / phrase logged into Smart Review after a wrong first try. */
  srs: { word: string; meaning: string };
}
export interface PoliteChoiceCheckpoint extends CheckpointBase { kind: 'polite-choice'; options: { en: string; ok: boolean }[] }
export interface TapMistakeCheckpoint extends CheckpointBase { kind: 'tap-mistake'; words: string[]; wrongIndex: number; fixes: string[]; fix: string }
export interface LiveBlankCheckpoint extends CheckpointBase { kind: 'live-blank'; before: string; after: string; options: string[]; answer: string }
export type InteractiveCheckpoint = PoliteChoiceCheckpoint | TapMistakeCheckpoint | LiveBlankCheckpoint;

export interface InteractiveLesson {
  id: string;
  track: InteractiveTrack;
  clipId: string;
  icon: string;
  titleAr: string;
  titleEn: string;
  /** Short English pattern chip (always LTR). */
  tag: string;
  /** Rule / politeness takeaway card. */
  ruleAr: string;
  ruleEn: string;
  example: string;
  checkpoints: [InteractiveCheckpoint, InteractiveCheckpoint, InteractiveCheckpoint];
}

export const INTERACTIVE_TRACKS: { id: InteractiveTrack; icon: string; ar: string; en: string; subAr: string; subEn: string }[] = [
  { id: 'grammar', icon: '🧠', ar: 'القواعد الحيّة', en: 'Grammar in Action', subAr: 'صِيدي الخطأ وأكملي الفراغ على الشاشة', subEn: 'Spot the mistake & fill the blank on screen' },
  { id: 'polite', icon: '🌸', ar: 'التهذيب وذوق الكلام', en: 'Polite English', subAr: 'اختاري الرد المهذّب وسط المشهد', subEn: 'Pick the polite reply inside the scene' },
];

/**
 * Clear, complete instruction for each checkpoint type (shown above every challenge), so the learner always
 * knows exactly what to do — the situation itself lives in promptAr / promptEn.
 */
export const KIND_INSTRUCTION: Record<CheckpointKind, { ar: string; en: string }> = {
  'polite-choice': { ar: 'اقرئي الموقف، ثم اختاري الجملة الإنجليزية الأنسب والأكثر تهذيباً:', en: 'Read the situation, then choose the most suitable and polite English sentence:' },
  'tap-mistake': { ar: 'في الجملة الإنجليزية كلمة واحدة فيها خطأ قواعدي. المسي الكلمة الخطأ، ثم اختاري تصحيحها:', en: 'One word in the English sentence is grammatically wrong. Tap the wrong word, then choose its correction:' },
  'live-blank': { ar: 'أكملي الفراغ (___) بالكلمة الصحيحة لتكتمل الجملة الإنجليزية:', en: 'Fill the blank (___) with the correct word to complete the English sentence:' },
};

export const KIND_LABEL: Record<CheckpointKind, { ar: string; en: string; icon: string }> = {
  'polite-choice': { ar: 'اختاري الرد المهذّب', en: 'Pick the polite reply', icon: '💬' },
  'tap-mistake': { ar: 'صِيدي الخطأ على الشاشة', en: 'Spot the mistake', icon: '🎯' },
  'live-blank': { ar: 'أكملي الفراغ على الشاشة', en: 'Fill the blank', icon: '✏️' },
};

const RATIOS = [0.28, 0.58, 0.85] as const;

export const SARA_INTERACTIVE_LESSONS: InteractiveLesson[] = [
  /* ───────────── القواعد الحيّة ───────────── */
  {
    id: 'g1-he-she-s', track: 'grammar', clipId: '30-little-brother', icon: '🧒',
    titleAr: 'الفعل مع هو وهي', titleEn: 'Verbs with he / she', tag: 'he / she + -s',
    ruleAr: 'مع he و she و it نضيف s للفعل في المضارع البسيط.', ruleEn: 'With he / she / it, add -s to the verb: He needs · She goes.',
    example: 'He needs you.',
    checkpoints: [
      { id: 'c1', kind: 'tap-mistake', atRatio: RATIOS[0], promptAr: "الأم تطلب منكِ تنتبهين لأخيكِ الصغير، وتقول إنه يحتاجكِ. الجملة تتكلم عن الأخ (He).", promptEn: "Mum asks you to look after your little brother and says he needs you. The sentence is about him (He).", words: ['He', 'need', 'you.'], wrongIndex: 1, fixes: ['needs', 'needing', 'need'], fix: 'needs', tipAr: 'مع He نضيف s للفعل: He needs.', tipEn: 'After He, the verb takes -s: He needs.', say: 'He needs you.', sayAr: 'إنه يحتاجكِ.', srs: { word: 'needs', meaning: 'يحتاج (مع he/she)' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: "تحكين لأمكِ عن عادة أخيكِ الصغير اليومية: يشرب الحليب كل يوم.", promptEn: "You tell Mum about your little brother's daily habit: he drinks milk every day.", before: 'My brother', after: 'milk every day.', options: ['drinks', 'drink', 'drinking'], answer: 'drinks', tipAr: 'brother = he، فنقول drinks بـ s.', tipEn: 'brother = he, so we say drinks with -s.', say: 'My brother drinks milk every day.', sayAr: 'أخي يشرب الحليب كل يوم.', srs: { word: 'drinks', meaning: 'يشرب' } },
      { id: 'c3', kind: 'tap-mistake', atRatio: RATIOS[2], promptAr: "تحكين عن أختكِ وعادتها اليومية: تروح المدرسة كل صباح.", promptEn: "You talk about your sister's daily routine: she goes to school every morning.", words: ['She', 'go', 'to', 'school.'], wrongIndex: 1, fixes: ['goes', 'going', 'gos'], fix: 'goes', tipAr: 'مع She يصير الفعل goes (go + es).', tipEn: 'With She the verb becomes goes (go + es).', say: 'She goes to school.', sayAr: 'هي تذهب إلى المدرسة.', srs: { word: 'goes', meaning: 'تذهب (مع she)' } },
    ],
  },
  {
    id: 'g2-present-continuous', track: 'grammar', clipId: '44-shoes-park', icon: '👟',
    titleAr: 'المضارع المستمر', titleEn: 'Present continuous', tag: 'is / are + -ing',
    ruleAr: 'للشيء اللي يصير الآن نستخدم am / is / are مع فعل ينتهي بـ ing.', ruleEn: 'For things happening now: am / is / are + verb-ing. We are going · I am putting.',
    example: "We're going to the park.",
    checkpoints: [
      { id: 'c1', kind: 'live-blank', atRatio: RATIOS[0], promptAr: "الأم تقول إنكم الآن في الطريق إلى الحديقة — الشيء يحدث في هذه اللحظة.", promptEn: "Mum says you are on your way to the park right now — it is happening at this moment.", before: 'We', after: 'going to the park.', options: ['are', 'is', 'am'], answer: 'are', tipAr: 'مع We نستخدم are: We are going.', tipEn: 'With We use are: We are going.', say: 'We are going to the park.', sayAr: 'نحن ذاهبون إلى الحديقة.', srs: { word: 'are going', meaning: 'ذاهبون (الآن)' } },
      { id: 'c2', kind: 'tap-mistake', atRatio: RATIOS[1], promptAr: "أمكِ واقفة عند الباب تنتظركِ الآن، وتقولين لأبوكِ إنها تنتظركِ.", promptEn: "Mum is standing at the door waiting for you right now, and you tell Dad she is waiting.", words: ['Mom', 'is', 'wait', 'for', 'me.'], wrongIndex: 2, fixes: ['waiting', 'waits', 'waited'], fix: 'waiting', tipAr: 'بعد is نضيف ing للفعل: is waiting.', tipEn: 'After is, add -ing: is waiting.', say: 'Mom is waiting for me.', sayAr: 'أمي تنتظرني.', srs: { word: 'waiting', meaning: 'تنتظر (الآن)' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: "تقولين لأمكِ إنكِ تلبسين حذاءكِ في هذه اللحظة.", promptEn: "You tell Mum you are putting on your shoes at this very moment.", before: 'I am', after: 'on my shoes.', options: ['putting', 'put', 'puts'], answer: 'putting', tipAr: 'بعد am يجي الفعل بـ ing: am putting.', tipEn: 'After am comes verb-ing: am putting.', say: 'I am putting on my shoes.', sayAr: 'أنا ألبس حذائي.', srs: { word: 'putting on', meaning: 'ألبس' } },
    ],
  },
  {
    id: 'g3-articles', track: 'grammar', clipId: '47-ice-cream', icon: '🍦',
    titleAr: 'أدوات التعريف والنكرة', titleEn: 'Articles', tag: 'a / an / the',
    ruleAr: 'a قبل الصوت الساكن، an قبل الصوت المتحرك (a, e, i, o, u)، و the لشيء معروف.', ruleEn: 'a before a consonant sound, an before a vowel sound, the for something we both know.',
    example: 'I would like an ice cream, please.',
    checkpoints: [
      { id: 'c1', kind: 'live-blank', atRatio: RATIOS[0], promptAr: "في محل الآيس كريم، أبوكِ يسألكِ وش تبين، وتطلبين من البائع آيس كريم واحد.", promptEn: "At the ice-cream shop Dad asks what you want, and you ask the seller for one ice cream.", before: "I'd like", after: 'ice cream, please.', options: ['an', 'a', 'the'], answer: 'an', tipAr: 'ice تبدأ بصوت متحرك i، فنقول an.', tipEn: 'ice starts with a vowel sound, so we say an.', say: "I'd like an ice cream, please.", sayAr: 'أريد آيس كريم، من فضلك.', srs: { word: 'an', meaning: 'أداة نكرة قبل الصوت المتحرك' } },
      { id: 'c2', kind: 'tap-mistake', atRatio: RATIOS[1], promptAr: "وأنتم في المحل، تطلبين من أبوكِ تفاحة واحدة.", promptEn: "While you are in the shop, you ask Dad for one apple.", words: ['Can', 'I', 'have', 'a', 'apple?'], wrongIndex: 3, fixes: ['an', 'the', 'a'], fix: 'an', tipAr: 'apple تبدأ بـ a متحركة، فنقول an apple.', tipEn: 'apple starts with a vowel, so: an apple.', say: 'Can I have an apple?', sayAr: 'هل يمكنني أخذ تفاحة؟', srs: { word: 'an apple', meaning: 'تفاحة' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: "طلعتوا من المحل والجو حار، فتأشرين للسماء وتقولين لأبوكِ: شوف الشمس!", promptEn: "You step out of the shop into the heat, point at the sky and tell Dad: look at the sun!", before: 'Look at', after: 'sun! It is hot.', options: ['the', 'a', 'an'], answer: 'the', tipAr: 'الشيء المعروف أو الوحيد نستخدم معه the: the sun.', tipEn: 'For something unique or known, use the: the sun.', say: 'Look at the sun! It is hot.', sayAr: 'انظري إلى الشمس! إنها حارة.', srs: { word: 'the sun', meaning: 'الشمس' } },
    ],
  },
  {
    id: 'g4-do-does', track: 'grammar', clipId: '26-school-day', icon: '🎒',
    titleAr: 'الأسئلة بـ Do و Does', titleEn: 'Questions with Do / Does', tag: 'Do / Does …?',
    ruleAr: 'نسأل بـ Do مع I / you / we / they، وبـ Does مع he / she / it.', ruleEn: 'Ask with Do for I / you / we / they and Does for he / she / it.',
    example: 'Do you like your school?',
    checkpoints: [
      { id: 'c1', kind: 'live-blank', atRatio: RATIOS[0], promptAr: "بعد المدرسة أمكِ تسألكِ أنتِ (you) إذا تحبين مدرستكِ.", promptEn: "After school Mum asks you (you) whether you like your school.", before: '', after: 'you like your school?', options: ['Do', 'Does', 'Is'], answer: 'Do', tipAr: 'مع you نسأل بـ Do.', tipEn: 'With you we ask with Do.', say: 'Do you like your school?', sayAr: 'هل تحبين مدرستكِ؟', srs: { word: 'Do you', meaning: 'هل أنتِ… (سؤال)' } },
      { id: 'c2', kind: 'tap-mistake', atRatio: RATIOS[1], promptAr: "بعد المدرسة أمكِ تسألكِ إذا عندكِ واجب اليوم.", promptEn: "After school Mum asks you whether you have homework today.", words: ['Does', 'you', 'have', 'homework?'], wrongIndex: 0, fixes: ['Do', 'Are', 'Does'], fix: 'Do', tipAr: 'Does للمفرد الغائب فقط؛ مع you نقول Do.', tipEn: 'Does is only for he/she/it; with you say Do.', say: 'Do you have homework?', sayAr: 'هل عندكِ واجب؟', srs: { word: 'homework', meaning: 'واجب منزلي' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: "أمكِ تسأل عن معلمتكِ (she): هل تتكلم إنجليزي في الفصل؟", promptEn: "Mum asks about your teacher (she): does she speak English in class?", before: '', after: 'your teacher speak English?', options: ['Does', 'Do', 'Are'], answer: 'Does', tipAr: 'teacher = she، فنسأل بـ Does.', tipEn: 'teacher = she, so we ask with Does.', say: 'Does your teacher speak English?', sayAr: 'هل تتكلم معلمتكِ الإنجليزية؟', srs: { word: 'Does', meaning: 'هل (مع he/she)' } },
    ],
  },
  {
    id: 'g5-prepositions', track: 'grammar', clipId: '38-laundry', icon: '🧺',
    titleAr: 'حروف الجر', titleEn: 'Prepositions', tag: 'in / on / at',
    ruleAr: 'in = داخل الشيء · on = فوق السطح · at = عند وقت أو مكان محدد.', ruleEn: 'in = inside · on = on a surface · at = an exact time or point.',
    example: 'Put the dirty clothes in the laundry basket.',
    checkpoints: [
      { id: 'c1', kind: 'live-blank', atRatio: RATIOS[0], promptAr: "أمكِ تطلب منكِ تحطين الملابس المتسخة داخل سلة الغسيل.", promptEn: "Mum asks you to put the dirty clothes inside the laundry basket.", before: 'Put the clothes', after: 'the basket.', options: ['in', 'on', 'at'], answer: 'in', tipAr: 'داخل السلة = in the basket.', tipEn: 'Inside the basket = in the basket.', say: 'Put the clothes in the basket.', sayAr: 'ضعي الملابس في السلة.', srs: { word: 'in the basket', meaning: 'في السلة' } },
      { id: 'c2', kind: 'tap-mistake', atRatio: RATIOS[1], promptAr: "وأنتِ ترتبين الغرفة شفتِ كتابكِ موضوعاً فوق سطح الطاولة.", promptEn: "While tidying the room you see your book lying on top of the table.", words: ['The', 'book', 'is', 'in', 'the', 'table.'], wrongIndex: 3, fixes: ['on', 'at', 'in'], fix: 'on', tipAr: 'فوق السطح نقول on: on the table.', tipEn: 'On a surface we say on: on the table.', say: 'The book is on the table.', sayAr: 'الكتاب على الطاولة.', srs: { word: 'on the table', meaning: 'على الطاولة' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: "تحكين لأمكِ متى تروحين المدرسة: الساعة السابعة بالضبط.", promptEn: "You tell Mum when you go to school: at exactly seven o'clock.", before: 'We go to school', after: "7 o'clock.", options: ['at', 'in', 'on'], answer: 'at', tipAr: 'مع الساعة المحددة نقول at: at 7 o’clock.', tipEn: "With clock times use at: at 7 o'clock.", say: "We go to school at 7 o'clock.", sayAr: 'نذهب إلى المدرسة الساعة السابعة.', srs: { word: "at 7 o'clock", meaning: 'الساعة السابعة' } },
    ],
  },
  {
    id: 'g6-past-simple', track: 'grammar', clipId: '41-finished-homework', icon: '📚',
    titleAr: 'الماضي البسيط', titleEn: 'Past simple', tag: 'went / ate / played',
    ruleAr: 'للشيء اللي خلص نستخدم الماضي: play → played، go → went، eat → ate. وما نقول goed ولا eated.', ruleEn: 'For things that are finished use the past: play → played, go → went, eat → ate. Never goed or eated.',
    example: 'I finished my homework.',
    checkpoints: [
      { id: 'c1', kind: 'live-blank', atRatio: RATIOS[0], promptAr: "تقولين لأمكِ إنكِ خلّصتِ واجبكِ قبل شوي (حدث انتهى في الماضي).", promptEn: "You tell Mum you finished your homework a little while ago (a finished past action).", before: 'I', after: 'my homework.', options: ['finished', 'finish', 'finishing'], answer: 'finished', tipAr: 'الواجب انتهى في الماضي، فنضيف ed: finished.', tipEn: 'The homework is already done, so add -ed: finished.', say: 'I finished my homework.', sayAr: 'أنهيتُ واجبي.', srs: { word: 'finished', meaning: 'أنهيتُ (ماضي)' } },
      { id: 'c2', kind: 'tap-mistake', atRatio: RATIOS[1], promptAr: "تحكين لأمكِ وش سويتِ أمس: بعد المدرسة رحتِ إلى غرفتكِ.", promptEn: "You tell Mum what you did yesterday: after school you went to your room.", words: ['After', 'school,', 'I', 'goed', 'to', 'my', 'room.'], wrongIndex: 3, fixes: ['went', 'goes', 'going'], fix: 'went', tipAr: 'go فعل شاذ: ماضيه went مو goed.', tipEn: 'Go is irregular: its past is went, not goed.', say: 'After school, I went to my room.', sayAr: 'بعد المدرسة ذهبتُ إلى غرفتي.', srs: { word: 'went', meaning: 'ذهبتُ (ماضي go)' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: "تحكين لأمكِ عن يوم أمس: لعبتِ مع صديقاتكِ بعد الواجب.", promptEn: "You tell Mum about yesterday: you played with your friends after homework.", before: 'Yesterday I', after: 'with my friends.', options: ['played', 'play', 'playing'], answer: 'played', tipAr: 'أمس = ماضي، فنقول played.', tipEn: 'Yesterday = past, so we say played.', say: 'Yesterday I played with my friends.', sayAr: 'أمس لعبتُ مع صديقاتي.', srs: { word: 'played', meaning: 'لعبتُ (ماضي)' } },
    ],
  },
  {
    id: 'g7-plurals-countables', track: 'grammar', clipId: '23-brush-teeth', icon: '🦷',
    titleAr: 'الجمع و many / much', titleEn: 'Plurals & countables', tag: 'teeth · children · much',
    ruleAr: 'بعض الجموع شاذة: tooth → teeth، child → children. وللشيء اللي نعدّه نقول many، وللي ما نعدّه (مثل toothpaste) نقول much.', ruleEn: 'Some plurals are irregular: tooth → teeth, child → children. Use many for things we count and much for things we cannot (like toothpaste).',
    example: 'Brush your teeth first.',
    checkpoints: [
      { id: 'c1', kind: 'tap-mistake', atRatio: RATIOS[0], promptAr: "وقت النوم، وأمكِ تذكّركِ تنظفين أسنانكِ قبل ما تنامين.", promptEn: "It's bedtime and Mum reminds you to brush your teeth before you sleep.", words: ['Brush', 'your', 'tooths', 'first.'], wrongIndex: 2, fixes: ['teeth', 'tooth', 'toothes'], fix: 'teeth', tipAr: 'جمع tooth هو teeth وليس tooths.', tipEn: 'The plural of tooth is teeth, not tooths.', say: 'Brush your teeth first.', sayAr: 'نظفي أسنانكِ أولاً.', srs: { word: 'teeth', meaning: 'أسنان (جمع tooth)' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: "أمكِ تقول إن كل الأطفال ينظفون أسنانهم قبل النوم.", promptEn: "Mum says all the children brush their teeth before bed.", before: 'All the', after: 'brush their teeth before bed.', options: ['children', 'childs', 'childrens'], answer: 'children', tipAr: 'جمع child هو children (بدون s).', tipEn: 'The plural of child is children (no -s).', say: 'All the children brush their teeth before bed.', sayAr: 'كل الأطفال ينظفون أسنانهم قبل النوم.', srs: { word: 'children', meaning: 'أطفال (جمع child)' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: "أمكِ تنبهكِ لا تحطين معجون أسنان كثير على الفرشاة (المعجون ما ينعدّ).", promptEn: "Mum warns you not to put too much toothpaste on the brush (toothpaste can't be counted).", before: "Don't use too", after: 'toothpaste.', options: ['much', 'many', 'a few'], answer: 'much', tipAr: 'toothpaste ما نعدّه، فنقول much مو many.', tipEn: 'Toothpaste is uncountable, so we say much, not many.', say: "Don't use too much toothpaste.", sayAr: 'لا تستخدمي معجوناً كثيراً.', srs: { word: 'too much', meaning: 'كثير جداً (لغير المعدود)' } },
    ],
  },
  {
    id: 'g8-possessives', track: 'grammar', clipId: '19-share-toys', icon: '🧸',
    titleAr: 'ضمائر الملكية', titleEn: 'Possessives', tag: 'my · his · her · our · mine',
    ruleAr: 'للملكية: my / your / his / her / our / their قبل الاسم، و mine / yours / his / hers بدون اسم. وما نقول she toys بل her toys.', ruleEn: 'To show who owns something: my / your / his / her / our / their before a noun, and mine / yours / his / hers on their own. Say her toys, not she toys.',
    example: 'Share your toys with your brother.',
    checkpoints: [
      { id: 'c1', kind: 'live-blank', atRatio: RATIOS[0], promptAr: "تأشرين على سيارة اللعب وتقولين لأمكِ: هذي سيارة أخوي، مو سيارتي.", promptEn: "You point at the toy car and tell Mum: that car belongs to my brother, not to me.", before: 'That car is', after: ', not mine.', options: ['his', 'he', 'him'], answer: 'his', tipAr: 'لأخي (ولد) نقول his: السيارة his.', tipEn: 'For a boy we say his: the car is his.', say: 'That car is his, not mine.', sayAr: 'هذه السيارة له، مو لي.', srs: { word: 'his / mine', meaning: 'له / لي' } },
      { id: 'c2', kind: 'tap-mistake', atRatio: RATIOS[1], promptAr: "أمكِ تمدح البنت لأنها تشارك ألعابها مع أخيها الصغير.", promptEn: "Mum praises the girl because she shares her toys with her little brother.", words: ['The', 'girl', 'shares', 'she', 'toys.'], wrongIndex: 3, fixes: ['her', 'hers', 'she'], fix: 'her', tipAr: 'قبل الاسم نستخدم her مو she: her toys.', tipEn: 'Before a noun use her, not she: her toys.', say: 'The girl shares her toys.', sayAr: 'البنت تشارك ألعابها.', srs: { word: 'her toys', meaning: 'ألعابها' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: "أنتِ وأخوكِ تقولون لأمكِ: نحب ألعابنا ونشاركها مع بعض.", promptEn: "You and your brother tell Mum: we love our toys and we share them.", before: 'We love', after: 'toys and we share them.', options: ['our', 'we', 'ours'], answer: 'our', tipAr: 'قبل الاسم مع we نقول our: our toys.', tipEn: 'Before a noun, the word for we is our: our toys.', say: 'We love our toys and we share them.', sayAr: 'نحب ألعابنا ونتشاركها.', srs: { word: 'our toys', meaning: 'ألعابنا' } },
    ],
  },
  {
    id: 'g9-comparatives', track: 'grammar', clipId: '34-try-again', icon: '🚲',
    titleAr: 'المقارنة والأفضل', titleEn: 'Comparatives & superlatives', tag: 'bigger · more careful · the best',
    ruleAr: 'نقارن بين شيئين: bigger than / more careful. وللأفضل بين الكل: the biggest / the best.', ruleEn: 'Compare two things: bigger than / more careful. For the top of all: the biggest / the best.',
    example: 'Be more careful next time.',
    checkpoints: [
      { id: 'c1', kind: 'live-blank', atRatio: RATIOS[0], promptAr: "تقارنين دراجتكِ الجديدة بدراجتكِ القديمة: الجديدة أكبر.", promptEn: "You compare your new bike with your old one: the new one is bigger.", before: 'This bike is', after: 'than my old bike.', options: ['bigger', 'more big', 'biggest'], answer: 'bigger', tipAr: 'الكلمة القصيرة نضيف لها er: big → bigger.', tipEn: 'Short words take -er: big → bigger.', say: 'This bike is bigger than my old bike.', sayAr: 'هذه الدراجة أكبر من دراجتي القديمة.', srs: { word: 'bigger than', meaning: 'أكبر من' } },
      { id: 'c2', kind: 'tap-mistake', atRatio: RATIOS[1], promptAr: "أبوكِ وهو يعلّمكِ ركوب الدراجة ينصحكِ تكونين أكثر حذراً في الطريق.", promptEn: "While teaching you to ride, Dad advises you to be more careful on the road.", words: ['Be', 'most', 'careful', 'on', 'the', 'road.'], wrongIndex: 1, fixes: ['more', 'much', 'most'], fix: 'more', tipAr: 'للمقارنة بين حالتين نقول more careful، وmost للأفضل بين الكل.', tipEn: 'To compare two situations say more careful; most is for the top of all.', say: 'Be more careful on the road.', sayAr: 'كوني أكثر حذراً على الطريق.', srs: { word: 'more careful', meaning: 'أكثر حذراً' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: "أبوكِ يشجعكِ تكملين المحاولة، ويقول إنكِ بتصيرين أفضل راكبة دراجة.", promptEn: "Dad encourages you to keep trying and says you will become the best rider.", before: 'Keep trying and you will be', after: 'rider!', options: ['the best', 'the goodest', 'more good'], answer: 'the best', tipAr: 'الأفضل بين الكل = the best (مو goodest).', tipEn: 'The top of all = the best (not goodest).', say: 'Keep trying and you will be the best rider!', sayAr: 'استمري وستكونين أفضل راكبة!', srs: { word: 'the best', meaning: 'الأفضل' } },
    ],
  },
  {
    id: 'g10-modals', track: 'grammar', clipId: '43-sleep-early', icon: '🌙',
    titleAr: 'النصيحة والقدرة', titleEn: 'Modals: advice & ability', tag: 'can / should / must + verb',
    ruleAr: 'بعد can و should و must يجي الفعل بدون to وبدون s: You should sleep (مو should to sleep).', ruleEn: 'After can / should / must use the plain verb with no to and no -s: You should sleep (not should to sleep).',
    example: 'You should go to sleep early.',
    checkpoints: [
      { id: 'c1', kind: 'tap-mistake', atRatio: RATIOS[0], promptAr: "قبل النوم أمكِ تشوفكِ سهرانة، فتنصحكِ إنكِ لازم تنامين بدري.", promptEn: "Mum sees you still awake before bed and advises that you should sleep early.", words: ['You', 'should', 'sleeps', 'early.'], wrongIndex: 2, fixes: ['sleep', 'sleeping', 'slept'], fix: 'sleep', tipAr: 'بعد should يجي الفعل الأصلي: should sleep.', tipEn: 'After should comes the plain verb: should sleep.', say: 'You should sleep early.', sayAr: 'يجب أن تنامي مبكراً.', srs: { word: 'should sleep', meaning: 'ينبغي أن تنامي' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: "أمكِ تعيد نصيحتها: يُفضَّل تروحين تنامين بدري الليلة.", promptEn: "Mum repeats her advice: you should go to sleep early tonight.", before: 'You', after: 'go to sleep early.', options: ['should', 'should to', 'shoulds'], answer: 'should', tipAr: 'ما نضيف to بعد should: You should go.', tipEn: 'No to after should: You should go.', say: 'You should go to sleep early.', sayAr: 'ينبغي أن تنامي مبكراً.', srs: { word: 'should go', meaning: 'ينبغي أن تذهبي' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: "تقولين لأمكِ إنكِ تقدرين تصحين نشيطة إذا نمتِ بدري (قدرة).", promptEn: "You tell Mum you can wake up fresh if you sleep early (ability).", before: 'I', after: 'wake up fresh if I sleep early.', options: ['can', 'can to', 'cans'], answer: 'can', tipAr: 'للقدرة نقول can + الفعل الأصلي: I can wake up.', tipEn: 'For ability say can + plain verb: I can wake up.', say: 'I can wake up fresh if I sleep early.', sayAr: 'أقدر أصحى نشيطة إذا نمتُ مبكراً.', srs: { word: 'I can wake up', meaning: 'أقدر أصحى' } },
    ],
  },
  /* ───────────── التهذيب وذوق الكلام ───────────── */
  {
    id: 'p1-polite-requests', track: 'polite', clipId: '35-pass-salt', icon: '🧂',
    titleAr: 'الطلب بأدب', titleEn: 'Polite requests', tag: 'Could I…, please?',
    ruleAr: 'في الطلب المهذّب نبدأ بـ Could I… أو Could you… ونضيف please.', ruleEn: 'A polite request starts with Could I… / Could you… and adds please.',
    example: 'Could you pass me the salt, please?',
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: "على سفرة العشاء أنتِ عطشانة، وتبين تطلبين من أبوكِ ماء بأدب.", promptEn: "At dinner you are thirsty and want to ask Dad for some water politely.", options: [{ en: 'Give me water!', ok: false }, { en: 'Could I have some water, please?', ok: true }, { en: 'Water. Now.', ok: false }], tipAr: 'في الطلب المهذّب نبدأ بـ Could I... ونضيف please.', tipEn: 'Polite requests start with Could I... and add please.', say: 'Could I have some water, please?', sayAr: 'هل يمكنني أخذ بعض الماء، من فضلك؟', srs: { word: 'Could I have…, please?', meaning: 'هل يمكنني أخذ…، من فضلك؟' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: "أبوكِ يطلب منكِ تناولينه الملح، وطلبه ناقص الكلمة المهذبة في آخره.", promptEn: "Dad asks you to pass the salt; his request is missing the polite word at the end.", before: 'Could you pass me the salt,', after: '?', options: ['please', 'now', 'fast'], answer: 'please', tipAr: 'please هي الكلمة السحرية في آخر الطلب.', tipEn: 'please is the magic word at the end of a request.', say: 'Could you pass me the salt, please?', sayAr: 'من فضلكِ، ناوليني الملح.', srs: { word: 'please', meaning: 'من فضلك' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: "الخبز بعيد عنكِ وقريب من أخوكِ، وتبين تطلبينه منه بأدب.", promptEn: "The bread is far from you and close to your brother; you want to ask him for it politely.", options: [{ en: 'Bread! Give it!', ok: false }, { en: 'Could you pass me the bread, please?', ok: true }, { en: "Hey, the bread. Now.", ok: false }], tipAr: 'بدل الأمر الجاف، اسألي: Could you… please?', tipEn: 'Instead of a bossy order, ask: Could you… please?', say: 'Could you pass me the bread, please?', sayAr: 'هل يمكنك أن تناولني الخبز، من فضلك؟', srs: { word: 'Could you pass…, please?', meaning: 'هل يمكنك أن تناولني…؟' } },
    ],
  },
  {
    id: 'p2-excuse-me', track: 'polite', clipId: '45-stay-close', icon: '🛒',
    titleAr: 'الاستئذان بالمرور', titleEn: 'Excusing yourself', tag: 'Excuse me…',
    ruleAr: 'لما تبين تمرين أو تقاطعين أحد قولي Excuse me قبل طلبك.', ruleEn: 'To pass by or get someone’s attention, start with Excuse me.',
    example: 'Excuse me, could I pass, please?',
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: "في السوق مع أمكِ، شخص واقف في الممر وتبين تمرّين من جنبه بأدب.", promptEn: "At the market with Mum, someone is standing in the aisle and you want to pass them politely.", options: [{ en: "Move! You're in my way!", ok: false }, { en: 'Excuse me, could I pass, please?', ok: true }, { en: 'Get out of my way.', ok: false }], tipAr: 'نبدأ بـ Excuse me ثم نطلب بلطف: could I pass, please?', tipEn: 'Start with Excuse me, then ask kindly: could I pass, please?', say: 'Excuse me, could I pass, please?', sayAr: 'لو سمحت، هل يمكنني المرور؟', srs: { word: 'Excuse me', meaning: 'لو سمحت / عفواً' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: "في السوق تبين تسألين البائع وين الخبز، وتبدئين كلامكِ بكلمة لفت الانتباه المهذبة.", promptEn: "At the market you want to ask the seller where the bread is, starting with the polite attention-getter.", before: '', after: 'me, where is the bread?', options: ['Excuse', 'Hey', 'Sorry'], answer: 'Excuse', tipAr: 'لجذب انتباه أحد بأدب نقول Excuse me.', tipEn: 'To get attention politely we say Excuse me.', say: 'Excuse me, where is the bread?', sayAr: 'لو سمحت، أين الخبز؟', srs: { word: 'Excuse me, where is…?', meaning: 'لو سمحت، أين…؟' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: "عند باب المحل شخص واقف وأنتِ تبين تطلعين. كيف تستأذنين بأدب؟", promptEn: "Someone is standing at the shop door and you want to get out. How do you ask politely?", options: [{ en: "You're in my way!", ok: false }, { en: 'Excuse me, may I get through?', ok: true }, { en: "Move, I'm leaving!", ok: false }], tipAr: 'Excuse me + may I… أرق من التذمّر.', tipEn: 'Excuse me + may I… is kinder than complaining.', say: 'Excuse me, may I get through?', sayAr: 'لو سمحت، هل يمكنني المرور؟', srs: { word: 'may I get through', meaning: 'هل يمكنني المرور' } },
    ],
  },
  {
    id: 'p3-sorry', track: 'polite', clipId: '16-sorry', icon: '🥛',
    titleAr: 'الاعتذار بلطف', titleEn: 'Apologizing kindly', tag: "I'm sorry…",
    ruleAr: 'الاعتذار الحلو: I’m sorry + عرض المساعدة. والرد عليه: It’s okay.', ruleEn: 'A kind apology: I’m sorry + an offer to help. The reply: It’s okay.',
    example: "I'm sorry, let me help you.",
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: "على السفرة انكبّ العصير منكِ بالغلط على الطاولة وأمكِ شافت. وش تقولين لها؟", promptEn: "At the table you spilled juice by accident and Mum saw it. What do you say to her?", options: [{ en: 'Not my fault.', ok: false }, { en: "I'm sorry, let me help you.", ok: true }, { en: 'Who cares?', ok: false }], tipAr: 'نعتذر بـ I’m sorry ونعرض المساعدة بدل ما نلوم.', tipEn: 'Say I’m sorry and offer help instead of blaming.', say: "I'm sorry, let me help you.", sayAr: 'أنا آسفة، دعيني أساعدكِ.', srs: { word: "I'm sorry", meaning: 'أنا آسف/ة' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: "كسرتِ كوب أمكِ بدون قصد، وتعتذرين لها وتقولين إنه ما كان قصدكِ.", promptEn: "You broke Mum's cup by accident; you apologise and say you didn't mean to.", before: "I'm", after: ", Mom. I didn't mean to.", options: ['sorry', 'happy', 'fine'], answer: 'sorry', tipAr: 'الاعتذار يبدأ بـ I’m sorry.', tipEn: 'An apology starts with I’m sorry.', say: "I'm sorry, Mom. I didn't mean to.", sayAr: 'أنا آسفة يا أمي، لم أقصد ذلك.', srs: { word: "I didn't mean to", meaning: 'لم أقصد ذلك' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: "أخوكِ اعتذر لكِ لأنه أخذ لعبتكِ بدون إذن. كيف تردّين عليه بلطف وتسامحينه؟", promptEn: "Your brother apologised for taking your toy without asking. How do you reply kindly and forgive him?", options: [{ en: 'Whatever, I don\'t care.', ok: false }, { en: "It's okay, I forgive you.", ok: true }, { en: "Don't do it again, or else!", ok: false }], tipAr: 'نقبل الاعتذار بلطف: It’s okay, I forgive you.', tipEn: 'Accept kindly: It’s okay, I forgive you.', say: "It's okay, I forgive you.", sayAr: 'لا بأس، أنا أسامحك.', srs: { word: 'I forgive you', meaning: 'أنا أسامحك' } },
    ],
  },
  {
    id: 'p4-thanks', track: 'polite', clipId: '18-thanks-gift', icon: '🎁',
    titleAr: 'الشكر والرد عليه', titleEn: 'Thanking & replying warmly', tag: "Thank you! · You're welcome!",
    ruleAr: 'نشكر بحرارة: Thank you so much! ونرد على الشكر: You’re welcome!', ruleEn: 'Thank warmly: Thank you so much! Reply to thanks: You’re welcome!',
    example: 'Thank you so much!',
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: "جدتكِ جات تزوركم وأعطتكِ هدية جميلة. وش تقولين لها؟", promptEn: "Grandma gave you a beautiful gift. What do you say to her?", options: [{ en: 'Whatever, put it there.', ok: false }, { en: 'Thank you so much!', ok: true }, { en: 'Is that all?', ok: false }], tipAr: 'الهدية تستاهل شكر من القلب: Thank you so much!', tipEn: 'A gift deserves warm thanks: Thank you so much!', say: 'Thank you so much!', sayAr: 'شكراً جزيلاً!', srs: { word: 'Thank you so much', meaning: 'شكراً جزيلاً' } },
      { id: 'c2', kind: 'polite-choice', atRatio: RATIOS[1], promptAr: "ساعدتِ جدتكِ تشيل الصحون، فقالت لكِ: Thank you. كيف تردّين عليها بأدب؟", promptEn: "You helped Grandma carry the plates and she said “Thank you.” How do you reply politely?", options: [{ en: 'Yeah, I know.', ok: false }, { en: "You're welcome!", ok: true }, { en: "Okay, bye.", ok: false }], tipAr: 'الرد المهذّب على الشكر: You’re welcome!', tipEn: 'The polite reply to thanks: You’re welcome!', say: "You're welcome!", sayAr: 'على الرحب والسعة!', srs: { word: "You're welcome", meaning: 'على الرحب والسعة / العفو' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: "تشكرين جدتكِ على الهدية، والجملة ناقصة حرف الجر اللي يجي بعد Thank you.", promptEn: "You thank Grandma for the gift; the sentence is missing the preposition that comes after “Thank you”.", before: 'Thank you', after: 'the gift, Grandma.', options: ['for', 'to', 'at'], answer: 'for', tipAr: 'نشكر على الشيء بـ for: Thank you for…', tipEn: 'We thank someone for something: Thank you for…', say: 'Thank you for the gift, Grandma.', sayAr: 'شكراً على الهدية يا جدتي.', srs: { word: 'Thank you for', meaning: 'شكراً على' } },
    ],
  },
  {
    id: 'p5-permission', track: 'polite', clipId: '17-another-piece', icon: '🍰',
    titleAr: 'الاستئذان', titleEn: 'Asking permission', tag: 'May I…?',
    ruleAr: 'قبل ما تاخذين شي مو لكِ استأذني: May I…, please?', ruleEn: 'Before taking something that isn’t yours, ask: May I…, please?',
    example: 'May I borrow this, please?',
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: "عند جدتكِ شفتِ كتاب قصص حلو على الرف، وتبين تستعيرينه منها.", promptEn: "At Grandma's you see a nice storybook on the shelf and want to borrow it.", options: [{ en: "I'll take it.", ok: false }, { en: 'May I borrow this, please?', ok: true }, { en: "It's mine now.", ok: false }], tipAr: 'نستأذن قبل الأخذ: May I borrow this, please?', tipEn: 'Ask first: May I borrow this, please?', say: 'May I borrow this, please?', sayAr: 'هل يمكنني استعارة هذا، من فضلك؟', srs: { word: 'May I borrow', meaning: 'هل يمكنني استعارة' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: "عند جدتكِ أكلتِ قطعة كيك وتبين قطعة ثانية، فتستأذنينها بأدب.", promptEn: "At Grandma's you ate a piece of cake and want another one, so you ask her politely.", before: 'May I', after: 'another piece, please?', options: ['have', 'grab', 'steal'], answer: 'have', tipAr: 'الطلب المهذّب: May I have…, please?', tipEn: 'The polite way: May I have…, please?', say: 'May I have another piece, please?', sayAr: 'هل يمكنني أن آخذ قطعة أخرى، من فضلكِ؟', srs: { word: 'May I have', meaning: 'هل يمكنني أن آخذ' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: "جدتكِ في غرفتها والباب مسكّر، وتبين تدخلين عليها. كيف تستأذنين؟", promptEn: "Grandma is in her room with the door closed and you want to go in. How do you ask?", options: [{ en: "I'm coming in.", ok: false }, { en: 'May I come in?', ok: true }, { en: "Open the door now!", ok: false }], tipAr: 'نطرق الباب ونستأذن: May I come in?', tipEn: 'Knock and ask: May I come in?', say: 'May I come in?', sayAr: 'هل يمكنني الدخول؟', srs: { word: 'May I come in', meaning: 'هل يمكنني الدخول' } },
    ],
  },
  {
    id: 'p6-greetings-hosting', track: 'polite', clipId: '14-missed-grandma', icon: '🏡',
    titleAr: 'الترحيب والضيافة', titleEn: 'Warm greetings & hosting', tag: 'Welcome! How are you?',
    ruleAr: 'نستقبل الضيف بابتسامة: Welcome! How are you today? ونعرض الضيافة: Would you like some tea?', ruleEn: 'Greet a guest warmly: Welcome! How are you today? Then offer something: Would you like some tea?',
    example: 'Welcome! How are you today?',
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: "جدتكِ وصلت عند الباب بعد غياب طويل. كيف ترحبين فيها؟", promptEn: "Grandma arrives at the door after a long time away. How do you welcome her?", options: [{ en: 'What do you want?', ok: false }, { en: 'Welcome! How are you today?', ok: true }, { en: 'Why are you here?', ok: false }], tipAr: 'نرحب بدفء: Welcome! How are you today?', tipEn: 'Welcome warmly: Welcome! How are you today?', say: 'Welcome! How are you today?', sayAr: 'أهلاً وسهلاً! كيف حالكِ اليوم؟', srs: { word: 'Welcome! How are you today?', meaning: 'أهلاً! كيف حالك اليوم؟' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: "جدتكِ واقفة عند الباب، وتدعينها تتفضل وتدخل البيت.", promptEn: "Grandma is standing at the door and you invite her to come inside.", before: 'Please', after: 'in, Grandma.', options: ['come', 'leave', 'wait'], answer: 'come', tipAr: 'ندعو الضيف بلطف: Please come in.', tipEn: 'Invite kindly: Please come in.', say: 'Please come in, Grandma.', sayAr: 'تفضلي بالدخول يا جدتي.', srs: { word: 'Please come in', meaning: 'تفضلي بالدخول' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: "جدتكِ جلست في المجلس، وتبين تضيّفينها شاي. وش تقولين؟", promptEn: "Grandma has sat down in the living room and you want to offer her tea. What do you say?", options: [{ en: 'Sit there.', ok: false }, { en: 'Would you like some tea, Grandma?', ok: true }, { en: "I'm busy now.", ok: false }], tipAr: 'نعرض الضيافة بـ Would you like…?', tipEn: 'Offer hospitality with Would you like…?', say: 'Would you like some tea, Grandma?', sayAr: 'هل تحبين بعض الشاي يا جدتي؟', srs: { word: 'Would you like some…?', meaning: 'هل تحب بعض…؟' } },
    ],
  },
  {
    id: 'p7-offering-help', track: 'polite', clipId: '22-carry-bags', icon: '🛍️',
    titleAr: 'عرض المساعدة بلطف', titleEn: 'Offering help kindly', tag: 'Would you like some help?',
    ruleAr: 'نعرض المساعدة بلطف: Would you like some help with that? أو Let me help you. ونقبلها بـ Yes, please.', ruleEn: 'Offer help kindly: Would you like some help with that? or Let me help you. Accept with Yes, please.',
    example: 'Would you like some help with that?',
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: "أمكِ راجعة من التسوق وشايلة أكياس ثقيلة كثيرة. كيف تعرضين عليها المساعدة؟", promptEn: "Mum is back from shopping carrying many heavy bags. How do you offer to help?", options: [{ en: 'Do it yourself.', ok: false }, { en: 'Would you like some help with that?', ok: true }, { en: 'Not my problem.', ok: false }], tipAr: 'نعرض المساعدة بسؤال لطيف: Would you like some help?', tipEn: 'Offer help with a kind question: Would you like some help?', say: 'Would you like some help with that?', sayAr: 'هل تحبين بعض المساعدة في ذلك؟', srs: { word: 'Would you like some help?', meaning: 'هل تحب بعض المساعدة؟' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: "أمكِ تعبت من شيل الأكياس، فتعرضين عليها إنكِ تشيلينها معها.", promptEn: "Mum is tired from carrying the bags, so you offer to carry them with her.", before: 'Let me', after: 'you carry the bags, Mom.', options: ['help', 'hurt', 'stop'], answer: 'help', tipAr: 'Let me help you = دعيني أساعدكِ.', tipEn: 'Let me help you = I want to help.', say: 'Let me help you carry the bags, Mom.', sayAr: 'دعيني أساعدكِ في حمل الأكياس يا أمي.', srs: { word: 'Let me help you', meaning: 'دعني أساعدك' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: "جارتكم عرضت تفتح لكِ الباب وأنتِ شايلة الأكياس. كيف تقبلين مساعدتها بلطف؟", promptEn: "A neighbour offers to open the door while you are carrying the bags. How do you accept kindly?", options: [{ en: 'No. Go away.', ok: false }, { en: 'Yes, please. Thank you so much!', ok: true }, { en: "Fine. Do it fast.", ok: false }], tipAr: 'نقبل المساعدة بشكر: Yes, please. Thank you!', tipEn: 'Accept help with thanks: Yes, please. Thank you!', say: 'Yes, please. Thank you so much!', sayAr: 'نعم من فضلك. شكراً جزيلاً!', srs: { word: 'Yes, please', meaning: 'نعم من فضلك' } },
    ],
  },
  {
    id: 'p8-polite-disagreement', track: 'polite', clipId: '31-bored', icon: '🧩',
    titleAr: 'الاختلاف بأدب', titleEn: 'Polite disagreement', tag: 'I see your point, but…',
    ruleAr: 'نختلف بلطف: نعترف بكلام الآخر أولاً (I see your point) ثم نقترح (maybe we could try…). ما نقول You’re wrong!', ruleEn: 'Disagree kindly: first acknowledge them (I see your point), then suggest (maybe we could try…). Never You’re wrong!',
    example: 'I see your point. Maybe we could try both?',
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: "يوم ممطر، أمكِ تقترح ترسمون لوحة وأنتِ تفضلين لغزاً (puzzle). كيف تقترحين فكرتكِ بلطف؟", promptEn: "On a rainy day Mum suggests painting, but you prefer a puzzle. How do you suggest your idea kindly?", options: [{ en: "You're wrong!", ok: false }, { en: 'Painting sounds nice. Maybe we could try a puzzle too?', ok: true }, { en: "That's a boring idea.", ok: false }], tipAr: 'نمدح الفكرة ثم نقترح: Maybe we could try…', tipEn: 'Praise the idea, then suggest: Maybe we could try…', say: 'Painting sounds nice. Maybe we could try a puzzle too?', sayAr: 'الرسم يبدو جميلاً. ربما نجرب لغزاً أيضاً؟', srs: { word: 'maybe we could try', meaning: 'ربما نجرب' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: "تبين تقولين لأمكِ إنكِ تفهمين رأيها، لكنكِ تشوفين الألغاز ممتعة بعد.", promptEn: "You want to tell Mum you understand her view, but you think puzzles are fun too.", before: 'I', after: 'your point, but I think puzzles are fun too.', options: ['see', 'hate', 'break'], answer: 'see', tipAr: 'I see your point = أفهم وجهة نظرك.', tipEn: 'I see your point = I understand you.', say: 'I see your point, but I think puzzles are fun too.', sayAr: 'أفهم وجهة نظركِ، لكن أظن الألغاز ممتعة أيضاً.', srs: { word: 'I see your point', meaning: 'أفهم وجهة نظرك' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: "أمكِ تقول إن الرسم أحسن من اللغز، وأنتِ ما تتفقين معها تماماً. كيف تختلفين معها بأدب؟", promptEn: "Mum says painting is better than a puzzle and you don't fully agree. How do you disagree politely?", options: [{ en: "You're wrong!", ok: false }, { en: 'I see your point. Maybe we could try both?', ok: true }, { en: "No! I won't.", ok: false }], tipAr: 'الاختلاف المهذّب: I see your point + اقتراح.', tipEn: 'Polite disagreement: I see your point + a suggestion.', say: 'I see your point. Maybe we could try both?', sayAr: 'أفهم وجهة نظركِ. ربما نجرب الاثنين؟', srs: { word: 'try both', meaning: 'نجرب الاثنين' } },
    ],
  },
  {
    id: 'p9-table-manners', track: 'polite', clipId: '37-bismillah', icon: '🍚',
    titleAr: 'آداب السفرة والمشاركة', titleEn: 'Table manners & sharing', tag: 'Could you pass…? Would you like some?',
    ruleAr: 'على السفرة: نطلب بـ Could you pass…, please? ونعرض بـ Would you like some? ونستأذن بـ May I be excused?', ruleEn: 'At the table: ask with Could you pass…, please? Offer with Would you like some? Leave with May I be excused?',
    example: 'Could you pass the rice, please?',
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: "قلتوا بسم الله وبدأتوا الأكل، وصحن الأرز بعيد عنكِ عند أبوكِ. كيف تطلبينه؟", promptEn: "You said Bismillah and started eating; the rice is far from you, next to Dad. How do you ask for it?", options: [{ en: 'Give me that now!', ok: false }, { en: 'Could you pass the rice, please?', ok: true }, { en: "I'm taking it all.", ok: false }], tipAr: 'نطلب بأدب: Could you pass…, please?', tipEn: 'Ask politely: Could you pass…, please?', say: 'Could you pass the rice, please?', sayAr: 'هل يمكنك أن تناولني الأرز، من فضلك؟', srs: { word: 'Could you pass…?', meaning: 'هل يمكنك أن تناولني…؟' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: "وأنتم على السفرة، تعرضين على أبوكِ شوية أرز زيادة.", promptEn: "At the table you offer Dad some more rice.", before: 'Would you like', after: 'rice, Dad?', options: ['some', 'any', 'a'], answer: 'some', tipAr: 'نعرض بلطف: Would you like some…?', tipEn: 'Offer kindly: Would you like some…?', say: 'Would you like some rice, Dad?', sayAr: 'هل تحب بعض الأرز يا أبي؟', srs: { word: 'some rice, Dad', meaning: 'بعض الأرز يا أبي' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: "خلصتِ أكلكِ وتبين تقومين من السفرة قبل الباقين. كيف تستأذنين؟", promptEn: "You have finished eating and want to leave the table before the others. How do you ask?", options: [{ en: "I'm done. Bye.", ok: false }, { en: 'May I be excused, please?', ok: true }, { en: 'Clear this now!', ok: false }], tipAr: 'نستأذن قبل ما نقوم: May I be excused, please?', tipEn: 'Ask before leaving: May I be excused, please?', say: 'May I be excused, please?', sayAr: 'هل يمكنني الاستئذان، من فضلك؟', srs: { word: 'May I be excused?', meaning: 'هل أستأذن؟' } },
    ],
  },
  {
    id: 'p10-comforting', track: 'polite', clipId: '48-dont-cry-brother', icon: '🤗',
    titleAr: 'المواساة والتشجيع', titleEn: 'Comforting & encouraging', tag: "It's okay · You can do it!",
    ruleAr: 'نواسي بلطف: It’s okay, I’m here with you. ونشجّع: You can do it! بدل Stop crying.', ruleEn: 'Comfort gently: It’s okay, I’m here with you. Encourage: You can do it! Not Stop crying.',
    example: "It's okay, I'm here with you.",
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: "أخوكِ الصغير يبكي لأن لعبته ضاعت. كيف تواسينه؟", promptEn: "Your little brother is crying because he lost his toy. How do you comfort him?", options: [{ en: 'Stop crying.', ok: false }, { en: "It's okay, I'm here with you.", ok: true }, { en: 'Be quiet!', ok: false }], tipAr: 'نطمئن الباكي: It’s okay, I’m here with you.', tipEn: 'Reassure gently: It’s okay, I’m here with you.', say: "It's okay, I'm here with you.", sayAr: 'لا بأس، أنا معك.', srs: { word: "I'm here with you", meaning: 'أنا معك' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: "تطمّنين أخوكِ إنكِ جنبه، وتدعينه يلعب معكِ.", promptEn: "You reassure your brother that you are by his side and invite him to play.", before: "I'm", after: "with you. Come, let's play.", options: ['here', 'far', 'busy'], answer: 'here', tipAr: 'I’m here with you = أنا بجانبك.', tipEn: 'I’m here with you = I am by your side.', say: "I'm here with you. Come, let's play.", sayAr: 'أنا معك. تعال نلعب.', srs: { word: "Let's play", meaning: 'تعال نلعب' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: "أخوكِ خايف يجرّب يركب الدراجة لأول مرة. كيف تشجعينه؟", promptEn: "Your brother is scared to ride a bike for the first time. How do you encourage him?", options: [{ en: "You can't do it.", ok: false }, { en: 'You can do it! I believe in you.', ok: true }, { en: 'Hurry up!', ok: false }], tipAr: 'نشجع بثقة: You can do it!', tipEn: 'Encourage with confidence: You can do it!', say: 'You can do it! I believe in you.', sayAr: 'تقدر! أنا أثق بك.', srs: { word: 'You can do it', meaning: 'تقدر تسويها' } },
    ],
  },
  /* ───────────── الدفعة الثالثة — قواعد متقدّمة (B2/C1) ───────────── */
  {
    id: 'g11-advanced-conditionals', track: 'grammar', clipId: '11-dont-be-afraid', icon: '⛈️',
    titleAr: 'الشرط الثاني والثالث (المتخيَّل)', titleEn: 'Second & third conditionals', tag: 'If I were… I would · If I had…, I would have…',
    ruleAr: 'للشي المتخيَّل الآن أو في المستقبل نستخدم الشرط الثاني: If + ماضي بسيط، would + الفعل. وللندم على شي ما صار في الماضي نستخدم الشرط الثالث: If + had + التصريف الثالث، would have + التصريف الثالث. ومع I/he/she نقول were في الشرط الثاني.', ruleEn: 'For something imagined now or later, use the second conditional: If + past simple, would + verb. For regret about the past, use the third: If + had + past participle, would have + past participle. With I/he/she we say were in the second conditional.',
    example: 'If I had known you were scared, I would have come sooner.',
    checkpoints: [
      { id: 'c1', kind: 'live-blank', atRatio: RATIOS[0], promptAr: "ليلة عاصفة، وتتخيلين موقفاً غير حقيقي الآن: لو كنتِ خايفة، كنتِ بتتصلين على أمكِ (الشرط الثاني).", promptEn: "On a stormy night you imagine an unreal situation now: if you were afraid, you would call Mum (second conditional).", before: 'If I', after: 'afraid, I would call you.', options: ['were', 'am', 'will be'], answer: 'were', tipAr: 'في الشرط الثاني نستخدم were مع I: If I were afraid.', tipEn: 'In the second conditional use were with I: If I were afraid.', say: 'If I were afraid, I would call you.', sayAr: 'لو كنتُ خائفة، لاتصلتُ بكِ.', srs: { word: 'If I were', meaning: 'لو كنتُ (شرط متخيَّل)' } },
      { id: 'c2', kind: 'tap-mistake', atRatio: RATIOS[1], promptAr: "الأم تندم على شيء في الماضي: لو كانت عرفت إنكِ خايفة، كان جات أسرع (الشرط الثالث).", promptEn: "Mum regrets something in the past: if she had known you were scared, she would have come sooner (third conditional).", words: ['If', 'I', 'know', 'you', 'were', 'scared,', 'I', 'would', 'have', 'come', 'sooner.'], wrongIndex: 2, fixes: ['had known', 'knew', 'knows'], fix: 'had known', tipAr: 'الشرط الثالث يحتاج had + التصريف الثالث: If I had known.', tipEn: 'The third conditional needs had + past participle: If I had known.', say: 'If I had known you were scared, I would have come sooner.', sayAr: 'لو كنتُ أعرف أنكِ خائفة، لجئتُ أبكر.', srs: { word: 'If I had known', meaning: 'لو كنتُ أعرف (ندم على الماضي)' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: "الأم تتكلم عن ليلة ماضية متخيَّلة: لو كان المطر نزل طول الليل، كانت بقيت جنبكِ.", promptEn: "Mum talks about an imagined past night: if it had rained all night, she would have stayed beside you.", before: 'If it had rained all night, I', after: 'stayed beside you.', options: ['would have', 'will have', 'would'], answer: 'would have', tipAr: 'جواب الشرط الثالث: would have + التصريف الثالث.', tipEn: 'The third-conditional result: would have + past participle.', say: 'If it had rained all night, I would have stayed beside you.', sayAr: 'لو أمطرت طوال الليل، لبقيتُ بجانبكِ.', srs: { word: 'would have stayed', meaning: 'لبقيتُ (ما صار)' } },
    ],
  },
  {
    id: 'g12-passive-voice', track: 'grammar', clipId: '12-broken-toy', icon: '🧸',
    titleAr: 'المبني للمجهول عبر الأزمنة', titleEn: 'Passive voice across tenses', tag: 'was broken · is being fixed · will be fixed',
    ruleAr: 'المبني للمجهول = be + التصريف الثالث، ونغيّر be حسب الزمن: was broken (ماضي)، is being fixed (يحدث الآن)، has been fixed (تم)، will be fixed (مستقبل). نستخدمه لما يهمّنا الفعل نفسه أكثر من الفاعل.', ruleEn: 'Passive = be + past participle, and be changes with the tense: was broken (past), is being fixed (happening now), has been fixed (done), will be fixed (future). Use it when the action matters more than who does it.',
    example: 'My toy broke, but it will be fixed.',
    checkpoints: [
      { id: 'c1', kind: 'tap-mistake', atRatio: RATIOS[0], promptAr: "البنت حزينة لأن لعبتها انكسرت أمس، وتحكي وش صار للعبة بصيغة المبني للمجهول في الماضي.", promptEn: "The girl is sad because her toy got broken yesterday; she describes it in the past passive.", words: ['My', 'toy', 'was', 'broke', 'yesterday.'], wrongIndex: 3, fixes: ['broken', 'break', 'breaking'], fix: 'broken', tipAr: 'بعد was في المجهول يأتي التصريف الثالث: was broken.', tipEn: 'After was in the passive comes the past participle: was broken.', say: 'My toy was broken yesterday.', sayAr: 'انكسرت لعبتي أمس.', srs: { word: 'was broken', meaning: 'انكسرت (مجهول ماضي)' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: "الأم بدأت تصلّح اللعبة الآن، والبنت تقول إن اللعبة يتم تصليحها في هذه اللحظة.", promptEn: "Mum has started fixing the toy right now, and the girl says the toy is being fixed at this moment.", before: 'My toy is', after: 'right now.', options: ['being fixed', 'fixing', 'been fixed'], answer: 'being fixed', tipAr: 'المجهول المستمر: is being + التصريف الثالث.', tipEn: 'Present continuous passive: is being + past participle.', say: 'My toy is being fixed right now.', sayAr: 'لعبتي يتم إصلاحها الآن.', srs: { word: 'is being fixed', meaning: 'يتم إصلاحها الآن' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: "الأم تطمئن البنت إن اللعبة سيتم تصليحها معاً في المستقبل.", promptEn: "Mum reassures the girl that the toy will be fixed together in the future.", before: "Don't worry, it will", after: 'together.', options: ['be fixed', 'fix', 'being fixed'], answer: 'be fixed', tipAr: 'المجهول في المستقبل: will be + التصريف الثالث.', tipEn: 'Future passive: will be + past participle.', say: "Don't worry, it will be fixed together.", sayAr: 'لا تقلقي، سيتم إصلاحها معاً.', srs: { word: 'will be fixed', meaning: 'سيتم إصلاحها' } },
    ],
  },
  {
    id: 'g13-reported-speech', track: 'grammar', clipId: '50-missed-dad', icon: '👨‍👧',
    titleAr: 'الكلام المنقول وإرجاع الزمن', titleEn: 'Reported speech & backshifting', tag: 'said (that) she had… · asked how… was',
    ruleAr: 'لما ننقل كلام أحد، نرجّع الزمن خطوة للخلف: المضارع يصير ماضي، والماضي أو المضارع التام يصير ماضياً تاماً (had + التصريف الثالث). وفي السؤال المنقول يرجع ترتيب الجملة الخبرية: asked how work was (مو how was work).', ruleEn: 'When we report what someone said, we move the tense one step back: present → past, past or present perfect → past perfect (had + past participle). In a reported question the word order goes back to a statement: asked how work was (not how was work).',
    example: 'She said she had missed him.',
    checkpoints: [
      { id: 'c1', kind: 'live-blank', atRatio: RATIOS[0], promptAr: "البنت قالت لأبوها: «I missed you!» الحين تنقلين كلامها لشخص ثاني بالكلام المنقول (الزمن يرجع خطوة للماضي).", promptEn: "The girl told Dad “I missed you!” Now you report her words to someone else (the tense moves one step back).", before: 'She said she', after: 'him.', options: ['had missed', 'has missed', 'miss'], answer: 'had missed', tipAr: 'بعد said نرجع الزمن للماضي التام: she had missed.', tipEn: 'After said, backshift to the past perfect: she had missed.', say: 'She said she had missed him.', sayAr: 'قالت إنها اشتاقت إليه.', srs: { word: 'she had missed', meaning: 'إنها اشتاقت (كلام منقول)' } },
      { id: 'c2', kind: 'tap-mistake', atRatio: RATIOS[1], promptAr: "البنت سألت أبوها: «How was work?» تنقلين سؤالها بالكلام المنقول — انتبهي لزمن الفعل.", promptEn: "The girl asked Dad “How was work?” You report her question — watch the verb tense.", words: ['She', 'asked', 'how', 'his', 'work', 'is.'], wrongIndex: 5, fixes: ['was', 'are', 'be'], fix: 'was', tipAr: 'في السؤال المنقول يرجع الترتيب خبرياً: how his work was.', tipEn: 'In a reported question the order is a statement: how his work was.', say: 'She asked how his work was.', sayAr: 'سألته كيف كان عمله.', srs: { word: 'asked how his work was', meaning: 'سألته كيف كان عمله' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: "الأب قال للبنت: «I missed you so much.» تنقلين كلامه بالكلام المنقول.", promptEn: "Dad told the girl “I missed you so much.” You report his words.", before: 'He told her he', after: 'her very much.', options: ['had missed', 'has missed', 'missing'], answer: 'had missed', tipAr: 'بعد told her نستخدم الماضي التام: he had missed her.', tipEn: 'After told her use the past perfect: he had missed her.', say: 'He told her he had missed her very much.', sayAr: 'قال لها إنه اشتاق إليها كثيراً.', srs: { word: 'he had missed her', meaning: 'إنه اشتاق إليها' } },
    ],
  },
  {
    id: 'g14-past-modals', track: 'grammar', clipId: '32-calm-down', icon: '🧩',
    titleAr: 'أفعال الاحتمال والندم في الماضي', titleEn: 'Past modals: deduction & regret', tag: 'must have · might have · should have',
    ruleAr: 'للاستنتاج عن الماضي: must have + التصريف الثالث (أكيد)، might/could have + التصريف الثالث (ربما). وللندم أو اللوم: should have + التصريف الثالث (كان ينبغي).', ruleEn: 'For deductions about the past: must have + past participle (sure), might/could have + past participle (possible). For regret or criticism: should have + past participle.',
    example: 'The puzzle might have been too hard.',
    checkpoints: [
      { id: 'c1', kind: 'live-blank', atRatio: RATIOS[0], promptAr: "البنت تضايقت من لغز صعب وأمها تهدّيها. تستنتجين سبباً محتملاً في الماضي: يمكن اللغز كان صعباً جداً.", promptEn: "The girl got upset with a hard puzzle and Mum calms her. You guess a possible past reason: the puzzle might have been too hard.", before: 'The puzzle', after: 'have been too hard.', options: ['might', 'might to', 'mights'], answer: 'might', tipAr: 'للاحتمال في الماضي: might have + التصريف الثالث.', tipEn: 'For a past possibility: might have + past participle.', say: 'The puzzle might have been too hard.', sayAr: 'ربما كانت اللعبة صعبة جداً.', srs: { word: 'might have been', meaning: 'ربما كانت' } },
      { id: 'c2', kind: 'tap-mistake', atRatio: RATIOS[1], promptAr: "البنت ندمانة لأنها استسلمت بسرعة، وتقول إنه ما كان المفروض تستسلم بهالسرعة.", promptEn: "The girl regrets giving up so fast and says she shouldn't have given up so quickly.", words: ['I', "shouldn't", 'gave', 'up', 'so', 'quickly.'], wrongIndex: 2, fixes: ['have given', 'given', 'give'], fix: 'have given', tipAr: 'للندم: should have + التصريف الثالث: should have given.', tipEn: 'For regret: should have + past participle: should have given.', say: "I shouldn't have given up so quickly.", sayAr: 'ما كان ينبغي أن أستسلم بهذه السرعة.', srs: { word: "shouldn't have given up", meaning: 'ما كان ينبغي أن أستسلم' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: "الأم هادئة وتحل الألغاز بسرعة، فتستنتجين بثقة إنها أكيد حلّت ألغازاً كثيرة قبل.", promptEn: "Mum is calm and solves puzzles fast, so you conclude with confidence that she must have solved many before.", before: 'Mum', after: 'have solved many puzzles before.', options: ['must', 'must to', 'musts'], answer: 'must', tipAr: 'للاستنتاج الأكيد عن الماضي: must have + التصريف الثالث.', tipEn: 'For a confident past deduction: must have + past participle.', say: 'Mum must have solved many puzzles before.', sayAr: 'لابد أن أمي حلّت ألغازاً كثيرة من قبل.', srs: { word: 'must have solved', meaning: 'لابد أنها حلّت' } },
    ],
  },
  {
    id: 'g15-relative-clauses', track: 'grammar', clipId: '27-homework-dad', icon: '📝',
    titleAr: 'جمل الوصل المعرِّفة وغير المعرِّفة', titleEn: 'Defining & non-defining relative clauses', tag: 'who · whose · which (,…,)',
    ruleAr: 'جملة الوصل تصف اسماً: who للأشخاص، which للأشياء، whose للملكية. الجملة المعرِّفة تحدد مَن نقصد (بدون فواصل)، وغير المعرِّفة تضيف معلومة إضافية بين فاصلتين، ولا نستخدم that في غير المعرِّفة.', ruleEn: 'A relative clause describes a noun: who for people, which for things, whose for possession. A defining clause says which one we mean (no commas); a non-defining clause adds extra information between commas, and that is never used in non-defining clauses.',
    example: 'Dad, who is very patient, helps me.',
    checkpoints: [
      { id: 'c1', kind: 'live-blank', atRatio: RATIOS[0], promptAr: "تعرّفين أبوكِ لصديقتكِ: هو الشخص اللي يساعدكِ في الواجب (نتكلم عن شخص).", promptEn: "You introduce Dad to a friend: he is the person who helps you with homework (we are talking about a person).", before: 'Dad is the person', after: 'helps me with my homework.', options: ['who', 'which', 'whose'], answer: 'who', tipAr: 'للأشخاص نستخدم who: the person who helps me.', tipEn: 'For people use who: the person who helps me.', say: 'Dad is the person who helps me with my homework.', sayAr: 'أبي هو الشخص الذي يساعدني في واجبي.', srs: { word: 'the person who', meaning: 'الشخص الذي' } },
      { id: 'c2', kind: 'tap-mistake', atRatio: RATIOS[1], promptAr: "تمدحين أبوكِ بمعلومة إضافية بين فاصلتين: أبوي، اللي صبور جداً، يساعدني.", promptEn: "You praise Dad with extra information between commas: my dad, who is very patient, helps me.", words: ['My', 'dad,', 'which', 'is', 'very', 'patient,', 'helps', 'me.'], wrongIndex: 2, fixes: ['who', 'whose', 'whom'], fix: 'who', tipAr: 'أبي شخص، فنقول who حتى بين الفاصلتين: dad, who…', tipEn: 'Dad is a person, so use who even between commas: dad, who…', say: 'My dad, who is very patient, helps me.', sayAr: 'أبي، الذي هو صبور جداً، يساعدني.', srs: { word: 'dad, who is very patient', meaning: 'أبي الذي هو صبور جداً' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: "تقولين إنكِ تحبين أبوكِ، وإن شرحه (الشرح حقّه هو) دائماً واضح.", promptEn: "You say you love your dad, and that his explanations (they belong to him) are always clear.", before: 'I love my dad,', after: 'explanations are always clear.', options: ['whose', 'who', 'which'], answer: 'whose', tipAr: 'للملكية نستخدم whose: my dad, whose explanations…', tipEn: 'For possession use whose: my dad, whose explanations…', say: 'I love my dad, whose explanations are always clear.', sayAr: 'أحب أبي، الذي شروحه واضحة دائماً.', srs: { word: 'whose explanations', meaning: 'الذي شروحه' } },
    ],
  },
  /* ───────────── التهذيب وذوق الكلام — مبني على قواعد متقدّمة ───────────── */
  {
    id: 'p11-indirect-questions', track: 'polite', clipId: '33-excited-trip', icon: '🧳',
    titleAr: 'السؤال غير المباشر بأدب (السفر)', titleEn: 'Polite indirect questions (travel)', tag: 'Could you tell me where… is?',
    ruleAr: 'السؤال المهذّب (لشخص غريب أو حتى لأحد من أهلكِ) يبدأ بمقدمة لطيفة (Could you tell me… / Do you know…) ثم يرجع ترتيب الجملة الخبرية: where the gate is، وليس where is the gate. وبدون do/does.', ruleEn: 'A polite question (to a stranger, or even to family) starts with a soft opener (Could you tell me… / Do you know…) and then uses statement word order: where the gate is, not where is the gate — and no do/does.',
    example: 'Could you tell me where the gate is?',
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: "قبل الرحلة تدوّرين حقيبتكِ الصغيرة وما لقيتيها. كيف تسألين أمكِ بسؤال غير مباشر ومؤدب؟", promptEn: "Before the trip you can't find your little bag. How do you ask Mum with a polite indirect question?", options: [{ en: 'Where is my bag? Tell me!', ok: false }, { en: 'Could you tell me where my little bag is?', ok: true }, { en: 'Hey, bag? Where?', ok: false }], tipAr: "ابدئي بـ Could you tell me… ثم ترتيب الخبر: where my little bag is (بدون is قبل الفاعل).", tipEn: "Start with Could you tell me… then statement order: where my little bag is.", say: "Could you tell me where my little bag is?", sayAr: "هل يمكنكِ أن تخبريني أين حقيبتي الصغيرة؟", srs: { word: "Could you tell me where my little bag is", meaning: "هل تخبريني أين حقيبتي الصغيرة؟" } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: "تسألين أمكِ عن موعد بداية الرحلة بسؤال غير مباشر يبدأ بـ Do you know.", promptEn: "You ask Mum what time the trip starts with an indirect question beginning with “Do you know”.", before: 'Do you know what time the trip', after: '?', options: ['starts', 'does start', 'start does'], answer: 'starts', tipAr: 'بعد Do you know… ما نستخدم does: what time the trip starts.', tipEn: 'After Do you know… we drop does: what time the trip starts.', say: 'Do you know what time the trip starts?', sayAr: 'هل تعرف متى تبدأ الرحلة؟', srs: { word: 'Do you know what time the trip starts', meaning: 'هل تعرف متى تبدأ الرحلة؟' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: "وأنتِ تجهزين حقيبتكِ تبين تعرفين من أمكِ متى بتطلعون، بأسلوب لطيف جداً.", promptEn: "While packing your bag you want to find out from Mum, very gently, when you are leaving.", options: [{ en: 'When we leave? Say now.', ok: false }, { en: 'I was wondering if you knew when we are leaving.', ok: true }, { en: 'Tell me when.', ok: false }], tipAr: 'I was wondering if… أرق طريقة للسؤال.', tipEn: 'I was wondering if… is the softest way to ask.', say: 'I was wondering if you knew when we are leaving.', sayAr: 'كنت أتساءل إن كنتِ تعرفين متى سنغادر.', srs: { word: 'I was wondering if you knew', meaning: 'كنت أتساءل إن كنت تعرف' } },
    ],
  },
  {
    id: 'p12-hypothetical-requests', track: 'polite', clipId: '15-may-i-come-in', icon: '🚪',
    titleAr: 'الطلب الافتراضي والتلطيف', titleEn: 'Hypothetical polite requests & softeners', tag: 'Would you mind if I…? · I was wondering if…',
    ruleAr: 'لتلطيف الطلب نستخدم صيغة افتراضية: Would you mind if I + ماضي (Would you mind if I came in?)، أو I was wondering if I could… . وكلما كان الطلب أبعد زمنياً كان ألطف.', ruleEn: 'To soften a request we use a hypothetical form: Would you mind if I + past (Would you mind if I came in?), or I was wondering if I could… . The more distant the form, the more polite it sounds.',
    example: 'Would you mind if I came in?',
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: "أمكِ في غرفتها، وأنتِ عند الباب وتبين تستأذنين تدخلين بألطف طريقة.", promptEn: "Mum is in her room; you are at the door and want to ask to come in as gently as possible.", options: [{ en: 'Open it. I want in.', ok: false }, { en: 'Would you mind if I came in?', ok: true }, { en: 'Let me in now!', ok: false }], tipAr: 'Would you mind if I + ماضي = طلب لطيف جداً.', tipEn: 'Would you mind if I + past = a very polite request.', say: 'Would you mind if I came in?', sayAr: 'هل تمانعين لو دخلت؟', srs: { word: 'Would you mind if I came in', meaning: 'هل تمانع لو دخلت؟' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: "الغرفة حارة، وتبين تستأذنين أمكِ تفتحين النافذة بأسلوب افتراضي مهذب.", promptEn: "The room is hot and you want to ask Mum, very politely, if you could open the window.", before: 'Would you mind if I', after: 'the window?', options: ['opened', 'open', 'opening'], answer: 'opened', tipAr: 'بعد Would you mind if I يأتي الفعل في الماضي: opened.', tipEn: 'After Would you mind if I the verb is in the past: opened.', say: 'Would you mind if I opened the window?', sayAr: 'هل تمانعين لو فتحت النافذة؟', srs: { word: 'if I opened the window', meaning: 'لو فتحت النافذة' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: "أمكِ رحّبت فيكِ، وتبين تجلسين جنبها. كيف تطلبين بلطف؟", promptEn: "Mum welcomed you in and you would like to sit next to her. How do you ask kindly?", options: [{ en: 'I sit here.', ok: false }, { en: 'I was wondering if I could sit here.', ok: true }, { en: "Move, I'm sitting here.", ok: false }], tipAr: 'I was wondering if I could… طلب راقٍ وهادئ.', tipEn: 'I was wondering if I could… is a refined, gentle request.', say: 'I was wondering if I could sit here.', sayAr: 'كنت أتساءل إن كان بإمكاني الجلوس هنا.', srs: { word: 'I was wondering if I could sit', meaning: 'كنت أتساءل إن كان بإمكاني الجلوس' } },
    ],
  },
  {
    id: 'p13-polite-preferences', track: 'polite', clipId: '29-swing', icon: '🎠',
    titleAr: 'تفضيلات مهذّبة واقتراحات دبلوماسية', titleEn: 'Polite preferences & diplomatic suggestions', tag: "I'd rather we… · It might be better if…",
    ruleAr: 'للتعبير عن تفضيل بلطف: I’d rather + فاعل + ماضي (I’d rather we waited). وللاقتراح الدبلوماسي: It might be better if we + ماضي. الماضي هنا مو للزمن، بل للتلطيف.', ruleEn: 'To state a preference politely: I’d rather + subject + past (I’d rather we waited). For a diplomatic suggestion: It might be better if we + past. The past here is not about time; it softens the tone.',
    example: "I'd rather we waited for our turn.",
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: "في الحديقة أختكِ تبي تتجاوز الدور على المرجيحة، وأنتِ تفضلين تنتظرون دوركم. كيف تقولين لها بلطف؟", promptEn: "At the park your sister wants to skip the queue for the swing, but you'd rather wait your turn. How do you tell her kindly?", options: [{ en: 'My turn! Move!', ok: false }, { en: "I'd rather we waited for our turn.", ok: true }, { en: 'Give it to me now.', ok: false }], tipAr: 'I’d rather we + ماضي = تفضيل مهذّب.', tipEn: 'I’d rather we + past = a polite preference.', say: "I'd rather we waited for our turn.", sayAr: 'أفضّل أن ننتظر دورنا.', srs: { word: "I'd rather we waited", meaning: 'أفضل أن ننتظر' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: "أمكِ تقول انتظري دوركِ، وأنتِ تقترحين بلطف إنكم تنتظرون شوي زيادة.", promptEn: "Mum says wait your turn, and you gently suggest waiting a little longer.", before: 'It might be better if we', after: 'a little longer.', options: ['waited', 'wait', 'waiting'], answer: 'waited', tipAr: 'بعد It might be better if we يأتي الماضي: waited.', tipEn: 'After It might be better if we comes the past: waited.', say: 'It might be better if we waited a little longer.', sayAr: 'قد يكون أفضل لو انتظرنا قليلاً أكثر.', srs: { word: 'It might be better if we waited', meaning: 'قد يكون أفضل لو انتظرنا' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: "صديقتكِ تعزم عليكِ تركبين قبل دوركِ، وأنتِ ما تبين. كيف ترفضين بلطف؟", promptEn: "Your friend offers to let you go before your turn, but you don't want to. How do you refuse kindly?", options: [{ en: 'No way.', ok: false }, { en: "I'd prefer not to go before my turn, if you don't mind.", ok: true }, { en: "Stop it. I don't want to.", ok: false }], tipAr: 'I’d prefer not to… if you don’t mind = رفض راقٍ.', tipEn: 'I’d prefer not to… if you don’t mind = a graceful refusal.', say: "I'd prefer not to go before my turn, if you don't mind.", sayAr: 'أفضل ألا أركب قبل دوري، إذا ما عندك مانع.', srs: { word: "I'd prefer not to go before my turn", meaning: 'أفضل ألا أذهب قبل دوري' } },
    ],
  },
  {
    id: 'p14-hedged-feedback', track: 'polite', clipId: '42-read-aloud', icon: '📖',
    titleAr: 'ملاحظات دبلوماسية وتلطيف بالأفعال الناقصة', titleEn: 'Diplomatic feedback & modal hedging', tag: 'It seems to have been… · We could have…',
    ruleAr: 'لما نعلّق على شي صار، نلطّف الكلام: It seems to have been… بدل It was bad، وWe could have… بدل You did it wrong. التلطيف يحفظ مشاعر الآخر.', ruleEn: 'When commenting on something that happened, soften it: It seems to have been… instead of It was bad, and We could have… instead of You did it wrong. Hedging protects the other person’s feelings.',
    example: 'It seems to have been a little quiet.',
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: "جدتكِ طلبت من أختكِ تقرأ القصة بصوت عالٍ، لكن صوتها كان واطي. كيف تعلّقين بلطف بدون ما تجرحينها؟", promptEn: "Grandma asked your sister to read the story aloud, but her voice was low. How do you comment kindly without hurting her?", options: [{ en: 'That was bad.', ok: false }, { en: 'It seems to have been a little quiet.', ok: true }, { en: 'Nobody heard anything!', ok: false }], tipAr: 'It seems to have been… ملاحظة ناعمة عن الماضي.', tipEn: 'It seems to have been… is a soft comment about the past.', say: 'It seems to have been a little quiet.', sayAr: 'يبدو أنها كانت هادئة قليلاً.', srs: { word: 'It seems to have been', meaning: 'يبدو أنها كانت' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: "تقترحين بلطف إنه كان بإمكانكم تقرون القصة أبطأ شوي (اقتراح عن شيء مضى).", promptEn: "You gently suggest that you could have read the story a little more slowly (about something already done).", before: 'We could', after: 'read it a little more slowly.', options: ['have', 'had', 'has'], answer: 'have', tipAr: 'could have + التصريف الثالث = اقتراح لطيف عن الماضي.', tipEn: 'could have + past participle = a gentle suggestion about the past.', say: 'We could have read it a little more slowly.', sayAr: 'كان بإمكاننا قراءتها ببطء أكثر قليلاً.', srs: { word: 'We could have read', meaning: 'كان بإمكاننا أن نقرأ' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: "جدتكِ تبيكم تعيدون القراءة، وأنتِ تقترحين بلطف تقرونها مع بعض.", promptEn: "Grandma wants you to read again, and you gently suggest reading it together.", options: [{ en: 'Again? No.', ok: false }, { en: 'Perhaps it might be nicer if we read it together.', ok: true }, { en: 'You read it.', ok: false }], tipAr: 'Perhaps it might be… يخفف الاقتراح.', tipEn: 'Perhaps it might be… softens the suggestion.', say: 'Perhaps it might be nicer if we read it together.', sayAr: 'ربما يكون ألطف لو قرأناها معاً.', srs: { word: 'Perhaps it might be nicer', meaning: 'ربما يكون ألطف' } },
    ],
  },
  {
    id: 'p15-declining-invitations', track: 'polite', clipId: '05-sit-with-me', icon: '🪑',
    titleAr: 'الاعتذار عن دعوة بلطف واقتراح وقت آخر', titleEn: 'Declining an invitation & suggesting another time', tag: "I'd love to, but… · If I weren't…",
    ruleAr: 'نرفض الدعوة بلطف: نشكر أولاً (I’d love to, but…) ثم نذكر السبب ونقترح بديلاً. ويمكن استخدام الشرط: If I weren’t busy, I would join you.', ruleEn: 'Decline kindly: thank first (I’d love to, but…), give a reason, then suggest an alternative. A conditional also works: If I weren’t busy, I would join you.',
    example: "I'd love to, but I have to finish my homework first.",
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: "وقت القصة، أختكِ الصغيرة تقول لكِ: Sit with me (اجلسي معي)، لكنكِ مشغولة بواجبكِ. كيف تعتذرين بلطف؟", promptEn: "At story time your little sister says “Sit with me”, but you are busy with homework. How do you decline kindly?", options: [{ en: 'No. Leave me alone.', ok: false }, { en: "I'd love to, but I have to finish my homework first.", ok: true }, { en: 'Not with you.', ok: false }], tipAr: 'I’d love to, but… رفض دافئ مع سبب.', tipEn: 'I’d love to, but… is a warm refusal with a reason.', say: "I'd love to, but I have to finish my homework first.", sayAr: 'أحب ذلك، لكن عليّ إنهاء واجبي أولاً.', srs: { word: "I'd love to, but I have to", meaning: 'أحب ذلك، لكن عليّ' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: "تشرحين لأختكِ بلطف إنكِ لو ما كنتِ مشغولة كان جلستِ معها (موقف متخيَّل).", promptEn: "You kindly explain to your sister that if you weren't busy, you would sit with her (an imagined situation).", before: 'If I', after: "busy, I would sit with you.", options: ["weren't", "am not", 'will be'], answer: "weren't", tipAr: 'في الشرط الثاني نقول weren’t: If I weren’t busy.', tipEn: 'In the second conditional say weren’t: If I weren’t busy.', say: "If I weren't busy, I would sit with you.", sayAr: 'لو لم أكن مشغولة، لجلست معكِ.', srs: { word: "If I weren't busy", meaning: 'لو لم أكن مشغولة' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: "بعد ما اعتذرتِ، تبين تقترحين وقتاً ثانياً تجلسون فيه مع بعض.", promptEn: "After declining, you want to suggest another time to sit together.", options: [{ en: 'Maybe later, whatever.', ok: false }, { en: 'Could we sit together after dinner instead?', ok: true }, { en: "Not now. Ask me later.", ok: false }], tipAr: 'بعد الاعتذار اقترحي بديلاً: Could we… instead?', tipEn: 'After declining, suggest an alternative: Could we… instead?', say: 'Could we sit together after dinner instead?', sayAr: 'هل يمكننا الجلوس معاً بعد العشاء بدلاً من ذلك؟', srs: { word: 'Could we sit together after dinner instead', meaning: 'هل نجلس معاً بعد العشاء بدلاً من ذلك؟' } },
    ],
  },
  /* ───────────── batch 4: lessons 16–25 of each track ───────────── */
  ...GRAMMAR_B4,
  ...POLITE_B4,
  /* ───────────── batch 5: lessons 26–35 of each track ───────────── */
  ...GRAMMAR_B5,
  ...POLITE_B5,
  /* ───────────── batch 6: lessons 36–45 of each track ───────────── */
  ...GRAMMAR_B6,
  ...POLITE_B6,
  /* ───────────── batch 7: lessons 46–50 of each track (all 50 clips used once per track) ───────────── */
  ...GRAMMAR_B7,
  ...POLITE_B7,
];

export const lessonsOf = (t: InteractiveTrack) => SARA_INTERACTIVE_LESSONS.filter(l => l.track === t);
export const lessonById = (id: string) => SARA_INTERACTIVE_LESSONS.find(l => l.id === id);
export const lessonScene = (l: InteractiveLesson): SaraVideoScene | undefined => SARA_VIDEO_SCENES.find(s => s.id === l.clipId);
/** English-voice-only copy of the clip: spoken audio in the interactive videos is English only, Arabic stays on screen. */
export const lessonVideo = (l: InteractiveLesson) => { const s = lessonScene(l); return s ? sceneEnglishOnlyVideo(s) : ''; };
export const lessonPoster = (l: InteractiveLesson) => { const s = lessonScene(l); return s ? scenePoster(s) : ''; };

/** Earliest / latest safe moments to pause (seconds). */
export const CP_MIN_SEC = 0.8;
export const CP_END_MARGIN_SEC = 0.5;
/**
 * Checkpoint time in seconds for a clip of the given length, always inside (0.8s, duration − 0.5s)
 * so it triggers even on very short clips. Falls back to the middle when the clip is too short.
 */
export const checkpointTime = (atRatio: number, duration: number): number => {
  const d = Number.isFinite(duration) && duration > 0 ? duration : 0;
  if (d <= CP_MIN_SEC + CP_END_MARGIN_SEC + 0.1) return d / 2;
  const r = Math.min(1, Math.max(0, atRatio));
  return Math.min(d - CP_END_MARGIN_SEC, Math.max(CP_MIN_SEC, r * d));
};
/* ───────── natural pause points (never cut a voice mid-word) ───────── */
/** Pause this long after a voice line ends (inside the silent gap). */
export const PAUSE_AFTER_VOICE_SEC = 0.12;
/** Minimum distance between two checkpoints of one lesson. */
export const MIN_CP_SPACING_SEC = 1.2;
/**
 * Moments in a clip where nobody is speaking: just after every voice line ends, plus every 1.5s inside long
 * silences. Derived from the clip's measured speech gaps (src/data/saraClipSpeechGaps.ts).
 */
const pausePointsWeighted = (clipId: string): { t: number; penalty: number }[] => {
  const g = SARA_CLIP_SPEECH_GAPS[clipId]; if (!g) return [];
  const pts: { t: number; penalty: number }[] = [];
  for (const [s, e] of g.gaps) {
    if (e - s < 0.2) continue;
    // short gaps are often a breath inside one sentence: allowed, but a longer pause between lines is preferred
    const penalty = e - s < 0.4 ? 0.9 : 0;
    const last = Math.min(e - 0.08, g.duration - 0.35);
    for (let t = s + Math.min(PAUSE_AFTER_VOICE_SEC, (e - s) / 2); t <= last + 1e-9; t += 1.5) if (t >= CP_MIN_SEC) pts.push({ t: +t.toFixed(2), penalty });
  }
  return pts;
};
export const clipPausePoints = (clipId: string): number[] => pausePointsWeighted(clipId).map(p => p.t);
const timesCache = new Map<string, [number, number, number] | null>();
/** Best 3 natural pause points for a lesson (closest to its ratios, ordered, ≥1.2s apart), in clip seconds. */
export const lessonPauseTimes = (l: InteractiveLesson): [number, number, number] | null => {
  const key = l.clipId + ':' + l.checkpoints.map(c => c.atRatio).join(',');
  if (timesCache.has(key)) return timesCache.get(key)!;
  const g = SARA_CLIP_SPEECH_GAPS[l.clipId]; const wp = pausePointsWeighted(l.clipId); const pts = wp.map(p => p.t);
  let best: [number, number, number] | null = null; let cost = Infinity;
  if (g) {
    const tg = l.checkpoints.map(c => c.atRatio * g.duration);
    for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) {
      if (pts[b] - pts[a] < MIN_CP_SPACING_SEC) continue;
      for (let c = b + 1; c < pts.length; c++) {
        if (pts[c] - pts[b] < MIN_CP_SPACING_SEC) continue;
        const k = Math.abs(pts[a] - tg[0]) + Math.abs(pts[b] - tg[1]) + Math.abs(pts[c] - tg[2]) + wp[a].penalty + wp[b].penalty + wp[c].penalty;
        if (k < cost) { cost = k; best = [pts[a], pts[b], pts[c]]; }
      }
    }
  }
  timesCache.set(key, best);
  return best;
};
/**
 * The moment (seconds) a lesson's checkpoint pauses the clip: a natural silent gap between voice lines when the
 * clip's gaps are known, else the clamped ratio time. Always inside (0, duration − 0.3s).
 */
export const lessonCheckpointTime = (l: InteractiveLesson, cp: InteractiveCheckpoint, duration: number): number => {
  const i = l.checkpoints.findIndex(c => c.id === cp.id);
  const ts = lessonPauseTimes(l);
  const d = Number.isFinite(duration) && duration > 0 ? duration : SARA_CLIP_SPEECH_GAPS[l.clipId]?.duration || 0;
  if (ts && i >= 0 && d > 0 && ts[i] < d - 0.3) return ts[i];
  return checkpointTime(cp.atRatio, d);
};
/** The scene part that leads up to a checkpoint (to «hear the scene again» in the clip's own voice). */
export const checkpointSegment = (l: InteractiveLesson, cp: InteractiveCheckpoint, duration: number): [number, number] => {
  const i = l.checkpoints.findIndex(c => c.id === cp.id);
  const end = lessonCheckpointTime(l, cp, duration);
  const start = i > 0 ? lessonCheckpointTime(l, l.checkpoints[i - 1], duration) + 0.05 : 0;
  return [Math.min(start, Math.max(0, end - 0.5)), end];
};
/** Fraction of the timeline for a lesson checkpoint (golden dots). */
export const lessonCheckpointRatio = (l: InteractiveLesson, cp: InteractiveCheckpoint, duration: number) => (duration > 0 ? lessonCheckpointTime(l, cp, duration) / duration : cp.atRatio);

/** Fraction of the timeline for a checkpoint (for the golden dots). */
export const checkpointRatio = (atRatio: number, duration: number) => (duration > 0 ? checkpointTime(atRatio, duration) / duration : atRatio);
