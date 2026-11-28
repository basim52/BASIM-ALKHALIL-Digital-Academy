/** 🎤 تحدي النطق — sentences grouped by the sounds Arabic speakers find hardest, at three levels. */
import type { MajlisLevel } from './roleplays';
export type SoundFocus = 'pb' | 'fv' | 'th' | 'chsh' | 'vowels' | 'ed' | 'silent' | 'clusters';
export const SOUND_TIPS: Record<SoundFocus, { ar: string; en: string }> = {
  pb: { ar: 'P بنفخة هوا (حط يدك قدام فمك وحس بالهوا)، و B بدون نفخة.', en: 'P has a puff of air (feel it on your hand); B has none.' },
  fv: { ar: 'F و V: الأسنان العليا على الشفة السفلى. V فيها صوت (اهتزاز)، F بس هوا.', en: 'F and V: top teeth on the bottom lip. V buzzes, F is only air.' },
  th: { ar: 'TH: طرف لسانك بين أسنانك شوي. think = ث ، this = ذ. لا تقولها س أو ز.', en: 'TH: tongue tip between your teeth. think = soft, this = buzzing. Not s or z.' },
  chsh: { ar: 'CH مثل «تش» قوية، و SH مثل «ش» ناعمة. chair ≠ share.', en: 'CH is a sharp “tch”; SH is a soft “sh”. chair ≠ share.' },
  vowels: { ar: 'فرّق بين الحركة القصيرة والطويلة: ship قصيرة، sheep طويلة.', en: 'Short vs long vowels: ship is short, sheep is long.' },
  ed: { ar: 'نهاية ed لها ثلاث أصوات: walked = t ، played = d ، wanted = id.', en: 'The -ed ending has three sounds: walked = t, played = d, wanted = id.' },
  silent: { ar: 'فيه حروف ما تنطق: k في know، w في write، b في climb، l في walk.', en: 'Some letters are silent: k in know, w in write, b in climb, l in walk.' },
  clusters: { ar: 'لا تحط حركة قبل الحروف المتجمعة: street مو «إستريت»، speak مو «إسبيك».', en: 'Don’t add a vowel before consonant groups: street, not “estreet”.' },
};
export interface PronItem { id: string; level: MajlisLevel; focus: SoundFocus; en: string; ar: string }
type Row = [SoundFocus, string, string];
const A1: Row[] = [
  ['pb', 'Put the big bag on the bed.', 'حط الشنطة الكبيرة على السرير.'],
  ['pb', 'Please pass me the blue pen.', 'لو سمحت عطني القلم الأزرق.'],
  ['fv', 'I have five very fine friends.', 'عندي خمسة أصحاب رائعين.'],
  ['fv', 'My favourite food is vegetables.', 'أكلي المفضل الخضار.'],
  ['th', 'This is my father and my mother.', 'هذا أبوي وهذي أمي.'],
  ['th', 'I think there are three birds.', 'أظن فيه ثلاث طيور.'],
  ['chsh', 'She sits on a chair in the shop.', 'هي جالسة على كرسي في المحل.'],
  ['chsh', 'I wash my hands before lunch.', 'أغسل يديني قبل الغدا.'],
  ['vowels', 'The sheep is on the ship.', 'الخروف على السفينة.'],
  ['vowels', 'Sit in this seat, please.', 'اجلس في هذا المقعد لو سمحت.'],
  ['silent', 'I know the answer.', 'أعرف الجواب.'],
  ['silent', 'Write your name here.', 'اكتب اسمك هنا.'],
  ['clusters', 'I play in the street.', 'ألعب في الشارع.'],
  ['clusters', 'Please speak slowly.', 'تكلم ببطء لو سمحت.'],
  ['ed', 'I played football yesterday.', 'لعبت كورة أمس.'],
];
const A2: Row[] = [
  ['pb', 'Bob bought a pink backpack for the trip.', 'بوب اشترى شنطة ظهر وردية للرحلة.'],
  ['pb', 'The baby is playing with a paper boat.', 'البيبي يلعب بقارب ورق.'],
  ['fv', 'We visited a village with a very old fort.', 'زرنا قرية فيها قلعة قديمة مرة.'],
  ['fv', 'The van was full of fresh vegetables.', 'الفان كان مليان خضار طازجة.'],
  ['th', 'They thanked their teacher on Thursday.', 'شكروا معلمهم يوم الخميس.'],
  ['th', 'My brother is three years older than me.', 'أخوي أكبر مني بثلاث سنين.'],
  ['chsh', 'The children shared cheese sandwiches.', 'العيال تقاسموا سندويشات جبن.'],
  ['chsh', 'She chose a short shirt and a watch.', 'اختارت قميص قصير وساعة.'],
  ['vowels', 'Please fill the bottle with cold milk.', 'لو سمحت عبّ القارورة حليب بارد.'],
  ['vowels', 'We need to leave at three, not live here.', 'لازم نمشي الساعة ثلاث، مو نسكن هنا.'],
  ['ed', 'We walked to the park and watched the birds.', 'مشينا للحديقة وطالعنا الطيور.'],
  ['ed', 'She wanted to visit her aunt, so she called her.', 'كانت تبغى تزور خالتها، فاتصلت عليها.'],
  ['silent', 'My knee hurts after I climbed the hill.', 'ركبتي توجعني بعد ما طلعت التل.'],
  ['clusters', 'The strong student sprinted to the street.', 'الطالب القوي ركض بسرعة للشارع.'],
  ['clusters', 'Spring is my favourite season in the school.', 'الربيع فصلي المفضل بالمدرسة.'],
];
const B1: Row[] = [
  ['pb', 'The publisher promised to print the book by April.', 'الناشر وعد يطبع الكتاب قبل أبريل.'],
  ['pb', 'Both brothers bought presents for their parents.', 'الأخوين اشتروا هدايا لأهلهم.'],
  ['fv', 'Volunteers voted to visit five villages every February.', 'المتطوعين صوّتوا يزورون خمس قرى كل فبراير.'],
  ['fv', 'I prefer travelling in the evening when it is cooler.', 'أفضّل السفر بالمسا لما يكون أبرد.'],
  ['th', 'Although the weather was bad, they went there together.', 'مع إن الجو كان سيئ، راحوا هناك مع بعض.'],
  ['th', 'I thought the third theory was worth thinking about.', 'حسيت إن النظرية الثالثة تستاهل التفكير.'],
  ['chsh', 'The chef should check the chicken before he serves it.', 'الشيف لازم يتأكد من الدجاج قبل يقدّمه.'],
  ['chsh', 'She wishes she could choose a cheaper machine.', 'تتمنى لو تقدر تختار جهاز أرخص.'],
  ['vowels', 'It is easy to sleep on a full stomach, but it isn’t healthy.', 'سهل تنام وبطنك مليان، بس مو صحي.'],
  ['ed', 'He decided to stay because he finished his work and relaxed.', 'قرر يجلس لأنه خلص شغله وارتاح.'],
  ['ed', 'They visited the museum and laughed at the funny robots.', 'زاروا المتحف وضحكوا على الروبوتات المضحكة.'],
  ['silent', 'Honestly, I doubt we should climb the castle walls.', 'بصراحة، أشك إننا لازم نتسلق أسوار القلعة.'],
  ['silent', 'The knight knew which half of the island to explore.', 'الفارس كان يعرف أي نص من الجزيرة يستكشف.'],
  ['clusters', 'Strangers spread the strange news across the square.', 'الغرباء نشروا الخبر الغريب في الساحة.'],
  ['clusters', 'Scientists explained the strength of the structure.', 'العلماء شرحوا قوة المبنى.'],
];
const mk = (level: MajlisLevel, rows: Row[]): PronItem[] => rows.map(([focus, en, ar], i) => ({ id: `${level.toLowerCase()}-${i + 1}`, level, focus, en, ar }));
export const PRON_ITEMS: PronItem[] = [...mk('A1', A1), ...mk('A2', A2), ...mk('B1', B1)];
