/**
 * 🧠 مراجعة ذكية — quick 5-card spaced-repetition session (hear the word, recall, reveal meaning + context, rate).
 * Ratings: أعرفها بسهولة (next box) · احتجت تذكير (same box) · نسيتها (back to 1 day). Intervals 1 → 3 → 7 → 14 days.
 * SrsReviewSession is also used inline by «خطة اليوم» (step 2, 3 cards). Local only.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Brain, Eye, Mic, RotateCcw, Volume2, X } from 'lucide-react';
import { useExplainLang } from '../lib/explainLang';
import { addWords, deckStats, dueCards, readDeck, reviewCard, seedDeck, SRS_INTERVAL_DAYS, type SrsCard, type SrsRating } from '../lib/saraSpacedRepetition';
import { scoreBest, speechFeedback, wordAudioUrl } from '../lib/saraVideoPractice';
import { playClip, speechSupported, stopActivityAudio } from './SaraVideoActivities';
import { ensureMicConsent, MicConsentWithdraw } from './MicConsentGate';

export const useSaraUi = (isRtl?: boolean) => {
  const [l] = useExplainLang();
  const rtl = isRtl ?? l !== 'en';
  return { rtl, T: (ar: string, en: string) => (rtl ? ar : en) };
};

const hearWord = (c: SrsCard) => playClip(wordAudioUrl(c.word, 'en'), c.word, 'en');

/** One-shot mic check for a single word (optional, never blocks the review). */
const WordMic: React.FC<{ word: string; T: (a: string, e: string) => string; rtl: boolean }> = ({ word, T, rtl }) => {
  const [st, setSt] = useState<'idle' | 'listening' | 'done' | 'na'>(() => (speechSupported() ? 'idle' : 'na'));
  const [stars, setStars] = useState(0);
  const go = async () => {
    const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition; if (!SR) { setSt('na'); return; }
    if (!(await ensureMicConsent())) return; // review fix M2: parent's consent before the mic
    stopActivityAudio(); setSt('listening');
    try {
      const r = new SR(); r.lang = 'en-US'; r.interimResults = false; r.maxAlternatives = 3; let got = false;
      r.onresult = (e: any) => { got = true; const res = e.results?.[0]; const alts: string[] = []; for (let i = 0; res && i < res.length; i++) alts.push(String(res[i].transcript || '')); const s = scoreBest(word, alts, 'en'); setStars(s.stars); setSt('done'); };
      r.onerror = (e: any) => { got = true; setSt(e?.error === 'not-allowed' || e?.error === 'service-not-allowed' ? 'na' : 'idle'); };
      r.onend = () => { if (!got) setSt('idle'); };
      r.start(); setTimeout(() => { try { r.stop(); } catch { /* ignore */ } }, 6000);
    } catch { setSt('na'); }
  };
  if (st === 'na') return <p data-testid="srs-mic-na" className="text-[11.5px] font-bold text-sky-800 bg-sky-50 border border-sky-200 rounded-xl px-2 py-1 text-center">{T('🎧 المايك غير متاح هنا: انطقها بصوت عالٍ بعد سارة.', '🎧 Mic not available here: say it aloud after Sara.')}</p>;
  return (
    <div className="flex items-center justify-center gap-2">
      <button type="button" data-testid="srs-mic" onClick={go} disabled={st === 'listening'} className={'inline-flex items-center gap-1.5 rounded-xl min-h-[40px] px-3 text-[12.5px] font-black text-white ' + (st === 'listening' ? 'bg-rose-500 animate-pulse' : 'bg-[#002147]')}><Mic size={16} />{st === 'listening' ? T('أسمعك…', 'Listening…') : T('انطقها', 'Say it')}</button>
      <MicConsentWithdraw />
      {st === 'done' && <span className="text-[12px] font-black text-[#002147]"><span className="text-amber-400">{'★'.repeat(stars)}</span><span className="text-slate-300">{'★'.repeat(3 - stars)}</span> {speechFeedback(stars, rtl ? 'ar' : 'en')}</span>}
    </div>
  );
};

