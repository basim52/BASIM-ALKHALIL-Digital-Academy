/**
 * مواقف بالفيديو — student participation activities (local only; no Firestore, no progress/XP).
 * ردّدي بعدي · وش تقولين هنا؟ · رتّبي الكلمات · المسي الكلمة · دوري أنا
 * Speech uses the browser's SpeechRecognition when present; otherwise (or if the mic is refused)
 * every speaking activity falls back to «استمعي وردّدي» with a self-check button.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, RotateCcw, Volume2, Check, Headphones } from 'lucide-react';
import type { SaraVideoScene, SceneLine } from '../data/saraVideoScenes';
import { SPEAKER_LABEL } from '../data/saraVideoScenes';
import { AR_WORD_MEANING, EN_WORD_MEANING } from '../data/saraVideoWords';
import { logMistakeWords } from '../lib/saraSpacedRepetition';
import { readShadow, saveShadow, sceneShadowStars, type ShadowMap } from '../lib/saraShadowing';
import { ensureMicConsent, MicConsentWithdraw } from './MicConsentGate';
import { displayWords, isOrderCorrect, lineAudioUrl, scoreBest, shuffleWords, speechFeedback, wordAudioUrl, wordKey, type PracticeLang, type SpeechScore, type Tile } from '../lib/saraVideoPractice';

export type ActivityId = 'shadow' | 'repeat' | 'quiz' | 'order' | 'touch' | 'role';
type UiT = (ar: string, en: string) => string;

/* ───────── audio + speech helpers ───────── */
let player: HTMLAudioElement | null = null;
export const stopActivityAudio = () => { try { player?.pause(); } catch { /* ignore */ } try { window.speechSynthesis?.cancel(); } catch { /* ignore */ } };
/** Play a pre-generated clip; if it fails, speak the text with the device voice. Resolves when finished. */
export const playClip = (url: string, text: string, lang: PracticeLang): Promise<void> => new Promise(resolve => {
  stopActivityAudio();
  const fallback = () => {
    try {
      const u = new SpeechSynthesisUtterance(text); u.lang = lang === 'ar' ? 'ar-SA' : 'en-US'; u.rate = 0.9;
      u.onend = () => resolve(); u.onerror = () => resolve(); window.speechSynthesis.speak(u);
    } catch { resolve(); }
  };
  try {
    player = player || new Audio(); player.src = url; player.onended = () => resolve(); player.onerror = () => fallback();
    player.play().catch(fallback);
  } catch { fallback(); }
});

type Heard = { alts: string[] } | { error: 'unsupported' | 'denied' | 'declined' | 'nomatch' | 'other' };
const getSR = (): any => (typeof window === 'undefined' ? null : (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null);
export const speechSupported = () => !!getSR();
/** One recognition turn. The mic never starts before the parent's consent (shared gate, review fix M2). */
const listenOnce = async (lang: PracticeLang): Promise<Heard> => {
  if (!getSR()) return { error: 'unsupported' };
  if (!(await ensureMicConsent())) return { error: 'declined' };
  return listenNow(lang);
};
const listenNow = (lang: PracticeLang): Promise<Heard> => new Promise(resolve => {
  const SR = getSR(); if (!SR) { resolve({ error: 'unsupported' }); return; }
  let done = false; const finish = (h: Heard) => { if (!done) { done = true; resolve(h); } };
  try {
    const r = new SR(); r.lang = lang === 'ar' ? 'ar-SA' : 'en-US'; r.interimResults = false; r.maxAlternatives = 3; r.continuous = false;
    r.onresult = (e: any) => { const res = e.results?.[0]; const alts: string[] = []; for (let i = 0; res && i < res.length; i++) alts.push(String(res[i].transcript || '')); finish(alts.length ? { alts } : { error: 'nomatch' }); };
    r.onerror = (e: any) => finish({ error: e?.error === 'not-allowed' || e?.error === 'service-not-allowed' ? 'denied' : e?.error === 'no-speech' ? 'nomatch' : 'other' });
    r.onend = () => finish({ error: 'nomatch' });
    r.start(); setTimeout(() => { try { r.stop(); } catch { /* ignore */ } }, 9000);
  } catch { finish({ error: 'other' }); }
});

const Stars: React.FC<{ n: number; size?: string }> = ({ n, size = 'text-[22px]' }) => (
  <span className={`${size} leading-none tracking-tight`} aria-label={`${n}/3`}>{[0, 1, 2].map(i => <span key={i} className={i < n ? 'text-amber-400' : 'text-slate-300'}>★</span>)}</span>
);
export { Stars };

const big = 'inline-flex items-center justify-center gap-2 rounded-2xl min-h-[48px] px-4 text-[15px] font-black transition-colors active:scale-95 disabled:opacity-50';
const LineText: React.FC<{ l: SceneLine; lang: PracticeLang; className?: string }> = ({ l, lang, className = '' }) => (
  <p dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang} className={`sv-line font-black text-[#002147] leading-snug text-center ${lang === 'ar' ? 'text-[24px] sm:text-[28px]' : 'text-[20px] sm:text-[24px]'} ${className}`}>{l[lang]}</p>
);

