/**
 * 🎬 مواقف بالفيديو — a gallery of short 3D-cartoon everyday situations inside Sara.
 * Category chips filter the gallery; tap a card → player with a big Arabic + English caption,
 * replay, previous / next (within the chosen category) and the scene list.
 * Tablet / phone landscape: two columns (video + caption/list), controls always on screen.
 * Clips load only when played (one <video> at a time); posters are small lazy images.
 * Local only: no Firestore reads or writes, no progress / XP.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, LayoutGrid, Pause, Play, RotateCcw } from 'lucide-react';
import { useExplainLang } from '../lib/explainLang';
import { SARA_VIDEO_SCENES, SCENE_CATEGORIES, SPEAKER_LABEL, sceneVideo, scenePoster, type SaraVideoScene, type SceneCategory } from '../data/saraVideoScenes';

type Filter = 'all' | SceneCategory;

/** Compact phrase for cards and list rows (all lines of the scene). */
const Phrase: React.FC<{ s: SaraVideoScene }> = ({ s }) => (
  <span className="block min-w-0">
    {s.lines.map((l, i) => (
      <span key={i} className={`block ${i > 0 ? 'mt-1 pt-1 border-t border-dashed border-amber-200' : ''}`}>
        <span dir="rtl" lang="ar" className={`block font-black leading-snug text-[15px] sm:text-[17px] ${i > 0 ? 'text-[#0a5c8a]' : 'text-[#002147]'}`}>{l.ar}</span>
        <span dir="ltr" lang="en" className="block font-bold text-[#8a6a12] leading-snug text-[12px] sm:text-[13px] text-end">{l.en}</span>
      </span>
    ))}
  </span>
);

