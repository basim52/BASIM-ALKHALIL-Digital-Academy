import React, { useMemo, useRef, useState } from 'react';
import { Volume2, Eraser } from 'lucide-react';
import type { KidsTheme } from '../../data/saraBoardPersonas';
import { LETTER_STROKES, strokeSamples, coverSamples, pathOf, TRACE_DONE_SHARE } from '../../data/tutorTracks/lamaPhase1';

type T = (ar: string, en: string) => string;
type P = [number, number];
const PADU = 6, VB = 100 + 2 * PADU; // viewBox margin so the round stroke ends are not cut

/**
 * ✍️ «تتبّع الحرف»: a big faded capital letter drawn in code (SVG strokes). The child follows each stroke with a finger,
 * in order (green dot = where to start). Pointer events with pointer capture + touch-action:none, so a finger on a tablet
 * draws instead of scrolling; mouse and pen work the same way. Nothing is stored.
 */
export const LamaTraceLetter: React.FC<{ letter: string; word: string; n: number; of: number; k: KidsTheme; t: T; land: boolean;
  say: (text: string) => void; onNext: () => void }> = ({ letter, word, n, of, k, t, land, say, onNext }) => {
  const strokes = LETTER_STROKES[letter] || [];
  const samples = useMemo(() => strokes.map(s => strokeSamples(s)), [letter]); // eslint-disable-line react-hooks/exhaustive-deps
  const hits = useRef<boolean[][]>(samples.map(s => s.map(() => false)));
  const [cur, setCur] = useState(0); // first stroke not finished yet
  const [ink, setInk] = useState<P[][]>([]);
  const [share, setShare] = useState(0);
  const last = useRef<P | null>(null);
  const curRef = useRef(0);
  const pad = useRef<SVGSVGElement | null>(null);
  const done = cur >= strokes.length;

  const reset = () => { hits.current = samples.map(s => s.map(() => false)); curRef.current = 0; setCur(0); setInk([]); setShare(0); last.current = null; };

  /** client px → letter box units (the svg keeps a centred square: preserveAspectRatio meet). */
  const toBox = (e: React.PointerEvent): P => {
    const r = pad.current?.getBoundingClientRect();
    const w = r?.width || VB, h = r?.height || VB; const s = Math.min(w, h) / VB;
    const ox = (r?.left || 0) + (w - VB * s) / 2, oy = (r?.top || 0) + (h - VB * s) / 2;
    return [(e.clientX - ox) / s - PADU, (e.clientY - oy) / s - PADU];
  };
  const step = (p: P) => {
    const i = curRef.current; if (i >= strokes.length) return;
    const a = last.current || p; last.current = p;
    coverSamples(samples[i], hits.current[i], a, p);
    const got = hits.current[i].filter(Boolean).length / samples[i].length;
    setShare(got);
    if (got >= TRACE_DONE_SHARE) {
      curRef.current = i + 1; setCur(i + 1); setShare(0);
      if (i + 1 >= strokes.length) say(word);
    }
  };
  const down = (e: React.PointerEvent<SVGSVGElement>) => {
    if (curRef.current >= strokes.length) return;
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* old browsers */ }
    const p = toBox(e); last.current = p; setInk(v => [...v, [p]]); step(p);
  };
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!last.current) return;
    e.preventDefault();
    const p = toBox(e); setInk(v => (v.length ? [...v.slice(0, -1), [...v[v.length - 1], p]] : [[p]])); step(p);
  };
  const up = (e: React.PointerEvent<SVGSVGElement>) => { last.current = null; try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* ignore */ } };

  const start = strokes[cur]?.[0]; const dir = strokes[cur]?.[1];
  const padEl = (
    <div className="flex-1 min-h-0 min-w-0 flex items-center justify-center">
      <svg ref={pad} data-testid="lama-trace-pad" data-letter={letter} data-stroke={cur} data-done={done ? '1' : '0'} viewBox={`${-PADU} ${-PADU} ${VB} ${VB}`} preserveAspectRatio="xMidYMid meet"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={() => { last.current = null; }}
        role="img" aria-label={t(`تتبّع الحرف ${letter}`, `Trace the letter ${letter}`)}
        className="w-full h-full max-h-full rounded-3xl bg-white select-none" style={{ touchAction: 'none', border: `4px solid ${k.accent}`, aspectRatio: '1 / 1', maxWidth: '100%' }}>
        {strokes.map((s, i) => <path key={`g${i}`} d={pathOf(s)} fill="none" stroke={i < cur ? k.accent : `${k.accent}33`} strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" />)}
        {strokes.map((s, i) => i >= cur && <path key={`d${i}`} d={pathOf(s)} fill="none" stroke="#fff" strokeWidth={2} strokeDasharray="3 5" strokeLinecap="round" />)}
        {ink.map((s, i) => s.length > 1 && <path key={`i${i}`} d={pathOf(s)} fill="none" stroke={k.ink} strokeOpacity={0.75} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />)}
        {!done && start && <g pointerEvents="none">
          {dir && <line x1={start[0]} y1={start[1]} x2={start[0] + Math.max(-12, Math.min(12, dir[0] - start[0]))} y2={start[1] + Math.max(-12, Math.min(12, dir[1] - start[1]))} stroke="#16a34a" strokeWidth={2.5} strokeLinecap="round" />}
          <circle cx={start[0]} cy={start[1]} r={6} fill="#16a34a" stroke="#fff" strokeWidth={1.5} className="animate-pulse" />
          <text x={start[0]} y={start[1] + 2.6} textAnchor="middle" fontSize={7} fontWeight={900} fill="#fff">{cur + 1}</text>
        </g>}
      </svg>
    </div>
  );
  const info = (
    <div className="flex flex-col gap-2 shrink-0">
      <p className="text-[14px] font-black" style={{ color: k.ink }}>{done ? t(`👏 أحسنت! كتبت ${letter}`, `👏 Well done! You wrote ${letter}`) : t(`مرّر إصبعك على الحرف ${letter} — ابدأ من النقطة الخضراء (${cur + 1} من ${strokes.length})`, `Trace ${letter} with your finger — start at the green dot (${cur + 1} of ${strokes.length})`)}</p>
      {!done && <div className="h-2 rounded-full bg-slate-200 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.round(share * 100)}%`, background: k.accent }} /></div>}
      <div className="flex gap-2">
        <button data-testid="lama-trace-listen" onClick={() => say(word)} className="flex-1 py-2 rounded-xl text-white text-[13px] font-black" style={{ background: k.accent }}><Volume2 size={14} className="inline" /> {t('اسمع', 'Listen')} <span dir="ltr">{word}</span></button>
        <button data-testid="lama-trace-clear" onClick={reset} className="px-3 py-2 rounded-xl bg-white text-[13px] font-black" style={{ color: k.ink, border: `2px solid ${k.accent}66` }}><Eraser size={14} className="inline" /> {t('امسح', 'Clear')}</button>
      </div>
    </div>
  );
  const head = <p className={`text-[11px] font-black shrink-0 ${land ? '' : 'text-amber-300'}`} style={land ? { color: k.ink } : undefined}>✍️ {t('تتبّع الحرف', 'Trace the letter')} {n}/{of}</p>;
  const next = (
    <div className="flex gap-2 shrink-0">
      {!done && <button data-testid="lama-trace-skip" onClick={onNext} className={`px-3 py-3 rounded-xl text-[12px] font-black ${land ? 'bg-white' : 'bg-white/10 text-white/80'}`} style={land ? { color: k.ink, border: `2px solid ${k.accent}44` } : undefined}>{t('تخطّي', 'Skip')}</button>}
      <button data-testid="tutor-next" disabled={!done} onClick={onNext} className="flex-1 py-3 rounded-xl bg-amber-400 text-[#001a38] text-[15px] font-black disabled:opacity-40">{t('التالي', 'Next')}</button>
    </div>
  );
  if (land) return (
    <div data-testid="lama-trace" data-layout="split" className="flex-1 min-h-0 flex flex-row gap-3">
      <div className="flex-1 min-w-0 min-h-0 flex">{padEl}</div>
      <div className="w-[38%] shrink-0 min-h-0 flex flex-col gap-2 justify-center rounded-2xl p-3" style={{ background: k.soft }}>{head}{info}<div className="flex-1" />{next}</div>
    </div>
  );
  return (
    <div data-testid="lama-trace" data-layout="stack" className="flex-1 min-h-0 flex flex-col gap-2">
      {head}{padEl}<div className="rounded-2xl p-2.5 shrink-0" style={{ background: k.soft }}>{info}</div>{next}
    </div>
  );
};
export default LamaTraceLetter;
