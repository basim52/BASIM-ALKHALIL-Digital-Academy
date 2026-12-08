/**
 * 🎬 مواقف بالفيديو — a gallery of short 3D-cartoon everyday situations inside Sara.
 * Tap a card → player with a big Arabic + English caption, replay, previous / next.
 * Tablet / phone landscape: two columns (video + caption/list), controls always on screen.
 * Local only: no Firestore reads or writes, no progress / XP.
 */
import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, LayoutGrid, Pause, Play, RotateCcw } from 'lucide-react';
import { useExplainLang } from '../lib/explainLang';
import { SARA_VIDEO_SCENES, sceneVideo, scenePoster, type SaraVideoScene } from '../data/saraVideoScenes';

const N = SARA_VIDEO_SCENES.length;

const Phrase: React.FC<{ s: SaraVideoScene; big?: boolean }> = ({ s, big }) => (
  <span className="block min-w-0">
    <span dir="rtl" lang="ar" className={`block font-black text-[#002147] leading-snug ${big ? 'text-[28px] sm:text-[38px] landscape:text-[26px] lg:landscape:text-[38px]' : 'text-[16px] sm:text-[18px]'}`}>{s.ar}</span>
    <span dir="ltr" lang="en" className={`block font-bold text-[#8a6a12] leading-snug ${big ? 'text-[19px] sm:text-[24px] landscape:text-[17px] lg:landscape:text-[24px] text-center' : 'text-[13px] sm:text-[14px] text-end'}`}>{s.en}</span>
  </span>
);

