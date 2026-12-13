/**
 * 🎬 مواقف بالفيديو — a gallery of short 3D-cartoon everyday situations inside Sara.
 * Category chips filter the gallery; tap a card → player with a big Arabic + English caption,
 * replay, previous / next (within the chosen category) and the scene list.
 * Tablet / phone landscape: two columns (video + caption/list), controls always on screen.
 * Clips load only when played (one <video> at a time); posters are small lazy images.
 * Local only: no Firestore reads or writes, no progress / XP.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, LayoutGrid, Pause, Play, RotateCcw, X } from 'lucide-react';
import { useExplainLang } from '../lib/explainLang';
import { SARA_VIDEO_SCENES, SCENE_CATEGORIES, SPEAKER_LABEL, sceneVideo, scenePoster, type SaraVideoScene, type SceneCategory } from '../data/saraVideoScenes';
import { masteryStars, pickChoices, readStars, saveSceneStars, type PracticeLang, type SceneStars, type StarsMap } from '../lib/saraVideoPractice';
import { readShadow, type ShadowMap } from '../lib/saraShadowing';
import SaraInteractiveVideos from './SaraInteractiveVideos';
import { takeVideosMode } from '../lib/saraInteractiveProgress';
import { OrderActivity, QuizActivity, RepeatActivity, RoleActivity, ShadowActivity, Stars, TouchActivity, sceneHasRole, type TouchSel, TouchMeaningInline, stopActivityAudio, type ActivityId } from './SaraVideoActivities';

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

const ACTIVITIES: { id: ActivityId; icon: string; ar: string; en: string }[] = [
  { id: 'shadow', icon: '🎙️', ar: 'قلّدي المشهد بصوتك', en: 'Shadow the scene' },
  { id: 'repeat', icon: '🎤', ar: 'ردّدي بعدي', en: 'Repeat after me' },
  { id: 'quiz', icon: '❓', ar: 'وش تقولين هنا؟', en: 'What would you say?' },
  { id: 'order', icon: '🧩', ar: 'رتّبي الكلمات', en: 'Order the words' },
  { id: 'touch', icon: '👆', ar: 'المسي الكلمة', en: 'Touch a word' },
  { id: 'role', icon: '🎭', ar: 'دوري أنا', en: 'My turn' },
];

const SaraVideoScenesClassic: React.FC<{ uid?: string }> = ({ uid }) => {
  const [lang] = useExplainLang();
  const T = (ar: string, en: string) => (lang === 'en' ? en : ar);
  const rtl = lang !== 'en';
  const [filter, setFilter] = useState<Filter>('all');
  const [cur, setCurRaw] = useState<string | null>(null);
  const [ended, setEnded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [stars, setStars] = useState<StarsMap>(() => readStars(uid));
  const [shadow, setShadow] = useState<ShadowMap>(() => readShadow(uid));
  // Portrait: the gallery and the player share one scroll container, so opening a clip kept the gallery's
  // scroll position and showed the list instead of the video. Always start the player at the top.
  const playerRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => { if (cur && playerRef.current) playerRef.current.scrollTop = 0; }, [cur]);
  const [activity, setActivity] = useState<ActivityId | null>(null);
  const [pLang, setPLang] = useState<PracticeLang>('ar');
  const [touchSel, setTouchSel] = useState<TouchSel>(null);
  const [quiz, setQuiz] = useState<{ choices: SaraVideoScene[]; ready: boolean; answered: boolean } | null>(null);
  const setCur = (id: string | null) => { stopActivityAudio(); setEnded(false); setActivity(null); setQuiz(null); setTouchSel(null); setCurRaw(id); };
  const award = (id: string, patch: SceneStars) => setStars(saveSceneStars(uid, id, patch));
  const mastered = SARA_VIDEO_SCENES.filter(x => masteryStars(stars[x.id]) === 3).length;
  const totalStars = SARA_VIDEO_SCENES.reduce((n, x) => n + masteryStars(stars[x.id]), 0);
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
        <div data-testid="sara-video-board" className="mb-3 flex items-center gap-3 rounded-2xl bg-[#002147] text-white px-3 py-2">
          <span className="text-[26px] leading-none" aria-hidden>⭐</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] sm:text-[16px] font-black text-amber-300">{T(`أتقنتِ ${mastered} من ${SARA_VIDEO_SCENES.length} موقفاً`, `Mastered ${mastered} of ${SARA_VIDEO_SCENES.length} scenes`)}</span>
            <span className="block text-[11px] sm:text-[12px] font-bold text-white/80">{T(`مجموع نجومكِ ${totalStars} · نجمة للمشاهدة، ونجمة للسؤال أو الترتيب، ونجمة للنطق`, `${totalStars} stars · one for watching, one for the quiz or word order, one for speaking`)}</span>
          </span>
          <span className="hidden sm:block w-28 h-2.5 rounded-full bg-white/15 overflow-hidden"><span className="block h-full bg-amber-400" style={{ width: `${(mastered / SARA_VIDEO_SCENES.length) * 100}%` }} /></span>
        </div>
        <div className="mb-3">{chips}</div>
        <div className="grid grid-cols-2 sm:grid-cols-3 landscape:grid-cols-4 lg:grid-cols-4 gap-3 sm:gap-4">
          {list.map(s => (
            <button key={s.id} type="button" data-testid={`sara-video-card-${s.id}`} onClick={() => setCur(s.id)}
              className="group text-start rounded-2xl overflow-hidden bg-white border border-amber-200 shadow-sm hover:shadow-md hover:border-amber-400 transition-all active:scale-[0.98] flex flex-col">
              <span className="relative block aspect-video bg-slate-200 shrink-0">
                <img src={scenePoster(s)} alt="" loading="lazy" decoding="async" width={640} height={360} className="absolute inset-0 w-full h-full object-cover" />
                <span className="absolute inset-0 flex items-center justify-center"><span className="w-11 h-11 rounded-full bg-[#002147]/80 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform"><Play size={20} className="ms-0.5" fill="currentColor" /></span></span>
                <span className="absolute top-1.5 start-1.5 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-bold text-white">{T(s.placeAr, s.placeEn)}</span>
                {masteryStars(stars[s.id]) > 0 && <span data-testid="sara-video-card-stars" className="absolute top-1.5 end-1.5 rounded-full bg-white/90 px-1.5 py-0.5"><Stars n={masteryStars(stars[s.id])} size="text-[12px]" /></span>}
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
  const open = (a: ActivityId) => {
    stopActivityAudio();
    const v = vref.current;
    if (a === 'quiz') {
      setQuiz({ choices: pickChoices(s, SARA_VIDEO_SCENES, x => x.lines[0].ar), ready: false, answered: false });
      if (v) { v.currentTime = 0; setEnded(false); v.play().then(() => setPlaying(true)).catch(() => { setQuiz(q => (q ? { ...q, ready: true } : q)); }); }
    } else { setQuiz(null); v?.pause(); }
    setActivity(a);
  };
  const closeActivity = () => { stopActivityAudio(); setActivity(null); setQuiz(null); setTouchSel(null); };
  const onTime = () => {
    const v = vref.current;
    if (v && activity === 'quiz' && quiz && !quiz.ready && !quiz.answered && v.currentTime >= 0.3) { v.pause(); setQuiz({ ...quiz, ready: true }); }
  };
  const acts = ACTIVITIES.filter(a => a.id !== 'role' || sceneHasRole(s));
  const curAct = ACTIVITIES.find(a => a.id === activity);
  const multi = s.lines.length > 1;

  return (
    <div ref={playerRef} data-testid="sara-videos-player" className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden landscape:overflow-hidden flex flex-col landscape:grid landscape:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] landscape:grid-rows-[auto_minmax(0,1fr)_auto]">
      <div className="shrink-0 landscape:min-h-0 flex flex-col bg-[#001a38] landscape:col-start-1 landscape:row-start-1 landscape:row-end-3">
        <div className="relative w-full aspect-video max-sm:portrait:max-h-[44vh] landscape:aspect-auto landscape:flex-1 landscape:min-h-0 bg-black">
          <video key={s.id} ref={vref} data-testid="sara-video" src={sceneVideo(s)} poster={scenePoster(s)} playsInline preload="metadata"
            onPlay={() => { setPlaying(true); setEnded(false); }} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setEnded(true); award(s.id, { watched: true }); }} onTimeUpdate={onTime} onClick={toggle}
            className="absolute inset-0 w-full h-full object-contain" />
          {activity === 'quiz' && quiz?.ready && !quiz.answered && <div className="absolute top-2 inset-x-0 flex justify-center pointer-events-none"><span className="rounded-full bg-[#002147]/90 text-amber-300 font-black text-[14px] px-4 py-1.5 shadow">⏸ {T('وش تقولين هنا؟', 'What would you say?')}</span></div>}
          {ended && (
            <div className="absolute inset-0 flex items-center justify-center gap-3 bg-black/45">
              <button type="button" onClick={replay} className={`${ctl} bg-white text-[#002147]`}><RotateCcw size={16} />{T('أعيديه', 'Replay')}</button>
              <button type="button" onClick={() => go(1)} className={`${ctl} bg-[#C49E3A] text-[#002147]`}>{T('الموقف التالي', 'Next scene')}<Next size={16} /></button>
            </div>
          )}
        </div>
        <div data-testid="sara-video-controls" className="shrink-0 flex items-center gap-1.5 px-2 py-1.5">
          <button type="button" data-testid="sara-video-gallery" onClick={() => { vref.current?.pause(); setCur(null); }} className={`${ctl} bg-white/10 text-white hover:bg-white/20`} aria-label={T('كل المواقف', 'All scenes')}><LayoutGrid size={16} /><span className="sv-ctl-label hidden sm:inline">{T('كل المواقف', 'All scenes')}</span></button>
          <span className="flex-1" />
          <button type="button" data-testid="sara-video-prev" onClick={() => go(-1)} className={`${ctl} bg-white/10 text-white hover:bg-white/20`} aria-label={T('السابق', 'Previous')}><Prev size={18} /><span className="sv-ctl-label hidden sm:inline">{T('السابق', 'Previous')}</span></button>
          <button type="button" data-testid="sara-video-replay" onClick={replay} className={`${ctl} bg-white/10 text-white hover:bg-white/20`} aria-label={T('إعادة', 'Replay')}><RotateCcw size={17} /></button>
          <button type="button" data-testid="sara-video-toggle" onClick={toggle} className={`${ctl} bg-[#C49E3A] text-[#002147] min-w-[52px]`} aria-label={playing ? T('إيقاف مؤقت', 'Pause') : T('تشغيل', 'Play')}>{playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}</button>
          <button type="button" data-testid="sara-video-next" onClick={() => go(1)} className={`${ctl} bg-white/10 text-white hover:bg-white/20`} aria-label={T('التالي', 'Next')}><span className="sv-ctl-label hidden sm:inline">{T('التالي', 'Next')}</span><Next size={18} /></button>
        </div>
      </div>
      <div className="landscape:contents p-3 sm:p-4 flex flex-col gap-3">
        {!activity && <div data-testid="sara-video-caption" className="shrink-0 landscape:col-start-2 landscape:row-start-1 landscape:mx-3 landscape:mt-3 rounded-2xl bg-white border-2 border-[#C49E3A] px-4 py-3 text-center shadow-sm">
          <p className="text-[12px] font-bold text-slate-500 mb-1">{pos + 1} / {list.length} · {catMeta ? `${catMeta.icon} ${T(catMeta.ar, catMeta.en)}` : ''} · {T(s.placeAr, s.placeEn)} · <Stars n={masteryStars(stars[s.id])} size="text-[14px]" />{shadow[s.id] ? <span data-testid="sv-shadow-badge" className="ms-1 whitespace-nowrap">· 🎙️ {shadow[s.id].best}/3</span> : null}</p>
          {s.lines.map((l, i) => (
            <div key={i} className={i > 0 ? 'mt-2 pt-2 border-t border-dashed border-amber-300' : ''}>
              <p className="text-[11px] font-black text-slate-400">{T(`${SPEAKER_LABEL[l.who].ar} تقول`, `${SPEAKER_LABEL[l.who].en} says`)}</p>
              <span dir="rtl" lang="ar" className={`block font-black leading-snug ${i > 0 ? 'text-[#0a5c8a]' : 'text-[#002147]'} ${multi ? 'text-[22px] sm:text-[30px] landscape:text-[19px] lg:landscape:text-[28px]' : 'text-[26px] sm:text-[36px] landscape:text-[22px] lg:landscape:text-[32px]'}`}>{l.ar}</span>
              <span dir="ltr" lang="en" className={`block font-bold text-[#8a6a12] leading-snug ${multi ? 'text-[16px] sm:text-[21px] landscape:text-[14px] lg:landscape:text-[19px]' : 'text-[18px] sm:text-[24px] landscape:text-[16px] lg:landscape:text-[22px]'}`}>{l.en}</span>
            </div>
          ))}
        </div>}
        <div data-testid="sara-video-activities" className="shrink-0 flex flex-wrap justify-center gap-1.5 landscape:col-span-2 landscape:row-start-3 landscape:px-3 landscape:pt-2 landscape:pb-2 landscape:bg-[#001a38]">
          {acts.map(a => (
            <button key={a.id} type="button" data-testid={`sv-open-${a.id}`} aria-pressed={activity === a.id} onClick={() => (activity === a.id ? closeActivity() : open(a.id))}
              className={`grow basis-[28%] sm:basis-auto landscape:grow-0 landscape:px-2 landscape:gap-1 min-w-0 inline-flex items-center justify-center gap-1 rounded-2xl min-h-[44px] px-1.5 py-1 text-[12.5px] sm:text-[13px] landscape:text-[12.5px] font-black leading-tight text-center border-2 transition-colors ${activity === a.id ? 'bg-[#C49E3A] border-[#C49E3A] text-[#002147]' : 'bg-white border-amber-300 text-[#002147] hover:border-amber-500'}`}>
              <span aria-hidden>{a.icon}</span>{T(a.ar, a.en)}
            </button>
          ))}
        </div>
        {activity && curAct && (
          <div data-testid="sara-video-activity" className="landscape:col-start-2 landscape:row-start-2 landscape:mx-3 landscape:my-3 rounded-2xl bg-[#fffaf0] border-2 border-[#C49E3A] p-3 landscape:flex-1 landscape:min-h-0 landscape:overflow-y-auto">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              {activity === 'touch' && touchSel && <TouchMeaningInline sel={touchSel} T={T} />}
              <p className={`flex-1 min-w-0 text-[15px] font-black text-[#002147] leading-tight${activity === 'touch' && touchSel ? ' sv-title-when-meaning' : ''}`}>{curAct.icon} {T(curAct.ar, curAct.en)}</p>
              <span className="sv-act-tools flex items-center gap-2 shrink-0 ms-auto">
              {(activity === 'repeat' || activity === 'order' || activity === 'role') && (
                <span className="inline-flex rounded-xl border border-slate-300 overflow-hidden shrink-0" role="group">
                  {(['ar', 'en'] as PracticeLang[]).map(l => <button key={l} type="button" data-testid={`sv-lang-${l}`} aria-pressed={pLang === l} onClick={() => setPLang(l)} className={`min-h-[36px] px-3 text-[13px] font-black ${pLang === l ? 'bg-[#002147] text-white' : 'bg-white text-slate-600'}`}>{l === 'ar' ? 'عربي' : 'English'}</button>)}
                </span>
              )}
              <button type="button" data-testid="sv-close-activity" onClick={closeActivity} className="shrink-0 w-10 h-10 rounded-xl bg-white border border-slate-300 flex items-center justify-center" aria-label={T('إغلاق النشاط', 'Close activity')}><X size={18} /></button>
              </span>
            </div>
            {activity === 'shadow' && <ShadowActivity key={s.id} scene={s} uid={uid} T={T} onStars={n => award(s.id, { repeat: n })} onSaved={setShadow} />}
            {activity === 'repeat' && <RepeatActivity key={s.id} scene={s} lang={pLang} T={T} onStars={n => award(s.id, { repeat: n })} />}
            {activity === 'quiz' && quiz && <QuizActivity key={s.id} scene={s} choices={quiz.choices} ready={quiz.ready} T={T} onAnswer={(ok, first) => { if (!ok) return; if (first) award(s.id, { quiz: true }); setQuiz(q => (q ? { ...q, answered: true } : q)); setTimeout(() => { vref.current?.play().catch(() => {}); }, 900); }} />}
            {activity === 'order' && <OrderActivity key={`${s.id}-${pLang}`} scene={s} lang={pLang} T={T} onSolved={() => award(s.id, { order: true })} />}
            {activity === 'touch' && <TouchActivity key={s.id} scene={s} T={T} sel={touchSel} onSel={setTouchSel} />}
            {activity === 'role' && <RoleActivity key={`${s.id}-${pLang}`} scene={s} lang={pLang} T={T} onStars={n => award(s.id, { role: n })} />}
          </div>
        )}
        <div ref={listRef} hidden={!!activity} className="relative grid content-start gap-1.5 landscape:col-start-2 landscape:row-start-2 landscape:mx-3 landscape:mt-3 landscape:mb-2 landscape:flex-1 landscape:min-h-0 landscape:overflow-y-auto landscape:pe-1" data-testid="sara-video-list">
          {list.map(x => (
            <button key={x.id} type="button" data-scene-row={x.id} onClick={() => setCur(x.id)} aria-current={x.id === s.id}
              className={`flex items-center gap-2.5 rounded-xl p-1.5 text-start border transition-colors ${x.id === s.id ? 'bg-amber-50 border-[#C49E3A]' : 'bg-white border-slate-200 hover:border-amber-300'}`}>
              <img src={scenePoster(x)} alt="" loading="lazy" decoding="async" width={96} height={54} className="w-[72px] h-[41px] rounded-lg object-cover shrink-0" />
              <Phrase s={x} />
              {masteryStars(stars[x.id]) > 0 && <span className="ms-auto shrink-0"><Stars n={masteryStars(stars[x.id])} size="text-[12px]" /></span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

type VideosMode = 'classic' | 'interactive';
/**
 * Videos section shell: «المواقف الـ50» (the original gallery/player above, unchanged) and
 * «الفيديو التفاعلي ✨» (on-screen interactive lessons). The hub shortcut can open it on the interactive tab.
 */