/** Mic + scoring, with the listen-and-repeat fallback. */
const MicPractice: React.FC<{ target: string; lang: PracticeLang; T: UiT; onScore: (stars: number) => void; testid?: string; onDetail?: (s: SpeechScore) => void; selfLabel?: string }> = ({ target, lang, T, onScore, testid = 'sv-mic', onDetail, selfLabel }) => {
  const [state, setState] = useState<'idle' | 'listening' | 'done' | 'fallback'>(() => (speechSupported() ? 'idle' : 'fallback'));
  const [score, setScore] = useState<SpeechScore | null>(null);
  const [heard, setHeard] = useState('');
  const [note, setNote] = useState('');
  const ui = T('ar', 'en') as 'ar' | 'en';
  const go = async () => {
    stopActivityAudio(); setState('listening'); setNote('');
    const h = await listenOnce(lang);
    if ('error' in h) {
      if (h.error === 'declined') { setState('idle'); setNote(T('المايك يحتاج موافقة ولي الأمر. تقدرين تتدرّبين بالاستماع وتردّدين بصوت عالٍ.', 'The mic needs a parent's OK. You can practise by listening and repeating out loud.')); return; }
      if (h.error === 'unsupported' || h.error === 'denied') { setState('fallback'); setNote(h.error === 'denied' ? T('المايك غير مسموح، فعّليه من إعدادات المتصفح أو تدرّبي بالاستماع.', 'The mic is blocked. Allow it in the browser settings, or practise by listening.') : ''); return; }
      setState('idle'); setNote(T('ما سمعتكِ زين، اضغطي المايك وقوليها بصوت واضح.', "I didn't catch that. Tap the mic and say it clearly.")); return;
    }
    const s = scoreBest(target, h.alts, lang); setScore(s); setHeard(h.alts[0] || ''); setState('done'); onScore(s.stars); onDetail?.(s);
  };
  if (state === 'fallback') {
    return (
      <div data-testid={`${testid}-fallback`} className="rounded-2xl bg-sky-50 border border-sky-200 p-3 text-center space-y-2">
        <p className="text-[13px] font-bold text-sky-900 flex items-center justify-center gap-1.5"><Headphones size={16} />{T('استمعي وردّدي بصوت عالٍ', 'Listen and repeat out loud')}</p>
        {note && <p className="text-[12px] font-bold text-slate-500">{note}</p>}
        <button type="button" data-testid={`${testid}-selfcheck`} onClick={() => { setScore({ stars: 2, ratio: 1, missing: [] }); onScore(2); }} className={`${big} bg-emerald-600 text-white`}><Check size={18} />{selfLabel || T('ردّدتها', 'I said it')}</button>
        {score && <p className="text-[13px] font-black text-emerald-700">{T('أحسنتِ! كرّريها كل يوم 🌟', 'Well done! Repeat it every day 🌟')}</p>}
      </div>
    );
  }
  return (
    <div className="sv-mic-box flex flex-col items-center gap-2 text-center">
      <button type="button" data-testid={testid} onClick={go} disabled={state === 'listening'} aria-label={T('اضغطي وتكلّمي', 'Tap and speak')}
        className={`sv-mic-btn w-16 h-16 rounded-full flex items-center justify-center shadow-lg transition-all ${state === 'listening' ? 'bg-rose-500 animate-pulse' : 'bg-[#002147] hover:bg-[#0a2d5c]'} text-white`}><Mic size={28} /></button>
      <p className="sv-mic-hint text-[12px] font-bold text-slate-500">{state === 'listening' ? T('أسمعكِ… تكلّمي الآن', 'Listening… speak now') : T('اضغطي المايك وقوليها', 'Tap the mic and say it')}</p>
      {note && <p className="text-[12px] font-bold text-amber-700">{note}</p>}
      <MicConsentWithdraw />
      {state === 'done' && score && (
        <div data-testid={`${testid}-result`} className="rounded-2xl bg-white border border-amber-200 px-3 py-2 w-full">
          <Stars n={score.stars} />
          <p className="text-[14px] font-black text-[#002147] mt-1">{speechFeedback(score.stars, ui)}</p>
          {heard && <p dir={lang === 'ar' ? 'rtl' : 'ltr'} className="text-[12px] font-bold text-slate-500 mt-0.5">{T('سمعت:', 'I heard:')} «{heard}»</p>}
          {score.missing.length > 0 && score.stars < 3 && <p dir={lang === 'ar' ? 'rtl' : 'ltr'} className="text-[12px] font-bold text-rose-600">{T('ركّزي على:', 'Focus on:')} {score.missing.slice(0, 4).join(' · ')}</p>}
        </div>
      )}
    </div>
  );
};

const LineChooser: React.FC<{ scene: SaraVideoScene; value: number; onChange: (n: number) => void; T: UiT }> = ({ scene, value, onChange, T }) => scene.lines.length < 2 ? null : (
  <div className="sv-line-chooser flex gap-2 justify-center flex-wrap">
    {scene.lines.map((l, i) => (
      <button key={i} type="button" onClick={() => onChange(i)} aria-pressed={value === i}
        className={`rounded-full min-h-[40px] px-3 text-[13px] font-black border ${value === i ? 'bg-[#002147] text-white border-[#002147]' : 'bg-white text-slate-700 border-amber-300'}`}>
        {i + 1}. {T(SPEAKER_LABEL[l.who].ar, SPEAKER_LABEL[l.who].en)}
      </button>
    ))}
  </div>
);

/* ───────── 1) ردّدي بعدي ───────── */
export const RepeatActivity: React.FC<{ scene: SaraVideoScene; lang: PracticeLang; T: UiT; onStars: (n: number) => void }> = ({ scene, lang, T, onStars }) => {
  const [line, setLine] = useState(0);
  const l = scene.lines[line];
  return (
    <div data-testid="sv-act-repeat" className="sv-c space-y-3">
      <LineChooser scene={scene} value={line} onChange={setLine} T={T} />
      <LineText l={l} lang={lang} />
      <div className="sv-listen-wrap flex justify-center"><button type="button" data-testid="sv-listen" onClick={() => playClip(lineAudioUrl(scene.id, line, lang), l[lang], lang)} className={`${big} bg-amber-100 text-[#002147] border border-amber-300`}><Volume2 size={18} />{T('استمعي', 'Listen')}</button></div>
      <MicPractice key={`${scene.id}-${line}-${lang}`} target={l[lang]} lang={lang} T={T} onScore={onStars} />
    </div>
  );
};

/* ───────── 2) وش تقولين هنا؟ ───────── */
export const QuizActivity: React.FC<{ scene: SaraVideoScene; choices: SaraVideoScene[]; ready: boolean; T: UiT; onAnswer: (correct: boolean, firstTry: boolean) => void }> = ({ scene, choices, ready, T, onAnswer }) => {
  const [picked, setPicked] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const who = scene.lines[0].who;
  return (
    <div data-testid="sv-act-quiz" className="sv-c space-y-2.5">
      <p className="text-center text-[16px] font-black text-[#002147]">{T(`وش ${who === 'girl' ? 'تقول البنت' : who === 'dad' ? 'يقول الأب' : who === 'grandma' ? 'تقول الجدة' : 'تقول الأم'} هنا؟`, `What does ${SPEAKER_LABEL[who].en.toLowerCase()} say here?`)}</p>
      {!ready && <p className="text-center text-[12px] font-bold text-slate-500">{T('شاهدي بداية الموقف… سيتوقف قبل الكلام', 'Watch the start… it pauses before the words')}</p>}
      <div className="sv-quiz-choices grid gap-2">
        {choices.map(c => {
          const isRight = c.id === scene.id; const was = picked.includes(c.id);
          return (
            <button key={c.id} type="button" data-testid={isRight ? 'sv-quiz-correct' : 'sv-quiz-wrong'} disabled={!ready || solved || was}
              onClick={() => { const first = picked.length === 0; setPicked(p => [...p, c.id]); if (isRight) { setSolved(true); onAnswer(true, first); } else onAnswer(false, first); }}
              className={`sv-quiz-choice rounded-2xl border-2 px-3 py-2 min-h-[56px] text-center transition-colors ${solved && isRight ? 'bg-emerald-50 border-emerald-500' : was ? 'bg-rose-50 border-rose-300 opacity-70' : 'bg-white border-amber-200 hover:border-amber-400'} disabled:cursor-default`}>
              <span dir="rtl" className="block text-[17px] font-black text-[#002147]">{c.lines[0].ar}</span>
              <span dir="ltr" className="block text-[13px] font-bold text-[#8a6a12]">{c.lines[0].en}</span>
            </button>
          );
        })}
      </div>
      {solved && <p data-testid="sv-quiz-feedback" className="text-center text-[15px] font-black text-emerald-700">{T('صح! أحسنتِ 🌟 شاهدي الباقي', 'Correct! Well done 🌟 Watch the rest')}</p>}
      {!solved && picked.length > 0 && <p data-testid="sv-quiz-feedback" className="text-center text-[14px] font-black text-rose-600">{T('قريبة! فكّري في الموقف وجرّبي ثانية 💛', 'Close! Think about the scene and try again 💛')}</p>}
    </div>
  );
};

/* ───────── 3) رتّبي الكلمات ───────── */
export const OrderActivity: React.FC<{ scene: SaraVideoScene; lang: PracticeLang; T: UiT; onSolved: () => void }> = ({ scene, lang, T, onSolved }) => {
  const [line, setLine] = useState(0);
  const words = useMemo(() => displayWords(scene.lines[line][lang]), [scene, line, lang]);
  const [round, setRound] = useState(0);
  const tiles = useMemo(() => shuffleWords(words), [words, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const [placed, setPlaced] = useState<Tile[]>([]);
  useEffect(() => { setPlaced([]); }, [tiles]); // eslint-disable-line react-hooks/set-state-in-effect
  const full = placed.length === words.length; const ok = full && isOrderCorrect(placed, words);
  useEffect(() => { if (ok) { onSolved(); playClip(lineAudioUrl(scene.id, line, lang), scene.lines[line][lang], lang); } }, [ok]); // eslint-disable-line react-hooks/exhaustive-deps
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  return (
    <div data-testid="sv-act-order" className="sv-c space-y-3">
      <LineChooser scene={scene} value={line} onChange={setLine} T={T} />
      <div dir={dir} data-testid="sv-order-answer" className={`min-h-[64px] rounded-2xl border-2 border-dashed p-2 flex flex-wrap gap-2 items-center justify-center ${ok ? 'border-emerald-500 bg-emerald-50' : full ? 'border-rose-400 bg-rose-50' : 'border-amber-300 bg-white'}`}>
        {placed.length === 0 && <span className="text-[13px] font-bold text-slate-400">{T('اضغطي الكلمات بالترتيب الصحيح', 'Tap the words in the right order')}</span>}
        {placed.map(t => <button key={t.id} type="button" onClick={() => !ok && setPlaced(p => p.filter(x => x.id !== t.id))} className="rounded-xl bg-[#002147] text-white font-black text-[17px] min-h-[44px] px-3">{t.text}</button>)}
      </div>
      <div dir={dir} data-testid="sv-order-tiles" className="flex flex-wrap gap-2 justify-center">
        {tiles.filter(t => !placed.some(p => p.id === t.id)).map(t => (
          <button key={t.id} type="button" data-testid="sv-order-tile" onClick={() => setPlaced(p => [...p, t])} className="rounded-xl bg-white border-2 border-amber-300 text-[#002147] font-black text-[17px] min-h-[48px] px-3.5 shadow-sm active:scale-95">{t.text}</button>
        ))}
      </div>
      {ok && <p data-testid="sv-order-feedback" className="text-center text-[15px] font-black text-emerald-700">{T('رائع! رتّبتِها صح 🌟', 'Great! You got the order right 🌟')}</p>}
      {full && !ok && <p data-testid="sv-order-feedback" className="text-center text-[14px] font-black text-rose-600">{T('قريبة! اضغطي أي كلمة لإرجاعها وجرّبي 💛', 'Close! Tap a word to take it back and try again 💛')}</p>}
      <div className="sv-shuffle-wrap flex justify-center"><button type="button" onClick={() => setRound(r => r + 1)} className={`${big} bg-white border border-slate-300 text-slate-700`}><RotateCcw size={16} />{T('خلط جديد', 'Shuffle again')}</button></div>
    </div>
  );
};

/* ───────── 4) المسي الكلمة ───────── */
export type TouchSel = { w: string; lang: PracticeLang } | null;
export const TouchActivity: React.FC<{ scene: SaraVideoScene; T: UiT; sel: TouchSel; onSel: (s: TouchSel) => void }> = ({ scene, T, sel, onSel }) => {
  const tap = (w: string, lang: PracticeLang) => { onSel({ w, lang }); playClip(wordAudioUrl(w, lang), w, lang); };
  const meaning = sel ? (sel.lang === 'ar' ? AR_WORD_MEANING : EN_WORD_MEANING)[wordKey(sel.w, sel.lang)] : '';
  return (
    <div data-testid="sv-act-touch" className="sv-c space-y-3">
      <p className="sv-touch-hint text-center text-[13px] font-bold text-slate-500">{T('المسي أي كلمة لتسمعيها وتعرفي معناها', 'Touch any word to hear it and see its meaning')}</p>
      {scene.lines.map((l, i) => (
        <div key={i} className={`sv-touch-line space-y-1.5 ${i > 0 ? 'pt-2 border-t border-dashed border-amber-300' : ''}`}>
          {(['ar', 'en'] as PracticeLang[]).map(lang => (
            <div key={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} className="flex flex-wrap gap-1.5 justify-center">
              {displayWords(l[lang]).map((w, j) => (
                <button key={j} type="button" data-testid={`sv-word-${lang}`} onClick={() => tap(w, lang)}
                  className={`rounded-xl border min-h-[44px] px-2.5 font-black transition-colors ${lang === 'ar' ? 'text-[20px]' : 'text-[17px]'} ${sel?.w === w && sel.lang === lang ? 'bg-[#002147] text-white border-[#002147]' : lang === 'ar' ? 'bg-white text-[#002147] border-amber-300' : 'bg-amber-50 text-[#8a6a12] border-amber-200'}`}>{w}</button>
              ))}
            </div>
          ))}
        </div>
      ))}
      {sel && (
        <div data-testid="sv-word-meaning" className="rounded-2xl bg-[#002147] text-white px-4 py-3 text-center">
          <div className="sv-meaning-main">
            <p dir={sel.lang === 'ar' ? 'rtl' : 'ltr'} className="sv-meaning-word text-[22px] font-black text-amber-300">{sel.w}</p>
            <p dir={sel.lang === 'ar' ? 'ltr' : 'rtl'} className="sv-meaning-text text-[17px] font-bold">{meaning}</p>
          </div>
          <button type="button" onClick={() => playClip(wordAudioUrl(sel.w, sel.lang), sel.w, sel.lang)} className="sv-meaning-again mt-1 inline-flex items-center gap-1 text-[13px] font-black text-amber-200"><Volume2 size={15} />{T('اسمعيها مرة ثانية', 'Hear it again')}</button>
        </div>
      )}
    </div>
  );
};

/** Short landscape phones: the tapped word + its meaning, shown in the activity header instead of under the words. */
export const TouchMeaningInline: React.FC<{ sel: TouchSel; T: UiT }> = ({ sel, T }) => {
  if (!sel) return null;
  const meaning = (sel.lang === 'ar' ? AR_WORD_MEANING : EN_WORD_MEANING)[wordKey(sel.w, sel.lang)] || '';
  return (
    <button type="button" data-testid="sv-touch-meaning-inline" onClick={() => playClip(wordAudioUrl(sel.w, sel.lang), sel.w, sel.lang)}
      className="sv-touch-inline min-w-0 items-center gap-2 rounded-xl bg-[#002147] text-white px-3 min-h-[36px]" aria-label={T('اسمعيها مرة ثانية', 'Hear it again')}>
      <Volume2 size={15} className="shrink-0 text-amber-200" />
      <span dir={sel.lang === 'ar' ? 'rtl' : 'ltr'} className="shrink-0 text-[16px] font-black text-amber-300">{sel.w}</span>
      <span className="text-white/60" aria-hidden>=</span>
      <span dir={sel.lang === 'ar' ? 'ltr' : 'rtl'} className="min-w-0 text-[14px] font-bold leading-tight">{meaning}</span>
    </button>
  );
};

/* ───────── 5) دوري أنا ───────── */
export const sceneHasRole = (s: SaraVideoScene) => s.lines.length > 1 && s.lines.some(l => l.who === 'girl');
export const RoleActivity: React.FC<{ scene: SaraVideoScene; lang: PracticeLang; T: UiT; onStars: (n: number) => void }> = ({ scene, lang, T, onStars }) => {
  const [step, setStep] = useState(0);
  const [playingOther, setPlayingOther] = useState(false);
  const [best, setBest] = useState<number[]>([]);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; stopActivityAudio(); }, []);
  const l = scene.lines[step];
  const mine = l?.who === 'girl';
  useEffect(() => {
    if (!l || mine) return;
    let cancelled = false;
    setPlayingOther(true); // eslint-disable-line react-hooks/set-state-in-effect
    playClip(lineAudioUrl(scene.id, step, lang), l[lang], lang).then(() => { if (!cancelled && alive.current) setPlayingOther(false); });
    return () => { cancelled = true; };
  }, [step, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const finished = step >= scene.lines.length;
  return (
    <div data-testid="sv-act-role" className="sv-c space-y-3">
      <div className="sv-role-dots flex justify-center gap-1.5">{scene.lines.map((x, i) => <span key={i} className={`h-2 w-8 rounded-full ${i < step ? 'bg-emerald-500' : i === step ? 'bg-amber-400' : 'bg-slate-200'}`} />)}</div>
      {!finished && (
        <>
          <p className="sv-role-prompt text-center text-[13px] font-black text-slate-500">{mine ? T('دوركِ! قولي جملة البنت', 'Your turn! Say the girl\u2019s line') : T(`${SPEAKER_LABEL[l.who].ar} تتكلم…`, `${SPEAKER_LABEL[l.who].en} is speaking…`)}</p>
          <LineText l={l} lang={lang} className={mine ? '' : 'text-[#0a5c8a]'} />
          {mine
            ? <MicPractice key={`${scene.id}-${step}-${lang}`} testid="sv-role-mic" target={l[lang]} lang={lang} T={T} onScore={n => { setBest(b => [...b, n]); }} />
            : <div className="flex justify-center gap-2"><button type="button" onClick={() => playClip(lineAudioUrl(scene.id, step, lang), l[lang], lang)} className={`${big} bg-amber-100 text-[#002147] border border-amber-300`}><Volume2 size={18} />{T('أعيدي', 'Again')}</button></div>}
          <div className="sv-role-next-wrap flex justify-center"><button type="button" data-testid="sv-role-next" disabled={!mine && playingOther} onClick={() => { stopActivityAudio(); const n = step + 1; setStep(n); if (n >= scene.lines.length) onStars(Math.max(0, ...best)); }} className={`${big} bg-[#C49E3A] text-[#002147]`}>{step + 1 < scene.lines.length ? T('التالي', 'Next') : T('إنهاء', 'Finish')}</button></div>
        </>
      )}
      {finished && (
        <div data-testid="sv-role-done" className="text-center space-y-2">
          <Stars n={Math.max(0, ...best)} />
          <p className="text-[15px] font-black text-[#002147]">{T('أديتِ دوركِ في الحوار! 🎭', 'You played your part in the dialogue! 🎭')}</p>
          <button type="button" onClick={() => { setBest([]); setStep(0); }} className={`${big} bg-white border border-slate-300 text-slate-700`}><RotateCcw size={16} />{T('من جديد', 'Again')}</button>
        </div>
      )}
    </div>
  );
};

/* ───────── 0) قلّدي المشهد بصوتك (shadowing every line of the clip) ───────── */
/**
 * Sara plays each line of the clip (pre-generated line audio, device voice as fallback); the student repeats it
 * into the mic. Speech recognition scores each line (1–3 stars, word overlap); the scene rating is the rounded
 * average and is kept per clip (saraVideoShadow:v1). Words she missed go to the smart-review deck.
 * Without a mic / SpeechRecognition the student listens, says it aloud and confirms «نطقتها».
 */
export const ShadowActivity: React.FC<{ scene: SaraVideoScene; uid?: string; T: UiT; onStars: (n: number) => void; onSaved?: (m: ShadowMap) => void; initialLang?: PracticeLang }> = ({ scene, uid, T, onStars, onSaved, initialLang = 'en' }) => {
  const [lang, setLang] = useState<PracticeLang>(initialLang);
  const [step, setStep] = useState(0);
  const [lineStars, setLineStars] = useState<number[]>([]);
  const [playing, setPlaying] = useState(false);
  const [saved, setSaved] = useState<number | null>(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; stopActivityAudio(); }, []);
  const total = scene.lines.length;
  const finished = step >= total;
  const l = scene.lines[Math.min(step, total - 1)];
  const play = () => { setPlaying(true); playClip(lineAudioUrl(scene.id, step, lang), l[lang], lang).then(() => { if (alive.current) setPlaying(false); }); };
  useEffect(() => { if (!finished) play(); }, [step, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const prevBest = readShadow(uid)[scene.id]?.best || 0;
  const finish = (stars: number[]) => {
    const overall = sceneShadowStars(stars, total);
    const m = saveShadow(uid, scene.id, stars, total); onSaved?.(m); setSaved(overall); onStars(overall);
  };
  const next = () => { stopActivityAudio(); const n = step + 1; setStep(n); if (n >= total) finish(lineStars); };
  const restart = () => { setLineStars([]); setSaved(null); setStep(0); };
  return (
    <div data-testid="sv-act-shadow" className="sv-c space-y-3">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <p className="text-[12.5px] font-bold text-slate-600 text-center">{T('سارة تقول الجملة، وأنتِ تقلّدينها بصوتك 🎙️', 'Sara says the line, you copy it with your voice 🎙️')}</p>
        <span className="inline-flex rounded-xl border border-slate-300 overflow-hidden shrink-0" role="group">
          {(['en', 'ar'] as PracticeLang[]).map(x => <button key={x} type="button" data-testid={'sv-shadow-lang-' + x} aria-pressed={lang === x} onClick={() => { setLang(x); restart(); }} className={'min-h-[34px] px-3 text-[12.5px] font-black ' + (lang === x ? 'bg-[#002147] text-white' : 'bg-white text-slate-600')}>{x === 'ar' ? 'عربي' : 'English'}</button>)}
        </span>
      </div>
      <div className="flex justify-center gap-1.5" data-testid="sv-shadow-dots">{scene.lines.map((_, i) => <span key={i} className={'h-2 w-8 rounded-full ' + (i < step ? 'bg-emerald-500' : i === step && !finished ? 'bg-amber-400' : 'bg-slate-200')} />)}</div>
      {!finished && (
        <>
          <p className="text-center text-[12px] font-black text-slate-500">{T('السطر ' + (step + 1) + ' من ' + total + ' · ' + SPEAKER_LABEL[l.who].ar, 'Line ' + (step + 1) + ' of ' + total + ' · ' + SPEAKER_LABEL[l.who].en)}</p>
          <LineText l={l} lang={lang} />
          <div className="flex justify-center"><button type="button" data-testid="sv-shadow-listen" onClick={play} className={big + ' bg-amber-100 text-[#002147] border border-amber-300'}><Volume2 size={18} />{playing ? T('سارة تتكلم…', 'Sara is speaking…') : T('اسمعي سارة', 'Hear Sara')}</button></div>
          <MicPractice key={scene.id + '-' + step + '-' + lang} testid="sv-shadow-mic" target={l[lang]} lang={lang} T={T} selfLabel={T('نطقتها ✓', 'I said it ✓')}
            onScore={n => setLineStars(b => { const c = b.slice(); c[step] = Math.max(c[step] || 0, n); return c; })}
            onDetail={sc => { if (lang === 'en' && sc.missing.length) logMistakeWords(uid, sc.missing, l.en); }} />
          <div className="flex justify-center"><button type="button" data-testid="sv-shadow-next" disabled={lineStars[step] === undefined} onClick={next} className={big + ' bg-[#C49E3A] text-[#002147]'}>{step + 1 < total ? T('السطر التالي', 'Next line') : T('النتيجة', 'See my result')}</button></div>
        </>
      )}
      {finished && (
        <div data-testid="sv-shadow-done" className="text-center space-y-2">
          <span data-testid="sv-shadow-stars"><Stars n={saved ?? 0} size="text-[30px]" /></span>
          <p className="text-[15px] font-black text-[#002147]">{(saved ?? 0) >= 3 ? T('نطق رائع! قلّدتِ المشهد كاملاً 🌟', 'Brilliant! You shadowed the whole scene 🌟') : (saved ?? 0) >= 2 ? T('أحسنتِ! قريبة جداً من نطق سارة ✨', 'Well done! Very close to Sara ✨') : T('بداية حلوة! أعيدي التقليد مرة ثانية 💛', 'Nice start! Shadow it once more 💛')}</p>
          <div className="flex flex-wrap justify-center gap-1.5">{scene.lines.map((x, i) => <span key={i} className="rounded-xl bg-white border border-amber-200 px-2 py-1 text-[12px] font-bold text-slate-600">{i + 1}. <Stars n={lineStars[i] || 0} size="text-[13px]" /></span>)}</div>
          {prevBest > 0 && <p className="text-[11.5px] font-bold text-slate-500">{T('أفضل نتيجة محفوظة لهذا المشهد: ', 'Best saved for this scene: ')}{Math.max(prevBest, saved ?? 0)}/3</p>}
          <button type="button" data-testid="sv-shadow-again" onClick={restart} className={big + ' bg-white border border-slate-300 text-slate-700'}><RotateCcw size={16} />{T('قلّدي من جديد', 'Shadow again')}</button>
        </div>
      )}
    </div>
  );
};
