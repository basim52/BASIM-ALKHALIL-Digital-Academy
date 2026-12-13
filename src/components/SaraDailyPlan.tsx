/**
 * 🗓️ «خطة اليوم» الذكية — card at the top of Sara's «ابدأ اليوم» hub + a guided 3-step runner (~10 minutes):
 * 1) watch one 3D situation clip (and shadow it), 2) 3-word smart review, 3) one quick fill-the-blank.
 * Tracks today's steps (0/3 → 3/3) and a day streak (sara_daily_plan_v1_<uid>). Local only, no XP / Firestore.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft, ChevronRight, Flame, Play, Volume2, X } from 'lucide-react';
import { SARA_VIDEO_SCENES, SPEAKER_LABEL, sceneVideo, scenePoster } from '../data/saraVideoScenes';
import { buildBlankExercise, DAILY_STEPS, liveStreak, markDailyStep, stepsDone, todayPlan, type DailyPlanDay, type DailyPlanStore, type DailyStep } from '../lib/saraDailyPlan';
import { logMistakeWords, sceneWords } from '../lib/saraSpacedRepetition';
import { lineAudioUrl, saveSceneStars } from '../lib/saraVideoPractice';
import { playClip, ShadowActivity, stopActivityAudio } from './SaraVideoActivities';
import { SrsReviewSession, useSaraUi } from './SaraSmartReviewModal';

const STEP_META: Record<DailyStep, { icon: string; ar: string; en: string; min: number }> = {
  video: { icon: '🎬', ar: 'شاهد موقف وشارك', en: 'Watch & join in', min: 4 },
  review: { icon: '🧠', ar: 'مراجعة 3 كلمات', en: 'Review 3 words', min: 3 },
  exercise: { icon: '✏️', ar: 'تمرين سريع', en: 'Quick exercise', min: 3 },
};

const useToday = (uid?: string, open?: boolean) => {
  const [state, setState] = useState<{ store: DailyPlanStore; day: DailyPlanDay }>(() => todayPlan(uid));
  useEffect(() => { setState(todayPlan(uid)); }, [uid, open]);
  return [state, setState] as const;
};

export const SaraDailyPlanModal: React.FC<{ isOpen: boolean; onClose: () => void; uid?: string; notebookWords?: string[]; isRtl?: boolean; onChange?: () => void }> = ({ isOpen, onClose, uid, notebookWords, isRtl, onChange }) => {
  const { rtl, T } = useSaraUi(isRtl);
  const [{ store, day }, setPlan] = useToday(uid, isOpen);
  const firstOpen = DAILY_STEPS.find(k => !day.steps[k]);
  const [step, setStep] = useState<DailyStep | 'done'>(firstOpen || 'done');
  useEffect(() => { if (isOpen) { const t = todayPlan(uid).day; setStep(DAILY_STEPS.find(k => !t.steps[k]) || 'done'); } }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  const scene = SARA_VIDEO_SCENES.find(s => s.id === day.sceneId) || SARA_VIDEO_SCENES[0];
  const [watched, setWatched] = useState(false);
  const [shadowOpen, setShadowOpen] = useState(false);
  const [justFinished, setJustFinished] = useState(false);
  const ex = useMemo(() => buildBlankExercise(scene, Number(day.date.replace(/-/g, '')) % 97 + 1), [scene, day.date]);
  const [pick, setPick] = useState<string | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  const vref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => () => stopActivityAudio(), []);
  if (!isOpen) return null;

  const mark = (k: DailyStep) => { const r = markDailyStep(uid, k); setPlan({ store: r.store, day: r.day }); if (r.justFinished) setJustFinished(true); onChange?.(); };
  const goNext = (k: DailyStep) => { mark(k); const t = todayPlan(uid).day; setStep(DAILY_STEPS.find(x => !t.steps[x]) || 'done'); vref.current?.pause(); stopActivityAudio(); };
  const close = () => { stopActivityAudio(); vref.current?.pause(); onClose(); };
  const done = stepsDone(day);
  const streak = liveStreak(store);
  const Next = rtl ? ChevronLeft : ChevronRight;
  const lineIdx = Math.max(0, scene.lines.findIndex(l => l.en === ex.line));

  const node = (
    <div className="fixed inset-0 z-[240] bg-slate-950/70 flex items-stretch sm:items-center justify-center sm:p-3" dir={rtl ? 'rtl' : 'ltr'} data-testid="sara-daily-plan-modal">
      <div className="w-full max-w-5xl h-[100dvh] sm:h-auto sm:max-h-[96dvh] bg-[#fdfaf3] sm:rounded-3xl shadow-2xl sm:border-2 border-[#C49E3A] flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center gap-2 px-3 py-2 bg-[#002147] text-white">
          <span className="text-lg" aria-hidden>🗓️</span>
          <p className="flex-1 min-w-0 text-[14px] font-black truncate">{T('خطة اليوم · 10 دقائق', "Today's plan · 10 minutes")}</p>
          <span data-testid="daily-plan-modal-progress" className="text-[12px] font-black text-amber-300">{done}/3</span>
          <span className="inline-flex items-center gap-0.5 text-[12px] font-black text-orange-300"><Flame size={14} />{streak}</span>
          <button type="button" data-testid="daily-plan-close" onClick={close} className="p-1.5 rounded-lg hover:bg-white/10" aria-label={T('إغلاق', 'Close')}><X size={18} /></button>
        </div>
        <div className="shrink-0 grid grid-cols-3 gap-1 px-2 py-1.5 bg-white border-b border-amber-200">
          {DAILY_STEPS.map((k, i) => (
            <button key={k} type="button" data-testid={'daily-plan-tab-' + k} aria-current={step === k} onClick={() => setStep(k)}
              className={'min-h-[38px] rounded-xl px-1 text-[11.5px] sm:text-[12.5px] font-black leading-tight border flex items-center justify-center gap-1 ' + (step === k ? 'bg-[#002147] text-amber-300 border-[#002147]' : day.steps[k] ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-white text-slate-600 border-slate-200')}>
              {day.steps[k] ? <Check size={14} /> : <span>{i + 1}.</span>}<span aria-hidden>{STEP_META[k].icon}</span><span className="truncate">{T(STEP_META[k].ar, STEP_META[k].en)}</span>
            </button>
          ))}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-2.5 sm:p-3">
          {step === 'video' && (
            <div data-testid="daily-plan-step-video" className="grid gap-2.5 landscape:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] landscape:items-start">
              <div className="rounded-2xl overflow-hidden bg-black">
                <div className="relative w-full aspect-video max-sm:portrait:max-h-[40vh] landscape:max-h-[calc(100dvh-170px)]">
                  <video ref={vref} data-testid="daily-plan-video" src={sceneVideo(scene)} poster={scenePoster(scene)} playsInline preload="metadata" controls
                    onPlay={() => setWatched(true)} onError={() => setWatched(true)} onEnded={() => { setWatched(true); saveSceneStars(uid, scene.id, { watched: true }); }}
                    className="absolute inset-0 w-full h-full object-contain" />
                </div>
              </div>
              <div className="space-y-2">
                <div className="rounded-2xl bg-white border-2 border-[#C49E3A] px-3 py-2 text-center">
                  <p className="text-[11.5px] font-bold text-slate-500">{T('موقف اليوم: ' + scene.placeAr, "Today's scene: " + scene.placeEn)}</p>
                  {scene.lines.map((l, i) => (
                    <div key={i} className={i ? 'mt-1.5 pt-1.5 border-t border-dashed border-amber-300' : ''}>
                      <p className="text-[10.5px] font-black text-slate-400">{T(SPEAKER_LABEL[l.who].ar, SPEAKER_LABEL[l.who].en)}</p>
                      <p dir="ltr" lang="en" className="text-[17px] sm:text-[19px] font-black text-[#002147] leading-snug">{l.en}</p>
                      <p dir="rtl" lang="ar" className="text-[13px] font-bold text-[#8a6a12]">{l.ar}</p>
                    </div>
                  ))}
                </div>
                {!shadowOpen
                  ? <button type="button" data-testid="daily-plan-shadow-open" onClick={() => { vref.current?.pause(); setShadowOpen(true); }} className="w-full min-h-[44px] rounded-2xl bg-amber-100 border-2 border-amber-300 text-[#002147] font-black text-[13px]">🎙️ {T('شارك: قلّد المشهد بصوتك', 'Join in: shadow the scene')}</button>
                  : <div className="rounded-2xl bg-[#fffaf0] border-2 border-[#C49E3A] p-2.5"><ShadowActivity key={scene.id} scene={scene} uid={uid} T={T} onStars={n => { setWatched(true); saveSceneStars(uid, scene.id, { repeat: n }); }} /></div>}
                {!watched && <p className="text-[11.5px] font-bold text-slate-500 text-center">{T('شغّل المقطع أولاً، بعدها ينفتح زر التالي.', 'Play the clip first, then Next unlocks.')}</p>}
              </div>
            </div>
          )}
          {step === 'review' && (
            <div data-testid="daily-plan-step-review" className="max-w-xl mx-auto">
              <p className="text-[12.5px] font-bold text-slate-600 mb-2 text-center">{T('3 كلمات من دفترك أو من أخطائك أو من موقف اليوم: اسمعها، تذكّر معناها، وقيّم نفسك.', '3 words from your notebook, your mistakes or today’s clip: hear, recall, rate yourself.')}</p>
              {day.steps.review
                ? <p data-testid="daily-plan-review-done" className="text-center text-[14px] font-black text-emerald-700 py-3">✓ {T('خلصت مراجعة اليوم', "Today's review is done")}</p>
                : <SrsReviewSession uid={uid} count={3} compact notebookWords={notebookWords} isRtl={rtl} extraWords={sceneWords(scene.id)} onDone={() => mark('review')} />}
            </div>
          )}
          {step === 'exercise' && (
            <div data-testid="daily-plan-step-exercise" className="max-w-xl mx-auto space-y-2.5">
              <p className="text-[12.5px] font-black text-[#C49E3A] text-center">{T('أكمل الجملة من موقف اليوم:', "Complete the sentence from today's scene:")}</p>
              <div className="rounded-2xl bg-white border-2 border-amber-300 p-3 text-center">
                <p dir="ltr" lang="en" data-testid="daily-plan-blank" className="text-[19px] sm:text-[21px] font-black text-[#002147] leading-snug">
                  {ex.before} <span className={'inline-block min-w-[70px] border-b-4 px-1 ' + (pick === ex.answer ? 'border-emerald-500 text-emerald-700' : 'border-[#C49E3A] text-transparent')}>{pick === ex.answer ? ex.answer : '____'}</span>{/^[.,!?;:]/.test(ex.after) ? '' : ' '}{ex.after}
                </p>
                <button type="button" data-testid="daily-plan-blank-listen" onClick={() => void playClip(lineAudioUrl(scene.id, lineIdx, 'en'), ex.line, 'en')} className="mt-1.5 inline-flex items-center gap-1 rounded-xl min-h-[36px] px-3 bg-amber-100 border border-amber-300 text-[#002147] text-[12px] font-black"><Volume2 size={14} />{T('اسمع الجملة', 'Hear the sentence')}</button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {ex.options.map(o => {
                  const isWrong = wrong.includes(o); const ok = pick === ex.answer && o === ex.answer;
                  return <button key={o} type="button" dir="ltr" data-testid={'daily-plan-opt-' + o.toLowerCase().replace(/[^a-z]/g, '')} disabled={pick === ex.answer || isWrong}
                    onClick={() => { setPick(o); if (o.toLowerCase() === ex.answer.toLowerCase()) { mark('exercise'); void playClip(lineAudioUrl(scene.id, lineIdx, 'en'), ex.line, 'en'); } else { setWrong(w => [...w, o]); logMistakeWords(uid, [ex.answer], ex.line); } }}
                    className={'min-h-[48px] rounded-2xl border-2 text-[15px] font-black ' + (ok ? 'bg-emerald-100 border-emerald-500 text-emerald-800' : isWrong ? 'bg-rose-50 border-rose-300 text-rose-400 line-through' : 'bg-white border-slate-200 text-[#002147]')}>{o}</button>;
                })}
              </div>
              {wrong.length > 0 && pick !== ex.answer && <p className="text-center text-[12px] font-black text-rose-600">{T('قريب! جرّب كلمة ثانية — وأضفنا الكلمة لمراجعتك الذكية.', 'Close! Try another word — we added it to your smart review.')}</p>}
              {pick === ex.answer && <p data-testid="daily-plan-ex-ok" className="text-center text-[14px] font-black text-emerald-700">🌟 {T('صح! الحين قلها بصوت عالٍ مع سارة.', 'Correct! Now say it aloud with Sara.')}</p>}
            </div>
          )}
          {step === 'done' && (
            <div data-testid="daily-plan-done" className="flex flex-col items-center justify-center text-center gap-2 py-6">
              <p className="text-5xl">🎉</p>
              <p className="text-[18px] font-black text-[#002147]">{T('خلّصت خطة اليوم! 3/3', 'You finished today’s plan! 3/3')}</p>
              <p data-testid="daily-plan-done-streak" className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 text-orange-800 px-3 py-1 text-[14px] font-black"><Flame size={16} />{T('سلسلة الأيام: ' + streak + (streak === 1 ? ' يوم' : ' أيام'), 'Day streak: ' + streak + (streak === 1 ? ' day' : ' days'))}</p>
              <p className="text-[12.5px] font-bold text-slate-600">{justFinished ? T('ارجع بكرة عشان تكبر سلسلتك 🔥', 'Come back tomorrow to grow your streak 🔥') : T('موعدنا بكرة مع موقف جديد ✨', 'See you tomorrow with a new scene ✨')}</p>
            </div>
          )}
        </div>

        <div className="shrink-0 flex items-center gap-2 px-3 py-2 bg-white border-t border-amber-200 pb-safe">
          {step === 'done'
            ? <button type="button" data-testid="daily-plan-finish" onClick={close} className="flex-1 min-h-[46px] rounded-2xl bg-[#C49E3A] text-[#002147] font-black text-[14px]">{T('تم 👍', 'Done 👍')}</button>
            : <>
                <span className="text-[11.5px] font-bold text-slate-500 hidden sm:inline">{T('≈ ' + STEP_META[step].min + ' دقائق', '≈ ' + STEP_META[step].min + ' min')}</span>
                <span className="flex-1" />
                <button type="button" data-testid="daily-plan-next" disabled={(step === 'video' && !watched && !day.steps.video) || (step === 'review' && !day.steps.review) || (step === 'exercise' && !day.steps.exercise)}
                  onClick={() => goNext(step)} className="min-h-[46px] min-w-[150px] rounded-2xl bg-[#002147] text-amber-300 font-black text-[14px] inline-flex items-center justify-center gap-1 disabled:opacity-40">
                  {step === 'exercise' || DAILY_STEPS.filter(k => !day.steps[k] && k !== step).length === 0 ? T('إنهاء الخطة', 'Finish plan') : T('الخطوة التالية', 'Next step')}<Next size={18} />
                </button>
              </>}
        </div>
      </div>
    </div>
  );
  return createPortal(node, document.body);
};

/** The card at the top of «ابدأ اليوم والاتصال». */
export const SaraDailyPlanCard: React.FC<{ uid?: string; notebookWords?: string[]; isRtl?: boolean }> = ({ uid, notebookWords, isRtl }) => {
  const { rtl, T } = useSaraUi(isRtl);
  const [open, setOpen] = useState(false);
  const [{ store, day }, setPlan] = useToday(uid, open);
  const done = stepsDone(day);
  const streak = liveStreak(store);
  const scene = SARA_VIDEO_SCENES.find(s => s.id === day.sceneId) || SARA_VIDEO_SCENES[0];
  const all = done === 3;
  return (
    <div data-testid="sara-daily-plan-card" className={'relative overflow-hidden rounded-3xl border-2 shadow-md ' + (all ? 'border-emerald-400 bg-gradient-to-l from-emerald-800 to-[#002147]' : 'border-[#C49E3A] bg-gradient-to-l from-[#002147] to-[#0a2d5c]') + ' text-white p-3 sm:p-4'}>
      <div className="flex items-start gap-3">
        <button type="button" onClick={() => setOpen(true)} className="relative shrink-0 w-[96px] sm:w-[128px] aspect-video rounded-xl overflow-hidden bg-black/40 border border-white/20" aria-label={T('افتح موقف اليوم', "Open today's scene")}>
          <img src={scenePoster(scene)} alt="" loading="lazy" decoding="async" width={320} height={180} className="w-full h-full object-cover" />
          <span className="absolute inset-0 flex items-center justify-center"><span className="w-8 h-8 rounded-full bg-[#002147]/80 flex items-center justify-center"><Play size={15} fill="currentColor" /></span></span>
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="text-[16px] sm:text-[18px] font-black text-amber-300">🗓️ {T('خطة اليوم الذكية', "Today's smart plan")}</p>
            <span className="text-[11px] font-bold text-white/70">{T('≈ 10 دقائق · 3 خطوات', '≈ 10 min · 3 steps')}</span>
            <span data-testid="sara-daily-plan-streak" className="ms-auto inline-flex items-center gap-1 rounded-full bg-orange-500/20 border border-orange-300/50 px-2 py-0.5 text-[12px] font-black text-orange-200"><Flame size={13} />{T('سلسلة الأيام ' + streak, 'Streak ' + streak)}</span>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {DAILY_STEPS.map((k, i) => (
              <span key={k} className={'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-black border ' + (day.steps[k] ? 'bg-emerald-500/25 border-emerald-300 text-emerald-100' : 'bg-white/10 border-white/20 text-white/85')}>
                {day.steps[k] ? <Check size={12} /> : <span>{i + 1}</span>}<span aria-hidden>{STEP_META[k].icon}</span>{T(STEP_META[k].ar, STEP_META[k].en)}
              </span>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span className="flex-1 h-2 rounded-full bg-white/15 overflow-hidden"><span className="block h-full bg-amber-400 transition-all" style={{ width: (done / 3) * 100 + '%' }} /></span>
            <span data-testid="sara-daily-plan-progress" className="text-[12px] font-black text-amber-300">{done}/3</span>
          </div>
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {all && <p data-testid="sara-daily-plan-complete" className="flex-1 min-w-[160px] text-[13px] font-black text-emerald-200">🎉 {T('أحسنت! خلّصت خطة اليوم، نشوفك بكرة 🔥', 'Great job! Today’s plan is done — see you tomorrow 🔥')}</p>}
        <button type="button" data-testid="sara-daily-plan-start" onClick={() => setOpen(true)} className={'min-h-[44px] px-5 rounded-2xl font-black text-[14px] ' + (all ? 'bg-white/15 border border-white/30 text-white' : 'bg-[#C49E3A] text-[#002147] flex-1 sm:flex-none')}>
          {all ? T('راجع خطة اليوم', "Review today's plan") : done ? T('كمّل خطة اليوم (' + done + '/3)', 'Continue today’s plan (' + done + '/3)') : T('▶ ابدأ درس اليوم', "▶ Start today's lesson")}
        </button>
      </div>
      <SaraDailyPlanModal isOpen={open} onClose={() => { setOpen(false); setPlan(todayPlan(uid)); }} uid={uid} notebookWords={notebookWords} isRtl={rtl} onChange={() => setPlan(todayPlan(uid))} />
    </div>
  );
};
export default SaraDailyPlanCard;
