import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Volume2, Square, Phone } from 'lucide-react';
import type { Language } from '../lib/translations';
import { speakAcademyText } from '../lib/audio';

/**
 * «تعرّف على سارة» — a calm intro block for Sara.
 * Up front: badge, heading, one short paragraph, the correction example and two buttons.
 * Everything else (who it is for, what you learn, how the call works, FAQ) sits in sections that are CLOSED by default.
 * No autoplay and no popups: the voice sample only plays when the student taps «اسمع صوت سارة».
 * Counts in the copy are checked against the code: 30 fill-the-blank lessons (SARA_FILL_BLANK) and 30 cartoon situations with activities.
 */
interface Props {
  lang: Language;
  /** «ابدأ مع سارة»: inside the app it opens Sara's call; on the public landing it goes to sign-in. */
  onStart: () => void;
  /** Inside the app the block can be tucked away to a slim line (remembered on this device). */
  dismissible?: boolean;
  /** Where the block lives, for stable test ids. */
  place: 'page' | 'landing';
}

const HIDE_KEY = 'sara_intro_hidden_v1';
const SAMPLE_EN = "Hi, I'm Sara. Let's practise English together. Tell me about your day.";

type Sec = { id: string; ta: string; te: string; kind: 'ul' | 'ol' | 'faq'; ia: string[]; ie: string[]; qa?: [string, string][]; qe?: [string, string][] };

const SECTIONS: Sec[] = [
  { id: 'who', kind: 'ul', ta: 'لمن تناسب سارة؟', te: 'Who is Sara for?',
    ia: ['لمن يريد ممارسة المحادثة اليومية وبناء الثقة في الكلام', 'لمن يفهم الإنجليزية لكنه يتردد عند التحدث', 'لمن يريد مواضيع الحياة اليومية: التعارف والسفر والعمل والتسوق', 'لمن يريد ممارسة قصيرة كل يوم من جواله أو كمبيوتره'],
    ie: ['Anyone who wants to practise everyday conversation and build speaking confidence', 'Anyone who understands English but hesitates when speaking', 'Anyone who wants everyday topics: introductions, travel, work, and shopping', 'Anyone who wants short daily practice from their phone or computer'] },
  { id: 'learn', kind: 'ul', ta: 'ماذا ستتعلم مع سارة؟', te: 'What will you learn with Sara?',
    ia: ['محادثة يومية بمواضيع من حياتك', 'شرح بالعربية والإنجليزية: تتحدث معك بالإنجليزية، وتوضح لك المعاني والقواعد بالعربية عند الحاجة', '30 درساً من نوع «أكمل الجملة» تنفتح بالترتيب وتحفظ تقدمك', 'دروس قواعد مصورة على السبورة بصوت سارة وشرحها', 'مواقف كرتونية مصورة بجمل بالعربية والإنجليزية، مع أنشطة تشارك فيها', 'تصحيح فوري ولطيف لأخطائك أثناء الكلام'],
    ie: ['Everyday conversation on topics from your life', 'Explanations in Arabic and English: she speaks English with you and clarifies meanings and grammar in Arabic when you need it', '30 fill-in-the-blank lessons that unlock in order and save your progress', "Illustrated grammar lessons on the board, with Sara's voice and explanations", 'Animated cartoon situations with sentences in Arabic and English, plus activities you take part in', 'Instant, gentle correction of your mistakes while you talk'] },
  { id: 'how', kind: 'ol', ta: 'كيف تعمل المكالمة الصوتية مع سارة؟', te: 'How does the voice call with Sara work?',
    ia: ['اختر موضوع المحادثة أو اترك سارة تقترح موضوعاً', 'تكلم بالإنجليزية بصوتك، وسارة ترد عليك مباشرة', 'إذا أخطأت تصحح لك بلطف وتشرح لك بالعربية والإنجليزية', 'لا يوجد حد للوقت حالياً: تحدث مع سارة متى شئت وبالمدة التي تناسبك'],
    ie: ['Choose a conversation topic, or let Sara suggest one', 'Speak English out loud, and Sara replies right away', 'If you make a mistake, she corrects you gently and explains in Arabic and English', 'No time limits for now: talk with Sara whenever you like, for as long as you like'] },
  { id: 'faq', kind: 'faq', ta: 'أسئلة شائعة عن سارة', te: 'Common questions about Sara', ia: [], ie: [],
    qa: [['هل سارة شخص حقيقي؟', 'لا، سارة معلمة افتراضية بالذكاء الاصطناعي، مصممة لتمارس معها المحادثة في أي وقت.'], ['هل تشرح سارة بالعربية؟', 'نعم، تتحدث معك بالإنجليزية وتوضح لك بالعربية ما صعب عليك فهمه.'], ['كم مدة المكالمة مع سارة؟', 'لا يوجد حد للوقت حالياً، تحدث معها متى شئت وبالمدة التي تناسبك.'], ['من يستطيع استخدام المنصة؟', 'المنصة حالياً خاصة بالعائلة، والدخول يكون بحسابك المسجل.']],
    qe: [['Is Sara a real person?', 'No. Sara is a virtual AI tutor, designed so you can practise conversation at any time.'], ['Does Sara explain in Arabic?', 'Yes. She speaks English with you and explains in Arabic whatever you find hard to understand.'], ['How long can a call with Sara last?', 'There is no time limit for now. Talk with her whenever you like, for as long as you like.'], ['Who can use the platform?', 'The platform is currently for family only, and you sign in with your registered account.']] },
];

