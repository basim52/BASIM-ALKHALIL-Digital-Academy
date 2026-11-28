import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowLeft, Volume2, Square, Mic } from 'lucide-react';
import { saraNarrate, saraStopNarrator, saraUnlockNarrator } from '../SaraTrackPlayer';
import { makeParentGate } from '../LinaSayIt';
import { micConsented, saveMicConsent, readLang, saveLang, type LevelPick, type MajlisLang } from '../../lib/majlis';

export const NAVY = '#002147';
export const GOLD = '#C49E3A';
export const ROSE = '#BE185D';

/**
 * School language (independent of the rest of the app). 'all' = Arabic UI + English content;
 * 'en' = English only (labels, instructions, feedback, and Arabic translations hidden).
 */
const LangCtx = React.createContext<{ lang: MajlisLang; en: boolean; setLang: (l: MajlisLang) => void; tr: (ar: string, en: string) => string }>({
  lang: 'all', en: false, setLang: () => {}, tr: (ar) => ar,
});
export const MajlisLangProvider: React.FC<{ children: React.ReactNode; value?: MajlisLang; onChange?: (l: MajlisLang) => void }> = ({ children, value, onChange }) => {
  const [lang, setLangState] = useState<MajlisLang>(value ?? readLang);
  const setLang = useCallback((l: MajlisLang) => { setLangState(l); saveLang(l); onChange?.(l); }, [onChange]);
  const en = lang === 'en';
  const tr = useCallback((ar: string, enTxt: string) => (en ? enTxt : ar), [en]);
  const v = React.useMemo(() => ({ lang, en, setLang, tr }), [lang, en, setLang, tr]);
  return <LangCtx.Provider value={v}><div className="flex-1 min-h-0 flex flex-col" dir={en ? 'ltr' : 'rtl'} data-majlis-lang={lang}>{children}</div></LangCtx.Provider>;
};
export const useMajlisLang = () => React.useContext(LangCtx);
export const useT = () => useMajlisLang().tr;

export const LangChips: React.FC<{ compact?: boolean }> = ({ compact }) => {
  const { lang, setLang, tr } = useMajlisLang();
  const opts: { id: MajlisLang; ic: string; ar: string; en: string }[] = [
    { id: 'all', ic: '🌍', ar: 'عربي + إنجليزي', en: 'Arabic + English' },
    { id: 'en', ic: '🇬🇧', ar: 'English', en: 'English only' },
  ];
  return (
    <div className="flex flex-col gap-1" data-testid="majlis-langs">
      {!compact && <p className="text-[12px] font-black text-slate-600">{tr('لغة المدرسة', 'School language')}</p>}
      <div role="radiogroup" aria-label={tr('لغة المدرسة', 'School language')} className="flex flex-wrap gap-1.5">
        {opts.map(o => (
          <button key={o.id} type="button" role="radio" aria-checked={lang === o.id} data-testid={`majlis-lang-${o.id}`} onClick={() => setLang(o.id)}
            className={`rounded-full font-black border-2 transition ${compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-[12px]'} ${lang === o.id ? 'bg-[#002147] border-[#002147] text-[#E8C766]' : 'bg-white border-slate-200 text-slate-600'}`}>{o.ic} {tr(o.ar, o.en)}</button>
        ))}
      </div>
    </div>
  );
};


/** Sara's cloud voice (Kore) for any English line; one line at a time, with a «now speaking» marker. */
export function useSay() {
  const [speaking, setSpeaking] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const tr = useT();
  const stop = useCallback(() => { saraStopNarrator(); setSpeaking(null); }, []);
  const say = useCallback((text: string, onDone?: () => void) => {
    if (!text.trim()) return;
    saraUnlockNarrator(); setErr(''); setSpeaking(text);
    void saraNarrate(text,
      () => { setSpeaking(null); setErr(tr('اضغط مرة ثانية عشان تسمع سارة', 'Tap again to hear Sara')); },
      () => { setSpeaking(null); setErr(tr('صوت سارة مو متاح الحين، اقرأ النص', 'Sara’s voice is not available right now, please read the text')); },
      () => { setSpeaking(s => (s === text ? null : s)); onDone?.(); }, 'Kore');
  }, [tr]);
  useEffect(() => () => saraStopNarrator(), []);
  return { say, stop, speaking, err };
}

export const HearBtn: React.FC<{ text: string; sp: ReturnType<typeof useSay>; label?: string; testId?: string; small?: boolean }> = ({ text, sp, label, testId, small }) => {
  const tr = useT(); const on = sp.speaking === text;
  return (
    <button type="button" data-testid={testId} onClick={e => { e.stopPropagation(); if (on) sp.stop(); else sp.say(text); }} aria-label={on ? tr('إيقاف', 'Stop') : tr('اسمع', 'Listen')}
      className={`shrink-0 inline-flex items-center justify-center gap-1 rounded-xl font-black ${small ? 'w-8 h-8 text-[11px]' : 'px-3 py-2 text-[12px]'} ${on ? 'bg-rose-600 text-white animate-pulse' : 'bg-amber-400 text-[#001a38]'}`}>
      {on ? <Square size={small ? 13 : 14} /> : <Volume2 size={small ? 14 : 15} />}{!small && (label ?? (on ? tr('إيقاف', 'Stop') : tr('اسمع سارة', 'Hear Sara')))}
    </button>
  );
};