const SaraVideoScenes: React.FC = () => {
  const [lang] = useExplainLang();
  const T = (ar: string, en: string) => (lang === 'en' ? en : ar);
  const rtl = lang !== 'en';
  const [filter, setFilter] = useState<Filter>('all');
  const [cur, setCurRaw] = useState<string | null>(null);
  const [ended, setEnded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const setCur = (id: string | null) => { setEnded(false); setCurRaw(id); };
  const vref = useRef<HTMLVideoElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const list = useMemo(() => (filter === 'all' ? SARA_VIDEO_SCENES : SARA_VIDEO_SCENES.filter(s => s.cat === filter)), [filter]);
  const count = (c: Filter) => (c === 'all' ? SARA_VIDEO_SCENES.length : SARA_VIDEO_SCENES.filter(s => s.cat === c).length);

  useEffect(() => {
    if (!cur) return;
    const v = vref.current;
    if (v) { v.currentTime = 0; v.play().then(() => setPlaying(true)).catch(() => setPlaying(false)); }
    // Keep the current row in view inside the landscape list only (never scroll the page away from the video).
    const box = listRef.current; const row = box?.querySelector<HTMLElement>(`[data-scene-row="${cur}"]`);
    if (box && row && getComputedStyle(box).overflowY === 'auto' && box.scrollHeight > box.clientHeight) {
      const top = row.offsetTop - box.offsetTop;
      if (top < box.scrollTop || top + row.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTo({ top: Math.max(0, top - 6) });
    }
  }, [cur]);

  const chips = (
    <div data-testid="sara-video-chips" className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 [scrollbar-width:none]">
      {(['all', ...SCENE_CATEGORIES.map(c => c.id)] as Filter[]).map(c => {
        const meta = SCENE_CATEGORIES.find(x => x.id === c);
        const on = filter === c;
        return (
          <button key={c} type="button" data-testid={`sara-video-chip-${c}`} aria-pressed={on} onClick={() => setFilter(c)}
            className={`shrink-0 inline-flex items-center gap-1 rounded-full min-h-[40px] px-3.5 text-[13px] sm:text-[14px] font-black border transition-colors ${on ? 'bg-[#002147] text-white border-[#002147]' : 'bg-white text-slate-700 border-amber-300 hover:border-amber-500'}`}>
            {meta ? <span aria-hidden>{meta.icon}</span> : null}{meta ? T(meta.ar, meta.en) : T('الكل', 'All')}
            <span className={`text-[11px] font-bold ${on ? 'text-amber-300' : 'text-slate-400'}`}>{count(c)}</span>
          </button>
        );
      })}
    </div>
  );

  if (!cur) {
    return (
      <div data-testid="sara-videos-gallery" className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3 sm:p-5">
        <p className="mb-2 text-[13px] sm:text-[15px] font-bold text-slate-600">{T('اختاري موقفاً وشاهديه: الجملة تظهر بالعربي والإنجليزي وتسمعينها بالصوت.', 'Pick a situation: the phrase shows in Arabic and English and you hear both.')}</p>
        <div className="mb-3">{chips}</div>
        <div className="grid grid-cols-2 sm:grid-cols-3 landscape:grid-cols-4 lg:grid-cols-4 gap-3 sm:gap-4">
          {list.map(s => (
            <button key={s.id} type="button" data-testid={`sara-video-card-${s.id}`} onClick={() => setCur(s.id)}
              className="group text-start rounded-2xl overflow-hidden bg-white border border-amber-200 shadow-sm hover:shadow-md hover:border-amber-400 transition-all active:scale-[0.98] flex flex-col">
              <span className="relative block aspect-video bg-slate-200 shrink-0">
                <img src={scenePoster(s)} alt="" loading="lazy" decoding="async" width={640} height={360} className="absolute inset-0 w-full h-full object-cover" />
                <span className="absolute inset-0 flex items-center justify-center"><span className="w-11 h-11 rounded-full bg-[#002147]/80 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform"><Play size={20} className="ms-0.5" fill="currentColor" /></span></span>
                <span className="absolute top-1.5 start-1.5 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-bold text-white">{T(s.placeAr, s.placeEn)}</span>
                {s.lines.length > 1 && <span className="absolute bottom-1.5 end-1.5 rounded-full bg-[#C49E3A] px-2 py-0.5 text-[10px] font-black text-[#002147]">{T('حوار', 'Dialogue')}</span>}
              </span>
              <span className="block px-2.5 py-2"><Phrase s={s} /></span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const pos = Math.max(0, list.findIndex(x => x.id === cur));
  const s = list[pos] || SARA_VIDEO_SCENES.find(x => x.id === cur)!;
  const go = (d: number) => setCur(list[(pos + d + list.length) % list.length].id);
  const replay = () => { const v = vref.current; if (!v) return; v.currentTime = 0; setEnded(false); v.play().then(() => setPlaying(true)).catch(() => {}); };
  const toggle = () => { const v = vref.current; if (!v) return; if (v.paused) { if (ended) replay(); else v.play().then(() => setPlaying(true)).catch(() => {}); } else { v.pause(); setPlaying(false); } };
  const Prev = rtl ? ChevronRight : ChevronLeft;
  const Next = rtl ? ChevronLeft : ChevronRight;
  const ctl = 'inline-flex items-center justify-center gap-1 rounded-xl min-h-[44px] px-3 text-[13px] font-black transition-colors active:scale-95';
  const catMeta = SCENE_CATEGORIES.find(c => c.id === s.cat);
  const multi = s.lines.length > 1;

  return (
    <div data-testid="sara-videos-player" className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden landscape:overflow-hidden flex flex-col landscape:grid landscape:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
      <div className="shrink-0 landscape:min-h-0 flex flex-col bg-[#001a38]">
        <div className="relative w-full aspect-video landscape:aspect-auto landscape:flex-1 landscape:min-h-0 bg-black">
          <video key={s.id} ref={vref} data-testid="sara-video" src={sceneVideo(s)} poster={scenePoster(s)} playsInline preload="metadata"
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
          <button type="button" data-testid="sara-video-gallery" onClick={() => { vref.current?.pause(); setCur(null); }} className={`${ctl} bg-white/10 text-white hover:bg-white/20`} aria-label={T('كل المواقف', 'All scenes')}><LayoutGrid size={16} /><span className="hidden sm:inline">{T('كل المواقف', 'All scenes')}</span></button>
          <span className="flex-1" />
          <button type="button" data-testid="sara-video-prev" onClick={() => go(-1)} className={`${ctl} bg-white/10 text-white hover:bg-white/20`} aria-label={T('السابق', 'Previous')}><Prev size={18} /><span className="hidden sm:inline">{T('السابق', 'Previous')}</span></button>
          <button type="button" data-testid="sara-video-replay" onClick={replay} className={`${ctl} bg-white/10 text-white hover:bg-white/20`} aria-label={T('إعادة', 'Replay')}><RotateCcw size={17} /></button>
          <button type="button" data-testid="sara-video-toggle" onClick={toggle} className={`${ctl} bg-[#C49E3A] text-[#002147] min-w-[52px]`} aria-label={playing ? T('إيقاف مؤقت', 'Pause') : T('تشغيل', 'Play')}>{playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}</button>
          <button type="button" data-testid="sara-video-next" onClick={() => go(1)} className={`${ctl} bg-white/10 text-white hover:bg-white/20`} aria-label={T('التالي', 'Next')}><span className="hidden sm:inline">{T('التالي', 'Next')}</span><Next size={18} /></button>
        </div>
      </div>
      <div className="landscape:min-h-0 landscape:overflow-hidden p-3 sm:p-4 flex flex-col gap-3">
        <div data-testid="sara-video-caption" className="shrink-0 rounded-2xl bg-white border-2 border-[#C49E3A] px-4 py-3 text-center shadow-sm">
          <p className="text-[12px] font-bold text-slate-500 mb-1">{pos + 1} / {list.length} · {catMeta ? `${catMeta.icon} ${T(catMeta.ar, catMeta.en)}` : ''} · {T(s.placeAr, s.placeEn)}</p>
          {s.lines.map((l, i) => (
            <div key={i} className={i > 0 ? 'mt-2 pt-2 border-t border-dashed border-amber-300' : ''}>
              <p className="text-[11px] font-black text-slate-400">{T(`${SPEAKER_LABEL[l.who].ar} تقول`, `${SPEAKER_LABEL[l.who].en} says`)}</p>
              <span dir="rtl" lang="ar" className={`block font-black leading-snug ${i > 0 ? 'text-[#0a5c8a]' : 'text-[#002147]'} ${multi ? 'text-[22px] sm:text-[30px] landscape:text-[19px] lg:landscape:text-[28px]' : 'text-[26px] sm:text-[36px] landscape:text-[22px] lg:landscape:text-[32px]'}`}>{l.ar}</span>
              <span dir="ltr" lang="en" className={`block font-bold text-[#8a6a12] leading-snug ${multi ? 'text-[16px] sm:text-[21px] landscape:text-[14px] lg:landscape:text-[19px]' : 'text-[18px] sm:text-[24px] landscape:text-[16px] lg:landscape:text-[22px]'}`}>{l.en}</span>
            </div>
          ))}
        </div>
        <div ref={listRef} className="relative grid content-start gap-1.5 landscape:flex-1 landscape:min-h-0 landscape:overflow-y-auto landscape:pe-1" data-testid="sara-video-list">
          {list.map(x => (
            <button key={x.id} type="button" data-scene-row={x.id} onClick={() => setCur(x.id)} aria-current={x.id === s.id}
              className={`flex items-center gap-2.5 rounded-xl p-1.5 text-start border transition-colors ${x.id === s.id ? 'bg-amber-50 border-[#C49E3A]' : 'bg-white border-slate-200 hover:border-amber-300'}`}>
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
