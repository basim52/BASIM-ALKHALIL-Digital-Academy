/**
 * 🎬 مواقف بالفيديو — short 3D-cartoon clips, one everyday situation per clip (a sentence or a short two-line exchange).
 * Arabic + English captions and voices are burnt into each mp4 (public/sara-videos/); clips load only when played.
 * Static content only: nothing is read from or written to Firestore (no progress/XP).
 */
export type SceneSpeaker = 'girl' | 'mom' | 'dad' | 'grandma';
export type SceneCategory = 'feelings' | 'manners' | 'home' | 'school' | 'outings' | 'family';
export interface SceneLine { who: SceneSpeaker; ar: string; en: string }
export interface SaraVideoScene {
  id: string;
  cat: SceneCategory;
  placeAr: string;
  placeEn: string;
  /** Seconds (rounded). */
  duration: number;
  /** One line = a sentence; two lines = a short exchange (in speaking order). */
  lines: SceneLine[];
}

export const SCENE_CATEGORIES: { id: SceneCategory; ar: string; en: string; icon: string }[] = [
  { id: 'feelings', ar: 'مشاعر', en: 'Feelings', icon: '💛' },
  { id: 'manners', ar: 'آداب', en: 'Manners', icon: '🌸' },
  { id: 'home', ar: 'البيت', en: 'Home', icon: '🏠' },
  { id: 'school', ar: 'المدرسة', en: 'School', icon: '🎒' },
  { id: 'outings', ar: 'الخروج', en: 'Outings', icon: '🌳' },
  { id: 'family', ar: 'العائلة', en: 'Family', icon: '👨‍👩‍👧‍👦' },
];

export const SPEAKER_LABEL: Record<SceneSpeaker, { ar: string; en: string }> = {
  girl: { ar: 'البنت', en: 'The girl' },
  mom: { ar: 'الأم', en: 'Mum' },
  dad: { ar: 'الأب', en: 'Dad' },
  grandma: { ar: 'الجدة', en: 'Grandma' },
};

