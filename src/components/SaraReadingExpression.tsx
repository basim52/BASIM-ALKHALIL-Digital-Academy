/**
 * 📖🗣️ «القراءة والتعبير» — a new Sara section with two parts:
 *  • «اقرأ معي»: Sara reads a short English story aloud while each word lights up; then the child reads the same
 *    paragraph. The browser's SpeechRecognition (en-US, free, no Gemini) is compared word by word with the text:
 *    green = read correctly, orange = try again (tap any word to hear it). Stars + retry. Without speech recognition
 *    (or without the parent's mic consent) the child listens and self-checks instead.
 *  • «صِف الصورة»: the child describes an illustrated scene in 2–3 English sentences (typing or voice); Sara replies
 *    with a corrected, better version, one new word and a short note (Arabic on screen). Server route behind sign-in
 *    and the daily AI cap: POST /api/sara/describe-picture.
 * Rules: spoken audio is English only (Arabic is on-screen text only); one voice at a time; speech, mic and timers
 * stop when the child leaves or moves on; the mic always goes through the shared parental consent (MicConsentGate).
 * Progress: new additive localStorage key sara_reading_expression_v1_<uid> only.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, BookOpen, Check, Image as ImageIcon, Mic, RotateCcw, Send, Square, Volume2, X } from 'lucide-react';
import { useSaraUi } from './SaraSmartReviewModal';
import { stopActivityAudio } from './SaraVideoActivities';
import { ensureMicConsent, MicConsentWithdraw } from './MicConsentGate';
import { ADVENTURE, DESCRIBE_PICTURES, READING_STORIES, type DescribePicture, type ReadingStory } from '../data/saraReadingExpression';
import { adventureFinished, chapterDone, chaptersOpen, readAdventureMarker, syncAdventureMarker } from '../lib/saraReadingAdventure';
import { sentenceForHeardTokens, sentenceOfWords, heardTokenCount, storyImageUrl } from '../lib/saraReadingImages';
import { isSpeakableEnglish, readReadingExpression, readingSummary, saveDescribeResult, saveReadResult, scoreReading, splitReadingWords, splitSentences, wordAtChar, type ReadingScore } from '../lib/saraReadingExpression';

type UiT = (ar: string, en: string) => string;

/* ───────── one English voice at a time ───────── */
let voiceToken = 0;
/** Stop every voice (Sara's device voice + any activity clip) and invalidate pending callbacks. */
export const stopReadingVoice = () => { voiceToken++; stopActivityAudio(); try { window.speechSynthesis?.cancel(); } catch { /* ignore */ } };
let enVoice: SpeechSynthesisVoice | null | undefined;
const pickVoice = (): SpeechSynthesisVoice | null => {
  if (enVoice) return enVoice;
  try {
    const vs = window.speechSynthesis?.getVoices?.() || [];
    if (!vs.length) return null;
    enVoice = vs.find(v => /^en[-_]US/i.test(v.lang) && /female|samantha|google us english|aria|jenny/i.test(v.name)) || vs.find(v => /^en[-_]US/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
  } catch { enVoice = null; }
  return enVoice;
};
/** Speak one English chunk. onWord(charIndex) follows boundary events, with a timed estimate when the engine sends none. */
const speakChunk = (text: string, token: number, onWord?: (charIndex: number) => void, rate = 0.85): Promise<void> => new Promise(resolve => {
  if (token !== voiceToken || !isSpeakableEnglish(text)) { resolve(); return; }
  let done = false; const timers: number[] = [];
  const finish = () => { if (done) return; done = true; timers.forEach(t => window.clearTimeout(t)); resolve(); };
  timers.push(window.setTimeout(finish, 3000 + text.length * 120));
  let boundary = false;
  const estimate = () => { // ~2.4 words/s at rate 0.85, longer words a little slower
    if (!onWord) return; let at = 0; const re = /\S+/g; let m: RegExpExecArray | null;
    while ((m = re.exec(text))) { const ci = m.index; timers.push(window.setTimeout(() => { if (!boundary && token === voiceToken) onWord(ci); }, at)); at += (150 + m[0].length * 55) / rate; }
  };
  try {
    const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = rate; const v = pickVoice(); if (v) u.voice = v;
    u.onstart = estimate;
    u.onboundary = (e: SpeechSynthesisEvent) => { if (token !== voiceToken || !onWord) return; if (e.name && e.name !== 'word') return; boundary = true; onWord(e.charIndex); };
    u.onend = finish; u.onerror = finish;
    window.speechSynthesis.speak(u);
  } catch { finish(); }
});
/** Speak an English text sentence by sentence (long texts never get cut off). Resolves true when it finished, false when stopped. */
const speakEnglish = async (text: string, onWord?: (charIndex: number) => void, rate?: number): Promise<boolean> => {
  stopReadingVoice(); const token = voiceToken;
  if (!isSpeakableEnglish(text)) return false;
  for (const s of splitSentences(text)) {
    if (token !== voiceToken) return false;
    await speakChunk(s.text, token, onWord ? ci => onWord(s.start + ci) : undefined, rate);
  }
  return token === voiceToken;
};
const sayWord = (w: string) => { void speakEnglish(w, undefined, 0.8); };

/* ───────── speech recognition ───────── */
const getSR = (): any => (typeof window === 'undefined' ? null : (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null);
export const readingSpeechSupported = () => !!getSR();

interface Listener { stop: () => void; abort: () => void }
/** Continuous en-US listening until stop() or the deadline; restarts briefly when a mobile engine ends on a pause. */
const startListening = (opts: { maxMs: number; onText: (t: string) => void; onEnd: (heard: string, denied: boolean) => void }): Listener | null => {
  const SR = getSR(); if (!SR) return null;
  const finals: string[] = []; let interim = ''; let userStop = false; let ended = false; let denied = false; let restarts = 0; let rec: any = null;
  const deadline = Date.now() + opts.maxMs;
  const timer = window.setTimeout(() => { userStop = true; try { rec?.stop(); } catch { /* ignore */ } }, opts.maxMs);
  const end = () => { if (ended) return; ended = true; window.clearTimeout(timer); opts.onEnd((finals.join(' ') + ' ' + interim).trim(), denied); };
  const start = () => {
    rec = new SR(); rec.lang = 'en-US'; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
    rec.onresult = (e: any) => {
      let tmp = '';
      for (let i = e.resultIndex ?? 0; i < (e.results?.length || 0); i++) { const r = e.results[i]; const t = String(r?.[0]?.transcript || ''); if (r.isFinal) finals.push(t); else tmp += t; }
      interim = tmp; opts.onText((finals.join(' ') + ' ' + interim).trim());
    };
    rec.onerror = (e: any) => { if (e?.error === 'not-allowed' || e?.error === 'service-not-allowed') denied = true; };
    rec.onend = () => {
      if (!ended && !denied && !userStop && Date.now() < deadline - 800 && restarts < 4) { restarts++; if (interim) { finals.push(interim); interim = ''; } try { start(); return; } catch { /* fall through */ } }
      end();
    };
    rec.start();
  };
  try { start(); } catch { window.clearTimeout(timer); return null; }
  return {
    stop: () => { userStop = true; try { rec?.stop(); } catch { end(); } },
    abort: () => { userStop = true; ended = true; window.clearTimeout(timer); try { rec?.abort(); } catch { /* ignore */ } },
  };
};

/* ───────── small UI bits ───────── */
const btn = 'inline-flex items-center justify-center gap-1.5 rounded-xl min-h-[46px] px-3 text-[13.5px] font-black transition-all active:scale-[0.97] disabled:opacity-50';
const Stars: React.FC<{ n: number; size?: string }> = ({ n, size = 'text-[18px]' }) => <span className={size} aria-label={n + '/3'}><span className="text-amber-400">{'★'.repeat(n)}</span><span className="text-slate-300">{'★'.repeat(3 - n)}</span></span>;
const WordChip: React.FC<{ en: string; ar?: string; tone?: 'plain' | 'miss' }> = ({ en, ar, tone = 'plain' }) => (
  <button type="button" onClick={() => sayWord(en)} className={'inline-flex items-center gap-1 rounded-full border px-2.5 min-h-[36px] text-[13px] font-black ' + (tone === 'miss' ? 'bg-orange-100 border-orange-300 text-orange-800' : 'bg-white border-amber-200 text-[#002147]')}>
    <Volume2 size={14} /><span dir="ltr">{en}</span>{ar && <span className="text-[12px] font-bold text-slate-500">· {ar}</span>}
  </button>
);
const readFeedback = (stars: number, T: UiT) => [T('بداية! اسمع سارة مرة ثانية وجرّب 💛', 'A start! Listen to Sara again and try 💛'), T('حلو! ركّز على الكلمات البرتقالية وأعد 🌱', 'Nice! Practise the orange words and try again 🌱'), T('ممتاز! باقي كم كلمة بسيطة ✨', 'Great! Just a few words left ✨'), T('رائع! قرأت الفقرة كلها صح 🌟', 'Amazing! You read it all correctly 🌟')][Math.max(0, Math.min(3, stars))];

/* ───────── sentence picture (tap to enlarge) ───────── */
const SentencePicture: React.FC<{ storyId: string; idx: number; count: number; T: UiT }> = ({ storyId, idx, count, T }) => {
  const [big, setBig] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [storyId, idx]);
  useEffect(() => { if (idx + 1 < count) { const im = new window.Image(); im.src = storyImageUrl(storyId, idx + 1); } }, [storyId, idx, count]); // warm the next sentence's picture
  useEffect(() => {
    if (!big) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setBig(false); } };
    window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true);
  }, [big]);
  const src = storyImageUrl(storyId, idx);
  if (failed) return null;
  return (
    <div data-testid="sre-story-picture-box" className="flex flex-col items-center gap-1 min-w-0">
      <button type="button" data-testid="sre-story-picture-btn" onClick={() => setBig(true)} aria-label={T('كبّر الصورة', 'Enlarge the picture')}
        className="relative rounded-2xl overflow-hidden border-2 border-amber-300 bg-amber-100 shadow-md max-w-full">
        <img key={src} data-testid="sre-story-picture" data-sentence={idx} src={src} width={640} height={640} loading="lazy" decoding="async" alt={T('صورة الجملة ' + (idx + 1), 'Picture for sentence ' + (idx + 1))} onError={() => setFailed(true)}
          className="block w-auto h-auto max-w-full max-h-[34vh] landscape:max-h-[calc(100dvh-190px)] aspect-square object-cover" />
        <span className="absolute bottom-1.5 end-1.5 rounded-full bg-black/55 text-white text-[11px] font-black px-2 py-0.5">{idx + 1}/{count} 🔍</span>
      </button>
      {big && createPortal(
        <div data-testid="sre-story-lightbox" data-sre-lightbox className="fixed inset-0 z-[2147482000] bg-black/80 flex items-center justify-center p-3" onClick={() => setBig(false)} role="dialog" aria-modal="true">
          <img src={src} alt="" className="max-w-full max-h-full w-auto h-auto aspect-square object-contain rounded-2xl" style={{ height: 'min(100%, 92vw)' }} />
          <button type="button" data-testid="sre-story-lightbox-close" onClick={() => setBig(false)} aria-label={T('إغلاق', 'Close')} className="absolute top-3 end-3 w-11 h-11 rounded-full bg-white text-[#002147] flex items-center justify-center"><X size={20} /></button>
        </div>, document.body)}
    </div>
  );
};