export const SectionHeader: React.FC<{ emoji: string; title: string; sub?: string; onBack: () => void; right?: React.ReactNode }> = ({ emoji, title, sub, onBack, right }) => {
  const tr = useT(); const { en } = useMajlisLang();
  return (
    <div className="shrink-0 flex items-center gap-2 px-3 py-2 bg-[#0a2d5c] text-white">
      <button type="button" onClick={onBack} data-testid="majlis-back" aria-label={tr('رجوع', 'Back')} className="p-2 rounded-xl bg-white/10 hover:bg-white/20">{en ? <ArrowLeft size={18} /> : <ArrowRight size={18} />}</button>
      <span className="text-[22px] leading-none">{emoji}</span>
      <div className="min-w-0 flex-1"><p className="text-[15px] font-black text-[#E8C766] truncate">{title}</p>{sub && <p className="text-[11px] font-bold text-white/75 truncate">{sub}</p>}</div>
      {right}
    </div>
  );
};

/** Level picker (single choice) — always offers «الجميع». */
export const LevelChips: React.FC<{ value: LevelPick; onChange: (l: LevelPick) => void; compact?: boolean }> = ({ value, onChange, compact }) => {
  const tr = useT();
  const opts: { id: LevelPick; ar: string; en: string }[] = [
    { id: 'all', ar: 'الجميع', en: 'All' }, { id: 'A1', ar: 'مبتدئ A1', en: 'Starter A1' }, { id: 'A2', ar: 'متوسط A2', en: 'Middle A2' }, { id: 'B1', ar: 'متقدم B1', en: 'Higher B1' },
  ];
  return (
    <div role="radiogroup" aria-label={tr('المستوى', 'Level')} className="flex flex-wrap gap-1.5" data-testid="majlis-levels">
      {opts.map(o => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} data-testid={`majlis-level-${o.id}`} onClick={() => onChange(o.id)}
          className={`rounded-full font-black border-2 transition ${compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-[12px]'} ${value === o.id ? 'bg-[#C49E3A] border-[#C49E3A] text-[#002147]' : 'bg-white border-slate-200 text-slate-600'}`}>{tr(o.ar, o.en)}</button>
      ))}
    </div>
  );
};

export const Stars: React.FC<{ n: number; size?: number }> = ({ n, size = 22 }) => (
  <span className="inline-flex gap-0.5" aria-label={`${n}/3`} data-testid="majlis-stars" data-stars={n}>
    {[0, 1, 2].map(i => <span key={i} style={{ fontSize: size }} className={i < n ? '' : 'grayscale opacity-30'}>⭐</span>)}
  </span>
);

/**
 * One-time grown-up OK before any mic use (the browser may send the voice to its speech service, e.g. Google in Chrome).
 * Stored under the school's own key; can be withdrawn. Without it the student can always type instead.
 */
export function useMicConsent() {
  const [ok, setOk] = useState(micConsented);
  const [session, setSession] = useState(false);
  const allow = () => { saveMicConsent(true); setSession(!micConsented()); setOk(true); };
  const withdraw = () => { saveMicConsent(false); setOk(false); setSession(false); };
  return { ok: ok && (session || micConsented()), allow, withdraw };
}
export const MicConsentCard: React.FC<{ onAllow: () => void; onCancel: () => void }> = ({ onAllow, onCancel }) => {
  const tr = useT();
  const [gate, setGate] = useState<{ a: number; b: number; answer: number } | null>(null);
  const [typed, setTyped] = useState(''); const [wrong, setWrong] = useState(false);
  const check = () => { if (!gate) return; if (typed !== '' && Number(typed) === gate.answer) onAllow(); else { setWrong(true); setTyped(''); setGate(makeParentGate()); } };
  return (
    <div data-testid="majlis-mic-consent" role="dialog" className="rounded-2xl bg-white border-2 border-[#C49E3A] p-3 text-[#001a38] flex flex-col gap-2 shadow-lg">
      <p className="text-[13px] font-black">🎙️ {tr('موافقة ولي الأمر على المايك', 'Parent OK for the mic')}</p>
      {!gate && <p className="text-[12px] font-bold leading-relaxed text-slate-600">{tr('المايك يحوّل الكلام لنص عن طريق المتصفح، وقد يرسل المتصفح الصوت لخدمة Google للتعرّف عليه. التطبيق نفسه ما يحفظ الصوت ولا يرفعه. تقدر دايم تكتب بدل المايك.', 'The mic turns speech into text through the browser, which may send the voice to Google’s speech service. The app itself never saves or uploads the audio. You can always type instead.')}</p>}
      {gate ? (
        <div className="flex flex-col gap-2">
          <p className="text-[13px] font-black" dir="ltr">{gate.a} × {gate.b} = ?</p>
          <div className="flex gap-2">
            <input dir="ltr" inputMode="numeric" value={typed} onChange={e => setTyped(e.target.value.replace(/\D/g, '').slice(0, 4))} onKeyDown={e => { if (e.key === 'Enter') check(); }} data-testid="majlis-gate-input" className="flex-1 min-w-0 rounded-xl border-2 border-slate-200 px-3 py-2 text-[15px] font-black" />
            <button type="button" onClick={check} data-testid="majlis-gate-ok" className="px-4 py-2 rounded-xl bg-[#002147] text-white text-[13px] font-black">{tr('تأكيد', 'Confirm')}</button>
          </div>
          {wrong && <p className="text-[12px] font-bold text-rose-600">{tr('الجواب غلط، جرّب السؤال الجديد', 'Not right, try the new question')}</p>}
        </div>
      ) : (
        <div className="flex gap-2">
          <button type="button" onClick={() => setGate(makeParentGate())} data-testid="majlis-consent-agree" className="flex-1 py-2.5 rounded-xl bg-[#002147] text-white text-[13px] font-black">{tr('أوافق (ولي الأمر)', 'I agree (parent)')}</button>
          <button type="button" onClick={onCancel} className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-[13px] font-black">{tr('أكتب بدال', 'I’ll type')}</button>
        </div>
      )}
    </div>
  );
};