export const SARA_VIDEO_SCENES: SaraVideoScene[] = [
  { id: '01-wait', cat: 'outings', placeAr: 'في الحديقة', placeEn: 'At the park', duration: 12, lines: [{ who: 'girl', ar: 'انتظريني!', en: 'Wait for me!' }] },
  { id: '02-hold-hand', cat: 'outings', placeAr: 'عند الشارع', placeEn: 'Crossing the street', duration: 12, lines: [{ who: 'mom', ar: 'امسكي يدي', en: 'Hold my hand.' }] },
  { id: '03-cup', cat: 'manners', placeAr: 'على السفرة', placeEn: 'At the table', duration: 12, lines: [{ who: 'girl', ar: 'أعطيني الكأس، من فضلك', en: 'Give me the cup, please.' }] },
  { id: '04-come-here', cat: 'family', placeAr: 'في المجلس', placeEn: 'In the living room', duration: 12, lines: [{ who: 'mom', ar: 'تعالي هنا!', en: 'Come here!' }] },
  { id: '05-sit-with-me', cat: 'family', placeAr: 'وقت القصة', placeEn: 'Story time', duration: 12, lines: [{ who: 'girl', ar: 'اجلسي معي', en: 'Sit with me.' }] },
  { id: '06-open-door', cat: 'manners', placeAr: 'في البيت', placeEn: 'At home', duration: 12, lines: [{ who: 'girl', ar: 'افتحي الباب، من فضلك', en: 'Open the door, please.' }] },
  { id: '07-wash-hands', cat: 'home', placeAr: 'قبل الأكل', placeEn: 'Before eating', duration: 12, lines: [{ who: 'mom', ar: 'اغسلي يديكِ', en: 'Wash your hands.' }] },
  { id: '08-help-me', cat: 'manners', placeAr: 'في الغرفة', placeEn: 'In the bedroom', duration: 12, lines: [{ who: 'girl', ar: 'ساعديني، من فضلك', en: 'Help me, please.' }] },
  { id: '09-good-night', cat: 'home', placeAr: 'وقت النوم', placeEn: 'Bedtime', duration: 12, lines: [{ who: 'mom', ar: 'تصبحين على خير', en: 'Good night.' }] },
  { id: '10-thank-you', cat: 'feelings', placeAr: 'في المطبخ', placeEn: 'In the kitchen', duration: 12, lines: [{ who: 'girl', ar: 'شكراً يا أمي!', en: 'Thank you, Mom!' }] },
  { id: '11-dont-be-afraid', cat: 'feelings', placeAr: 'ليلة مطر', placeEn: 'A stormy night', duration: 15, lines: [{ who: 'mom', ar: 'لا تخافي يا حبيبتي، أنا معكِ دائماً.', en: 'Don\'t be afraid, sweetheart. I\'m always with you.' }] },
  { id: '12-broken-toy', cat: 'feelings', placeAr: 'في المجلس', placeEn: 'In the living room', duration: 16, lines: [{ who: 'girl', ar: 'أنا حزينة لأن لعبتي انكسرت.', en: 'I\'m sad because my toy broke.' }, { who: 'mom', ar: 'لا بأس يا حبيبتي، سنصلحها معاً.', en: 'It\'s okay, sweetheart. We\'ll fix it together.' }] },
  { id: '13-proud', cat: 'feelings', placeAr: 'في المطبخ', placeEn: 'In the kitchen', duration: 17, lines: [{ who: 'mom', ar: 'أنا فخورة بكِ، لقد اجتهدتِ كثيراً!', en: 'I\'m proud of you. You worked really hard!' }] },
  { id: '14-missed-grandma', cat: 'family', placeAr: 'عند الباب', placeEn: 'At the door', duration: 15, lines: [{ who: 'girl', ar: 'اشتقت إليكِ كثيراً يا جدتي!', en: 'I missed you so much, Grandma!' }, { who: 'grandma', ar: 'وأنا اشتقت إليكِ أكثر يا حلوتي.', en: 'And I missed you even more, my sweet.' }] },
  { id: '15-may-i-come-in', cat: 'manners', placeAr: 'قبل الدخول', placeEn: 'Before coming in', duration: 17, lines: [{ who: 'girl', ar: 'هل يمكنني الدخول؟', en: 'May I come in?' }, { who: 'mom', ar: 'تفضلي يا حبيبتي.', en: 'Come in, sweetheart.' }] },
  { id: '16-sorry', cat: 'manners', placeAr: 'على السفرة', placeEn: 'At the table', duration: 15, lines: [{ who: 'girl', ar: 'أنا آسفة يا أمي، لم أقصد ذلك.', en: 'I\'m sorry, Mom. I didn\'t mean to.' }, { who: 'mom', ar: 'لا بأس، أنا أسامحكِ.', en: 'It\'s okay, I forgive you.' }] },
  { id: '17-another-piece', cat: 'manners', placeAr: 'عند جدتي', placeEn: 'At Grandma\'s', duration: 15, lines: [{ who: 'girl', ar: 'هل يمكنني أن آخذ قطعة أخرى، من فضلكِ؟', en: 'May I have another piece, please?' }, { who: 'grandma', ar: 'نعم يا حبيبتي، تفضلي.', en: 'Yes, dear. Here you go.' }] },
  { id: '18-thanks-gift', cat: 'manners', placeAr: 'هدية من جدتي', placeEn: 'A gift from Grandma', duration: 15, lines: [{ who: 'girl', ar: 'شكراً على الهدية يا جدتي، إنها جميلة جداً!', en: 'Thank you for the gift, Grandma. It\'s really beautiful!' }] },
  { id: '19-share-toys', cat: 'family', placeAr: 'وقت اللعب', placeEn: 'Playtime', duration: 15, lines: [{ who: 'mom', ar: 'شاركي ألعابكِ مع أخيكِ الصغير.', en: 'Share your toys with your little brother.' }] },
  { id: '20-tidy-room', cat: 'home', placeAr: 'في الغرفة', placeEn: 'In the bedroom', duration: 15, lines: [{ who: 'mom', ar: 'هيا نرتب الغرفة قبل أن نلعب.', en: 'Let\'s tidy up the room before we play.' }] },
  { id: '21-help-kitchen', cat: 'home', placeAr: 'في المطبخ', placeEn: 'In the kitchen', duration: 15, lines: [{ who: 'girl', ar: 'هل يمكنني مساعدتكِ في المطبخ؟', en: 'Can I help you in the kitchen?' }, { who: 'mom', ar: 'بالتأكيد، اغسلي الخضار من فضلكِ.', en: 'Of course. Please wash the vegetables.' }] },
  { id: '22-carry-bags', cat: 'home', placeAr: 'بعد التسوق', placeEn: 'After shopping', duration: 16, lines: [{ who: 'girl', ar: 'دعيني أساعدكِ في حمل الأكياس يا أمي.', en: 'Let me help you carry the bags, Mom.' }] },
  { id: '23-brush-teeth', cat: 'home', placeAr: 'قبل النوم', placeEn: 'Before bed', duration: 18, lines: [{ who: 'mom', ar: 'حان وقت النوم، نظفي أسنانكِ أولاً.', en: 'It\'s bedtime. Brush your teeth first.' }] },
  { id: '24-good-morning', cat: 'school', placeAr: 'صباح المدرسة', placeEn: 'A school morning', duration: 15, lines: [{ who: 'mom', ar: 'استيقظي يا حبيبتي، صباح الخير!', en: 'Wake up, sweetheart. Good morning!' }, { who: 'girl', ar: 'صباح النور يا أمي.', en: 'Good morning, Mom.' }] },
  { id: '25-dont-forget-bag', cat: 'school', placeAr: 'قبل المدرسة', placeEn: 'Before school', duration: 15, lines: [{ who: 'mom', ar: 'لا تنسي حقيبتكِ وقارورة الماء.', en: 'Don\'t forget your school bag and your water bottle.' }] },
  { id: '26-school-day', cat: 'school', placeAr: 'بعد المدرسة', placeEn: 'After school', duration: 15, lines: [{ who: 'mom', ar: 'كيف كان يومكِ في المدرسة؟', en: 'How was your day at school?' }, { who: 'girl', ar: 'كان رائعاً، تعلمتُ أشياء جديدة!', en: 'It was great. I learned new things!' }] },
  { id: '27-homework-dad', cat: 'school', placeAr: 'وقت الواجب', placeEn: 'Homework time', duration: 16, lines: [{ who: 'girl', ar: 'هل يمكنك أن تساعدني في الواجب يا أبي؟', en: 'Dad, can you help me with my homework?' }, { who: 'dad', ar: 'طبعاً، لنحلّه معاً خطوة خطوة.', en: 'Of course. Let\'s solve it together, step by step.' }] },
  { id: '28-seatbelt', cat: 'outings', placeAr: 'في السيارة', placeEn: 'In the car', duration: 15, lines: [{ who: 'dad', ar: 'اربطي حزام الأمان قبل أن نتحرك.', en: 'Fasten your seatbelt before we go.' }] },
  { id: '29-swing', cat: 'outings', placeAr: 'في الحديقة', placeEn: 'At the park', duration: 15, lines: [{ who: 'girl', ar: 'هل يمكنني أن أركب الأرجوحة؟', en: 'May I ride the swing?' }, { who: 'mom', ar: 'نعم، ولكن انتظري دوركِ.', en: 'Yes, but wait for your turn.' }] },
  { id: '30-little-brother', cat: 'family', placeAr: 'في المجلس', placeEn: 'In the living room', duration: 17, lines: [{ who: 'mom', ar: 'انتبهي لأخيكِ الصغير، إنه يحتاجكِ.', en: 'Look after your little brother. He needs you.' }] },
  { id: '31-bored', cat: 'feelings', placeAr: 'يوم ممطر', placeEn: 'A rainy day', duration: 15, lines: [{ who: 'girl', ar: 'أشعر بالملل يا أمي، ماذا نفعل؟', en: 'I feel bored, Mom. What can we do?' }, { who: 'mom', ar: 'لنرسم لوحة جميلة معاً.', en: 'Let\'s paint a beautiful picture together.' }] },
  { id: '32-calm-down', cat: 'feelings', placeAr: 'لعبة صعبة', placeEn: 'A hard puzzle', duration: 15, lines: [{ who: 'mom', ar: 'اهدئي وخذي نفساً عميقاً، كل شيء سيكون بخير.', en: 'Calm down and take a deep breath. Everything will be fine.' }] },
  { id: '33-excited-trip', cat: 'feelings', placeAr: 'قبل الرحلة', placeEn: 'Before the trip', duration: 15, lines: [{ who: 'girl', ar: 'أنا متحمسة جداً لرحلة الغد!', en: 'I\'m so excited about tomorrow\'s trip!' }, { who: 'mom', ar: 'وأنا أيضاً، جهّزي حقيبتكِ الصغيرة.', en: 'Me too. Get your little bag ready.' }] },
  { id: '34-try-again', cat: 'feelings', placeAr: 'تعلّم الدراجة', placeEn: 'Learning to ride', duration: 15, lines: [{ who: 'dad', ar: 'لا تقلقي، الخطأ يعلّمنا. حاولي مرة أخرى.', en: 'Don\'t worry, mistakes teach us. Try again.' }] },
  { id: '35-pass-salt', cat: 'manners', placeAr: 'على العشاء', placeEn: 'At dinner', duration: 15, lines: [{ who: 'dad', ar: 'من فضلكِ، ناوليني الملح.', en: 'Could you pass me the salt, please?' }, { who: 'girl', ar: 'تفضّل يا أبي.', en: 'Here you are, Dad.' }] },
  { id: '36-salam-grandma', cat: 'manners', placeAr: 'زيارة جدتي', placeEn: 'Visiting Grandma', duration: 19, lines: [{ who: 'girl', ar: 'السلام عليكم يا جدتي، كيف حالكِ؟', en: 'Peace be upon you, Grandma. How are you?' }, { who: 'grandma', ar: 'وعليكم السلام، بخير والحمد لله.', en: 'And peace be upon you. I\'m well, thank God.' }] },
  { id: '37-bismillah', cat: 'manners', placeAr: 'قبل الأكل', placeEn: 'Before eating', duration: 15, lines: [{ who: 'mom', ar: 'قبل أن نأكل نقول: بسم الله.', en: 'Before we eat, we say: Bismillah.' }] },
  { id: '38-laundry', cat: 'home', placeAr: 'في الغرفة', placeEn: 'In the bedroom', duration: 15, lines: [{ who: 'mom', ar: 'ضعي الملابس المتسخة في سلة الغسيل.', en: 'Put the dirty clothes in the laundry basket.' }] },
  { id: '39-light-off', cat: 'home', placeAr: 'عند الخروج', placeEn: 'Leaving the room', duration: 15, lines: [{ who: 'dad', ar: 'أطفئي النور عندما تخرجين من الغرفة.', en: 'Turn off the light when you leave the room.' }] },
  { id: '40-be-patient', cat: 'home', placeAr: 'قبل العشاء', placeEn: 'Before dinner', duration: 16, lines: [{ who: 'girl', ar: 'أنا جائعة يا أمي!', en: 'I\'m hungry, Mom!' }, { who: 'mom', ar: 'اصبري قليلاً، العشاء سيجهز بعد خمس دقائق.', en: 'Be patient a little. Dinner will be ready in five minutes.' }] },
  { id: '41-finished-homework', cat: 'school', placeAr: 'بعد الواجب', placeEn: 'After homework', duration: 16, lines: [{ who: 'girl', ar: 'أنهيتُ واجبي، هل يمكنني اللعب الآن؟', en: 'I finished my homework. Can I play now?' }, { who: 'mom', ar: 'أحسنتِ، نعم يمكنكِ.', en: 'Well done. Yes, you can.' }] },
  { id: '42-read-aloud', cat: 'school', placeAr: 'وقت القراءة', placeEn: 'Reading time', duration: 17, lines: [{ who: 'grandma', ar: 'اقرئي القصة بصوت عالٍ لنسمعكِ.', en: 'Read the story out loud so we can hear you.' }] },
  { id: '43-sleep-early', cat: 'school', placeAr: 'ليلة المدرسة', placeEn: 'A school night', duration: 17, lines: [{ who: 'mom', ar: 'نامي مبكراً لتستيقظي نشيطة للمدرسة.', en: 'Go to sleep early so you wake up fresh for school.' }] },
  { id: '44-shoes-park', cat: 'outings', placeAr: 'قبل الخروج', placeEn: 'Getting ready', duration: 18, lines: [{ who: 'mom', ar: 'البسي حذاءكِ، سنخرج إلى الحديقة.', en: 'Put on your shoes. We\'re going to the park.' }] },
  { id: '45-stay-close', cat: 'outings', placeAr: 'في السوق', placeEn: 'At the market', duration: 15, lines: [{ who: 'mom', ar: 'ابقي قريبة مني في السوق.', en: 'Stay close to me at the market.' }] },
  { id: '46-litter', cat: 'outings', placeAr: 'على البحر', placeEn: 'At the beach', duration: 15, lines: [{ who: 'dad', ar: 'لا نرمي النفايات على الأرض، نضعها في السلة.', en: 'We don\'t throw rubbish on the ground. We put it in the bin.' }] },
  { id: '47-ice-cream', cat: 'outings', placeAr: 'محل الآيس كريم', placeEn: 'The ice-cream shop', duration: 15, lines: [{ who: 'dad', ar: 'أي آيس كريم تريدين؟', en: 'Which ice cream would you like?' }, { who: 'girl', ar: 'أريد الفراولة، من فضلك.', en: 'Strawberry, please.' }] },
  { id: '48-dont-cry-brother', cat: 'family', placeAr: 'مع أخي', placeEn: 'With my brother', duration: 15, lines: [{ who: 'girl', ar: 'لا تبكِ يا أخي، تعالَ ألعب معك.', en: 'Don\'t cry, little brother. Come, I\'ll play with you.' }] },
  { id: '49-water-grandma', cat: 'family', placeAr: 'مع جدتي', placeEn: 'With Grandma', duration: 17, lines: [{ who: 'girl', ar: 'جدتي، هل أحضر لكِ كوب ماء؟', en: 'Grandma, shall I bring you a glass of water?' }, { who: 'grandma', ar: 'شكراً يا حبيبتي، ما أطيب قلبكِ!', en: 'Thank you, dear. You have such a kind heart!' }] },
  { id: '50-missed-dad', cat: 'family', placeAr: 'عودة أبي', placeEn: 'Dad comes home', duration: 19, lines: [{ who: 'girl', ar: 'بابا، اشتقتُ إليك! كيف كان عملك؟', en: 'Dad, I missed you! How was work?' }, { who: 'dad', ar: 'الحمد لله، وأنا اشتقتُ إليكِ كثيراً.', en: 'Good, thank God. And I missed you so much.' }] },
];

export const sceneVideo = (s: SaraVideoScene) => `/sara-videos/${s.id}.mp4`;
/** Same clip and picture, with the burnt-in ARABIC voice muted so only the English voice is heard (used by «الفيديو التفاعلي»). */
export const sceneEnglishOnlyVideo = (s: SaraVideoScene) => `/sara-videos/en-only/${s.id}.mp4`;
export const scenePoster = (s: SaraVideoScene) => `/sara-videos/${s.id}.jpg`;