/* ───────── «اقرأ معي» ───────── */
type ReadPhase = 'idle' | 'sara' | 'listening' | 'result' | 'nothing' | 'self';
const ReadWithMe: React.FC<{ story: ReadingStory; chapter: number; total: number; nextStory: ReadingStory | null; done: boolean; uid?: string; T: UiT; rtl: boolean; onNext: () => void; onSaved: () => void }> = ({ story, chapter, total, nextStory, done, uid, T, rtl, onNext, onSaved }) => {
  const words = useMemo(() => splitReadingWords(story.text), [story.text]);
  const [phase, setPhase] = useState<ReadPhase>(() => (readingSpeechSupported() ? 'idle' : 'self'));
  const [hl, setHl] = useState(-1);
  const [sent, setSent] = useState(0);
  const wordSent = useMemo(() => sentenceOfWords(story.text, words), [story.text, words]);
  const sentCount = useMemo(() => splitSentences(story.text).length, [story.text]);
  const [live, setLive] = useState('');
  const [score, setScore] = useState<ReadingScore | null>(null);
  const [selfStars, setSelfStars] = useState<number | null>(null);
  const [why, setWhy] = useState<'unsupported' | 'declined' | 'denied' | null>(() => (readingSpeechSupported() ? null : 'unsupported'));
  const [showAr, setShowAr] = useState(false);
  const listener = useRef<Listener | null>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; stopReadingVoice(); listener.current?.abort(); listener.current = null; }; }, []);

  const okMap = useMemo(() => new Map(score?.words.map(w => [w.index, w.ok]) || []), [score]);
  const listenSara = async () => {
    listener.current?.abort(); listener.current = null;
    setPhase('sara'); setHl(0);
    const finished = await speakEnglish(story.text, ci => { if (alive.current) { const wi = wordAtChar(words, ci); setHl(wi); setSent(wordSent[wi] ?? 0); } });
    if (!alive.current) return;
    setHl(-1); setPhase(p => (p === 'sara' ? (score ? 'result' : why ? 'self' : 'idle') : p));
    void finished;
  };
  const stopSara = () => { stopReadingVoice(); setHl(-1); setPhase(score ? 'result' : why ? 'self' : 'idle'); };
  const readNow = async () => {
    stopReadingVoice(); setHl(-1);
    if (!readingSpeechSupported()) { setWhy('unsupported'); setPhase('self'); return; }
    if (!(await ensureMicConsent())) { if (alive.current) { setWhy('declined'); setPhase('self'); } return; }
    if (!alive.current) return;
    setLive(''); setScore(null); setSent(0); setPhase('listening');
    const maxMs = Math.min(90000, 8000 + words.length * 900);
    listener.current = startListening({
      maxMs, onText: t => { if (alive.current) { setLive(t); setSent(sentenceForHeardTokens(words, wordSent, heardTokenCount(t))); } },
      onEnd: (heard, denied) => {
        listener.current = null; if (!alive.current) return;
        if (denied) { setWhy('denied'); setPhase('self'); return; }
        const s = scoreReading(story.text, heard);
        if (!s.heardCount) { setPhase('nothing'); return; }
        setScore(s); saveReadResult(uid, story.id, s.stars); onSaved(); setPhase('result');
      },
    });
    if (!listener.current) { setWhy('unsupported'); setPhase('self'); }
  };
  const doneReading = () => listener.current?.stop();
  const retry = () => { stopReadingVoice(); listener.current?.abort(); listener.current = null; setScore(null); setSelfStars(null); setLive(''); setSent(0); setPhase(why ? 'self' : 'idle'); };
  const rateSelf = (n: number) => { setSelfStars(n); saveReadResult(uid, story.id, n); onSaved(); };

  const misses = score ? score.words.filter(w => !w.ok) : [];
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="flex-1 min-h-0 overflow-y-auto landscape:overflow-hidden grid content-start landscape:content-stretch gap-3 p-3 landscape:grid-cols-[minmax(0,0.85fr)_minmax(0,1.5fr)]">
        <div data-testid="sre-picture-col" className="landscape:min-h-0 landscape:self-start"><SentencePicture storyId={story.id} idx={Math.min(sent, sentCount - 1)} count={sentCount} T={T} /></div>
        <div data-testid="sre-read-col" className="landscape:min-h-0 landscape:overflow-y-auto space-y-3 min-w-0">
        <section data-testid="sre-story" className="landscape:min-h-0 landscape:overflow-y-auto rounded-2xl bg-white border-2 border-amber-200 p-3 sm:p-4 shadow-sm">
          <div data-testid="sre-chapter-head" className="mb-2">
            <div className="flex items-center gap-2">
              <span data-testid="sre-chapter-label" className="shrink-0 rounded-full bg-[#002147] text-amber-300 px-2.5 py-0.5 text-[12px] font-black">{T('الفصل ' + chapter + ' من ' + total, 'Chapter ' + chapter + ' of ' + total)}</span>
              <div role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={chapter} className="flex-1 flex gap-0.5">{Array.from({ length: total }, (_, i) => <span key={i} className={'h-1.5 flex-1 rounded-full ' + (i + 1 < chapter ? 'bg-emerald-500' : i + 1 === chapter ? 'bg-amber-400' : 'bg-slate-200')} />)}</div>
            </div>
            <div className="flex items-center justify-between gap-2 mt-1.5">
              <h3 className="text-[16px] sm:text-[18px] font-black text-[#002147]" dir="ltr">{story.titleEn}</h3>
              <span className="text-[12px] font-black text-slate-500">{story.titleAr}</span>
            </div>
            {chapter > 1 && <p data-testid="sre-recap" className="mt-1 rounded-lg bg-amber-50 px-2 py-1 text-[12.5px] font-bold text-amber-900" dir="rtl">⏪ {story.recapAr}</p>}
          </div>
          <p dir="ltr" lang="en" className="text-left text-[19px] sm:text-[21px] leading-[1.9] text-[#001a38]">
            {words.map(w => {
              const st = phase === 'sara' && hl === w.index ? 'bg-amber-300 text-[#001a38] rounded-md' : okMap.has(w.index) ? (okMap.get(w.index) ? 'text-emerald-700' : 'text-orange-700 bg-orange-100 rounded-md underline decoration-dotted') : 'hover:bg-amber-50 rounded-md';
              return <React.Fragment key={w.index}><button type="button" data-testid={'sre-word-' + w.index} data-state={okMap.has(w.index) ? (okMap.get(w.index) ? 'ok' : 'miss') : hl === w.index ? 'hl' : ''} onClick={() => { setSent(wordSent[w.index] ?? 0); sayWord(w.text); }} className={'px-0.5 font-bold transition-colors ' + st}>{w.raw}</button>{' '}</React.Fragment>;
            })}
          </p>
          <button type="button" data-testid="sre-meaning-toggle" onClick={() => setShowAr(v => !v)} className="mt-2 text-[12.5px] font-black text-sky-800 underline min-h-[36px]">{showAr ? T('إخفاء المعنى بالعربي', 'Hide the Arabic meaning') : T('المعنى بالعربي', 'Arabic meaning')}</button>
          {showAr && <p dir="rtl" data-testid="sre-meaning" className="text-[14px] font-bold leading-relaxed text-slate-700 bg-amber-50 rounded-xl p-2">{story.meaningAr}</p>}
        </section>

        <section className="landscape:min-h-0 landscape:overflow-y-auto space-y-2">
          {done ? (
            <div data-testid="sre-teaser" className="rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-2.5 text-[13px] font-black text-emerald-900" dir="rtl">
              {nextStory ? <>🔓 {T('انفتح الفصل ' + (chapter + 1) + ': ', 'Chapter ' + (chapter + 1) + ' is open: ')}{nextStory.titleAr}<span className="block font-bold text-emerald-800 mt-0.5">✨ {story.teaserAr}</span></> : <>🏆 {T('أنهيت المغامرة! ', 'You finished the adventure! ')}<span className="block font-bold text-emerald-800 mt-0.5">{story.teaserAr}</span></>}
            </div>
          ) : (
            <p data-testid="sre-lock-hint" className="rounded-xl bg-white/70 border border-dashed border-amber-300 px-2.5 py-1.5 text-[12.5px] font-bold text-slate-600" dir="rtl">🔒 {nextStory ? T('اقرأ هذا الفصل وخذ نجمة على الأقل عشان ينفتح الفصل التالي.', 'Read this chapter and earn at least one star to open the next one.') : T('اقرأ الفصل الأخير وخذ نجمة عشان تختم المغامرة.', 'Read the last chapter and earn a star to finish the adventure.')}</p>
          )}
          {phase === 'result' && score ? (
            <div data-testid="sre-result" className="rounded-2xl bg-white border-2 border-emerald-200 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2"><Stars n={score.stars} size="text-[24px]" /><span data-testid="sre-result-count" className="text-[13px] font-black text-[#002147]">{T(score.correct + ' من ' + score.total + ' كلمة صح', score.correct + ' of ' + score.total + ' words correct')}</span></div>
              <p className="text-[13.5px] font-black text-[#002147]">{readFeedback(score.stars, T)}</p>
              <p className="text-[12px] font-bold text-slate-600"><span className="text-emerald-700">● {T('أخضر: قرأتها صح', 'Green: read correctly')}</span> · <span className="text-orange-700">● {T('برتقالي: جرّبها مرة ثانية', 'Orange: try again')}</span></p>
              {misses.length > 0 && <div><p className="text-[12px] font-black text-slate-600 mb-1">{T('اضغط على الكلمة واسمعها:', 'Tap a word to hear it:')}</p><div className="flex flex-wrap gap-1.5">{misses.slice(0, 24).map(w => <WordChip key={w.index} en={w.text} tone="miss" />)}</div></div>}
            </div>
          ) : phase === 'self' ? (
            <div data-testid="sre-self-check" className="rounded-2xl bg-sky-50 border-2 border-sky-200 p-3 space-y-2">
              <p className="text-[13.5px] font-black text-sky-900">{why === 'declined' ? T('🎧 بدون مايك: اقرأ الفقرة بصوتك وقيّم نفسك.', '🎧 No mic: read aloud and check yourself.') : why === 'denied' ? T('🎧 المايك مقفل في المتصفح: اقرأ بصوتك وقيّم نفسك.', '🎧 The mic is blocked: read aloud and check yourself.') : T('🎧 هذا المتصفح ما يدعم تمييز الصوت: اسمع سارة، اقرأ بعدها بصوتك، واضغط على أي كلمة تحتاج تسمعها، وبعدين قيّم نفسك.', "🎧 This browser can't recognise speech: listen to Sara, read aloud, tap any word you need, then check yourself.")}</p>
              <div className="flex flex-wrap gap-1.5">
                {[3, 2, 1].map(n => <button key={n} type="button" data-testid={'sre-self-' + n} onClick={() => rateSelf(n)} className={btn + ' ' + (selfStars === n ? 'bg-[#002147] text-white' : 'bg-white border border-sky-300 text-[#002147]')}><Stars n={n} size="text-[14px]" />{n === 3 ? T('كلها صح', 'All correct') : n === 2 ? T('أغلبها صح', 'Mostly') : T('أحتاج أعيد', 'Need practice')}</button>)}
              </div>
              {selfStars !== null && <p data-testid="sre-self-saved" className="text-[12.5px] font-black text-emerald-700">{T('انحفظ تقييمك ✔', 'Saved ✔')} {readFeedback(selfStars, T)}</p>}
            </div>
          ) : (
            <div className="rounded-2xl bg-white border-2 border-amber-200 p-3">
              {phase === 'listening' ? <>
                <p className="text-[14px] font-black text-rose-700 flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />{T('أسمعك… اقرأ الفقرة بصوت واضح، وإذا خلصت اضغط «خلصت».', 'Listening… read the paragraph clearly, then tap «Done».')}</p>
                {live && <p data-testid="sre-live" dir="ltr" className="mt-1 text-[13px] text-slate-600 text-left line-clamp-3">{live}</p>}
              </> : phase === 'nothing' ? (
                <p data-testid="sre-nothing" className="text-[13.5px] font-black text-orange-700">{T('ما سمعتك 🙈 قرّب من المايك واقرأ بصوت أعلى، وجرّب مرة ثانية.', "I couldn't hear you 🙈 Move closer to the mic and try again.")}</p>
              ) : (
                <ol className="text-[13px] font-bold text-slate-700 space-y-1 list-decimal ps-5">
                  <li>{T('اضغط «اسمع سارة» وتابع الكلمة اللي تنوّر.', 'Tap «Listen to Sara» and follow the glowing word.')}</li>
                  <li>{T('اضغط «اقرأ أنا» واقرأ نفس الفقرة بصوتك.', 'Tap «I read» and read the same paragraph aloud.')}</li>
                  <li>{T('الأخضر صح، والبرتقالي جرّبه مرة ثانية. اضغط أي كلمة تسمعها.', 'Green is correct, orange needs another try. Tap any word to hear it.')}</li>
                </ol>
              )}
            </div>
          )}
          <div className="rounded-2xl bg-white border border-amber-200 p-2.5">
            <p className="text-[12px] font-black text-slate-600 mb-1">{T('كلمات القصة', 'Story words')}</p>
            <div className="flex flex-wrap gap-1.5">{story.words.map(w => <WordChip key={w.en} en={w.en} ar={rtl ? w.ar : undefined} />)}</div>
          </div>
        </section>
        </div>
      </div>

      <div data-testid="sre-actions" className="shrink-0 border-t-2 border-amber-200 bg-white/95 px-2 py-2 flex flex-wrap items-center justify-center gap-2">
        {phase === 'sara'
          ? <button type="button" data-testid="sre-stop-sara" onClick={stopSara} className={btn + ' bg-amber-100 border border-amber-300 text-[#002147]'}><Square size={16} />{T('إيقاف', 'Stop')}</button>
          : <button type="button" data-testid="sre-listen" onClick={listenSara} disabled={phase === 'listening'} className={btn + ' bg-amber-100 border border-amber-300 text-[#002147]'}><Volume2 size={18} />{T('اسمع سارة', 'Listen to Sara')}</button>}
        {phase === 'listening'
          ? <button type="button" data-testid="sre-done" onClick={doneReading} className={btn + ' bg-rose-600 text-white'}><Check size={18} />{T('خلصت', 'Done')}</button>
          : phase !== 'self' && <button type="button" data-testid="sre-read" onClick={readNow} className={btn + ' bg-[#002147] text-white'}><Mic size={18} />{phase === 'result' || phase === 'nothing' ? T('اقرأ مرة ثانية', 'Read again') : T('اقرأ أنا', 'I read')}</button>}
        {(phase === 'result' || phase === 'self') && <button type="button" data-testid="sre-retry" onClick={retry} className={btn + ' bg-white border border-amber-300 text-[#002147]'}><RotateCcw size={16} />{T('من جديد', 'Start over')}</button>}
        <button type="button" data-testid="sre-next" onClick={onNext} disabled={!done} className={btn + ' ' + (done ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-500 cursor-not-allowed')}>{nextStory ? T('الفصل التالي', 'Next chapter') : T('ختام المغامرة', 'Finish the adventure')}{rtl ? <ArrowLeft size={16} /> : <ArrowRight size={16} />}</button>
        <MicConsentWithdraw />
      </div>
    </div>
  );
};

