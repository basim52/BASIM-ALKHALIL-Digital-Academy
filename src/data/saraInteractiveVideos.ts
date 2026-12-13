/**
 * ✨ «الفيديو التفاعلي» — 10 on-screen interactive lessons built on the existing 3D clips (public/sara-videos/).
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