export interface SrsSessionResult { easy: number; hard: number; forgot: number; reviewed: number }
/** Inline review of up to count due cards (falls back to extra practice of the soonest cards). */
export const SrsReviewSession: React.FC<{ uid?: string; count?: number; notebookWords?: string[]; isRtl?: boolean; onDone?: (r: SrsSessionResult) => void; compact?: boolean; extraWords?: { word: string; meaning?: string; context?: string }[] }> = ({ uid, count = 5, notebookWords, isRtl, onDone, compact, extraWords }) => {
  const { rtl, T } = useSaraUi(isRtl);
  const cards = useMemo(() => {
    let deck = seedDeck(uid, notebookWords || []);
    let due = dueCards(deck);
    if (due.length < count && extraWords?.length) {
      // today's video words keep the session full when nothing else is due
      deck = addWords(uid, extraWords, 'video'); due = dueCards(deck);
    }
    if (!due.length) due = Object.values(deck.cards).sort((a, b) => a.due - b.due);
    return due.slice(0, count);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const [res, setRes] = useState<SrsSessionResult>({ easy: 0, hard: 0, forgot: 0, reviewed: 0 });
  const [last, setLast] = useState<SrsCard | null>(null);
  const done = i >= cards.length;
  const c = cards[Math.min(i, cards.length - 1)];
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; stopActivityAudio(); }, []);
  useEffect(() => { if (c && !done) void hearWord(c); }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  const rate = (r: SrsRating) => {
    const next = reviewCard(uid, c.id, r); setLast(next);
    const nr = { ...res, [r]: res[r] + 1, reviewed: res.reviewed + 1 } as SrsSessionResult; setRes(nr);
    setShown(false); const ni = i + 1; setI(ni); stopActivityAudio();
    if (ni >= cards.length) onDone?.(nr);
  };
  if (!cards.length) return <p data-testid="srs-empty" className="text-center text-[13px] font-bold text-slate-500 py-4">{T('ما فيه كلمات للمراجعة بعد. شاهد مقطع فيديو أو احفظ كلمات في دفترك.', 'No words to review yet. Watch a clip or save words to your notebook.')}</p>;
  if (done) {
    return (
      <div data-testid="srs-done" className="text-center space-y-2 py-2">
        <p className="text-4xl">🎉</p>
        <p className="text-[15px] font-black text-[#002147]">{T('خلصت المراجعة! ' + res.reviewed + ' كلمات', 'Review done! ' + res.reviewed + ' words')}</p>
        <div className="flex justify-center gap-2 text-[12px] font-black">
          <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-1">😄 {res.easy}</span>
          <span className="rounded-full bg-amber-100 text-amber-800 px-2.5 py-1">🤔 {res.hard}</span>
          <span className="rounded-full bg-rose-100 text-rose-800 px-2.5 py-1">😅 {res.forgot}</span>
        </div>
        {last && <p className="text-[11.5px] font-bold text-slate-500">{T('الكلمات اللي عرفتها ترجع لك بعد 1 ← 3 ← 7 ← 14 يوم، واللي نسيتها ترجع بكرة.', 'Words you knew come back after 1 → 3 → 7 → 14 days; forgotten ones return tomorrow.')}</p>}
      </div>
    );
  }
  const nextDays = (r: SrsRating) => { const box = r === 'easy' ? Math.min(4, c.box + 1) : r === 'hard' ? Math.max(1, c.box) : 1; return SRS_INTERVAL_DAYS[box]; };
  const dayLbl = (n: number) => T(n === 1 ? 'بكرة' : 'بعد ' + n + ' أيام', n === 1 ? 'tomorrow' : 'in ' + n + ' days');
  return (
    <div data-testid="srs-session" className="space-y-2.5">
      <div className="flex items-center gap-2">
        <span className="text-[12px] font-black text-[#C49E3A]">{T('بطاقة ' + (i + 1) + ' من ' + cards.length, 'Card ' + (i + 1) + ' of ' + cards.length)}</span>
        <span className="flex-1 h-1.5 rounded-full bg-slate-200 overflow-hidden"><span className="block h-full bg-[#C49E3A]" style={{ width: ((i / cards.length) * 100) + '%' }} /></span>
        <span className="text-[10.5px] font-black rounded-full px-2 py-0.5 bg-[#002147] text-amber-300">{c.source === 'mistake' ? T('من أخطائك', 'From mistakes') : c.source === 'notebook' ? T('من دفترك', 'From notebook') : T('من الفيديو', 'From videos')}</span>
      </div>
      <div data-testid="srs-card" className={'rounded-2xl bg-white border-2 border-amber-300 text-center ' + (compact ? 'p-2.5' : 'p-3.5')}>
        <p dir="ltr" lang="en" data-testid="srs-word" className={'font-black text-[#002147] ' + (compact ? 'text-[24px]' : 'text-[30px]')}>{c.word}</p>
        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2">
          <button type="button" data-testid="srs-hear" onClick={() => void hearWord(c)} className="inline-flex items-center gap-1.5 rounded-xl min-h-[40px] px-3 bg-amber-100 border border-amber-300 text-[#002147] text-[12.5px] font-black"><Volume2 size={16} />{T('اسمع', 'Listen')}</button>
          {!shown && <button type="button" data-testid="srs-reveal" onClick={() => setShown(true)} className="inline-flex items-center gap-1.5 rounded-xl min-h-[40px] px-3 bg-[#002147] text-amber-300 text-[12.5px] font-black"><Eye size={16} />{T('تذكّر المعنى ثم اكشفه', 'Recall, then reveal')}</button>}
        </div>
        {shown && (
          <div data-testid="srs-meaning" className="mt-2 space-y-1">
            <p className="text-[16px] font-black text-emerald-700" dir="rtl">{c.meaning || T('(معنى الكلمة من سياق الجملة)', '(meaning from the sentence)')}</p>
            {c.context && <p dir="ltr" className="text-[13px] font-bold text-slate-600">“{c.context}”</p>}
            {!compact && <WordMic word={c.word} T={T} rtl={rtl} />}
          </div>
        )}
      </div>
      {shown && (
        <div className="grid grid-cols-3 gap-1.5" data-testid="srs-rate">
          <button type="button" data-testid="srs-rate-easy" onClick={() => rate('easy')} className="rounded-2xl min-h-[52px] px-1.5 py-1 bg-emerald-600 text-white font-black text-[12.5px] leading-tight">😄 {T('أعرفها بسهولة', 'Knew it')}<span className="block text-[10px] font-bold opacity-80">{dayLbl(nextDays('easy'))}</span></button>
          <button type="button" data-testid="srs-rate-hard" onClick={() => rate('hard')} className="rounded-2xl min-h-[52px] px-1.5 py-1 bg-amber-400 text-[#002147] font-black text-[12.5px] leading-tight">🤔 {T('احتجت تذكير', 'Needed a hint')}<span className="block text-[10px] font-bold opacity-80">{dayLbl(nextDays('hard'))}</span></button>
          <button type="button" data-testid="srs-rate-forgot" onClick={() => rate('forgot')} className="rounded-2xl min-h-[52px] px-1.5 py-1 bg-rose-500 text-white font-black text-[12.5px] leading-tight">😅 {T('نسيتها', 'Forgot')}<span className="block text-[10px] font-bold opacity-80">{dayLbl(1)}</span></button>
        </div>
      )}
    </div>
  );
};

export const SaraSmartReviewModal: React.FC<{ isOpen: boolean; onClose: () => void; uid?: string; notebookWords?: string[]; isRtl?: boolean }> = ({ isOpen, onClose, uid, notebookWords, isRtl }) => {
  const { rtl, T } = useSaraUi(isRtl);
  const [run, setRun] = useState(0);
  const [tick, setTick] = useState(0);
  const stats = useMemo(() => (isOpen ? deckStats(seedDeck(uid, notebookWords || [])) : null), [isOpen, run, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!isOpen || !stats) return null;
  const deck = readDeck(uid);
  const upcoming = Object.values(deck.cards).filter(c => c.due > Date.now()).sort((a, b) => a.due - b.due)[0];
  const node = (
    <div className="fixed inset-0 z-[260] bg-slate-950/70 flex items-center justify-center p-2 sm:p-4" dir={rtl ? 'rtl' : 'ltr'} data-testid="sara-smart-review">
      <div className="w-full max-w-3xl max-h-[96dvh] bg-[#fdfaf3] rounded-3xl shadow-2xl border-2 border-[#C49E3A] flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center gap-2 px-3 py-2 bg-[#002147] text-white">
          <Brain size={20} className="text-amber-300" />
          <p className="flex-1 min-w-0 text-[14px] sm:text-[15px] font-black truncate">{T('المراجعة الذكية للكلمات والأخطاء', 'Smart word & mistake review')}</p>
          <span data-testid="srs-due-badge" className="rounded-full bg-rose-500 text-white text-[11px] font-black px-2 py-0.5">{T('مستحقة: ' + stats.due, 'Due: ' + stats.due)}</span>
          <button type="button" onClick={() => { stopActivityAudio(); onClose(); }} className="p-1.5 rounded-lg hover:bg-white/10" aria-label={T('إغلاق', 'Close')} data-testid="srs-close"><X size={18} /></button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 grid gap-3 md:landscape:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] landscape:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] items-start">
          <div className="space-y-2.5">
            <div className="grid grid-cols-4 landscape:grid-cols-2 gap-1.5 text-center" data-testid="srs-stats">
              {[[T('مستحقة', 'Due'), stats.due, 'text-rose-600'], [T('أتقنتها', 'Mastered'), stats.mastered, 'text-emerald-700'], [T('أتعلمها', 'Learning'), stats.learning, 'text-amber-700'], [T('الكل', 'Total'), stats.total, 'text-[#002147]']].map(([l, n, c]) => (
                <div key={String(l)} className="rounded-2xl bg-white border border-amber-200 py-1.5"><p className={'text-[20px] font-black ' + c}>{n as number}</p><p className="text-[11px] font-bold text-slate-500">{l as string}</p></div>
              ))}
            </div>
            <div className="rounded-2xl bg-white border border-amber-200 p-2.5 text-[12px] font-bold text-slate-600 space-y-1">
              <p className="font-black text-[#002147]">{T('كيف تشتغل؟', 'How it works')}</p>
              <p>{T('كل كلمة ترجع لك في الوقت المناسب: بعد يوم ← 3 أيام ← أسبوع ← أسبوعين لين تثبت.', 'Each word comes back at the right time: 1 day → 3 days → 1 week → 2 weeks until it sticks.')}</p>
              <p>{T('الكلمات تجي من دفترك، ومن الكلمات اللي غلطت فيها بالتمارين، ومن مقاطع الفيديو.', 'Words come from your notebook, words you missed in exercises, and the video clips.')}</p>
              {upcoming && stats.due === 0 && <p className="text-emerald-700">{T('المراجعة الجاية: ' + new Date(upcoming.due).toLocaleDateString('ar-SA', { calendar: 'gregory' }), 'Next review: ' + new Date(upcoming.due).toLocaleDateString('en-GB'))}</p>}
            </div>
          </div>
          <div className="rounded-2xl bg-[#fffaf0] border-2 border-[#C49E3A] p-3">
            {run === 0
              ? <div className="text-center space-y-2 py-2">
                  <p className="text-[15px] font-black text-[#002147]">{stats.due ? T('عندك ' + stats.due + ' كلمات تنتظر المراجعة', stats.due + ' words are waiting for you') : T('ما عندك كلمات مستحقة الحين 👏', 'Nothing due right now 👏')}</p>
                  <button type="button" data-testid="srs-start" onClick={() => setRun(1)} className="inline-flex items-center gap-2 rounded-2xl min-h-[48px] px-5 bg-[#002147] text-amber-300 font-black text-[14px]"><Brain size={18} />{stats.due ? T('ابدأ مراجعة 5 بطاقات', 'Start a 5-card review') : T('راجع 5 كلمات للتقوية', 'Practise 5 words anyway')}</button>
                </div>
              : <>
                  <SrsReviewSession key={run} uid={uid} count={5} notebookWords={notebookWords} isRtl={rtl} onDone={() => setTick(t => t + 1)} />
                  <div className="mt-2 flex justify-center"><button type="button" data-testid="srs-again" onClick={() => { setRun(r => r + 1); setTick(t => t + 1); }} className="inline-flex items-center gap-1.5 rounded-xl min-h-[40px] px-3 bg-white border border-slate-300 text-slate-700 text-[12.5px] font-black"><RotateCcw size={15} />{T('جلسة جديدة', 'New session')}</button></div>
                </>}
          </div>
        </div>
      </div>
    </div>
  );
  return createPortal(node, document.body);
};
export default SaraSmartReviewModal;
