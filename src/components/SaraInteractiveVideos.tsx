/**
 * ✨ «الفيديو التفاعلي» branch of Sara's Videos section: two tracks (القواعد الحيّة · التهذيب وذوق الكلام),
 * each with a data-driven X/N counter (N = lessons in the track), then the on-screen interactive player.
 * Local only (additive key sara_interactive_videos_v1_<uid>); no Firestore, no XP.
 */
import React, { useState } from 'react';
import { Play } from 'lucide-react';
import { INTERACTIVE_TRACKS, KIND_LABEL, lessonById, lessonPoster, lessonsOf, type InteractiveTrack } from '../data/saraInteractiveVideos';
import { isLessonComplete, lessonStars, readInteractive, trackProgress, type InteractiveState } from '../lib/saraInteractiveProgress';
import { Stars } from './SaraVideoActivities';
import { SaraInteractiveVideoPlayer } from './SaraInteractiveVideoPlayer';

const SaraInteractiveVideos: React.FC<{ uid?: string; T: (ar: string, en: string) => string; rtl: boolean }> = ({ uid, T, rtl }) => {
  const [state, setState] = useState<InteractiveState>(() => readInteractive(uid));
  const [track, setTrack] = useState<InteractiveTrack>('grammar');
  const [cur, setCur] = useState<string | null>(null);
  const lesson = cur ? lessonById(cur) : undefined;

  if (lesson) {
    return <SaraInteractiveVideoPlayer key={lesson.id} lesson={lesson} uid={uid} T={T} rtl={rtl} state={state} onState={setState} onBack={() => { setState(readInteractive(uid)); setCur(null); }} onSelect={id => { const l = lessonById(id); if (l) setTrack(l.track); setCur(id); }} />;
  }
  const meta = INTERACTIVE_TRACKS.find(t => t.id === track)!;
  return (
    <div data-testid="siv-gallery" className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3 sm:p-5">
      <div className="mb-3 rounded-2xl bg-[#002147] text-white px-3 py-2.5 flex items-center gap-3">
        <span className="text-[28px] leading-none" aria-hidden>✨</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] sm:text-[16px] font-black text-amber-300">{T('الفيديو يوقف وأنتِ تجاوبين على الشاشة نفسها!', 'The video pauses and you answer right on the screen!')}</span>
          <span className="block text-[11.5px] sm:text-[12.5px] font-bold text-white/80">{T('3 تحديات ذهبية في كل مشهد · نجمة لكل تحدي · أخطاؤكِ تنزل في المراجعة الذكية', '3 golden challenges per scene · a star for each · mistakes go to Smart Review')}</span>
        </span>
      </div>
      <div role="tablist" aria-label={T('مسارات الفيديو التفاعلي', 'Interactive tracks')} className="mb-3 grid grid-cols-2 gap-2">
        {INTERACTIVE_TRACKS.map(t => {
          const p = trackProgress(state, t.id); const on = t.id === track;
          return (
            <button key={t.id} type="button" role="tab" aria-selected={on} data-testid={'siv-track-' + t.id} onClick={() => setTrack(t.id)}
              className={'min-w-0 rounded-2xl border-2 px-2.5 py-2 min-h-[56px] flex items-center gap-2 text-start transition-colors ' + (on ? 'bg-[#002147] border-[#C49E3A] text-white shadow' : 'bg-white border-amber-200 text-[#002147] hover:border-amber-400')}>
              <span className="text-[24px] leading-none" aria-hidden>{t.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] sm:text-[15px] font-black leading-tight">{T(t.ar, t.en)}</span>
                <span className={'block text-[11px] font-bold leading-tight truncate ' + (on ? 'text-amber-200' : 'text-slate-500')}>{T(t.subAr, t.subEn)}</span>
              </span>
              <span data-testid={'siv-track-count-' + t.id} className={'shrink-0 rounded-full px-2 py-0.5 text-[12px] font-black ' + (on ? 'bg-amber-400 text-[#002147]' : 'bg-amber-100 text-[#8a6a12]')}>{p.done}/{p.total}</span>
            </button>
          );
        })}
      </div>
      <div data-testid={'siv-lessons-' + track} role="tabpanel" aria-label={T(meta.ar, meta.en)} className="grid grid-cols-2 sm:grid-cols-3 landscape:grid-cols-5 lg:grid-cols-5 gap-3">
        {lessonsOf(track).map((l, i) => {
          const done = isLessonComplete(state, l);
          return (
            <button key={l.id} type="button" data-testid={'siv-card-' + l.id} onClick={() => setCur(l.id)}
              className="group text-start rounded-2xl overflow-hidden bg-white border border-amber-200 shadow-sm hover:shadow-md hover:border-amber-400 transition-all active:scale-[0.98] flex flex-col">
              <span className="relative block aspect-video bg-slate-200 shrink-0">
                <img src={lessonPoster(l)} alt="" loading="lazy" decoding="async" width={640} height={360} className="absolute inset-0 w-full h-full object-cover" />
                <span className="absolute inset-0 flex items-center justify-center"><span className="w-10 h-10 rounded-full bg-[#002147]/80 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform"><Play size={18} className="ms-0.5" fill="currentColor" /></span></span>
                <span className="absolute top-1.5 start-1.5 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-black text-white">{i + 1}/{lessonsOf(track).length}</span>
                {done && <span className="absolute top-1.5 end-1.5 rounded-full bg-emerald-500 px-2 py-0.5 text-[11px] font-black text-white">✓</span>}
                <span className="absolute bottom-1.5 inset-x-1.5 flex justify-center gap-1" dir="ltr">{l.checkpoints.map(c => <span key={c.id} title={T(KIND_LABEL[c.kind].ar, KIND_LABEL[c.kind].en)} className={'w-2.5 h-2.5 rounded-full border border-white ' + ((state.lessons[l.id]?.done || []).includes(c.id) ? 'bg-emerald-400' : 'bg-amber-400')} />)}</span>
              </span>
              <span className="block px-2.5 py-2">
                <span className="block text-[13.5px] sm:text-[14.5px] font-black text-[#002147] leading-snug">{l.icon} {T(l.titleAr, l.titleEn)}</span>
                <bdi dir="ltr" lang="en" className="mt-0.5 inline-block rounded-md bg-amber-100 px-1.5 text-[11.5px] font-black text-[#8a6a12]">{l.tag}</bdi>
                <span className="mt-0.5 flex items-center justify-between gap-1"><span dir="ltr" lang="en" className="min-w-0 truncate text-[11.5px] font-bold text-[#8a6a12]">{l.example}</span><Stars n={lessonStars(state, l.id)} size="text-[12px]" /></span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default SaraInteractiveVideos;
