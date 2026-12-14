/**
 * ✨ «الفيديو التفاعلي» — on-screen interactive video engine.
 * The real 3D clip plays with its own burnt-in Arabic + English voices; at 3 checkpoints it pauses by itself —
 * always inside a silent gap between spoken lines (src/data/saraClipSpeechGaps.ts), never mid-word — and a
 * challenge card opens (polite-choice · tap-mistake · live-blank) with the situation, a clear instruction and,
 * for grammar, the Arabic meaning. A custom timeline shows 3 golden dots; «افتحي التحدي الآن» opens the next one
 * even when the clip cannot play (muted / headless / slow network).
 *
 * One voice at a time: the clip's sound and Sara's spoken sentence never overlap. Starting the clip cancels any
 * speech; speaking pauses the clip; every timer and voice is cancelled on continue / replay / seek / exit / unmount.
 * Portrait (phone + tablet): the card sits under the video so it never hides the scene. Landscape: two columns
 * (stage + timeline | lesson) with the card over the paused frame.
 * Local only: progress in saraInteractiveProgress (additive key); wrong first tries go to Smart Review.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Headphones, LayoutGrid, Pause, Play, RotateCcw, Volume2, Zap } from 'lucide-react';
import { INTERACTIVE_TRACKS, KIND_INSTRUCTION, KIND_LABEL, checkpointSegment, lessonCheckpointRatio, lessonCheckpointTime, lessonPoster, lessonScene, lessonVideo, lessonsOf, type InteractiveCheckpoint, type InteractiveLesson, type LiveBlankCheckpoint, type PoliteChoiceCheckpoint, type TapMistakeCheckpoint } from '../data/saraInteractiveVideos';
import { SPEAKER_LABEL } from '../data/saraVideoScenes';
import { crossedCheckpoint, isLessonComplete, lessonStars, logCheckpointMistake, markCheckpoint, nextOpenCheckpoint, type InteractiveState } from '../lib/saraInteractiveProgress';
import { lineAudioUrl } from '../lib/saraVideoPractice';
import { Stars, playClip, stopActivityAudio } from './SaraVideoActivities';
import './SaraInteractiveVideo.css';

type UiT = (ar: string, en: string) => string;

/* ───────── sound ───────── */
let actx: AudioContext | null = null;
const chime = () => {
  try {
    const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }; const AC = w.AudioContext || w.webkitAudioContext; if (!AC) return;
    actx = actx || new AC(); const ctx = actx!; const t0 = ctx.currentTime;
    [880, 1318.5].forEach((f, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + i * 0.12); g.gain.exponentialRampToValueAtTime(0.18, t0 + i * 0.12 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.12 + 0.35);
      o.connect(g); g.connect(ctx.destination); o.start(t0 + i * 0.12); o.stop(t0 + i * 0.12 + 0.4);
    });
  } catch { /* ignore */ }
};

/* ───────── one voice at a time ───────── */
let speakToken = 0;
/** Stop Sara's voice (line audio + device voice) and invalidate any pending «finished» callbacks. */
export const stopSpeech = () => { speakToken++; stopActivityAudio(); };
let enVoice: SpeechSynthesisVoice | null | undefined;
const pickVoice = (): SpeechSynthesisVoice | null => {
  if (enVoice !== undefined) return enVoice;
  try {
    const vs = window.speechSynthesis?.getVoices?.() || [];
    if (!vs.length) return null; // voices load async; try again next time
    enVoice = vs.find(v => /^en[-_]US/i.test(v.lang) && /female|samantha|google us english|aria|jenny/i.test(v.name)) || vs.find(v => /^en[-_]US/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
  } catch { enVoice = null; }
  return enVoice;
};
/** Pronounce an English sentence: the clip's own line audio when it is a scene line, else one steady device voice.
 *  Resolves when it finishes (or is stopped / times out — some Android engines never fire onend). */
const norm = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z']+/g, ' ').trim();
export const sayEnglish = (lesson: InteractiveLesson, text: string): Promise<void> => {
  stopSpeech(); const token = speakToken;
  const scene = lessonScene(lesson);
  const idx = scene ? scene.lines.findIndex(l => norm(l.en) === norm(text)) : -1;
  return new Promise<void>(resolve => {
    let done = false; const finish = () => { if (!done) { done = true; resolve(); } };
    const cap = window.setTimeout(finish, 2500 + text.length * 110);
    const end = () => { window.clearTimeout(cap); finish(); };
    if (scene && idx >= 0) { void playClip(lineAudioUrl(scene.id, idx, 'en'), text, 'en').then(end); return; }
    try {
      if (token !== speakToken) { end(); return; }
      const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 0.9; const v = pickVoice(); if (v) u.voice = v;
      u.onend = end; u.onerror = end; window.speechSynthesis.speak(u);
    } catch { end(); }
  });
};
/** Play one recorded scene line (English or Arabic). */
const sayLine = (sceneId: string, idx: number, text: string, lang: 'en' | 'ar'): Promise<void> => {
  stopSpeech();
  return Promise.race([playClip(lineAudioUrl(sceneId, idx, lang), text, lang), new Promise<void>(r => window.setTimeout(r, 2500 + text.length * 110))]);
};

/** Stable shuffle so the polite answer is not always in the same place (same order on every visit). */
const stableOrder = (n: number, seed: string) => {
  let h = 2166136261; for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 13), 1274126177); const j = Math.abs(h) % (i + 1); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  return idx;
};