/** One-shot dictation (en-US) for free answers: role-play replies and the weekly mission. */
export function useDictation() {
  const recRef = useRef<any>(null);
  const [listening, setListening] = useState(false);
  const [err, setErr] = useState('');
  const tr = useT();
  const supported = typeof window !== 'undefined' && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
  const stop = useCallback(() => { try { recRef.current?.stop(); } catch { /* ignore */ } setListening(false); }, []);
  const start = useCallback((onText: (t: string) => void) => {
    const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { setErr(tr('المايك غير مدعوم في هذا المتصفح، اكتب بدلها.', 'The mic is not supported in this browser, please type.')); return; }
    saraStopNarrator(); setErr('');
    try {
      const rec = new SR(); recRef.current = rec;
      rec.lang = 'en-US'; rec.interimResults = false; rec.maxAlternatives = 1; rec.continuous = false;
      rec.onresult = (e: any) => { const t = Array.from(e.results || []).map((r: any) => r?.[0]?.transcript || '').join(' ').trim(); if (t) onText(t); };
      rec.onerror = (e: any) => { setListening(false); const c = e?.error || ''; setErr(c === 'not-allowed' || c === 'service-not-allowed' ? tr('المتصفح منع المايك. فعّله من إعدادات الموقع أو اكتب.', 'The browser blocked the mic. Allow it in site settings or type.') : c === 'no-speech' ? tr('ما وصلني صوت، جرّب مرة ثانية.', 'I didn’t hear anything, try again.') : tr('صار خطأ في المايك، جرّب مرة ثانية أو اكتب.', 'Mic error, try again or type.')); };
      rec.onend = () => setListening(false);
      setListening(true); rec.start();
    } catch { setListening(false); setErr(tr('ما قدرت أشغّل المايك، اكتب بدلها.', 'Could not start the mic, please type.')); }
  }, [tr]);
  useEffect(() => () => { try { recRef.current?.abort(); } catch { /* ignore */ } }, []);
  return { supported, listening, err, start, stop };
}

/** Mic button that asks for the grown-up OK first (once), then dictates. */
export const DictateBtn: React.FC<{ onText: (t: string) => void; disabled?: boolean; testId?: string; big?: boolean }> = ({ onText, disabled, testId = 'majlis-mic', big }) => {
  const tr = useT(); const consent = useMicConsent(); const dict = useDictation(); const [ask, setAsk] = useState(false);
  return (
    <>
      <button type="button" disabled={disabled} data-testid={testId} aria-label={tr('تكلّم', 'Speak')}
        onClick={() => { if (dict.listening) { dict.stop(); return; } if (!consent.ok) { setAsk(true); return; } dict.start(onText); }}
        className={`shrink-0 inline-flex items-center justify-center gap-1.5 rounded-2xl font-black disabled:opacity-50 ${big ? 'px-4 py-3 text-[14px]' : 'p-3'} ${dict.listening ? 'bg-rose-600 text-white animate-pulse' : 'bg-[#C49E3A] text-[#002147]'}`}>
        <Mic size={big ? 18 : 18} />{big && (dict.listening ? tr('أسمعك…', 'Listening…') : tr('تكلّم', 'Speak'))}
      </button>
      {ask && <div className="fixed inset-0 z-[320] bg-black/50 flex items-center justify-center p-4" onClick={() => setAsk(false)}><div className="w-full max-w-sm" onClick={e => e.stopPropagation()}><MicConsentCard onAllow={() => { consent.allow(); setAsk(false); dict.start(onText); }} onCancel={() => setAsk(false)} /></div></div>}
      {dict.err && <p data-testid="majlis-mic-err" role="status" className="fixed bottom-3 inset-x-3 z-[330] mx-auto max-w-sm rounded-xl bg-rose-600 text-white px-3 py-2 text-[12px] font-bold text-center shadow-lg">{dict.err}</p>}
    </>
  );
};