/* ───────── «صِف الصورة» ───────── */
interface DescribeReply { better: string; newWord: string; newWordAr: string; noteAr: string; noteEn: string }
const MAX_CHARS = 400;
export const describeErrorText = (status: number, error: string, T: UiT, serverMsg?: string) => {
  if (status === 401) return T('سجّل دخولك عشان ترد عليك سارة.', 'Please sign in so Sara can reply.');
  if (status === 429) return serverMsg || T('وصلت للحد اليومي للذكاء الاصطناعي. يتجدد بكرة إن شاء الله.', "You've reached today's AI limit. It resets tomorrow.");
  if (error === 'TOO_LONG') return T('الوصف طويل، اختصره في 2–3 جمل.', 'Too long: keep it to 2–3 sentences.');
  if (error === 'TOO_SHORT') return T('اكتب جملتين قصيرتين على الأقل.', 'Write at least two short sentences.');
  if (error === 'NOT_ENGLISH') return T('اكتب الوصف بالإنجليزي 🙂', 'Please write in English 🙂');
  return T('سارة مشغولة الحين، جرّب بعد شوي.', 'Sara is busy right now, try again soon.');
};
const localCheck = (text: string): string | null => {
  const t = text.trim();
  if (t.length > MAX_CHARS) return 'TOO_LONG';
  if (t.length < 8 || t.split(/\s+/).length < 2) return 'TOO_SHORT';
  if ((t.match(/[A-Za-z]/g) || []).length < 6) return 'NOT_ENGLISH';
  return null;
};