export const SaraIntro: React.FC<Props> = ({ lang, onStart, dismissible, place }) => {
  const ar = lang === 'ar';
  const t = (a: string, e: string) => (ar ? a : e);
  const [open, setOpen] = useState<string | null>(null); // all sections closed by default; one open at a time keeps the block short
  const [hidden, setHidden] = useState<boolean>(() => { try { return !!dismissible && localStorage.getItem(HIDE_KEY) === '1'; } catch { return false; } });
  const [playing, setPlaying] = useState(false);
  const [hearError, setHearError] = useState(false);
  const playerRef = useRef<{ stop: () => void } | null>(null);
  const aliveRef = useRef(true);
  useEffect(() => { aliveRef.current = true; return () => { aliveRef.current = false; try { playerRef.current?.stop(); } catch { /* ignore */ } }; }, []);

  const setHide = (v: boolean) => { setHidden(v); try { if (v) localStorage.setItem(HIDE_KEY, '1'); else localStorage.removeItem(HIDE_KEY); } catch { /* storage unavailable */ } };
  const hear = async () => {
    if (playing) { try { playerRef.current?.stop(); } catch { /* ignore */ } playerRef.current = null; setPlaying(false); return; }
    setPlaying(true); setHearError(false);
    try {
      // Sara's existing cloud voice path ('Kore'); it falls back to the device voice by itself if the server is unavailable.
      const p = await speakAcademyText(SAMPLE_EN, 'en', undefined, () => { if (aliveRef.current) setPlaying(false); }, 'Kore');
      playerRef.current = p;
      if (!aliveRef.current) p.stop();
    } catch { if (aliveRef.current) { setPlaying(false); setHearError(true); } }
  };

  const focus = 'focus:outline-none focus-visible:ring-4 focus-visible:ring-[#E6C36A] focus-visible:ring-offset-2';
  const id = `sara-intro-${place}`;

  if (hidden) {
    return (
      <section id={place === 'landing' ? 'sara-intro' : undefined} data-testid={`${id}-collapsed`} dir={ar ? 'rtl' : 'ltr'} lang={ar ? 'ar' : 'en'}>
        <button type="button" onClick={() => setHide(false)} aria-expanded={false}
          className={`w-full flex items-center justify-between gap-3 rounded-2xl border border-[#C49E3A]/50 bg-white px-4 py-3 text-start font-black text-[#002147] ${focus}`}>
          <span>{t('تعرّف على سارة', 'Meet Sara')}</span><ChevronDown size={18} className="text-[#C49E3A]" aria-hidden />
        </button>
      </section>
    );
  }

  return (
    <section id={place === 'landing' ? 'sara-intro' : undefined} data-testid={id} aria-labelledby={`${id}-h`} dir={ar ? 'rtl' : 'ltr'} lang={ar ? 'ar' : 'en'}
      className="scroll-mt-4 flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-3xl border border-[#C49E3A]/70 bg-gradient-to-l from-[#001a38] via-[#002147] to-[#0a2d5c] p-4 sm:p-6 shadow-lg text-white">
        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-l from-transparent via-[#C49E3A] to-transparent" />
        <div className="relative grid gap-4 min-[900px]:grid-cols-2 min-[900px]:gap-6 items-center">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <img src="/tutors/sara.webp" alt="" width={56} height={56} loading="lazy" decoding="async" className="w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-full object-cover border-2 border-[#C49E3A] bg-[#001a38]" />
              <span className="inline-block rounded-full bg-[#C49E3A]/20 border border-[#C49E3A]/60 px-3 py-1 text-[12px] sm:text-[13px] font-black text-[#E8C766]">{t('المعلمة الأساسية · ابدأ هنا', 'Your main tutor · Start here')}</span>
            </div>
            <h2 id={`${id}-h`} tabIndex={-1} className="mt-3 text-[20px] sm:text-[26px] font-black text-[#E8C766] leading-snug outline-none">{t('تعرّف على سارة، معلمتك للمحادثة اليومية', 'Meet Sara, your everyday conversation tutor')}</h2>
            <p className="mt-2 text-[14px] sm:text-[15px] font-bold text-white/90 leading-relaxed">
              {t('سارة معلمة افتراضية بالذكاء الاصطناعي، تتحدث معك بصوتها، وتشرح لك بالعربية والإنجليزية معاً حتى تفهم كل كلمة وجملة. تمارس معها المحادثة كل يوم، فترد عليك وتصحح أخطاءك بلطف أثناء الكلام، بلا خجل ولا انتظار موعد.',
                'Sara is a virtual AI tutor who talks with you in her own voice, explaining in both Arabic and English so you understand every word and sentence. Practise conversation with her every day: she replies to you and gently corrects your mistakes as you talk, with no embarrassment and no waiting for an appointment.')}
            </p>
          </div>
          <div className="min-w-0 flex flex-col gap-3">
            <figure className="m-0 rounded-2xl bg-white/10 border border-white/15 p-3 sm:p-4" data-testid={`${id}-example`}>
              <figcaption className="text-[12px] sm:text-[13px] font-black text-[#E8C766]">{t('مثال على تصحيح سارة', "Example of Sara's correction")}</figcaption>
              <p dir="ltr" lang="en" className="mt-2 text-start rounded-xl bg-white/15 px-3 py-2 text-[14px] font-bold">
                <span className="text-white/70">{t('قلتَ: ', 'You said: ')}</span>I go to the market yesterday.
              </p>
              <p dir="ltr" lang="en" className="mt-2 text-start rounded-xl bg-[#C49E3A]/90 text-[#002147] px-3 py-2 text-[14px] font-bold">
                <span className="font-black">{t('سارة: ', 'Sara: ')}</span>Good try! Say: I went to the market yesterday. Now you try.
              </p>
            </figure>
            <div className="flex flex-col sm:flex-row gap-2">
              <button type="button" onClick={onStart} data-testid={`${id}-start`}
                className={`flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#C49E3A] hover:bg-[#d4ae4a] text-[#002147] font-black text-[15px] px-5 py-3 min-h-[48px] shadow-md active:scale-[0.98] ${focus} focus-visible:ring-offset-[#002147]`}>
                <Phone size={17} aria-hidden />{t('ابدأ مع سارة', 'Start with Sara')}
              </button>
              <button type="button" onClick={hear} aria-pressed={playing} data-testid={`${id}-hear`}
                className={`flex-1 inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[#C49E3A]/70 text-[#E8C766] hover:bg-white/10 font-black text-[15px] px-5 py-3 min-h-[48px] active:scale-[0.98] ${focus} focus-visible:ring-offset-[#002147]`}>
                {playing ? <Square size={16} aria-hidden /> : <Volume2 size={17} aria-hidden />}{playing ? t('إيقاف', 'Stop') : t('اسمع صوت سارة', "Hear Sara's voice")}
              </button>
            </div>
            {hearError && <p role="alert" className="text-[12px] sm:text-[13px] font-bold text-rose-200">{t('تعذّر تشغيل الصوت الآن، حاول مرة أخرى أو تأكد من صوت جهازك.', 'Could not play the voice just now. Try again or check your device sound.')}</p>}
            <p className="text-[12px] sm:text-[13px] font-bold text-white/60 leading-relaxed">{t('تحتاج ميكروفوناً ومتصفحاً حديثاً للمكالمة · صوتك يُستخدم للمحادثة والتصحيح فقط', 'You need a microphone and a modern browser for calls · Your voice is used only for conversation and correction')}</p>
            {/* The sign-in note only makes sense for visitors; inside the app the student is already signed in. */}
            {place === 'landing' && <p className="text-[12px] sm:text-[13px] font-bold text-white/75 leading-relaxed">
              {t('المنصة حالياً خاصة بالعائلة · سجّل دخولك بحسابك وابدأ مباشرة · بلا تحميل تطبيق، تعمل من المتصفح', 'The platform is currently for family only · Sign in with your account and start right away · No app to download, it works in your browser')}
            </p>}
          </div>
        </div>
      </div>

      <div className="grid gap-2 min-[900px]:grid-cols-2 items-start">
        {SECTIONS.map(s => {
          const isOpen = open === s.id;
          const items = ar ? s.ia : s.ie;
          const faq = ar ? s.qa : s.qe;
          return (
            <div key={s.id} className="rounded-2xl bg-white border border-slate-200 shadow-sm">
              <button type="button" aria-expanded={isOpen} aria-controls={`${id}-${s.id}`} onClick={() => setOpen(isOpen ? null : s.id)} data-testid={`${id}-toggle-${s.id}`}
                className={`w-full flex items-center justify-between gap-3 px-4 py-3 min-h-[48px] text-start font-black text-[15px] text-[#002147] rounded-2xl ${focus} focus-visible:ring-offset-white`}>
                <span>{t(s.ta, s.te)}</span>
                <ChevronDown size={18} aria-hidden className={`shrink-0 text-[#C49E3A] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen && (
                <div id={`${id}-${s.id}`} data-testid={`${id}-panel-${s.id}`} className="px-4 pb-4 text-[14px] text-slate-700 leading-relaxed">
                  {s.kind === 'ul' && <ul className="list-disc ps-5 space-y-1.5 marker:text-[#C49E3A]">{items.map(x => <li key={x}>{x}</li>)}</ul>}
                  {s.kind === 'ol' && <ol className="list-decimal ps-5 space-y-1.5 marker:text-[#C49E3A] marker:font-black">{items.map(x => <li key={x}>{x}</li>)}</ol>}
                  {s.kind === 'faq' && faq && <dl className="space-y-3">{faq.map(([q, a]) => <div key={q}><dt className="font-black text-[#002147]">{q}</dt><dd className="m-0 mt-0.5">{a}</dd></div>)}</dl>}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {dismissible && (
        <button type="button" onClick={() => setHide(true)} data-testid={`${id}-hide`}
          className={`self-center rounded-full px-4 py-2 text-[13px] font-black text-slate-500 hover:text-[#002147] underline underline-offset-4 ${focus} focus-visible:ring-offset-white`}>
          {t('إخفاء المقدمة', 'Hide this intro')}
        </button>
      )}
    </section>
  );
};
export default SaraIntro;