const pill = 'inline-flex items-center justify-center rounded-2xl min-h-[44px] px-3.5 py-1.5 text-[15px] sm:text-[16px] font-black leading-tight transition-all active:scale-95 border-2';

/* ───────── the challenge card for one checkpoint ───────── */
type Answer = { onWrong: () => void; onRight: () => void; solved: boolean };

const PoliteChoice: React.FC<{ cp: PoliteChoiceCheckpoint; seed: string } & Answer> = ({ cp, seed, onWrong, onRight, solved }) => {
  const [bad, setBad] = useState<number[]>([]); const [shake, setShake] = useState(-1); const [good, setGood] = useState(-1);
  const order = useMemo(() => stableOrder(cp.options.length, seed), [cp.options.length, seed]);
  return (
    <div data-testid="siv-options" className="grid gap-1.5 sm:gap-2" dir="ltr">
      {order.map((i, pos) => { const o = cp.options[i]; return (
        <button key={i} type="button" data-testid={'siv-option-' + pos} data-ok={o.ok ? '1' : '0'} disabled={solved || bad.includes(i)}
          onClick={() => { if (o.ok) { setGood(i); onRight(); } else { setBad(b => [...b, i]); setShake(-1); requestAnimationFrame(() => setShake(i)); onWrong(); } }}
          className={pill + ' w-full justify-start text-start gap-2 px-3 py-2 ' + (good === i || (solved && o.ok) ? 'bg-emerald-500 border-emerald-300 text-white siv-pop' : bad.includes(i) ? 'bg-rose-500/25 border-rose-300 text-rose-100 line-through decoration-2' : solved ? 'bg-white/40 border-white/40 text-[#002147]' : 'bg-white/95 border-white text-[#002147] hover:bg-amber-50') + (shake === i ? ' siv-shake' : '')}
          lang="en"><span className="shrink-0 w-6 h-6 rounded-full bg-[#002147]/10 text-[13px] flex items-center justify-center">{String.fromCharCode(65 + pos)}</span><span className="min-w-0">{o.en}</span></button>
      ); })}
    </div>
  );
};

