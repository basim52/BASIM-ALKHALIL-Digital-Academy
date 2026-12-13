/**
 * ✨ «الفيديو التفاعلي» — on-screen interactive video engine.
 * The real 3D clip plays; at 3 timed checkpoints it pauses by itself and a frosted card opens over the lower
 * third of the video (polite-choice · tap-mistake · live-blank). A custom timeline shows 3 golden dots —
 * tap one to jump straight into that challenge — and «افتح التحدي الآن» opens the next one even when the
 * clip cannot play (muted / headless / slow network).
 * Tablet & phone landscape: two columns (stage + timeline | lesson, 1/2/3 progress, rule card, lesson list).
 * Local only: progress in saraInteractiveProgress (additive key); wrong first tries go to Smart Review.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, LayoutGrid, Pause, Play, RotateCcw, Volume2, Zap } from 'lucide-react';
import { INTERACTIVE_TRACKS, KIND_LABEL, checkpointRatio, checkpointTime, lessonPoster, lessonScene, lessonVideo, lessonsOf, type InteractiveCheckpoint, type InteractiveLesson, type LiveBlankCheckpoint, type PoliteChoiceCheckpoint, type TapMistakeCheckpoint } from '../data/saraInteractiveVideos';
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
/** Pronounce an English sentence: the clip's own line audio when it is a scene line, else the device voice. */
const norm = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z']+/g, ' ').trim();
export const sayEnglish = (lesson: InteractiveLesson, text: string) => {
  const scene = lessonScene(lesson);
  const idx = scene ? scene.lines.findIndex(l => norm(l.en) === norm(text)) : -1;
  if (scene && idx >= 0) { void playClip(lineAudioUrl(scene.id, idx, 'en'), text, 'en'); return; }
  stopActivityAudio();
  try { const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 0.9; window.speechSynthesis.speak(u); } catch { /* ignore */ }
};

const pill = 'inline-flex items-center justify-center rounded-2xl min-h-[44px] px-3.5 py-1.5 text-[15px] sm:text-[16px] font-black leading-tight transition-all active:scale-95 border-2';

/* ───────── the on-screen card for one checkpoint ───────── */
type Answer = { onWrong: (tip: boolean) => void; onRight: () => void; solved: boolean };

