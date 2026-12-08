/**
 * 🎬 مواقف بالفيديو — short 3D-cartoon clips (≈12 s each), one everyday phrase per clip.
 * Arabic + English captions and both voices are burnt into each mp4 (public/sara-videos/).
 * Static content only: nothing is read from or written to Firestore (no progress/XP).
 */
export interface SaraVideoScene {
  id: string;
  ar: string;
  en: string;
  /** Who says it in the clip. */
  who: 'girl' | 'mom';
  placeAr: string;
  placeEn: string;
  /** Seconds (rounded). */
  duration: number;
}

export const SARA_VIDEO_SCENES: SaraVideoScene[] = [
  { id: '01-wait', ar: 'انتظريني!', en: 'Wait for me!', who: 'girl', placeAr: 'في الحديقة', placeEn: 'At the park', duration: 12 },
  { id: '02-hold-hand', ar: 'امسكي يدي', en: 'Hold my hand.', who: 'mom', placeAr: 'عند الشارع', placeEn: 'Crossing the street', duration: 12 },
  { id: '03-cup', ar: 'أعطيني الكأس، من فضلك', en: 'Give me the cup, please.', who: 'girl', placeAr: 'على السفرة', placeEn: 'At the table', duration: 12 },
  { id: '04-come-here', ar: 'تعالي هنا!', en: 'Come here!', who: 'mom', placeAr: 'في المجلس', placeEn: 'In the living room', duration: 12 },
  { id: '05-sit-with-me', ar: 'اجلسي معي', en: 'Sit with me.', who: 'girl', placeAr: 'وقت القصة', placeEn: 'Story time', duration: 12 },
  { id: '06-open-door', ar: 'افتحي الباب، من فضلك', en: 'Open the door, please.', who: 'girl', placeAr: 'في البيت', placeEn: 'At home', duration: 12 },
  { id: '07-wash-hands', ar: 'اغسلي يديكِ', en: 'Wash your hands.', who: 'mom', placeAr: 'قبل الأكل', placeEn: 'Before eating', duration: 12 },
  { id: '08-help-me', ar: 'ساعديني، من فضلك', en: 'Help me, please.', who: 'girl', placeAr: 'في الغرفة', placeEn: 'In the bedroom', duration: 12 },
  { id: '09-good-night', ar: 'تصبحين على خير', en: 'Good night.', who: 'mom', placeAr: 'وقت النوم', placeEn: 'Bedtime', duration: 12 },
  { id: '10-thank-you', ar: 'شكراً يا أمي!', en: 'Thank you, Mom!', who: 'girl', placeAr: 'في المطبخ', placeEn: 'In the kitchen', duration: 12 },
];

export const sceneVideo = (s: SaraVideoScene) => `/sara-videos/${s.id}.mp4`;
export const scenePoster = (s: SaraVideoScene) => `/sara-videos/${s.id}.jpg`;
