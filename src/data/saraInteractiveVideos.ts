/**
 * ✨ «الفيديو التفاعلي» — 20 on-screen interactive lessons (10 per track) built on the existing 3D clips (public/sara-videos/).
 * Two tracks: «القواعد الحيّة» (Grammar in Action) and «التهذيب وذوق الكلام» (Polite English).
 * Each lesson has exactly 3 timed checkpoints stored as a normalised ratio of the clip length (atRatio);
 * checkpointTime() clamps them safely inside (0.8s, duration − 0.5s) so they always trigger.
 * Static content only: no Firestore, no XP. Progress lives in src/lib/saraInteractiveProgress.ts (additive key).
 */
import { SARA_VIDEO_SCENES, sceneVideo, scenePoster, type SaraVideoScene } from './saraVideoScenes';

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
      { id: 'c1', kind: 'tap-mistake', atRatio: RATIOS[0], promptAr: 'الأم تتكلم عن الأخ… المسي الكلمة الغلط', promptEn: 'Mum talks about the brother… tap the wrong word', words: ['He', 'need', 'you.'], wrongIndex: 1, fixes: ['needs', 'needing', 'need'], fix: 'needs', tipAr: 'مع He نضيف s للفعل: He needs.', tipEn: 'After He, the verb takes -s: He needs.', say: 'He needs you.', sayAr: 'إنه يحتاجكِ.', srs: { word: 'needs', meaning: 'يحتاج (مع he/she)' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: 'أكملي جملة الأخ الصغير', promptEn: 'Complete the sentence about the little brother', before: 'My brother', after: 'milk every day.', options: ['drinks', 'drink', 'drinking'], answer: 'drinks', tipAr: 'brother = he، فنقول drinks بـ s.', tipEn: 'brother = he, so we say drinks with -s.', say: 'My brother drinks milk every day.', sayAr: 'أخي يشرب الحليب كل يوم.', srs: { word: 'drinks', meaning: 'يشرب' } },
      { id: 'c3', kind: 'tap-mistake', atRatio: RATIOS[2], promptAr: 'وين الخطأ في جملة البنت؟', promptEn: "Where is the mistake in the girl's sentence?", words: ['She', 'go', 'to', 'school.'], wrongIndex: 1, fixes: ['goes', 'going', 'gos'], fix: 'goes', tipAr: 'مع She يصير الفعل goes (go + es).', tipEn: 'With She the verb becomes goes (go + es).', say: 'She goes to school.', sayAr: 'هي تذهب إلى المدرسة.', srs: { word: 'goes', meaning: 'تذهب (مع she)' } },
    ],
  },
  {
    id: 'g2-present-continuous', track: 'grammar', clipId: '44-shoes-park', icon: '👟',
    titleAr: 'المضارع المستمر', titleEn: 'Present continuous', tag: 'is / are + -ing',
    ruleAr: 'للشيء اللي يصير الآن نستخدم am / is / are مع فعل ينتهي بـ ing.', ruleEn: 'For things happening now: am / is / are + verb-ing. We are going · I am putting.',
    example: "We're going to the park.",
    checkpoints: [
      { id: 'c1', kind: 'live-blank', atRatio: RATIOS[0], promptAr: 'الأم تقول إنهم طالعين… أكملي', promptEn: 'Mum says they are going out… complete it', before: 'We', after: 'going to the park.', options: ['are', 'is', 'am'], answer: 'are', tipAr: 'مع We نستخدم are: We are going.', tipEn: 'With We use are: We are going.', say: 'We are going to the park.', sayAr: 'نحن ذاهبون إلى الحديقة.', srs: { word: 'are going', meaning: 'ذاهبون (الآن)' } },
      { id: 'c2', kind: 'tap-mistake', atRatio: RATIOS[1], promptAr: 'المسي الكلمة الناقص فيها ing', promptEn: 'Tap the word that is missing -ing', words: ['Mom', 'is', 'wait', 'for', 'me.'], wrongIndex: 2, fixes: ['waiting', 'waits', 'waited'], fix: 'waiting', tipAr: 'بعد is نضيف ing للفعل: is waiting.', tipEn: 'After is, add -ing: is waiting.', say: 'Mom is waiting for me.', sayAr: 'أمي تنتظرني.', srs: { word: 'waiting', meaning: 'تنتظر (الآن)' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: 'البنت تلبس حذاءها الآن… أكملي', promptEn: 'The girl is putting on her shoes now… complete it', before: 'I am', after: 'on my shoes.', options: ['putting', 'put', 'puts'], answer: 'putting', tipAr: 'بعد am يجي الفعل بـ ing: am putting.', tipEn: 'After am comes verb-ing: am putting.', say: 'I am putting on my shoes.', sayAr: 'أنا ألبس حذائي.', srs: { word: 'putting on', meaning: 'ألبس' } },
    ],
  },
  {
    id: 'g3-articles', track: 'grammar', clipId: '47-ice-cream', icon: '🍦',
    titleAr: 'أدوات التعريف والنكرة', titleEn: 'Articles', tag: 'a / an / the',
    ruleAr: 'a قبل الصوت الساكن، an قبل الصوت المتحرك (a, e, i, o, u)، و the لشيء معروف.', ruleEn: 'a before a consonant sound, an before a vowel sound, the for something we both know.',
    example: 'I would like an ice cream, please.',
    checkpoints: [
      { id: 'c1', kind: 'live-blank', atRatio: RATIOS[0], promptAr: 'في محل الآيس كريم… أي أداة؟', promptEn: 'At the ice-cream shop… which article?', before: "I'd like", after: 'ice cream, please.', options: ['an', 'a', 'the'], answer: 'an', tipAr: 'ice تبدأ بصوت متحرك i، فنقول an.', tipEn: 'ice starts with a vowel sound, so we say an.', say: "I'd like an ice cream, please.", sayAr: 'أريد آيس كريم، من فضلك.', srs: { word: 'an', meaning: 'أداة نكرة قبل الصوت المتحرك' } },
      { id: 'c2', kind: 'tap-mistake', atRatio: RATIOS[1], promptAr: 'المسي الأداة الغلط', promptEn: 'Tap the wrong article', words: ['Can', 'I', 'have', 'a', 'apple?'], wrongIndex: 3, fixes: ['an', 'the', 'a'], fix: 'an', tipAr: 'apple تبدأ بـ a متحركة، فنقول an apple.', tipEn: 'apple starts with a vowel, so: an apple.', say: 'Can I have an apple?', sayAr: 'هل يمكنني أخذ تفاحة؟', srs: { word: 'an apple', meaning: 'تفاحة' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: 'الشمس وحدة ومعروفة… أي أداة؟', promptEn: 'There is only one sun… which article?', before: 'Look at', after: 'sun! It is hot.', options: ['the', 'a', 'an'], answer: 'the', tipAr: 'الشيء المعروف أو الوحيد نستخدم معه the: the sun.', tipEn: 'For something unique or known, use the: the sun.', say: 'Look at the sun! It is hot.', sayAr: 'انظري إلى الشمس! إنها حارة.', srs: { word: 'the sun', meaning: 'الشمس' } },
    ],
  },
  {
    id: 'g4-do-does', track: 'grammar', clipId: '26-school-day', icon: '🎒',
    titleAr: 'الأسئلة بـ Do و Does', titleEn: 'Questions with Do / Does', tag: 'Do / Does …?',
    ruleAr: 'نسأل بـ Do مع I / you / we / they، وبـ Does مع he / she / it.', ruleEn: 'Ask with Do for I / you / we / they and Does for he / she / it.',
    example: 'Do you like your school?',
    checkpoints: [
      { id: 'c1', kind: 'live-blank', atRatio: RATIOS[0], promptAr: 'الأم تسأل عن المدرسة… أكملي السؤال', promptEn: 'Mum asks about school… complete the question', before: '', after: 'you like your school?', options: ['Do', 'Does', 'Is'], answer: 'Do', tipAr: 'مع you نسأل بـ Do.', tipEn: 'With you we ask with Do.', say: 'Do you like your school?', sayAr: 'هل تحبين مدرستكِ؟', srs: { word: 'Do you', meaning: 'هل أنتِ… (سؤال)' } },
      { id: 'c2', kind: 'tap-mistake', atRatio: RATIOS[1], promptAr: 'المسي الكلمة الغلط في السؤال', promptEn: 'Tap the wrong word in the question', words: ['Does', 'you', 'have', 'homework?'], wrongIndex: 0, fixes: ['Do', 'Are', 'Does'], fix: 'Do', tipAr: 'Does للمفرد الغائب فقط؛ مع you نقول Do.', tipEn: 'Does is only for he/she/it; with you say Do.', say: 'Do you have homework?', sayAr: 'هل عندكِ واجب؟', srs: { word: 'homework', meaning: 'واجب منزلي' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: 'السؤال عن المعلّمة… أكملي', promptEn: 'A question about the teacher… complete it', before: '', after: 'your teacher speak English?', options: ['Does', 'Do', 'Are'], answer: 'Does', tipAr: 'teacher = she، فنسأل بـ Does.', tipEn: 'teacher = she, so we ask with Does.', say: 'Does your teacher speak English?', sayAr: 'هل تتكلم معلمتكِ الإنجليزية؟', srs: { word: 'Does', meaning: 'هل (مع he/she)' } },
    ],
  },
  {
    id: 'g5-prepositions', track: 'grammar', clipId: '38-laundry', icon: '🧺',
    titleAr: 'حروف الجر', titleEn: 'Prepositions', tag: 'in / on / at',
    ruleAr: 'in = داخل الشيء · on = فوق السطح · at = عند وقت أو مكان محدد.', ruleEn: 'in = inside · on = on a surface · at = an exact time or point.',
    example: 'Put the dirty clothes in the laundry basket.',
    checkpoints: [
      { id: 'c1', kind: 'live-blank', atRatio: RATIOS[0], promptAr: 'وين نحط الملابس؟ أكملي', promptEn: 'Where do the clothes go? Complete it', before: 'Put the clothes', after: 'the basket.', options: ['in', 'on', 'at'], answer: 'in', tipAr: 'داخل السلة = in the basket.', tipEn: 'Inside the basket = in the basket.', say: 'Put the clothes in the basket.', sayAr: 'ضعي الملابس في السلة.', srs: { word: 'in the basket', meaning: 'في السلة' } },
      { id: 'c2', kind: 'tap-mistake', atRatio: RATIOS[1], promptAr: 'الكتاب فوق الطاولة… المسي الخطأ', promptEn: 'The book is on top of the table… tap the mistake', words: ['The', 'book', 'is', 'in', 'the', 'table.'], wrongIndex: 3, fixes: ['on', 'at', 'in'], fix: 'on', tipAr: 'فوق السطح نقول on: on the table.', tipEn: 'On a surface we say on: on the table.', say: 'The book is on the table.', sayAr: 'الكتاب على الطاولة.', srs: { word: 'on the table', meaning: 'على الطاولة' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: 'متى نروح المدرسة؟ أكملي', promptEn: 'When do we go to school? Complete it', before: 'We go to school', after: "7 o'clock.", options: ['at', 'in', 'on'], answer: 'at', tipAr: 'مع الساعة المحددة نقول at: at 7 o’clock.', tipEn: "With clock times use at: at 7 o'clock.", say: "We go to school at 7 o'clock.", sayAr: 'نذهب إلى المدرسة الساعة السابعة.', srs: { word: "at 7 o'clock", meaning: 'الساعة السابعة' } },
    ],
  },
  {
    id: 'g6-past-simple', track: 'grammar', clipId: '41-finished-homework', icon: '📚',
    titleAr: 'الماضي البسيط', titleEn: 'Past simple', tag: 'went / ate / played',
    ruleAr: 'للشيء اللي خلص نستخدم الماضي: play → played، go → went، eat → ate. وما نقول goed ولا eated.', ruleEn: 'For things that are finished use the past: play → played, go → went, eat → ate. Never goed or eated.',
    example: 'I finished my homework.',
    checkpoints: [
      { id: 'c1', kind: 'live-blank', atRatio: RATIOS[0], promptAr: 'البنت خلّصت واجبها… أكملي', promptEn: 'The girl is done with her homework… complete it', before: 'I', after: 'my homework.', options: ['finished', 'finish', 'finishing'], answer: 'finished', tipAr: 'الواجب انتهى في الماضي، فنضيف ed: finished.', tipEn: 'The homework is already done, so add -ed: finished.', say: 'I finished my homework.', sayAr: 'أنهيتُ واجبي.', srs: { word: 'finished', meaning: 'أنهيتُ (ماضي)' } },
      { id: 'c2', kind: 'tap-mistake', atRatio: RATIOS[1], promptAr: 'المسي الفعل الغلط في الماضي', promptEn: 'Tap the wrong past-tense verb', words: ['After', 'school,', 'I', 'goed', 'to', 'my', 'room.'], wrongIndex: 3, fixes: ['went', 'goes', 'going'], fix: 'went', tipAr: 'go فعل شاذ: ماضيه went مو goed.', tipEn: 'Go is irregular: its past is went, not goed.', say: 'After school, I went to my room.', sayAr: 'بعد المدرسة ذهبتُ إلى غرفتي.', srs: { word: 'went', meaning: 'ذهبتُ (ماضي go)' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: 'أمس بعد الواجب لعبتِ… أكملي', promptEn: 'Yesterday after homework you played… complete it', before: 'Yesterday I', after: 'with my friends.', options: ['played', 'play', 'playing'], answer: 'played', tipAr: 'أمس = ماضي، فنقول played.', tipEn: 'Yesterday = past, so we say played.', say: 'Yesterday I played with my friends.', sayAr: 'أمس لعبتُ مع صديقاتي.', srs: { word: 'played', meaning: 'لعبتُ (ماضي)' } },
    ],
  },
  {
    id: 'g7-plurals-countables', track: 'grammar', clipId: '23-brush-teeth', icon: '🦷',
    titleAr: 'الجمع و many / much', titleEn: 'Plurals & countables', tag: 'teeth · children · much',
    ruleAr: 'بعض الجموع شاذة: tooth → teeth، child → children. وللشيء اللي نعدّه نقول many، وللي ما نعدّه (مثل toothpaste) نقول much.', ruleEn: 'Some plurals are irregular: tooth → teeth, child → children. Use many for things we count and much for things we cannot (like toothpaste).',
    example: 'Brush your teeth first.',
    checkpoints: [
      { id: 'c1', kind: 'tap-mistake', atRatio: RATIOS[0], promptAr: 'الأم تقول نظفي أسنانكِ… المسي الجمع الغلط', promptEn: 'Mum says brush your teeth… tap the wrong plural', words: ['Brush', 'your', 'tooths', 'first.'], wrongIndex: 2, fixes: ['teeth', 'tooth', 'toothes'], fix: 'teeth', tipAr: 'جمع tooth هو teeth وليس tooths.', tipEn: 'The plural of tooth is teeth, not tooths.', say: 'Brush your teeth first.', sayAr: 'نظفي أسنانكِ أولاً.', srs: { word: 'teeth', meaning: 'أسنان (جمع tooth)' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: 'كل الأطفال ينظفون أسنانهم… أكملي', promptEn: 'All the kids brush their teeth… complete it', before: 'All the', after: 'brush their teeth before bed.', options: ['children', 'childs', 'childrens'], answer: 'children', tipAr: 'جمع child هو children (بدون s).', tipEn: 'The plural of child is children (no -s).', say: 'All the children brush their teeth before bed.', sayAr: 'كل الأطفال ينظفون أسنانهم قبل النوم.', srs: { word: 'children', meaning: 'أطفال (جمع child)' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: 'معجون الأسنان ما نعدّه… أكملي', promptEn: 'We cannot count toothpaste… complete it', before: "Don't use too", after: 'toothpaste.', options: ['much', 'many', 'a few'], answer: 'much', tipAr: 'toothpaste ما نعدّه، فنقول much مو many.', tipEn: 'Toothpaste is uncountable, so we say much, not many.', say: "Don't use too much toothpaste.", sayAr: 'لا تستخدمي معجوناً كثيراً.', srs: { word: 'too much', meaning: 'كثير جداً (لغير المعدود)' } },
    ],
  },
  {
    id: 'g8-possessives', track: 'grammar', clipId: '19-share-toys', icon: '🧸',
    titleAr: 'ضمائر الملكية', titleEn: 'Possessives', tag: 'my · his · her · our · mine',
    ruleAr: 'للملكية: my / your / his / her / our / their قبل الاسم، و mine / yours / his / hers بدون اسم. وما نقول she toys بل her toys.', ruleEn: 'To show who owns something: my / your / his / her / our / their before a noun, and mine / yours / his / hers on their own. Say her toys, not she toys.',
    example: 'Share your toys with your brother.',
    checkpoints: [
      { id: 'c1', kind: 'live-blank', atRatio: RATIOS[0], promptAr: 'السيارة لأخيكِ الصغير… أكملي', promptEn: "The car belongs to your little brother… complete it", before: 'That car is', after: ', not mine.', options: ['his', 'he', 'him'], answer: 'his', tipAr: 'لأخي (ولد) نقول his: السيارة his.', tipEn: 'For a boy we say his: the car is his.', say: 'That car is his, not mine.', sayAr: 'هذه السيارة له، مو لي.', srs: { word: 'his / mine', meaning: 'له / لي' } },
      { id: 'c2', kind: 'tap-mistake', atRatio: RATIOS[1], promptAr: 'المسي ضمير الملكية الغلط', promptEn: 'Tap the wrong possessive word', words: ['The', 'girl', 'shares', 'she', 'toys.'], wrongIndex: 3, fixes: ['her', 'hers', 'she'], fix: 'her', tipAr: 'قبل الاسم نستخدم her مو she: her toys.', tipEn: 'Before a noun use her, not she: her toys.', say: 'The girl shares her toys.', sayAr: 'البنت تشارك ألعابها.', srs: { word: 'her toys', meaning: 'ألعابها' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: 'أنتِ وأخوكِ تحبون ألعابكم… أكملي', promptEn: 'You and your brother love your toys… complete it', before: 'We love', after: 'toys and we share them.', options: ['our', 'we', 'ours'], answer: 'our', tipAr: 'قبل الاسم مع we نقول our: our toys.', tipEn: 'Before a noun, the word for we is our: our toys.', say: 'We love our toys and we share them.', sayAr: 'نحب ألعابنا ونتشاركها.', srs: { word: 'our toys', meaning: 'ألعابنا' } },
    ],
  },
  {
    id: 'g9-comparatives', track: 'grammar', clipId: '34-try-again', icon: '🚲',
    titleAr: 'المقارنة والأفضل', titleEn: 'Comparatives & superlatives', tag: 'bigger · more careful · the best',
    ruleAr: 'نقارن بين شيئين: bigger than / more careful. وللأفضل بين الكل: the biggest / the best.', ruleEn: 'Compare two things: bigger than / more careful. For the top of all: the biggest / the best.',
    example: 'Be more careful next time.',
    checkpoints: [
      { id: 'c1', kind: 'live-blank', atRatio: RATIOS[0], promptAr: 'الدراجة الجديدة أكبر من القديمة… أكملي', promptEn: 'The new bike is larger than the old one… complete it', before: 'This bike is', after: 'than my old bike.', options: ['bigger', 'more big', 'biggest'], answer: 'bigger', tipAr: 'الكلمة القصيرة نضيف لها er: big → bigger.', tipEn: 'Short words take -er: big → bigger.', say: 'This bike is bigger than my old bike.', sayAr: 'هذه الدراجة أكبر من دراجتي القديمة.', srs: { word: 'bigger than', meaning: 'أكبر من' } },
      { id: 'c2', kind: 'tap-mistake', atRatio: RATIOS[1], promptAr: 'أبوكِ ينصحكِ… المسي الكلمة الغلط', promptEn: 'Dad gives advice… tap the wrong word', words: ['Be', 'most', 'careful', 'on', 'the', 'road.'], wrongIndex: 1, fixes: ['more', 'much', 'most'], fix: 'more', tipAr: 'للمقارنة بين حالتين نقول more careful، وmost للأفضل بين الكل.', tipEn: 'To compare two situations say more careful; most is for the top of all.', say: 'Be more careful on the road.', sayAr: 'كوني أكثر حذراً على الطريق.', srs: { word: 'more careful', meaning: 'أكثر حذراً' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: 'أبوكِ يشجعكِ… أكملي', promptEn: 'Dad cheers you on… complete it', before: 'Keep trying and you will be', after: 'rider!', options: ['the best', 'the goodest', 'more good'], answer: 'the best', tipAr: 'الأفضل بين الكل = the best (مو goodest).', tipEn: 'The top of all = the best (not goodest).', say: 'Keep trying and you will be the best rider!', sayAr: 'استمري وستكونين أفضل راكبة!', srs: { word: 'the best', meaning: 'الأفضل' } },
    ],
  },
  {
    id: 'g10-modals', track: 'grammar', clipId: '43-sleep-early', icon: '🌙',
    titleAr: 'النصيحة والقدرة', titleEn: 'Modals: advice & ability', tag: 'can / should / must + verb',
    ruleAr: 'بعد can و should و must يجي الفعل بدون to وبدون s: You should sleep (مو should to sleep).', ruleEn: 'After can / should / must use the plain verb with no to and no -s: You should sleep (not should to sleep).',
    example: 'You should go to sleep early.',
    checkpoints: [
      { id: 'c1', kind: 'tap-mistake', atRatio: RATIOS[0], promptAr: 'الأم تنصحكِ بالنوم… المسي الغلط', promptEn: 'Mum advises you to sleep… tap the mistake', words: ['You', 'should', 'sleeps', 'early.'], wrongIndex: 2, fixes: ['sleep', 'sleeping', 'slept'], fix: 'sleep', tipAr: 'بعد should يجي الفعل الأصلي: should sleep.', tipEn: 'After should comes the plain verb: should sleep.', say: 'You should sleep early.', sayAr: 'يجب أن تنامي مبكراً.', srs: { word: 'should sleep', meaning: 'ينبغي أن تنامي' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: 'نصيحة الأم… أكملي', promptEn: "Mum's advice… complete it", before: 'You', after: 'go to sleep early.', options: ['should', 'should to', 'shoulds'], answer: 'should', tipAr: 'ما نضيف to بعد should: You should go.', tipEn: 'No to after should: You should go.', say: 'You should go to sleep early.', sayAr: 'ينبغي أن تنامي مبكراً.', srs: { word: 'should go', meaning: 'ينبغي أن تذهبي' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: 'نومكِ المبكر يعطيكِ طاقة… أكملي', promptEn: 'Early sleep gives you energy… complete it', before: 'I', after: 'wake up fresh if I sleep early.', options: ['can', 'can to', 'cans'], answer: 'can', tipAr: 'للقدرة نقول can + الفعل الأصلي: I can wake up.', tipEn: 'For ability say can + plain verb: I can wake up.', say: 'I can wake up fresh if I sleep early.', sayAr: 'أقدر أصحى نشيطة إذا نمتُ مبكراً.', srs: { word: 'I can wake up', meaning: 'أقدر أصحى' } },
    ],
  },
  /* ───────────── التهذيب وذوق الكلام ───────────── */
  {
    id: 'p1-polite-requests', track: 'polite', clipId: '35-pass-salt', icon: '🧂',
    titleAr: 'الطلب بأدب', titleEn: 'Polite requests', tag: 'Could I…, please?',
    ruleAr: 'في الطلب المهذّب نبدأ بـ Could I… أو Could you… ونضيف please.', ruleEn: 'A polite request starts with Could I… / Could you… and adds please.',
    example: 'Could you pass me the salt, please?',
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: 'البنت عطشانة على السفرة… كيف تطلب الماء بأدب؟', promptEn: 'The girl is thirsty at dinner… how does she ask politely?', options: [{ en: 'Give me water!', ok: false }, { en: 'Could I have some water, please?', ok: true }, { en: 'Water. Now.', ok: false }], tipAr: 'في الطلب المهذّب نبدأ بـ Could I... ونضيف please.', tipEn: 'Polite requests start with Could I... and add please.', say: 'Could I have some water, please?', sayAr: 'هل يمكنني أخذ بعض الماء، من فضلك؟', srs: { word: 'Could I have…, please?', meaning: 'هل يمكنني أخذ…، من فضلك؟' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: 'الأب يطلب الملح… أكملي بكلمة الأدب', promptEn: 'Dad asks for the salt… add the polite word', before: 'Could you pass me the salt,', after: '?', options: ['please', 'now', 'fast'], answer: 'please', tipAr: 'please هي الكلمة السحرية في آخر الطلب.', tipEn: 'please is the magic word at the end of a request.', say: 'Could you pass me the salt, please?', sayAr: 'من فضلكِ، ناوليني الملح.', srs: { word: 'please', meaning: 'من فضلك' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: 'تبين الخبز من أخوكِ… وش تقولين؟', promptEn: 'You want the bread from your brother… what do you say?', options: [{ en: 'Bread! Give it!', ok: false }, { en: 'Could you pass me the bread, please?', ok: true }], tipAr: 'بدل الأمر الجاف، اسألي: Could you… please?', tipEn: 'Instead of a bossy order, ask: Could you… please?', say: 'Could you pass me the bread, please?', sayAr: 'هل يمكنك أن تناولني الخبز، من فضلك؟', srs: { word: 'Could you pass…, please?', meaning: 'هل يمكنك أن تناولني…؟' } },
    ],
  },
  {
    id: 'p2-excuse-me', track: 'polite', clipId: '45-stay-close', icon: '🛒',
    titleAr: 'الاستئذان بالمرور', titleEn: 'Excusing yourself', tag: 'Excuse me…',
    ruleAr: 'لما تبين تمرين أو تقاطعين أحد قولي Excuse me قبل طلبك.', ruleEn: 'To pass by or get someone’s attention, start with Excuse me.',
    example: 'Excuse me, could I pass, please?',
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: 'في السوق أحد واقف في الطريق… كيف تمرين بأدب؟', promptEn: 'Someone is in the way at the market… how do you pass politely?', options: [{ en: 'Move!', ok: false }, { en: 'Excuse me, could I pass, please?', ok: true }, { en: 'Get out of my way.', ok: false }], tipAr: 'نبدأ بـ Excuse me ثم نطلب بلطف: could I pass, please?', tipEn: 'Start with Excuse me, then ask kindly: could I pass, please?', say: 'Excuse me, could I pass, please?', sayAr: 'لو سمحت، هل يمكنني المرور؟', srs: { word: 'Excuse me', meaning: 'لو سمحت / عفواً' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: 'تسألين البائع عن الخبز… أكملي', promptEn: 'You ask the shopkeeper about bread… complete it', before: '', after: 'me, where is the bread?', options: ['Excuse', 'Hey', 'Sorry'], answer: 'Excuse', tipAr: 'لجذب انتباه أحد بأدب نقول Excuse me.', tipEn: 'To get attention politely we say Excuse me.', say: 'Excuse me, where is the bread?', sayAr: 'لو سمحت، أين الخبز؟', srs: { word: 'Excuse me, where is…?', meaning: 'لو سمحت، أين…؟' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: 'أحد واقف عند الباب وتبين تطلعين…', promptEn: 'Someone is standing at the door and you want to go out…', options: [{ en: "You're in my way!", ok: false }, { en: 'Excuse me, may I get through?', ok: true }], tipAr: 'Excuse me + may I… أرق من التذمّر.', tipEn: 'Excuse me + may I… is kinder than complaining.', say: 'Excuse me, may I get through?', sayAr: 'لو سمحت، هل يمكنني المرور؟', srs: { word: 'may I get through', meaning: 'هل يمكنني المرور' } },
    ],
  },
  {
    id: 'p3-sorry', track: 'polite', clipId: '16-sorry', icon: '🥛',
    titleAr: 'الاعتذار بلطف', titleEn: 'Apologizing kindly', tag: "I'm sorry…",
    ruleAr: 'الاعتذار الحلو: I’m sorry + عرض المساعدة. والرد عليه: It’s okay.', ruleEn: 'A kind apology: I’m sorry + an offer to help. The reply: It’s okay.',
    example: "I'm sorry, let me help you.",
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: 'انكب العصير على السفرة… وش تقولين؟', promptEn: 'The juice spilled on the table… what do you say?', options: [{ en: 'Not my fault.', ok: false }, { en: "I'm sorry, let me help you.", ok: true }, { en: 'Who cares?', ok: false }], tipAr: 'نعتذر بـ I’m sorry ونعرض المساعدة بدل ما نلوم.', tipEn: 'Say I’m sorry and offer help instead of blaming.', say: "I'm sorry, let me help you.", sayAr: 'أنا آسفة، دعيني أساعدكِ.', srs: { word: "I'm sorry", meaning: 'أنا آسف/ة' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: 'أكملي اعتذار البنت', promptEn: "Complete the girl's apology", before: "I'm", after: ", Mom. I didn't mean to.", options: ['sorry', 'happy', 'fine'], answer: 'sorry', tipAr: 'الاعتذار يبدأ بـ I’m sorry.', tipEn: 'An apology starts with I’m sorry.', say: "I'm sorry, Mom. I didn't mean to.", sayAr: 'أنا آسفة يا أمي، لم أقصد ذلك.', srs: { word: "I didn't mean to", meaning: 'لم أقصد ذلك' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: 'أحد اعتذر لكِ… كيف تردين بلطف؟', promptEn: 'Someone says sorry to you… how do you reply kindly?', options: [{ en: 'Whatever.', ok: false }, { en: "It's okay, I forgive you.", ok: true }], tipAr: 'نقبل الاعتذار بلطف: It’s okay, I forgive you.', tipEn: 'Accept kindly: It’s okay, I forgive you.', say: "It's okay, I forgive you.", sayAr: 'لا بأس، أنا أسامحك.', srs: { word: 'I forgive you', meaning: 'أنا أسامحك' } },
    ],
  },
  {
    id: 'p4-thanks', track: 'polite', clipId: '18-thanks-gift', icon: '🎁',
    titleAr: 'الشكر والرد عليه', titleEn: 'Thanking & replying warmly', tag: "Thank you! · You're welcome!",
    ruleAr: 'نشكر بحرارة: Thank you so much! ونرد على الشكر: You’re welcome!', ruleEn: 'Thank warmly: Thank you so much! Reply to thanks: You’re welcome!',
    example: 'Thank you so much!',
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: 'الجدة عطتكِ هدية… وش تقولين؟', promptEn: 'Grandma gives you a gift… what do you say?', options: [{ en: 'Whatever.', ok: false }, { en: 'Thank you so much!', ok: true }, { en: 'Is that all?', ok: false }], tipAr: 'الهدية تستاهل شكر من القلب: Thank you so much!', tipEn: 'A gift deserves warm thanks: Thank you so much!', say: 'Thank you so much!', sayAr: 'شكراً جزيلاً!', srs: { word: 'Thank you so much', meaning: 'شكراً جزيلاً' } },
      { id: 'c2', kind: 'polite-choice', atRatio: RATIOS[1], promptAr: 'الجدة قالت لكِ Thank you لأنكِ ساعدتيها… كيف تردين؟', promptEn: 'Grandma thanks you for helping… how do you reply?', options: [{ en: 'Yeah.', ok: false }, { en: "You're welcome!", ok: true }], tipAr: 'الرد المهذّب على الشكر: You’re welcome!', tipEn: 'The polite reply to thanks: You’re welcome!', say: "You're welcome!", sayAr: 'على الرحب والسعة!', srs: { word: "You're welcome", meaning: 'على الرحب والسعة / العفو' } },
      { id: 'c3', kind: 'live-blank', atRatio: RATIOS[2], promptAr: 'أكملي جملة الشكر', promptEn: 'Complete the thank-you sentence', before: 'Thank you', after: 'the gift, Grandma.', options: ['for', 'to', 'at'], answer: 'for', tipAr: 'نشكر على الشيء بـ for: Thank you for…', tipEn: 'We thank someone for something: Thank you for…', say: 'Thank you for the gift, Grandma.', sayAr: 'شكراً على الهدية يا جدتي.', srs: { word: 'Thank you for', meaning: 'شكراً على' } },
    ],
  },
  {
    id: 'p5-permission', track: 'polite', clipId: '17-another-piece', icon: '🍰',
    titleAr: 'الاستئذان', titleEn: 'Asking permission', tag: 'May I…?',
    ruleAr: 'قبل ما تاخذين شي مو لكِ استأذني: May I…, please?', ruleEn: 'Before taking something that isn’t yours, ask: May I…, please?',
    example: 'May I borrow this, please?',
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: 'تبين تستعيرين قلم أختكِ… وش تقولين؟', promptEn: "You want to borrow your sister's pen… what do you say?", options: [{ en: "I'll take it.", ok: false }, { en: 'May I borrow this, please?', ok: true }, { en: "It's mine now.", ok: false }], tipAr: 'نستأذن قبل الأخذ: May I borrow this, please?', tipEn: 'Ask first: May I borrow this, please?', say: 'May I borrow this, please?', sayAr: 'هل يمكنني استعارة هذا، من فضلك؟', srs: { word: 'May I borrow', meaning: 'هل يمكنني استعارة' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: 'البنت تستأذن الجدة… أكملي', promptEn: 'The girl asks Grandma… complete it', before: 'May I', after: 'another piece, please?', options: ['have', 'grab', 'steal'], answer: 'have', tipAr: 'الطلب المهذّب: May I have…, please?', tipEn: 'The polite way: May I have…, please?', say: 'May I have another piece, please?', sayAr: 'هل يمكنني أن آخذ قطعة أخرى، من فضلكِ؟', srs: { word: 'May I have', meaning: 'هل يمكنني أن آخذ' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: 'تبين تدخلين غرفة أمكِ والباب مسكّر…', promptEn: "You want to enter Mum's room and the door is closed…", options: [{ en: "I'm coming in.", ok: false }, { en: 'May I come in?', ok: true }], tipAr: 'نطرق الباب ونستأذن: May I come in?', tipEn: 'Knock and ask: May I come in?', say: 'May I come in?', sayAr: 'هل يمكنني الدخول؟', srs: { word: 'May I come in', meaning: 'هل يمكنني الدخول' } },
    ],
  },
  {
    id: 'p6-greetings-hosting', track: 'polite', clipId: '14-missed-grandma', icon: '🏡',
    titleAr: 'الترحيب والضيافة', titleEn: 'Warm greetings & hosting', tag: 'Welcome! How are you?',
    ruleAr: 'نستقبل الضيف بابتسامة: Welcome! How are you today? ونعرض الضيافة: Would you like some tea?', ruleEn: 'Greet a guest warmly: Welcome! How are you today? Then offer something: Would you like some tea?',
    example: 'Welcome! How are you today?',
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: 'الجدة وصلت عند الباب… كيف ترحبين فيها؟', promptEn: 'Grandma arrives at the door… how do you welcome her?', options: [{ en: 'What do you want?', ok: false }, { en: 'Welcome! How are you today?', ok: true }, { en: 'Why are you here?', ok: false }], tipAr: 'نرحب بدفء: Welcome! How are you today?', tipEn: 'Welcome warmly: Welcome! How are you today?', say: 'Welcome! How are you today?', sayAr: 'أهلاً وسهلاً! كيف حالكِ اليوم؟', srs: { word: 'Welcome! How are you today?', meaning: 'أهلاً! كيف حالك اليوم؟' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: 'تدعين الجدة للدخول… أكملي', promptEn: 'You invite Grandma inside… complete it', before: 'Please', after: 'in, Grandma.', options: ['come', 'leave', 'wait'], answer: 'come', tipAr: 'ندعو الضيف بلطف: Please come in.', tipEn: 'Invite kindly: Please come in.', say: 'Please come in, Grandma.', sayAr: 'تفضلي بالدخول يا جدتي.', srs: { word: 'Please come in', meaning: 'تفضلي بالدخول' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: 'تبين تضيفين جدتكِ… وش تقولين؟', promptEn: 'You want to offer Grandma something… what do you say?', options: [{ en: 'Sit there.', ok: false }, { en: 'Would you like some tea, Grandma?', ok: true }, { en: "I'm busy now.", ok: false }], tipAr: 'نعرض الضيافة بـ Would you like…?', tipEn: 'Offer hospitality with Would you like…?', say: 'Would you like some tea, Grandma?', sayAr: 'هل تحبين بعض الشاي يا جدتي؟', srs: { word: 'Would you like some…?', meaning: 'هل تحب بعض…؟' } },
    ],
  },
  {
    id: 'p7-offering-help', track: 'polite', clipId: '22-carry-bags', icon: '🛍️',
    titleAr: 'عرض المساعدة بلطف', titleEn: 'Offering help kindly', tag: 'Would you like some help?',
    ruleAr: 'نعرض المساعدة بلطف: Would you like some help with that? أو Let me help you. ونقبلها بـ Yes, please.', ruleEn: 'Offer help kindly: Would you like some help with that? or Let me help you. Accept with Yes, please.',
    example: 'Would you like some help with that?',
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: 'أمكِ شايلة أكياس كثيرة… كيف تعرضين المساعدة؟', promptEn: 'Mum is carrying many bags… how do you offer help?', options: [{ en: 'Do it yourself.', ok: false }, { en: 'Would you like some help with that?', ok: true }, { en: 'Not my problem.', ok: false }], tipAr: 'نعرض المساعدة بسؤال لطيف: Would you like some help?', tipEn: 'Offer help with a kind question: Would you like some help?', say: 'Would you like some help with that?', sayAr: 'هل تحبين بعض المساعدة في ذلك؟', srs: { word: 'Would you like some help?', meaning: 'هل تحب بعض المساعدة؟' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: 'تمسكين الأكياس عن أمكِ… أكملي', promptEn: "You take the bags from Mum… complete it", before: 'Let me', after: 'you carry the bags, Mom.', options: ['help', 'hurt', 'stop'], answer: 'help', tipAr: 'Let me help you = دعيني أساعدكِ.', tipEn: 'Let me help you = I want to help.', say: 'Let me help you carry the bags, Mom.', sayAr: 'دعيني أساعدكِ في حمل الأكياس يا أمي.', srs: { word: 'Let me help you', meaning: 'دعني أساعدك' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: 'أحد عرض يساعدكِ… كيف تقبلين بلطف؟', promptEn: 'Someone offers to help you… how do you accept kindly?', options: [{ en: 'No. Go away.', ok: false }, { en: 'Yes, please. Thank you so much!', ok: true }], tipAr: 'نقبل المساعدة بشكر: Yes, please. Thank you!', tipEn: 'Accept help with thanks: Yes, please. Thank you!', say: 'Yes, please. Thank you so much!', sayAr: 'نعم من فضلك. شكراً جزيلاً!', srs: { word: 'Yes, please', meaning: 'نعم من فضلك' } },
    ],
  },
  {
    id: 'p8-polite-disagreement', track: 'polite', clipId: '31-bored', icon: '🧩',
    titleAr: 'الاختلاف بأدب', titleEn: 'Polite disagreement', tag: 'I see your point, but…',
    ruleAr: 'نختلف بلطف: نعترف بكلام الآخر أولاً (I see your point) ثم نقترح (maybe we could try…). ما نقول You’re wrong!', ruleEn: 'Disagree kindly: first acknowledge them (I see your point), then suggest (maybe we could try…). Never You’re wrong!',
    example: 'I see your point. Maybe we could try both?',
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: 'أمكِ تقترح الرسم وأنتِ تفضلين لغزاً… كيف تقترحين بلطف؟', promptEn: 'Mum suggests painting but you would love a puzzle… how do you suggest it kindly?', options: [{ en: "You're wrong!", ok: false }, { en: 'Painting sounds nice. Maybe we could try a puzzle too?', ok: true }, { en: "That's a boring idea.", ok: false }], tipAr: 'نمدح الفكرة ثم نقترح: Maybe we could try…', tipEn: 'Praise the idea, then suggest: Maybe we could try…', say: 'Painting sounds nice. Maybe we could try a puzzle too?', sayAr: 'الرسم يبدو جميلاً. ربما نجرب لغزاً أيضاً؟', srs: { word: 'maybe we could try', meaning: 'ربما نجرب' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: 'تعترفين بكلام أمكِ… أكملي', promptEn: "You acknowledge Mum's idea… complete it", before: 'I', after: 'your point, but I think puzzles are fun too.', options: ['see', 'hate', 'break'], answer: 'see', tipAr: 'I see your point = أفهم وجهة نظرك.', tipEn: 'I see your point = I understand you.', say: 'I see your point, but I think puzzles are fun too.', sayAr: 'أفهم وجهة نظركِ، لكن أظن الألغاز ممتعة أيضاً.', srs: { word: 'I see your point', meaning: 'أفهم وجهة نظرك' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: 'أمكِ تقول إن الرسم أحسن… وأنتِ ما تتفقين تماماً', promptEn: 'Mum says painting is best… and you do not fully agree', options: [{ en: "You're wrong!", ok: false }, { en: 'I see your point. Maybe we could try both?', ok: true }, { en: "No! I won't.", ok: false }], tipAr: 'الاختلاف المهذّب: I see your point + اقتراح.', tipEn: 'Polite disagreement: I see your point + a suggestion.', say: 'I see your point. Maybe we could try both?', sayAr: 'أفهم وجهة نظركِ. ربما نجرب الاثنين؟', srs: { word: 'try both', meaning: 'نجرب الاثنين' } },
    ],
  },
  {
    id: 'p9-table-manners', track: 'polite', clipId: '37-bismillah', icon: '🍚',
    titleAr: 'آداب السفرة والمشاركة', titleEn: 'Table manners & sharing', tag: 'Could you pass…? Would you like some?',
    ruleAr: 'على السفرة: نطلب بـ Could you pass…, please? ونعرض بـ Would you like some? ونستأذن بـ May I be excused?', ruleEn: 'At the table: ask with Could you pass…, please? Offer with Would you like some? Leave with May I be excused?',
    example: 'Could you pass the rice, please?',
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: 'قلتم بسم الله وتبين الأرز البعيد… وش تقولين؟', promptEn: 'You said Bismillah and want the rice far away… what do you say?', options: [{ en: 'Give me that now!', ok: false }, { en: 'Could you pass the rice, please?', ok: true }, { en: "I'm taking it all.", ok: false }], tipAr: 'نطلب بأدب: Could you pass…, please?', tipEn: 'Ask politely: Could you pass…, please?', say: 'Could you pass the rice, please?', sayAr: 'هل يمكنك أن تناولني الأرز، من فضلك؟', srs: { word: 'Could you pass…?', meaning: 'هل يمكنك أن تناولني…؟' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: 'تشاركين أبوكِ الأرز… أكملي', promptEn: 'You share the rice with Dad… complete it', before: 'Would you like', after: 'rice, Dad?', options: ['some', 'any', 'a'], answer: 'some', tipAr: 'نعرض بلطف: Would you like some…?', tipEn: 'Offer kindly: Would you like some…?', say: 'Would you like some rice, Dad?', sayAr: 'هل تحب بعض الأرز يا أبي؟', srs: { word: 'some rice, Dad', meaning: 'بعض الأرز يا أبي' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: 'خلصتِ أكلكِ وتبين تقومين من السفرة…', promptEn: 'You finished eating and want to leave the table…', options: [{ en: "I'm done. Bye.", ok: false }, { en: 'May I be excused, please?', ok: true }, { en: 'Clear this now!', ok: false }], tipAr: 'نستأذن قبل ما نقوم: May I be excused, please?', tipEn: 'Ask before leaving: May I be excused, please?', say: 'May I be excused, please?', sayAr: 'هل يمكنني الاستئذان، من فضلك؟', srs: { word: 'May I be excused?', meaning: 'هل أستأذن؟' } },
    ],
  },
  {
    id: 'p10-comforting', track: 'polite', clipId: '48-dont-cry-brother', icon: '🤗',
    titleAr: 'المواساة والتشجيع', titleEn: 'Comforting & encouraging', tag: "It's okay · You can do it!",
    ruleAr: 'نواسي بلطف: It’s okay, I’m here with you. ونشجّع: You can do it! بدل Stop crying.', ruleEn: 'Comfort gently: It’s okay, I’m here with you. Encourage: You can do it! Not Stop crying.',
    example: "It's okay, I'm here with you.",
    checkpoints: [
      { id: 'c1', kind: 'polite-choice', atRatio: RATIOS[0], promptAr: 'أخوكِ الصغير يبكي… كيف تواسينه؟', promptEn: 'Your little brother is crying… how do you comfort him?', options: [{ en: 'Stop crying.', ok: false }, { en: "It's okay, I'm here with you.", ok: true }, { en: 'Be quiet!', ok: false }], tipAr: 'نطمئن الباكي: It’s okay, I’m here with you.', tipEn: 'Reassure gently: It’s okay, I’m here with you.', say: "It's okay, I'm here with you.", sayAr: 'لا بأس، أنا معك.', srs: { word: "I'm here with you", meaning: 'أنا معك' } },
      { id: 'c2', kind: 'live-blank', atRatio: RATIOS[1], promptAr: 'تدعين أخوكِ للعب… أكملي', promptEn: 'You invite him to play… complete it', before: "I'm", after: "with you. Come, let's play.", options: ['here', 'far', 'busy'], answer: 'here', tipAr: 'I’m here with you = أنا بجانبك.', tipEn: 'I’m here with you = I am by your side.', say: "I'm here with you. Come, let's play.", sayAr: 'أنا معك. تعال نلعب.', srs: { word: "Let's play", meaning: 'تعال نلعب' } },
      { id: 'c3', kind: 'polite-choice', atRatio: RATIOS[2], promptAr: 'أخوكِ خايف يجرب… كيف تشجعينه؟', promptEn: 'Your brother is scared to try… how do you encourage him?', options: [{ en: "You can't do it.", ok: false }, { en: 'You can do it! I believe in you.', ok: true }, { en: 'Hurry up!', ok: false }], tipAr: 'نشجع بثقة: You can do it!', tipEn: 'Encourage with confidence: You can do it!', say: 'You can do it! I believe in you.', sayAr: 'تقدر! أنا أثق بك.', srs: { word: 'You can do it', meaning: 'تقدر تسويها' } },
    ],
  },
];

export const lessonsOf = (t: InteractiveTrack) => SARA_INTERACTIVE_LESSONS.filter(l => l.track === t);
export const lessonById = (id: string) => SARA_INTERACTIVE_LESSONS.find(l => l.id === id);
export const lessonScene = (l: InteractiveLesson): SaraVideoScene | undefined => SARA_VIDEO_SCENES.find(s => s.id === l.clipId);
export const lessonVideo = (l: InteractiveLesson) => { const s = lessonScene(l); return s ? sceneVideo(s) : ''; };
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
/** Fraction of the timeline for a checkpoint (for the golden dots). */
export const checkpointRatio = (atRatio: number, duration: number) => (duration > 0 ? checkpointTime(atRatio, duration) / duration : atRatio);