const SaraVideoScenes: React.FC<{ uid?: string }> = ({ uid }) => {
  const [lang] = useExplainLang();
  const T = (ar: string, en: string) => (lang === 'en' ? en : ar);
  const rtl = lang !== 'en';
  const [mode, setMode] = useState<VideosMode>(takeVideosMode);
  const tabs: { id: VideosMode; ar: string; en: string }[] = [
    { id: 'classic', ar: '🎬 المواقف الـ50', en: '🎬 The 50 scenes' },
    { id: 'interactive', ar: 'الفيديو التفاعلي ✨', en: 'Interactive video ✨' },
  ];
  return (
    <div data-testid="sara-videos-root" dir={rtl ? 'rtl' : 'ltr'} className="flex-1 min-h-0 flex flex-col">
      <div role="tablist" aria-label={T('أقسام الفيديو', 'Video sections')} className="shrink-0 flex gap-1.5 px-3 pt-2 pb-1.5 border-b border-amber-200 bg-[#fdfaf3]">
        {tabs.map(t => (
          <button key={t.id} type="button" role="tab" aria-selected={mode === t.id} data-testid={'sara-videos-mode-' + t.id} onClick={() => { stopActivityAudio(); setMode(t.id); }}
            className={'min-w-0 flex-1 sm:flex-none rounded-full min-h-[40px] px-4 text-[13px] sm:text-[14px] font-black border-2 transition-colors ' + (mode === t.id ? 'bg-[#002147] border-[#002147] text-amber-300 shadow' : 'bg-white border-amber-300 text-[#002147] hover:border-amber-500')}>
            {T(t.ar, t.en)}{t.id === 'interactive' && mode !== t.id ? <span className="ms-1.5 rounded-full bg-rose-500 text-white text-[10px] px-1.5 py-0.5 align-middle">{T('جديد', 'New')}</span> : null}
          </button>
        ))}
      </div>
      {mode === 'classic' ? <SaraVideoScenesClassic uid={uid} /> : <SaraInteractiveVideos uid={uid} T={T} rtl={rtl} />}
    </div>
  );
};

export default SaraVideoScenes;