const TapMistake: React.FC<{ cp: TapMistakeCheckpoint; T: UiT } & Answer> = ({ cp, T, onWrong, onRight, solved }) => {
  const [found, setFound] = useState(false); const [shake, setShake] = useState(''); const [badFix, setBadFix] = useState<string[]>([]);
  const words = solved ? cp.words.map((w, i) => (i === cp.wrongIndex ? cp.fix + (w.match(/[.?!,]+$/)?.[0] || '') : w)) : cp.words;
  return (
    <div className="space-y-2">
      <div dir="ltr" lang="en" data-testid="siv-sentence" className={'flex flex-wrap justify-center gap-1.5 ' + (solved ? 'siv-pop' : '')}>
        {words.map((w, i) => {
          const isWrong = i === cp.wrongIndex;
          return (
            <button key={i} type="button" data-testid={'siv-word-' + i} data-ok={isWrong ? '1' : '0'} disabled={solved || found}
              onClick={() => { if (isWrong) setFound(true); else { setShake('w' + i); onWrong(); setTimeout(() => setShake(''), 450); } }}
              className={'rounded-xl min-h-[44px] px-2.5 text-[18px] sm:text-[20px] font-black border-2 transition-all ' + (solved ? (isWrong ? 'bg-emerald-500 border-emerald-300 text-white' : 'bg-emerald-500/20 border-emerald-300/60 text-white') : found && isWrong ? 'bg-rose-500 border-rose-300 text-white' : 'bg-white/95 border-white text-[#002147] hover:bg-amber-50 underline decoration-dotted decoration-amber-500/70 underline-offset-4') + (shake === 'w' + i ? ' siv-shake' : '')}>
              {w}
            </button>
          );
        })}
      </div>
      {found && !solved && (
        <div className="space-y-1.5">
          <p data-testid="siv-fix-prompt" className="text-center text-[13.5px] font-black text-amber-200">{T('✔ صح، هذه هي الكلمة الخطأ «' + cp.words[cp.wrongIndex].replace(/[.?!,]+$/, '') + '». الآن اختاري الكلمة الصحيحة مكانها:', '✔ Yes, “' + cp.words[cp.wrongIndex].replace(/[.?!,]+$/, '') + '” is the wrong word. Now choose the correct word to replace it:')}</p>
          <div dir="ltr" className="flex flex-wrap justify-center gap-2">
            {cp.fixes.map((f, i) => (
              <button key={f} type="button" data-testid={'siv-fix-' + i} data-ok={f === cp.fix ? '1' : '0'} disabled={badFix.includes(f)}
                onClick={() => { if (f === cp.fix) onRight(); else { setBadFix(b => [...b, f]); setShake('f' + i); onWrong(); setTimeout(() => setShake(''), 450); } }}
                className={pill + ' ' + (badFix.includes(f) ? 'bg-rose-500/25 border-rose-300 text-rose-100 line-through' : 'bg-amber-300 border-amber-200 text-[#002147] hover:bg-amber-200') + (shake === 'f' + i ? ' siv-shake' : '')} lang="en">{f}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const LiveBlank: React.FC<{ cp: LiveBlankCheckpoint } & Answer> = ({ cp, onWrong, onRight, solved }) => {
  const [bad, setBad] = useState<string[]>([]); const [shake, setShake] = useState('');
  return (
    <div className="space-y-2">
      <p dir="ltr" lang="en" data-testid="siv-sentence" className="relative mx-auto w-fit max-w-full rounded-2xl bg-white/95 text-[#002147] px-3.5 py-2 text-center text-[18px] sm:text-[21px] font-black leading-snug">
        {cp.before ? cp.before + ' ' : ''}
        <span data-testid="siv-blank" className={'inline-block min-w-[64px] px-1.5 rounded-lg border-b-4 ' + (solved ? 'bg-emerald-500 border-emerald-700 text-white siv-pop' : 'border-amber-500 bg-amber-100 text-amber-600 siv-glow')}>{solved ? cp.answer : '___'}</span>
        {cp.after.startsWith(',') || cp.after.startsWith('?') || cp.after.startsWith('.') ? '' : ' '}{cp.after}
      </p>
      {!solved && (
        <div dir="ltr" className="flex flex-wrap justify-center gap-2">
          {cp.options.map((o, i) => (
            <button key={o} type="button" data-testid={'siv-pill-' + i} data-ok={o === cp.answer ? '1' : '0'} disabled={bad.includes(o)}
              onClick={() => { if (o === cp.answer) onRight(); else { setBad(b => [...b, o]); setShake(o); onWrong(); setTimeout(() => setShake(''), 450); } }}
              className={pill + ' min-w-[72px] ' + (bad.includes(o) ? 'bg-rose-500/25 border-rose-300 text-rose-100 line-through' : 'bg-amber-300 border-amber-200 text-[#002147] hover:bg-amber-200') + (shake === o ? ' siv-shake' : '')} lang="en">{o}</button>
          ))}
        </div>
      )}
    </div>
  );
};

const CheckpointCard: React.FC<{
  cp: InteractiveCheckpoint; index: number; T: UiT; solved: boolean; tip: boolean; speaking: boolean; grammar: boolean; seed: string;
  onWrong: () => void; onRight: () => void; onContinue: () => void; onHear: () => void; onReplayScene: () => void;
}> = ({ cp, index, T, solved, tip, speaking, grammar, seed, onWrong, onRight, onContinue, onHear, onReplayScene }) => {
  const k = KIND_LABEL[cp.kind]; const ins = KIND_INSTRUCTION[cp.kind];
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => { try { ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch { /* ignore */ } }, []);
  useEffect(() => {
    if (!solved && !tip) return;
    const t = window.setTimeout(() => { try { ref.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }); } catch { /* ignore */ } }, 320);
    return () => window.clearTimeout(t);
  }, [solved, tip]);
  return (
    <div ref={ref} data-testid="siv-overlay" data-kind={cp.kind} role="dialog" aria-label={T(k.ar, k.en)}
      className="siv-rise relative z-20 m-2 rounded-2xl border border-white/25 bg-[#00284f] text-white shadow-2xl p-2.5 sm:p-3 landscape:absolute landscape:m-0 landscape:inset-x-2 landscape:bottom-2 landscape:max-h-[calc(100%-1rem)] landscape:overflow-y-auto landscape:bg-[#001a38]/90 landscape:backdrop-blur-md">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-1.5">
        <span className="shrink-0 rounded-full bg-[#C49E3A] text-[#002147] text-[11.5px] font-black px-2 py-0.5">⏸ {T('التحدي', 'Challenge')} {index + 1}/3</span>
        <span className="shrink-0 text-[12.5px] font-black text-amber-300">{k.icon} {T(k.ar, k.en)}</span>
        <span className="flex-1" />
        <button type="button" data-testid="siv-replay-scene" onClick={onReplayScene} className="shrink-0 inline-flex items-center gap-1 rounded-xl min-h-[36px] px-2.5 bg-white/12 hover:bg-white/20 text-[12px] font-black"><Headphones size={14} />{T('أعيدي المشهد', 'Replay scene')}</button>
      </div>
      <p data-testid="siv-situation" className="text-[14px] sm:text-[15px] font-bold leading-relaxed text-white"><span aria-hidden>📍 </span><span className="text-amber-200 font-black">{T('الموقف: ', 'Situation: ')}</span>{T(cp.promptAr, cp.promptEn)}</p>
      <p data-testid="siv-instruction" className="mt-1 mb-2 text-[13px] sm:text-[14px] font-black leading-snug text-amber-200">👉 {T(ins.ar, ins.en)}</p>
      {cp.kind === 'polite-choice' && <PoliteChoice cp={cp} seed={seed} onWrong={onWrong} onRight={onRight} solved={solved} />}
      {cp.kind === 'tap-mistake' && <TapMistake cp={cp} T={T} onWrong={onWrong} onRight={onRight} solved={solved} />}
      {cp.kind === 'live-blank' && <LiveBlank cp={cp} onWrong={onWrong} onRight={onRight} solved={solved} />}
      {grammar && !solved && (
        <p data-testid="siv-meaning" className="mt-2 text-center text-[13px] sm:text-[14px] font-bold text-white/90"><span className="text-amber-200 font-black">{T('معنى الجملة: ', 'Meaning: ')}</span><bdi dir="rtl" lang="ar">{cp.sayAr}</bdi></p>
      )}
      {tip && !solved && (
        <div data-testid="siv-tip" role="status" className="siv-rise mt-2 flex items-start gap-2 rounded-xl bg-white/95 border-2 border-[#C49E3A] px-2.5 py-1.5">
          <span className="shrink-0 text-[18px]" aria-hidden>👩‍🏫</span>
          <span className="min-w-0 text-[13px] sm:text-[14px] font-black text-[#002147] leading-snug"><span className="text-[#8a6a12]">{T('سارة: جرّبي مرة ثانية — ', 'Sara: try again — ')}</span>{T(cp.tipAr, cp.tipEn)}</span>
        </div>
      )}
      {solved && (
        <div data-testid="siv-correct" className="siv-rise mt-2 rounded-xl bg-emerald-600/25 border border-emerald-300/50 px-2.5 py-2 space-y-1">
          <p className="text-[14px] font-black text-emerald-300">✓ {T('أحسنتِ! +⭐ الجملة الصحيحة:', 'Well done! +⭐ The correct sentence:')}</p>
          <p data-testid="siv-say" dir="ltr" lang="en" className="text-[16px] sm:text-[17px] font-black text-white">{cp.say}</p>
          <p data-testid="siv-say-ar" className="text-[13.5px] font-bold text-white/90">{cp.sayAr}</p>
          <p data-testid="siv-why" className="text-[13px] font-bold text-amber-100"><span className="font-black">📌 {T('ليش؟ ', 'Why? ')}</span>{T(cp.tipAr, cp.tipEn)}</p>
        </div>
      )}
      {solved && (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          <button type="button" data-testid="siv-hear" data-speaking={speaking ? '1' : '0'} onClick={onHear} className={'inline-flex items-center gap-1.5 rounded-2xl min-h-[44px] px-3.5 text-[14px] font-black active:scale-95 ' + (speaking ? 'bg-amber-300 text-[#002147]' : 'bg-white/15 text-white')}><Volume2 size={17} />{speaking ? T('سارة تقرأ الجملة…', 'Sara is reading…') : T('اسمعي الجملة', 'Hear the sentence')}</button>
          <button type="button" data-testid="siv-continue" onClick={onContinue} className="inline-flex items-center gap-1.5 rounded-2xl min-h-[44px] px-4 bg-[#C49E3A] text-[#002147] text-[14px] font-black active:scale-95">{T('كمّلي المشهد', 'Continue the scene')} <Play size={15} fill="currentColor" /></button>
        </div>
      )}
    </div>
  );
};

/* ───────── player ───────── */
export const SaraInteractiveVideoPlayer: React.FC<{
  lesson: InteractiveLesson; uid?: string; T: UiT; rtl: boolean; state: InteractiveState;
  onState: (s: InteractiveState) => void; onBack: () => void; onSelect: (id: string) => void;
}> = ({ lesson, uid, T, rtl, state, onState, onBack, onSelect }) => {
  const scene = lessonScene(lesson);
  const vref = useRef<HTMLVideoElement | null>(null);
  const prevRef = useRef(0);
  const failedRef = useRef<Set<string>>(new Set());
  const timers = useRef<Set<number>>(new Set());
  const speakSeq = useRef(0);
  const segEndRef = useRef<number | null>(null);
  const activeRef = useRef<InteractiveCheckpoint | null>(null);
  const answeredRef = useRef<Set<string>>(new Set());
  const [dur, setDur] = useState<number>(scene?.duration || 12);
  const durRef = useRef(dur); durRef.current = dur;
  const [now, setNow] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [answered, setAnswered] = useState<Set<string>>(() => new Set());
  const [active, setActive] = useState<InteractiveCheckpoint | null>(null);
  const [opens, setOpens] = useState(0);
  const [solved, setSolved] = useState(false);
  const [tip, setTip] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [segment, setSegment] = useState(false);
  const list = useMemo(() => lessonsOf(lesson.track), [lesson.track]);
  const pos = list.findIndex(l => l.id === lesson.id);
  const track = INTERACTIVE_TRACKS.find(t => t.id === lesson.track)!;
  const persisted = new Set(state.lessons[lesson.id]?.done || []);
  const sessionDone = answered.size >= lesson.checkpoints.length;
  const complete = isLessonComplete(state, lesson);
  const playerRef = useRef<HTMLDivElement | null>(null);
  activeRef.current = active; answeredRef.current = answered;

  const later = (fn: () => void, ms: number) => { const id = window.setTimeout(() => { timers.current.delete(id); fn(); }, ms); timers.current.add(id); };
  const clearTimers = () => { timers.current.forEach(id => window.clearTimeout(id)); timers.current.clear(); };
  const silence = () => { clearTimers(); speakSeq.current++; stopSpeech(); setSpeaking(false); };
  /** Run one spoken item; «speaking» clears only if nothing newer started meanwhile. */
  const voice = (p: () => Promise<void>) => { const id = ++speakSeq.current; setSpeaking(true); void p().then(() => { if (speakSeq.current === id) setSpeaking(false); }); };
  /** Start the clip (with its own sound) — Sara's voice is always stopped first so the two never overlap. */
  const playVideo = () => {
    const v = vref.current; if (!v) return;
    silence(); v.muted = false; v.volume = 1; v.playbackRate = 1;
    v.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  };
  const pauseVideo = () => { const v = vref.current; if (v && !v.paused) v.pause(); setPlaying(false); };

  useEffect(() => {
    // Each lesson mounts a fresh player (keyed by lesson id): start the clip from the top.
    if (playerRef.current) playerRef.current.scrollTop = 0;
    const v = vref.current; if (v) { v.currentTime = 0; v.defaultPlaybackRate = 1; playVideo(); }
    return () => { clearTimers(); stopSpeech(); try { vref.current?.pause(); } catch { /* ignore */ } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Speak an English sentence with the clip paused; marks «speaking» until it ends. */
  const hear = (text: string) => {
    pauseVideo(); segEndRef.current = null; setSegment(false);
    voice(() => sayEnglish(lesson, text));
  };

  const open = (cp: InteractiveCheckpoint, seek: boolean) => {
    silence(); segEndRef.current = null; setSegment(false);
    const v = vref.current; const t = lessonCheckpointTime(lesson, cp, durRef.current);
    if (v) { v.pause(); if (seek) { try { v.currentTime = t; } catch { /* not loaded yet */ } } }
    prevRef.current = t; setNow(t); setPlaying(false); setSolved(false); setTip(false); setActive(cp); setOpens(n => n + 1);
  };
  const resume = (cp: InteractiveCheckpoint | null) => {
    silence(); segEndRef.current = null; setSegment(false); setActive(null); setSolved(false); setTip(false);
    const v = vref.current; if (!v) return;
    if (cp) { const t = lessonCheckpointTime(lesson, cp, durRef.current) + 0.05; prevRef.current = t; try { v.currentTime = t; } catch { /* ignore */ } }
    playVideo();
  };
  /** «أعيدي المشهد»: replay the part of the clip that leads to this challenge, in the clip's own voices, then pause again. */
  const replayScene = () => {
    const cp = activeRef.current; const v = vref.current; if (!cp || !v) return;
    const [s, e] = checkpointSegment(lesson, cp, durRef.current);
    silence(); segEndRef.current = e; setSegment(true);
    try { v.currentTime = s; } catch { /* ignore */ }
    prevRef.current = s;
    v.muted = false; v.volume = 1; v.playbackRate = 1;
    v.play().then(() => setPlaying(true)).catch(() => { segEndRef.current = null; setSegment(false); setPlaying(false); });
  };
  /** Engine tick: called by timeupdate and by a frame loop while playing (precise pauses inside short silent gaps). */
  const tick = () => {
    const v = vref.current; if (!v) return;
    const t = v.currentTime; setNow(t);
    if (segEndRef.current !== null) {
      if (t >= segEndRef.current - 0.02 || v.ended) { const e = segEndRef.current; segEndRef.current = null; v.pause(); try { v.currentTime = e; } catch { /* ignore */ } prevRef.current = e; setSegment(false); setPlaying(false); }
      return;
    }
    if (activeRef.current) { prevRef.current = t; return; }
    const cp = crossedCheckpoint(lesson, prevRef.current, t, durRef.current, answeredRef.current);
    prevRef.current = t;
    if (cp) open(cp, false);
  };
  useEffect(() => {
    if (!playing) return;
    let raf = 0; const loop = () => { tick(); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const onWrong = () => {
    const cp = active; if (!cp) return;
    if (!failedRef.current.has(cp.id)) { failedRef.current.add(cp.id); logCheckpointMistake(uid, cp); }
    setTip(true);
  };
  const onRight = () => {
    const cp = active; if (!cp) return;
    setSolved(true); setTip(false); chime();
    later(() => hear(cp.say), 380);
    const next = new Set(answered); next.add(cp.id); setAnswered(next);
    onState(markCheckpoint(uid, lesson, cp.id, !failedRef.current.has(cp.id)));
  };
  const toggle = () => { const v = vref.current; if (!v || active) return; if (v.paused) playVideo(); else pauseVideo(); };
  const replay = () => { const v = vref.current; silence(); segEndRef.current = null; setSegment(false); setActive(null); setTip(false); setAnswered(new Set()); failedRef.current = new Set(); prevRef.current = 0; setNow(0); if (v) { v.currentTime = 0; playVideo(); } };
  /** L5: keyboard on the timeline slider — arrows ±2s (Shift ±5s), PageUp/PageDown ±10s, Home/End. Same path as a click. */
  const seekTo = (t: number) => { const c = Math.max(0, Math.min(dur, t)); silence(); const v = vref.current; prevRef.current = c; setNow(c); if (v) { try { v.currentTime = c; } catch { /* ignore */ } } };
  const onTimelineKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 5 : 2;
    const map: Record<string, number> = { ArrowRight: now + step, ArrowUp: now + step, ArrowLeft: now - step, ArrowDown: now - step, PageUp: now + 10, PageDown: now - 10, Home: 0, End: dur };
    if (active || !(e.key in map)) return;
    e.preventDefault(); seekTo(map[e.key]);
  };
  const seekBar = (e: React.MouseEvent<HTMLDivElement>) => {
    if (active) return; const r = e.currentTarget.getBoundingClientRect(); const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    silence(); const v = vref.current; const t = f * dur; prevRef.current = t; setNow(t); if (v) { try { v.currentTime = t; } catch { /* ignore */ } }
  };
  const go = (d: number) => { silence(); onSelect(list[(pos + d + list.length) % list.length].id); };
  const pick = (id: string) => { silence(); onSelect(id); };
  const Prev = rtl ? ChevronRight : ChevronLeft; const Next = rtl ? ChevronLeft : ChevronRight;
  const ctl = 'inline-flex items-center justify-center gap-1 rounded-xl min-h-[44px] px-3 text-[13px] font-black transition-colors active:scale-95';
  const activeIndex = active ? lesson.checkpoints.findIndex(c => c.id === active.id) : -1;
  const stars = lessonStars(state, lesson.id);

  return (
    <div ref={playerRef} data-testid="siv-player" data-lesson={lesson.id} data-speaking={speaking ? '1' : '0'} data-playing={playing ? '1' : '0'} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden landscape:overflow-hidden flex flex-col landscape:grid landscape:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      {/* ── stage column ── */}
      <div className="shrink-0 landscape:min-h-0 flex flex-col bg-[#001a38]">
        <div data-testid="siv-stage-wrap" className="relative flex flex-col landscape:flex-1 landscape:min-h-0">
          <div data-testid="siv-stage" className={'relative w-full aspect-video ' + (active && !segment ? 'max-sm:portrait:max-h-[26vh] ' : 'max-sm:portrait:aspect-square max-sm:portrait:max-h-[46vh] ') + 'landscape:aspect-auto landscape:flex-1 landscape:min-h-0 bg-black overflow-hidden'}>
            <video key={lesson.id} ref={vref} data-testid="siv-video" src={lessonVideo(lesson)} poster={lessonPoster(lesson)} playsInline preload="auto"
              onLoadedMetadata={e => { const d = e.currentTarget.duration; if (Number.isFinite(d) && d > 0) setDur(d); }}
              onPlay={() => { speakSeq.current++; stopSpeech(); setSpeaking(false); setPlaying(true); }} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); segEndRef.current = null; setSegment(false); }} onTimeUpdate={tick} onClick={toggle}
              className="absolute inset-0 w-full h-full object-contain" />
            {!active && !playing && (
              <button type="button" onClick={toggle} className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-[#002147]/80 text-white flex items-center justify-center shadow-lg" aria-label={T('تشغيل', 'Play')}><Play size={28} className="ms-1" fill="currentColor" /></button>
            )}
            {segment && (
              <div data-testid="siv-segment" className="absolute top-2 inset-x-0 flex justify-center pointer-events-none"><span className="rounded-full bg-[#002147]/90 text-white font-black text-[13px] px-3 py-1 shadow">🎧 {T('اسمعي المشهد… ثم يرجع التحدي', 'Listen to the scene… the challenge comes back')}</span></div>
            )}
            {sessionDone && !active && (
              <div data-testid="siv-stage-done" className="absolute top-2 inset-x-0 flex justify-center pointer-events-none"><span className="rounded-full bg-emerald-600/95 text-white font-black text-[14px] px-4 py-1.5 shadow">🎉 {T('خلّصتِ التحديات الثلاثة!', 'All 3 challenges done!')} ⭐⭐⭐</span></div>
            )}
          </div>
          {active && !segment && <CheckpointCard key={lesson.id + active.id + opens} cp={active} index={activeIndex} T={T} solved={solved} tip={tip} speaking={speaking} grammar={lesson.track === 'grammar'} seed={lesson.id + active.id}
            onWrong={onWrong} onRight={onRight} onContinue={() => resume(active)} onHear={() => (speaking ? silence() : hear(active.say))} onReplayScene={replayScene} />}
        </div>
        {/* golden-dot timeline */}
        <div className="shrink-0 px-3 pt-2" dir="ltr">
          <div data-testid="siv-timeline" onClick={seekBar} onKeyDown={onTimelineKey} tabIndex={0} className="relative h-7 cursor-pointer flex items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300" role="slider" aria-orientation="horizontal" aria-label={T('شريط المشهد', 'Scene timeline')} aria-valuemin={0} aria-valuemax={Math.round(dur)} aria-valuenow={Math.round(now)} aria-valuetext={T(Math.round(now) + ' من ' + Math.round(dur) + ' ثانية', Math.round(now) + ' of ' + Math.round(dur) + ' seconds')}>
            <div className="absolute inset-x-0 h-2 rounded-full bg-white/20 overflow-hidden"><div data-testid="siv-timeline-fill" className="h-full bg-amber-400/80" style={{ width: Math.min(100, (now / Math.max(0.1, dur)) * 100) + '%' }} /></div>
            {lesson.checkpoints.map((c, i) => {
              const done = answered.has(c.id) || persisted.has(c.id);
              return (
                <button key={c.id} type="button" data-testid={'siv-dot-' + i} data-done={done ? '1' : '0'} onClick={e => { e.stopPropagation(); open(c, true); }}
                  style={{ left: lessonCheckpointRatio(lesson, c, dur) * 100 + '%' }} aria-label={T('التحدي ' + (i + 1), 'Challenge ' + (i + 1))}
                  className="absolute -translate-x-1/2 w-9 h-9 flex items-center justify-center">
                  <span className={'block w-4 h-4 rounded-full border-2 shadow ' + (activeIndex === i ? 'bg-white border-amber-400 scale-125' : done ? 'bg-emerald-400 border-white' : 'bg-amber-400 border-amber-100 siv-glow')} />
                </button>
              );
            })}
          </div>
        </div>
        <div data-testid="siv-controls" className="shrink-0 flex items-center gap-1.5 px-2 py-1.5">
          <button type="button" data-testid="siv-back" onClick={() => { pauseVideo(); silence(); onBack(); }} className={ctl + ' bg-white/10 text-white hover:bg-white/20'} aria-label={T('كل الدروس', 'All lessons')}><LayoutGrid size={16} /><span className="hidden sm:inline">{T('الدروس', 'Lessons')}</span></button>
          <button type="button" data-testid="siv-replay" onClick={replay} className={ctl + ' bg-white/10 text-white hover:bg-white/20'} aria-label={T('من البداية', 'From the start')}><RotateCcw size={17} /></button>
          <button type="button" data-testid="siv-toggle" onClick={toggle} disabled={!!active} className={ctl + ' bg-white/10 text-white hover:bg-white/20 min-w-[48px] disabled:opacity-40'} aria-label={playing ? T('إيقاف مؤقت', 'Pause') : T('تشغيل', 'Play')}>{playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}</button>
          <span className="flex-1" />
          <button type="button" data-testid="siv-open-now" onClick={() => open(nextOpenCheckpoint(lesson, answered), true)} className={ctl + ' bg-[#C49E3A] text-[#002147]'}><Zap size={16} fill="currentColor" />{T('افتحي التحدي الآن', 'Open the challenge now')}</button>
        </div>
      </div>

      {/* ── lesson column ── */}
      <div data-testid="siv-side" className="landscape:min-h-0 landscape:overflow-y-auto p-3 flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[26px] leading-none" aria-hidden>{lesson.icon}</span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-black text-[#8a6a12]">{track.icon} {T(track.ar, track.en)} · {pos + 1}/{list.length}</p>
            <h3 data-testid="siv-title" className="text-[16px] sm:text-[18px] font-black text-[#002147] leading-tight">{T(lesson.titleAr, lesson.titleEn)} <bdi dir="ltr" lang="en" className="inline-block rounded-md bg-amber-100 px-1.5 text-[12.5px] sm:text-[13px] font-black text-[#8a6a12] align-middle">{lesson.tag}</bdi></h3>
          </div>
          <span data-testid="siv-stars"><Stars n={stars} size="text-[18px]" /></span>
        </div>
        <div data-testid="siv-progress" className="grid grid-cols-3 gap-1.5">
          {lesson.checkpoints.map((c, i) => {
            const done = answered.has(c.id) || persisted.has(c.id); const k = KIND_LABEL[c.kind];
            return (
              <button key={c.id} type="button" data-testid={'siv-progress-' + i} data-done={done ? '1' : '0'} onClick={() => open(c, true)}
                className={'min-w-0 rounded-xl border-2 min-h-[48px] px-1.5 py-1 flex flex-col items-center justify-center text-center leading-tight transition-colors ' + (activeIndex === i ? 'bg-[#002147] border-[#C49E3A] text-white' : done ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-white border-amber-200 text-[#002147] hover:border-amber-400')}>
                <span className="text-[13px] font-black">{done ? '✓' : k.icon} {i + 1}/3</span>
                <span className="text-[10.5px] font-bold truncate max-w-full">{T(k.ar, k.en)}</span>
              </button>
            );
          })}
        </div>
        {scene && (
          <div data-testid="siv-scene-lines" className="rounded-2xl bg-[#002147] text-white px-3 py-2 shadow-sm">
            <p className="text-[11px] font-black text-amber-300">🎬 {T('حوار المشهد (تسمعينه بالعربي ثم بالإنجليزي)', 'Scene dialogue (heard in Arabic, then English)')}</p>
            {scene.lines.map((ln, i) => (
              <div key={i} className="flex items-center gap-2 mt-1">
                <div className="min-w-0 flex-1">
                  <p dir="ltr" lang="en" className="text-[13.5px] font-black leading-snug"><span className="text-amber-200">{SPEAKER_LABEL[ln.who].en}:</span> {ln.en}</p>
                  <p className="text-[12.5px] font-bold text-white/80 leading-snug">{SPEAKER_LABEL[ln.who].ar}: {ln.ar}</p>
                </div>
                <button type="button" data-testid={'siv-line-' + i} onClick={() => { pauseVideo(); segEndRef.current = null; setSegment(false); voice(() => sayLine(scene.id, i, ln.en, 'en')); }} className="shrink-0 w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center" aria-label={T('اسمعي الجملة', 'Hear it')}><Volume2 size={17} /></button>
              </div>
            ))}
          </div>
        )}
        <div data-testid="siv-rule" className="rounded-2xl bg-white border-2 border-[#C49E3A] px-3 py-2 shadow-sm">
          <p className="text-[11px] font-black text-slate-500">{lesson.track === 'grammar' ? T('📌 القاعدة', '📌 The rule') : T('🌸 لمسة الذوق', '🌸 The polite touch')}</p>
          <p className="text-[13.5px] sm:text-[14px] font-black text-[#002147] leading-snug">{T(lesson.ruleAr, lesson.ruleEn)}</p>
          <p dir="ltr" lang="en" className="text-[13px] font-bold text-[#8a6a12]">“{lesson.example}”</p>
        </div>
        {(complete || sessionDone) && (
          <div data-testid="siv-complete" className="rounded-2xl bg-emerald-600 text-white px-3 py-2 flex flex-wrap items-center gap-2">
            <span className="text-[14px] font-black flex-1 min-w-0">🎉 {T('أتقنتِ الدرس 3/3', 'Lesson mastered 3/3')}</span>
            <button type="button" data-testid="siv-next-lesson" onClick={() => go(1)} className="inline-flex items-center gap-1 rounded-xl min-h-[40px] px-3 bg-white text-emerald-800 text-[13px] font-black active:scale-95">{T('الدرس التالي', 'Next lesson')}<Next size={16} /></button>
          </div>
        )}
        <div data-testid="siv-lessons" className="grid gap-1.5 content-start">
          {list.map((l, i) => (
            <button key={l.id} type="button" data-testid={'siv-lesson-' + l.id} aria-current={l.id === lesson.id} onClick={() => pick(l.id)}
              className={'flex items-center gap-2 rounded-xl p-1.5 text-start border transition-colors ' + (l.id === lesson.id ? 'bg-amber-50 border-[#C49E3A]' : 'bg-white border-slate-200 hover:border-amber-300')}>
              <img src={lessonPoster(l)} alt="" loading="lazy" decoding="async" width={96} height={54} className="w-[60px] h-[34px] rounded-lg object-cover shrink-0" />
              <span className="min-w-0 flex-1 text-[13px] font-black text-[#002147] leading-tight truncate">{i + 1}. {T(l.titleAr, l.titleEn)} <bdi dir="ltr" lang="en" className="text-[11.5px] font-bold text-[#8a6a12]">{l.tag}</bdi></span>
              <Stars n={lessonStars(state, l.id)} size="text-[12px]" />
            </button>
          ))}
        </div>
        <div className="flex gap-1.5 landscape:hidden">
          <button type="button" data-testid="siv-prev" onClick={() => go(-1)} className={ctl + ' flex-1 bg-white border border-amber-300 text-[#002147]'}><Prev size={16} />{T('السابق', 'Previous')}</button>
          <button type="button" data-testid="siv-next" onClick={() => go(1)} className={ctl + ' flex-1 bg-white border border-amber-300 text-[#002147]'}>{T('التالي', 'Next')}<Next size={16} /></button>
        </div>
      </div>
    </div>
  );
};

export default SaraInteractiveVideoPlayer;