const PoliteChoice: React.FC<{ cp: PoliteChoiceCheckpoint } & Answer> = ({ cp, onWrong, onRight, solved }) => {
  const [bad, setBad] = useState<number[]>([]); const [shake, setShake] = useState(-1); const [good, setGood] = useState(-1);
  return (
    <div className="flex flex-wrap justify-center gap-2 max-sm:gap-1.5" dir="ltr">
      {cp.options.map((o, i) => (
        <button key={i} type="button" data-testid={'siv-option-' + i} data-ok={o.ok ? '1' : '0'} disabled={solved}
          onClick={() => { if (o.ok) { setGood(i); onRight(); } else { setBad(b => [...b, i]); setShake(-1); requestAnimationFrame(() => setShake(i)); onWrong(true); } }}
          className={pill + ' rounded-ee-md max-sm:px-2.5 max-sm:py-1 max-sm:text-[14px] ' + (good === i ? 'bg-emerald-500 border-emerald-300 text-white siv-pop' : bad.includes(i) ? 'bg-rose-500/25 border-rose-300 text-rose-100 line-through decoration-2' : 'bg-white/95 border-white text-[#002147] hover:bg-amber-50') + (shake === i ? ' siv-shake' : '')}
          lang="en">💬 {o.en}</button>
      ))}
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
              onClick={() => { if (isWrong) setFound(true); else { setShake('w' + i); onWrong(true); setTimeout(() => setShake(''), 450); } }}
              className={'rounded-xl min-h-[44px] px-2.5 text-[18px] sm:text-[20px] font-black border-2 transition-all ' + (solved ? (isWrong ? 'bg-emerald-500 border-emerald-300 text-white' : 'bg-emerald-500/20 border-emerald-300/60 text-white') : found && isWrong ? 'bg-rose-500 border-rose-300 text-white' : 'bg-white/95 border-white text-[#002147] hover:bg-amber-50 underline decoration-dotted decoration-amber-500/70 underline-offset-4') + (shake === 'w' + i ? ' siv-shake' : '')}>
              {w}
            </button>
          );
        })}
      </div>
      {found && !solved && (
        <div className="space-y-1.5">
          <p className="text-center text-[13px] font-black text-amber-200">{T('صح! هذي الكلمة الغلط… وش التصحيح؟', 'Yes! That word is wrong… pick the fix:')}</p>
          <div dir="ltr" className="flex flex-wrap justify-center gap-2">
            {cp.fixes.map((f, i) => (
              <button key={f} type="button" data-testid={'siv-fix-' + i} data-ok={f === cp.fix ? '1' : '0'} disabled={badFix.includes(f)}
                onClick={() => { if (f === cp.fix) onRight(); else { setBadFix(b => [...b, f]); setShake('f' + i); onWrong(true); setTimeout(() => setShake(''), 450); } }}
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
      <p dir="ltr" lang="en" data-testid="siv-sentence" className="relative mx-auto w-fit max-w-full rounded-2xl rounded-es-md bg-white/95 text-[#002147] px-3.5 py-2 text-center text-[18px] sm:text-[21px] font-black leading-snug">
        {cp.before ? cp.before + ' ' : ''}
        <span data-testid="siv-blank" className={'inline-block min-w-[64px] px-1.5 rounded-lg border-b-4 ' + (solved ? 'bg-emerald-500 border-emerald-700 text-white siv-pop' : 'border-amber-500 bg-amber-100 text-amber-600 siv-glow')}>{solved ? cp.answer : '___'}</span>
        {cp.after.startsWith(',') || cp.after.startsWith('?') || cp.after.startsWith('.') ? '' : ' '}{cp.after}
      </p>
      {!solved && (
        <div dir="ltr" className="flex flex-wrap justify-center gap-2">
          {cp.options.map((o, i) => (
            <button key={o} type="button" data-testid={'siv-pill-' + i} data-ok={o === cp.answer ? '1' : '0'} disabled={bad.includes(o)}
              onClick={() => { if (o === cp.answer) onRight(); else { setBad(b => [...b, o]); setShake(o); onWrong(true); setTimeout(() => setShake(''), 450); } }}
              className={pill + ' min-w-[72px] ' + (bad.includes(o) ? 'bg-rose-500/25 border-rose-300 text-rose-100 line-through' : 'bg-amber-300 border-amber-200 text-[#002147] hover:bg-amber-200') + (shake === o ? ' siv-shake' : '')} lang="en">{o}</button>
          ))}
        </div>
      )}
    </div>
  );
};

const CheckpointCard: React.FC<{ cp: InteractiveCheckpoint; index: number; T: UiT; solved: boolean; onWrong: () => void; onRight: () => void; onContinue: () => void; onHear: () => void }> = ({ cp, index, T, solved, onWrong, onRight, onContinue, onHear }) => {
  const k = KIND_LABEL[cp.kind];
  return (
    <div data-testid="siv-overlay" data-kind={cp.kind} role="dialog" aria-label={T(k.ar, k.en)}
      className={'siv-rise absolute inset-x-2 bottom-2 sm:inset-x-4 sm:bottom-3 z-20 max-h-[64%] overflow-y-auto rounded-2xl border border-white/25 bg-[#001a38]/75 backdrop-blur-md shadow-2xl p-2.5 sm:p-3 text-white' + (cp.kind === 'polite-choice' ? ' max-sm:inset-x-1.5 max-sm:bottom-1.5 max-sm:p-2 max-sm:max-h-[52%]' : '')}>
      <div className={'flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-1.5' + (cp.kind === 'polite-choice' ? ' max-sm:mb-1' : '')}>
        <span className="shrink-0 rounded-full bg-[#C49E3A] text-[#002147] text-[11px] font-black px-2 py-0.5">⏸ {index + 1}/3</span>
        <span className={'shrink-0 text-[12px] font-black text-amber-300' + (cp.kind === 'polite-choice' ? ' max-sm:hidden' : '')}>{k.icon} {T(k.ar, k.en)}</span>
        <p className={'min-w-0 basis-full sm:basis-0 flex-1 text-[13px] sm:text-[14px] font-black leading-tight text-white/95 line-clamp-2' + (cp.kind === 'polite-choice' ? ' max-sm:basis-0' : '')}>{T(cp.promptAr, cp.promptEn)}</p>
      </div>
      {cp.kind === 'polite-choice' && <PoliteChoice cp={cp} onWrong={onWrong} onRight={onRight} solved={solved} />}
      {cp.kind === 'tap-mistake' && <TapMistake cp={cp} T={T} onWrong={onWrong} onRight={onRight} solved={solved} />}
      {cp.kind === 'live-blank' && <LiveBlank cp={cp} onWrong={onWrong} onRight={onRight} solved={solved} />}
      {solved && (
        <div data-testid="siv-correct" className="mt-2 flex flex-wrap items-center justify-center gap-2">
          <span className="text-[14px] font-black text-emerald-300">✓ {T('أحسنتِ! +⭐', 'Well done! +⭐')}</span>
          <span dir="ltr" lang="en" className="text-[14px] font-black text-white">{cp.say}</span>
          <button type="button" data-testid="siv-hear" onClick={onHear} className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center" aria-label={T('اسمعي الجملة', 'Hear it')}><Volume2 size={18} /></button>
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
  const resumeRef = useRef<number | undefined>(undefined);
  const [dur, setDur] = useState<number>(scene?.duration || 12);
  const [now, setNow] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [answered, setAnswered] = useState<Set<string>>(() => new Set());
  const [active, setActive] = useState<InteractiveCheckpoint | null>(null);
  const [opens, setOpens] = useState(0);
  const [solved, setSolved] = useState(false);
  const [tip, setTip] = useState<InteractiveCheckpoint | null>(null);
  const tipTimer = useRef<number | undefined>(undefined);
  const list = useMemo(() => lessonsOf(lesson.track), [lesson.track]);
  const pos = list.findIndex(l => l.id === lesson.id);
  const track = INTERACTIVE_TRACKS.find(t => t.id === lesson.track)!;
  const persisted = new Set(state.lessons[lesson.id]?.done || []);
  const sessionDone = answered.size >= lesson.checkpoints.length;
  const complete = isLessonComplete(state, lesson);
  const playerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Each lesson mounts a fresh player (keyed by lesson id): start the clip from the top.
    if (playerRef.current) playerRef.current.scrollTop = 0;
    const v = vref.current; if (v) { v.currentTime = 0; v.play().then(() => setPlaying(true)).catch(() => setPlaying(false)); }
    return () => { window.clearTimeout(resumeRef.current); window.clearTimeout(tipTimer.current); stopActivityAudio(); };
  }, []);

  const open = (cp: InteractiveCheckpoint, seek: boolean) => {
    window.clearTimeout(resumeRef.current);
    const v = vref.current; const t = checkpointTime(cp.atRatio, dur);
    if (v) { v.pause(); if (seek) { try { v.currentTime = t; } catch { /* not loaded yet */ } } }
    prevRef.current = t; setNow(t); setPlaying(false); setSolved(false); setTip(null); setActive(cp); setOpens(n => n + 1);
  };
  const resume = (cp: InteractiveCheckpoint | null) => {
    window.clearTimeout(resumeRef.current); setActive(null); setSolved(false); setTip(null);
    const v = vref.current; if (!v) return;
    if (cp) { const t = checkpointTime(cp.atRatio, dur) + 0.05; prevRef.current = t; try { v.currentTime = t; } catch { /* ignore */ } }
    v.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  };
  const onTime = () => {
    const v = vref.current; if (!v) return;
    const t = v.currentTime; setNow(t);
    if (active) { prevRef.current = t; return; }
    const cp = crossedCheckpoint(lesson, prevRef.current, t, dur, answered);
    prevRef.current = t;
    if (cp) open(cp, false);
  };
  const onWrong = () => {
    const cp = active; if (!cp) return;
    if (!failedRef.current.has(cp.id)) { failedRef.current.add(cp.id); logCheckpointMistake(uid, cp); }
    setTip(cp); window.clearTimeout(tipTimer.current); tipTimer.current = window.setTimeout(() => setTip(null), 5000);
  };
  const onRight = () => {
    const cp = active; if (!cp) return;
    setSolved(true); setTip(null); chime();
    window.setTimeout(() => sayEnglish(lesson, cp.say), 350);
    const next = new Set(answered); next.add(cp.id); setAnswered(next);
    onState(markCheckpoint(uid, lesson, cp.id, !failedRef.current.has(cp.id)));
    resumeRef.current = window.setTimeout(() => resume(cp), 2600);
  };
  const toggle = () => { const v = vref.current; if (!v || active) return; if (v.paused) v.play().then(() => setPlaying(true)).catch(() => {}); else { v.pause(); setPlaying(false); } };
  const replay = () => { const v = vref.current; window.clearTimeout(resumeRef.current); setActive(null); setTip(null); setAnswered(new Set()); failedRef.current = new Set(); prevRef.current = 0; setNow(0); if (v) { v.currentTime = 0; v.play().then(() => setPlaying(true)).catch(() => setPlaying(false)); } };
  const seekBar = (e: React.MouseEvent<HTMLDivElement>) => {
    if (active) return; const r = e.currentTarget.getBoundingClientRect(); const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const v = vref.current; const t = f * dur; prevRef.current = t; setNow(t); if (v) { try { v.currentTime = t; } catch { /* ignore */ } }
  };
  const go = (d: number) => onSelect(list[(pos + d + list.length) % list.length].id);
  const Prev = rtl ? ChevronRight : ChevronLeft; const Next = rtl ? ChevronLeft : ChevronRight;
  const ctl = 'inline-flex items-center justify-center gap-1 rounded-xl min-h-[44px] px-3 text-[13px] font-black transition-colors active:scale-95';
  const activeIndex = active ? lesson.checkpoints.findIndex(c => c.id === active.id) : -1;
  const stars = lessonStars(state, lesson.id);

  return (
    <div ref={playerRef} data-testid="siv-player" data-lesson={lesson.id} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden landscape:overflow-hidden flex flex-col landscape:grid landscape:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      {/* ── stage column ── */}
      <div className="shrink-0 landscape:min-h-0 flex flex-col bg-[#001a38]">
        <div data-testid="siv-stage" className="relative w-full aspect-video max-sm:portrait:aspect-square max-sm:portrait:max-h-[46vh] landscape:aspect-auto landscape:flex-1 landscape:min-h-0 bg-black overflow-hidden">
          <video key={lesson.id} ref={vref} data-testid="siv-video" src={lessonVideo(lesson)} poster={lessonPoster(lesson)} playsInline preload="metadata"
            onLoadedMetadata={e => { const d = e.currentTarget.duration; if (Number.isFinite(d) && d > 0) setDur(d); }}
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onTimeUpdate={onTime} onClick={toggle}
            className="absolute inset-0 w-full h-full object-contain" />
          {!active && !playing && (
            <button type="button" onClick={toggle} className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-[#002147]/80 text-white flex items-center justify-center shadow-lg" aria-label={T('تشغيل', 'Play')}><Play size={28} className="ms-1" fill="currentColor" /></button>
          )}
          {sessionDone && !active && (
            <div data-testid="siv-stage-done" className="absolute top-2 inset-x-0 flex justify-center pointer-events-none"><span className="rounded-full bg-emerald-600/95 text-white font-black text-[14px] px-4 py-1.5 shadow">🎉 {T('خلّصتِ التحديات الثلاثة!', 'All 3 challenges done!')} ⭐⭐⭐</span></div>
          )}
          {tip && active && (
            <div data-testid="siv-tip" role="status" className="siv-rise absolute top-2 start-2 end-2 sm:end-auto sm:max-w-[78%] z-30 flex items-start gap-2 rounded-2xl bg-white/95 border-2 border-[#C49E3A] shadow-xl px-2.5 py-2">
              <span className="shrink-0 w-9 h-9 rounded-full bg-gradient-to-br from-[#C49E3A] to-amber-300 border-2 border-white flex items-center justify-center text-[18px]" aria-hidden>👩‍🏫</span>
              <span className="min-w-0">
                <span className="block text-[11px] font-black text-[#8a6a12]">{T('سارة: جرّبي مرة ثانية 💡', 'Sara: try again 💡')}</span>
                <span className="block text-[13px] sm:text-[14px] font-black text-[#002147] leading-snug">{T(tip.tipAr, tip.tipEn)}</span>
              </span>
            </div>
          )}
          {active && <CheckpointCard key={lesson.id + active.id + opens} cp={active} index={activeIndex} T={T} solved={solved} onWrong={onWrong} onRight={onRight} onContinue={() => resume(active)} onHear={() => sayEnglish(lesson, active.say)} />}
        </div>
        {/* golden-dot timeline */}
        <div className="shrink-0 px-3 pt-2" dir="ltr">
          <div data-testid="siv-timeline" onClick={seekBar} className="relative h-7 cursor-pointer flex items-center" role="slider" aria-label={T('شريط المشهد', 'Scene timeline')} aria-valuemin={0} aria-valuemax={Math.round(dur)} aria-valuenow={Math.round(now)}>
            <div className="absolute inset-x-0 h-2 rounded-full bg-white/20 overflow-hidden"><div data-testid="siv-timeline-fill" className="h-full bg-amber-400/80" style={{ width: Math.min(100, (now / Math.max(0.1, dur)) * 100) + '%' }} /></div>
            {lesson.checkpoints.map((c, i) => {
              const done = answered.has(c.id) || persisted.has(c.id);
              return (
                <button key={c.id} type="button" data-testid={'siv-dot-' + i} data-done={done ? '1' : '0'} onClick={e => { e.stopPropagation(); open(c, true); }}
                  style={{ left: checkpointRatio(c.atRatio, dur) * 100 + '%' }} aria-label={T('التحدي ' + (i + 1), 'Challenge ' + (i + 1))}
                  className="absolute -translate-x-1/2 w-9 h-9 flex items-center justify-center">
                  <span className={'block w-4 h-4 rounded-full border-2 shadow ' + (activeIndex === i ? 'bg-white border-amber-400 scale-125' : done ? 'bg-emerald-400 border-white' : 'bg-amber-400 border-amber-100 siv-glow')} />
                </button>
              );
            })}
          </div>
        </div>
        <div data-testid="siv-controls" className="shrink-0 flex items-center gap-1.5 px-2 py-1.5">
          <button type="button" data-testid="siv-back" onClick={() => { vref.current?.pause(); stopActivityAudio(); onBack(); }} className={ctl + ' bg-white/10 text-white hover:bg-white/20'} aria-label={T('كل الدروس', 'All lessons')}><LayoutGrid size={16} /><span className="hidden sm:inline">{T('الدروس', 'Lessons')}</span></button>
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
            <button key={l.id} type="button" data-testid={'siv-lesson-' + l.id} aria-current={l.id === lesson.id} onClick={() => onSelect(l.id)}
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