const SaraVideoScenes: React.FC = () => {
  const [lang] = useExplainLang();
  const T = (ar: string, en: string) => (lang === 'en' ? en : ar);
  const rtl = lang !== 'en';
  const [idx, setIdxRaw] = useState<number | null>(null);
  const [ended, setEnded] = useState(false);
  const setIdx = (v: number | null | ((i: number | null) => number | null)) => { setEnded(false); setIdxRaw(v); };
  const [playing, setPlaying] = useState(false);
  const vref = useRef<HTMLVideoElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (idx === null) return;
    const v = vref.current;
    if (v) { v.currentTime = 0; v.play().then(() => setPlaying(true)).catch(() => setPlaying(false)); }
    listRef.current?.querySelector<HTMLElement>(`[data-scene-row="${idx}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [idx]);

  if (idx === null) {
    return (
      <div data-testid="sara-videos-gallery" className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5">
        <p className="mb-3 text-[13px] sm:text-[15px] font-bold text-slate-600">{T('اختاري موقفاً وشاهديه: الجملة تظهر بالعربي والإنجليزي وتسمعينها بالصوت.', 'Pick a situation: the phrase shows in Arabic and English and you hear both.')}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 landscape:grid-cols-4 lg:grid-cols-4 gap-3 sm:gap-4">
          {SARA_VIDEO_SCENES.map((s, i) => (
            <button key={s.id} type="button" data-testid={`sara-video-card-${s.id}`} onClick={() => setIdx(i)}
              className="group text-start rounded-2xl overflow-hidden bg-white border border-amber-200 shadow-sm hover:shadow-md hover:border-amber-400 transition-all active:scale-[0.98]">
              <span className="relative block aspect-video bg-slate-200">
                <img src={scenePoster(s)} alt="" loading="lazy" decoding="async" width={640} height={360} className="absolute inset-0 w-full h-full object-cover" />
                <span className="absolute inset-0 flex items-center justify-center"><span className="w-11 h-11 rounded-full bg-[#002147]/80 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform"><Play size={20} className="ms-0.5" fill="currentColor" /></span></span>
                <span className="absolute top-1.5 start-1.5 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-bold text-white">{T(s.placeAr, s.placeEn)}</span>
              </span>
              <span className="block px-2.5 py-2"><Phrase s={s} /></span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const s = SARA_VIDEO_SCENES[idx];
  const go = (d: number) => setIdx(i => (i === null ? 0 : (i + d + N) % N));
  const replay = () => { const v = vref.current; if (!v) return; v.currentTime = 0; setEnded(false); v.play().then(() => setPlaying(true)).catch(() => {}); };
  const toggle = () => { const v = vref.current; if (!v) return; if (v.paused) { if (ended) replay(); else v.play().then(() => setPlaying(true)).catch(() => {}); } else { v.pause(); setPlaying(false); } };
  const Prev = rtl ? ChevronRight : ChevronLeft;
  const Next = rtl ? ChevronLeft : ChevronRight;
  const ctl = 'inline-flex items-center justify-center gap-1 rounded-xl min-h-[44px] px-3 text-[13px] font-black transition-colors active:scale-95';

  return (
    <div data-testid="sara-videos-player" className="flex-1 min-h-0 overflow-y-auto landscape:overflow-hidden flex flex-col landscape:grid landscape:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
      <div className="shrink-0 landscape:min-h-0 flex flex-col bg-[#001a38]">
        <div className="relative w-full aspect-video landscape:aspect-auto landscape:flex-1 landscape:min-h-0 bg-black">
          <video key={s.id} ref={vref} data-testid="sara-video" src={sceneVideo(s)} poster={scenePoster(s)} playsInline preload="auto"
            onPlay={() => { setPlaying(true); setEnded(false); }} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setEnded(true); }} onClick={toggle}
            className="absolute inset-0 w-full h-full object-contain" />
          {ended && (
            <div className="absolute inset-0 flex items-center justify-center gap-3 bg-black/45">
              <button type="button" onClick={replay} className={`${ctl} bg-white text-[#002147]`}><RotateCcw size={16} />{T('أعيديه', 'Replay')}</button>
              <button type="button" onClick={() => go(1)} className={`${ctl} bg-[#C49E3A] text-[#002147]`}>{T('الموقف التالي', 'Next scene')}<Next size={16} /></button>
            </div>
          )}
        </div>
        <div data-testid="sara-video-controls" className="shrink-0 flex items-center gap-1.5 px-2 py-1.5">
          <button type="button" data-testid="sara-video-gallery" onClick={() => { vref.current?.pause(); setIdx(null); }} className={`${ctl} bg-white/10 text-white hover:bg-white/20`} aria-label={T('كل المواقف', 'All scenes')}><LayoutGrid size={16} /><span className="hidden sm:inline">{T('كل المواقف', 'All scenes')}</span></button>
          <span className="flex-1" />
          <button type="button" data-testid="sara-video-prev" onClick={() => go(-1)} className={`${ctl} bg-white/10 text-white hover:bg-white/20`} aria-label={T('السابق', 'Previous')}><Prev size={18} /><span className="hidden sm:inline">{T('السابق', 'Previous')}</span></button>
          <button type="button" data-testid="sara-video-replay" onClick={replay} className={`${ctl} bg-white/10 text-white hover:bg-white/20`} aria-label={T('إعادة', 'Replay')}><RotateCcw size={17} /></button>
          <button type="button" data-testid="sara-video-toggle" onClick={toggle} className={`${ctl} bg-[#C49E3A] text-[#002147] min-w-[52px]`} aria-label={playing ? T('إيقاف مؤقت', 'Pause') : T('تشغيل', 'Play')}>{playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}</button>
          <button type="button" data-testid="sara-video-next" onClick={() => go(1)} className={`${ctl} bg-white/10 text-white hover:bg-white/20`} aria-label={T('التالي', 'Next')}><span className="hidden sm:inline">{T('التالي', 'Next')}</span><Next size={18} /></button>
        </div>
      </div>
      <div className="landscape:min-h-0 landscape:overflow-y-auto p-3 sm:p-4 flex flex-col gap-3">
        <div data-testid="sara-video-caption" className="rounded-2xl bg-white border-2 border-[#C49E3A] px-4 py-3 text-center shadow-sm">
          <p className="text-[12px] font-bold text-slate-500 mb-1">{idx + 1} / {N} · {T(s.placeAr, s.placeEn)} · {s.who === 'mom' ? T('تقولها الأم', 'Mum says it') : T('تقولها البنت', 'The girl says it')}</p>
          <span dir="rtl" lang="ar" className="block font-black text-[#002147] leading-snug text-[30px] sm:text-[40px] landscape:text-[26px] lg:landscape:text-[38px]">{s.ar}</span>
          <span dir="ltr" lang="en" className="block font-bold text-[#8a6a12] leading-snug text-[20px] sm:text-[26px] landscape:text-[18px] lg:landscape:text-[24px]">{s.en}</span>
        </div>
        <div ref={listRef} className="grid gap-1.5" data-testid="sara-video-list">
          {SARA_VIDEO_SCENES.map((x, i) => (
            <button key={x.id} type="button" data-scene-row={i} onClick={() => setIdx(i)} aria-current={i === idx}
              className={`flex items-center gap-2.5 rounded-xl p-1.5 text-start border transition-colors ${i === idx ? 'bg-amber-50 border-[#C49E3A]' : 'bg-white border-slate-200 hover:border-amber-300'}`}>
              <img src={scenePoster(x)} alt="" loading="lazy" decoding="async" width={96} height={54} className="w-[72px] h-[41px] rounded-lg object-cover shrink-0" />
              <Phrase s={x} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default SaraVideoScenes;