const DescribeIt: React.FC<{ pic: DescribePicture; uid?: string; T: UiT; rtl: boolean; onNext: () => void; onSaved: () => void }> = ({ pic, uid, T, rtl, onNext, onSaved }) => {
  const [text, setText] = useState('');
  const [phase, setPhase] = useState<'write' | 'sending' | 'result'>('write');
  const [reply, setReply] = useState<DescribeReply | null>(null);
  const [err, setErr] = useState('');
  const [listening, setListening] = useState(false);
  const [micNote, setMicNote] = useState('');
  const listener = useRef<Listener | null>(null);
  const alive = useRef(true);
  const ctl = useRef<AbortController | null>(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; stopReadingVoice(); listener.current?.abort(); ctl.current?.abort(); }; }, []);

  const mic = async () => {
    if (listening) { listener.current?.stop(); return; }
    stopReadingVoice(); setMicNote('');
    if (!readingSpeechSupported()) { setMicNote(T('المتصفح ما يدعم الكتابة بالصوت هنا، اكتب بالكيبورد.', 'Voice typing is not available here; please type.')); return; }
    if (!(await ensureMicConsent()) || !alive.current) { if (alive.current) setMicNote(T('تقدر تكتب بالكيبورد بدون مايك.', 'You can type without the mic.')); return; }
    const base = text.trim();
    setListening(true);
    listener.current = startListening({
      maxMs: 25000, onText: t => { if (alive.current) setText((base ? base + ' ' : '') + t); },
      onEnd: (heard, denied) => { listener.current = null; if (!alive.current) return; setListening(false); if (denied) setMicNote(T('المايك مقفل في المتصفح، اكتب بالكيبورد.', 'The mic is blocked; please type.')); else if (heard) setText(((base ? base + ' ' : '') + heard).slice(0, MAX_CHARS)); },
    });
    if (!listener.current) setListening(false);
  };
  const send = async () => {
    listener.current?.stop(); stopReadingVoice(); setErr('');
    const bad = localCheck(text); if (bad) { setErr(describeErrorText(400, bad, T)); return; }
    setPhase('sending'); ctl.current?.abort(); ctl.current = new AbortController();
    try {
      const r = await fetch('/api/sara/describe-picture', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pictureId: pic.id, text: text.trim() }), signal: ctl.current.signal });
      const j = await r.json().catch(() => ({}));
      if (!alive.current) return;
      if (!r.ok || !j?.better) { setErr(describeErrorText(r.status, String(j?.error || ''), T, j?.message)); setPhase('write'); return; }
      setReply(j); saveDescribeResult(uid, pic.id, j.newWord); onSaved(); setPhase('result');
    } catch (e: any) { if (alive.current && e?.name !== 'AbortError') { setErr(describeErrorText(0, 'NET', T)); setPhase('write'); } }
  };
  const editAgain = () => { stopReadingVoice(); setPhase('write'); };

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="flex-1 min-h-0 overflow-y-auto landscape:overflow-hidden grid content-start landscape:content-stretch gap-3 p-3 landscape:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <section className="landscape:min-h-0 landscape:overflow-y-auto rounded-2xl bg-white border-2 border-amber-200 p-2 shadow-sm flex flex-col gap-2">
          <img data-testid="sre-picture" src={pic.src} alt={pic.altEn} className="w-full max-h-[42vh] landscape:max-h-[calc(100dvh-280px)] object-contain rounded-xl bg-amber-50" loading="eager" />
          <div className="flex flex-wrap gap-1.5 px-1">{pic.hints.map(h => <WordChip key={h.en} en={h.en} ar={rtl ? h.ar : undefined} />)}</div>
        </section>
        <section className="landscape:min-h-0 landscape:overflow-y-auto space-y-2">
          {phase === 'result' && reply ? (
            <div data-testid="sre-reply" className="rounded-2xl bg-white border-2 border-emerald-200 p-3 space-y-2">
              <p className="text-[12px] font-black text-slate-500">{T('وصفك:', 'You wrote:')}</p>
              <p dir="ltr" className="text-left text-[13.5px] text-slate-600 bg-slate-50 rounded-xl p-2">{text}</p>
              <p className="text-[13px] font-black text-emerald-800">{T('نسخة سارة الأحسن:', "Sara's better version:")}</p>
              <p data-testid="sre-better" dir="ltr" lang="en" className="text-left text-[16px] sm:text-[17px] font-bold leading-relaxed text-[#001a38] bg-emerald-50 rounded-xl p-2">{reply.better}</p>
              {reply.newWord && <div data-testid="sre-new-word" className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 p-2"><span className="text-[12.5px] font-black text-amber-800">{T('✨ كلمة جديدة:', '✨ New word:')}</span><WordChip en={reply.newWord} ar={reply.newWordAr} /></div>}
              <p data-testid="sre-note" dir={rtl ? 'rtl' : 'ltr'} className="text-[13.5px] font-black text-[#002147]">💛 {rtl ? reply.noteAr || reply.noteEn : reply.noteEn || reply.noteAr}</p>
            </div>
          ) : (
            <div className="rounded-2xl bg-white border-2 border-amber-200 p-3 space-y-2">
              <p className="text-[14px] font-black text-[#002147]">{T('صِف الصورة بالإنجليزي في 2–3 جمل: مين فيها؟ وش يسوون؟ وين هم؟', 'Describe the picture in 2–3 English sentences: who is there, what are they doing, where are they?')}</p>
              <p className="text-[12px] font-bold text-slate-500">{T('تقدر تبدأ كذا:', 'You can start like this:')} <button type="button" onClick={() => { if (!text.trim()) setText(pic.starterEn + ' '); sayWord(pic.starterEn); }} className="font-black text-sky-800 underline" dir="ltr">{pic.starterEn}</button></p>
              <textarea data-testid="sre-text" dir="ltr" lang="en" value={text} maxLength={MAX_CHARS} onChange={e => setText(e.target.value)} rows={4} placeholder="I can see…" aria-label={T('وصف الصورة بالإنجليزي', 'Picture description in English')}
                className="w-full rounded-xl border-2 border-amber-200 focus:border-[#002147] outline-none p-2 text-[16px] text-left resize-none min-h-[96px]" />
              <div className="flex items-center justify-between text-[11.5px] font-bold text-slate-500"><span>{text.length}/{MAX_CHARS}</span>{listening && <span className="text-rose-700 font-black">{T('أسمعك… تكلّم بالإنجليزي', 'Listening… speak English')}</span>}</div>
              {micNote && <p className="text-[12px] font-bold text-sky-800 bg-sky-50 rounded-lg p-1.5">{micNote}</p>}
              {err && <p data-testid="sre-error" role="alert" className="text-[12.5px] font-black text-rose-700 bg-rose-50 rounded-lg p-1.5">{err}</p>}
              <p className="text-[11px] font-bold text-slate-400">{T('يُرسل نص الوصف فقط لخدمة Google Gemini لتصحيحه، بدون اسم الطفل.', 'Only the description text is sent to Google Gemini for correction, without the child’s name.')}</p>
            </div>
          )}
        </section>
      </div>
      <div data-testid="sre-actions" className="shrink-0 border-t-2 border-amber-200 bg-white/95 px-2 py-2 flex flex-wrap items-center justify-center gap-2">
        {phase === 'result' && reply ? <>
          <button type="button" data-testid="sre-hear-better" onClick={() => void speakEnglish(reply.better)} className={btn + ' bg-amber-100 border border-amber-300 text-[#002147]'}><Volume2 size={18} />{T('اسمع نسخة سارة', "Hear Sara's version")}</button>
          <button type="button" data-testid="sre-edit" onClick={editAgain} className={btn + ' bg-white border border-amber-300 text-[#002147]'}><RotateCcw size={16} />{T('عدّل وجرّب', 'Edit & retry')}</button>
        </> : <>
          <button type="button" data-testid="sre-mic" onClick={mic} disabled={phase === 'sending'} className={btn + ' ' + (listening ? 'bg-rose-600 text-white animate-pulse' : 'bg-amber-100 border border-amber-300 text-[#002147]')}>{listening ? <Square size={16} /> : <Mic size={18} />}{listening ? T('إيقاف', 'Stop') : T('بالصوت', 'Voice')}</button>
          <button type="button" data-testid="sre-send" onClick={send} disabled={phase === 'sending' || !text.trim()} className={btn + ' bg-[#002147] text-white'}><Send size={16} />{phase === 'sending' ? T('سارة تقرأ…', 'Sara is reading…') : T('أرسل لسارة', 'Send to Sara')}</button>
        </>}
        <button type="button" data-testid="sre-next" onClick={onNext} className={btn + ' bg-emerald-600 text-white'}>{T('الصورة التالية', 'Next picture')}{rtl ? <ArrowLeft size={16} /> : <ArrowRight size={16} />}</button>
        <MicConsentWithdraw />
      </div>
    </div>
  );
};

/* ───────── the section (modal) ───────── */
type Tab = 'read' | 'describe';
const Inner: React.FC<{ onClose: () => void; uid?: string; isRtl?: boolean; initialTab?: Tab }> = ({ onClose, uid, isRtl, initialTab = 'read' }) => {
  const { rtl, T } = useSaraUi(isRtl);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [storyIdx, setStoryIdx] = useState<number | null>(null);
  const [picIdx, setPicIdx] = useState<number | null>(null);
  const [prog, setProg] = useState(() => readReadingExpression(uid));
  const refresh = () => setProg(readReadingExpression(uid));
  const sum = readingSummary(prog);
  const ids = useMemo(() => READING_STORIES.map(s => s.id), []);
  const [marker, setMarker] = useState(() => readAdventureMarker(uid, ids.length));
  useEffect(() => { setMarker(syncAdventureMarker(uid, ids, prog)); }, [uid, ids, prog]);
  const open = chaptersOpen(ids, prog, marker);
  const chaptersRead = ids.filter(id => chapterDone(id, prog)).length;
  const chapterStars = ids.reduce((n, id) => n + (prog.read[id]?.best || 0), 0);
  const finished = adventureFinished(ids, prog, marker);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('[data-mic-consent-host]') && !document.querySelector('[data-sre-lightbox]')) onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  useEffect(() => () => stopReadingVoice(), []);
  const switchTab = (t: Tab) => { stopReadingVoice(); setTab(t); };
  const inDetail = tab === 'read' ? storyIdx !== null : picIdx !== null;
  const back = () => { stopReadingVoice(); if (tab === 'read') setStoryIdx(null); else setPicIdx(null); refresh(); };

  return (
    <div className="fixed inset-0 z-[1200] bg-black/50 flex items-stretch justify-center sm:p-3" dir={rtl ? 'rtl' : 'ltr'} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div data-testid="sara-reading-expression" role="dialog" aria-modal="true" aria-label={T('القراءة والتعبير', 'Reading & expression')} className="w-full max-w-[1240px] h-[100dvh] sm:h-[calc(100dvh-24px)] bg-amber-50 sm:rounded-2xl sm:border-2 sm:border-[#C49E3A] shadow-2xl flex flex-col overflow-hidden">
        <header className="shrink-0 flex items-center gap-2 px-2 sm:px-3 py-1.5 bg-[#002147] text-white">
          {inDetail && <button type="button" data-testid="sre-back" onClick={back} aria-label={T('رجوع', 'Back')} className="w-10 h-10 shrink-0 rounded-xl bg-white/10 flex items-center justify-center">{rtl ? <ArrowRight size={18} /> : <ArrowLeft size={18} />}</button>}
          <p className="min-w-0 truncate text-[14px] sm:text-[16px] font-black text-amber-300 hidden sm:block">📖 {T('القراءة والتعبير', 'Reading & expression')}</p>
          <div role="tablist" className="flex-1 sm:flex-none flex gap-1 p-0.5 rounded-xl bg-white/10 ms-auto">
            <button type="button" role="tab" aria-selected={tab === 'read'} data-testid="sre-tab-read" onClick={() => switchTab('read')} className={'flex-1 sm:flex-none min-h-[40px] px-3 rounded-lg text-[13px] font-black inline-flex items-center justify-center gap-1 ' + (tab === 'read' ? 'bg-amber-300 text-[#002147]' : 'text-white')}><BookOpen size={15} />{T('اقرأ معي', 'Read with me')}</button>
            <button type="button" role="tab" aria-selected={tab === 'describe'} data-testid="sre-tab-describe" onClick={() => switchTab('describe')} className={'flex-1 sm:flex-none min-h-[40px] px-3 rounded-lg text-[13px] font-black inline-flex items-center justify-center gap-1 ' + (tab === 'describe' ? 'bg-amber-300 text-[#002147]' : 'text-white')}><ImageIcon size={15} />{T('صِف الصورة', 'Describe the picture')}</button>
          </div>
          <button type="button" data-testid="sre-close" onClick={onClose} aria-label={T('إغلاق', 'Close')} className="w-10 h-10 shrink-0 rounded-xl bg-white/10 flex items-center justify-center"><X size={18} /></button>
        </header>

        {tab === 'read' && storyIdx !== null && <ReadWithMe key={READING_STORIES[storyIdx].id} story={READING_STORIES[storyIdx]} chapter={storyIdx + 1} total={READING_STORIES.length} nextStory={READING_STORIES[storyIdx + 1] || null} done={chapterDone(READING_STORIES[storyIdx].id, prog)} uid={uid} T={T} rtl={rtl} onSaved={refresh} onNext={() => { stopReadingVoice(); refresh(); setStoryIdx(storyIdx + 1 < READING_STORIES.length ? storyIdx + 1 : null); }} />}
        {tab === 'describe' && picIdx !== null && <DescribeIt key={DESCRIBE_PICTURES[picIdx].id} pic={DESCRIBE_PICTURES[picIdx]} uid={uid} T={T} rtl={rtl} onSaved={refresh} onNext={() => { stopReadingVoice(); setPicIdx((picIdx + 1) % DESCRIBE_PICTURES.length); }} />}

        {!inDetail && (
          <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
            <p data-testid="sre-summary" className="text-[13px] font-bold text-slate-600">{tab === 'read'
              ? T('اختر فصلك: سارة تقراه وتنوّر الكلمات، وبعدين تقراه أنت وتشوف كلماتك. كل فصل ينفتح بعد اللي قبله. ', 'Pick your chapter: Sara reads it with glowing words, then you read it. Each chapter opens after the one before. ') + T('فصول مقروءة: ' + chaptersRead + '/' + READING_STORIES.length + ' · نجوم: ' + chapterStars, 'Chapters read: ' + chaptersRead + '/' + READING_STORIES.length + ' · Stars: ' + chapterStars)
              : T('اختر صورة وصِفها بالإنجليزي، وسارة تعطيك نسخة أحسن وكلمة جديدة. ', 'Pick a picture and describe it in English; Sara gives you a better version and a new word. ') + T('صور موصوفة: ' + sum.picturesDescribed + '/10 · كلمات جديدة: ' + sum.newWords, 'Pictures described: ' + sum.picturesDescribed + '/10 · New words: ' + sum.newWords)}</p>
            {tab === 'read' ? (
              <div className="space-y-3">
                <section data-testid="sre-adventure-card" className="rounded-2xl bg-white border-2 border-[#C49E3A] p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div><p className="text-[12px] font-black text-amber-700">{T('مغامرة من 10 فصول', 'An adventure in 10 chapters')}</p>
                      <h2 className="text-[17px] sm:text-[19px] font-black text-[#002147]" dir="ltr">{ADVENTURE.titleEn}</h2>
                      <p className="text-[13px] font-black text-slate-600">{ADVENTURE.titleAr}</p></div>
                    <span data-testid="sre-adventure-progress" className="rounded-full bg-[#002147] text-amber-300 px-3 py-1 text-[12.5px] font-black">{finished ? T('🏆 أنهيت المغامرة', '🏆 Adventure complete') : T('الفصل ' + Math.min(open, READING_STORIES.length) + ' من ' + READING_STORIES.length, 'Chapter ' + Math.min(open, READING_STORIES.length) + ' of ' + READING_STORIES.length)}</span>
                  </div>
                  <div data-testid="sre-cast" className="flex flex-wrap gap-1.5">{ADVENTURE.cast.map(c => <span key={c.name} title={c.roleAr} className="rounded-full bg-amber-100 px-2.5 py-1 text-[12px] font-black text-[#002147]">{rtl ? c.ar : c.name}</span>)}</div>
                </section>
                <div data-testid="sre-story-list" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 landscape:grid-cols-3 gap-2">
                  {READING_STORIES.map((s, i) => {
                    const locked = i + 1 > open;
                    return (
                      <button key={s.id} type="button" data-testid={'sre-story-' + s.id} data-locked={locked ? 'true' : 'false'} disabled={locked} aria-disabled={locked} onClick={() => setStoryIdx(i)} className={'text-start rounded-2xl border-2 p-3 min-h-[72px] flex items-center gap-3 ' + (locked ? 'bg-slate-100 border-slate-200 opacity-70 cursor-not-allowed' : 'bg-white border-amber-200 hover:border-amber-400')}>
                        <span className={'w-10 h-10 shrink-0 rounded-xl flex items-center justify-center text-[15px] font-black ' + (locked ? 'bg-slate-200 text-slate-500' : 'bg-amber-100 text-[#002147]')}>{locked ? '🔒' : i + 1}</span>
                        <span className="min-w-0 flex-1"><span className="block text-[11.5px] font-black text-amber-700">{T('الفصل ' + (i + 1), 'Chapter ' + (i + 1))}</span><span className="block text-[14.5px] font-black text-[#002147] truncate" dir="ltr">{s.titleEn}</span><span className="block text-[12px] font-bold text-slate-500">{s.titleAr} · {s.level === 'easy' ? T('سهل', 'Easy') : T('متوسط', 'Medium')}</span></span>
                        <Stars n={prog.read[s.id]?.best || 0} size="text-[14px]" />
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div data-testid="sre-picture-list" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 landscape:grid-cols-5 gap-2">
                {DESCRIBE_PICTURES.map((p, i) => (
                  <button key={p.id} type="button" data-testid={'sre-pic-' + p.id} onClick={() => setPicIdx(i)} className="rounded-2xl bg-white border-2 border-amber-200 hover:border-amber-400 p-1.5 flex flex-col gap-1 text-center">
                    <img src={p.src} alt={p.altEn} loading="lazy" className="w-full aspect-[4/3] object-cover rounded-xl bg-amber-50" />
                    <span className="text-[12.5px] font-black text-[#002147] leading-tight">{rtl ? p.titleAr : p.titleEn}{prog.describe[p.id] ? ' ✔' : ''}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const SaraReadingExpressionModal: React.FC<{ isOpen: boolean; onClose: () => void; uid?: string; isRtl?: boolean; initialTab?: Tab }> = ({ isOpen, onClose, ...rest }) => {
  const close = () => { stopReadingVoice(); onClose(); };
  if (!isOpen || typeof document === 'undefined') return null;
  return createPortal(<Inner onClose={close} {...rest} />, document.body);
};
export default SaraReadingExpressionModal;
