import { BidiText } from './BidiText';
import { SpellingExercise } from './SpellingExercise';
import { spellingItemsFor } from '../lib/spelling';
import { useT } from '../lib/explainLang';
import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Volume2, Square, CheckCircle2, XCircle, ArrowRight } from 'lucide-react';
import { readTutorUnlocked, saveTutorUnlocked, syncTutorUnlocked } from '../lib/tutorProgress';
import { TtsDebugOverlay, longPressDebug } from './TtsDebugOverlay';
import { saraNarrate, saraStopNarrator, saraUnlockNarrator, saraLastReason } from './SaraTrackPlayer';
import { toToolCalls } from '../lib/boardActions';
import { personaById } from '../data/saraBoardPersonas';
import TutorConversation from './TutorConversation';
import SaraLessonMap from './SaraLessonMap';
import { teacherMapStyle } from '../lib/saraLessonMap';
import KidsCardBoard from './KidsCardBoard';
import LinaPictureLesson from './LinaPictureLesson';
import { useLandscapeSplit } from '../lib/useLandscapeSplit';
import { picTotal, LINA_CLASSES, linaClassDone, linaClassOf, type LinaClass } from '../data/tutorTracks/lina';
import { ROSELINA_UNITS, roselinaLevelOf, roselinaPassMark } from '../data/tutorTracks/roselina';
import LinaClassStory, { linaStorySeen } from './LinaClassStory';
import { mapNodeOpen } from '../lib/saraLessonMap';
import ExplainLangToggle from './ExplainLangToggle';
import { useExplainLang, useLessonView, englishLessonAsync } from '../lib/explainLang';
import type { TutorTrack, TutorLesson } from '../data/tutorTracks';
import type { SaraChoiceQuestion } from '../data/saraTracks/foundations';
import { normalizeChoice } from '../lib/choiceQuestion';
import { useBoardNextTransition, boardDrawMs, ExercisesDoneCue, LessonSteps } from './BoardNextTransition';
import { extractLessonItems } from '../lib/repeatPractice';
import type { RepeatTeacher } from './SaraRepeatPractice';
import LamaListenPick from './lama/LamaListenPick';
import LamaTraceLetter from './lama/LamaTraceLetter';
import LamaPic from './lama/LamaPic';
import { LAMA_TRACK_ID, lamaListenItems, lamaTraceLetters, lamaTraceWord, lamaCardPic, lamaEmojiPic } from '../data/tutorTracks/lamaPhase1';
const TutorTldrawBoard = lazy(() => import('./TutorTldrawBoard'));
const SaraRepeatPractice = lazy(() => import('./SaraRepeatPractice'));

const saveUnlocked = saveTutorUnlocked;
export { readTutorUnlocked };

type Step = { k: 'board' } | { k: 'listen'; i: number } | { k: 'trace'; i: number } | { k: 'explain' } | { k: 'check' } | { k: 'ex'; i: number } | { k: 'spell'; i: number } | { k: 'done' };

const useVoice = (voice: string) => {
  const [st, setSt] = useState<'idle' | 'loading' | 'failed' | 'blocked'>('idle');
  useEffect(() => () => saraStopNarrator(), []);
  return {
    st,
    /** the teacher's own cloud voice; cb.done = natural end, cb.fail = failed/blocked */
    play: (text: string, cb?: { done?: () => void; fail?: () => void }) => { saraUnlockNarrator(); setSt('loading'); void saraNarrate(text, () => { setSt('blocked'); cb?.fail?.(); }, () => { setSt('failed'); cb?.fail?.(); }, () => { setSt('idle'); cb?.done?.(); }, voice); },
    stop: () => { saraStopNarrator(); setSt('idle'); },
  };
};

const Choices: React.FC<{ q: SaraChoiceQuestion; picked: number | null; onPick: (i: number) => void; big?: boolean; pics?: boolean; land?: boolean }> = ({ q: raw, picked, onPick, big, pics, land }) => { const q = normalizeChoice(raw);
  // لمى: an emoji answer whose word has a 3D picture → a picture button (neutral alt «الخيار N»: the alt never gives the answer away).
  const picOf = (o: string) => (pics && !/[a-z\u0600-\u06FF]/i.test(o) ? lamaEmojiPic(o) : undefined);
  if (pics && q.options.some(o => picOf(o))) return (
    <div data-testid="lama-pic-options" className="grid grid-cols-3 gap-2 shrink-0" dir="ltr">
      {q.options.map((o, i) => {
        const ring = picked === null ? '#f9a8d4' : i === q.correctIndex ? '#10b981' : i === picked ? '#f43f5e' : '#e2e8f0';
        return <button key={i} data-testid="tutor-option" data-pic={picOf(o) ? '1' : '0'} aria-label={`الخيار ${i + 1}`} disabled={picked !== null} onClick={() => onPick(i)}
          className={`rounded-2xl bg-white border-4 p-1 flex items-center justify-center ${picked !== null && i !== q.correctIndex && i !== picked ? 'opacity-60' : ''}`} style={{ borderColor: ring }}>
          <LamaPic src={picOf(o)} emoji={o} alt={`الخيار ${i + 1}`} eager={i === 0} className={land ? 'h-[min(30vh,190px)] w-auto max-w-full' : 'w-full h-auto max-h-[26vh]'} emojiClassName="text-[44px] py-3" testId="tutor-option-pic" />
        </button>;
      })}
    </div>
  );
  return (
  <div className="grid gap-1.5 shrink-0">
    {q.options.map((o, i) => {
      const st = picked === null ? 'bg-white text-[#001a38] border-amber-300' : i === q.correctIndex ? 'bg-emerald-100 text-emerald-900 border-emerald-500' : i === picked ? 'bg-rose-100 text-rose-900 border-rose-500' : 'bg-white/60 text-slate-600 border-slate-200';
      return <button key={i} dir="ltr" data-testid="tutor-option" disabled={picked !== null} onClick={() => onPick(i)} className={`px-3 py-2.5 rounded-xl border text-[14px] font-bold text-start ${big ? 'border-2 text-[16px] font-black' : ''} ${big && !/[a-z\u0600-\u06FF]/i.test(o) ? 'text-center text-[30px] py-1.5' : ''} ${st}`}>{o}</button>;
    })}
  </div>
); };

export const TutorTrackPlayer: React.FC<{ track: TutorTrack; uid?: string; onBack: () => void; mockLessonOrder?: number; mockStep?: Step }> = ({ track, uid, onBack, mockLessonOrder, mockStep }) => {
  const persona = personaById(track.personaId);
  const t = useT(); const NM = t(persona.nameAr, persona.nameEn);
  const [unlocked, setUnlocked] = useState(() => readTutorUnlocked(track.id, uid));
  // Progress saved on another device: read the cloud copy and keep the higher counter (never lowers, never writes Firebase).
  useEffect(() => {
    let alive = true;
    setUnlocked(cur => Math.max(cur, readTutorUnlocked(track.id, uid)));
    void syncTutorUnlocked(track.id, uid).then(n => { if (alive) setUnlocked(cur => Math.max(cur, n)); });
    return () => { alive = false; };
  }, [track.id, uid]);
  const [lessonRaw, setLesson] = useState<TutorLesson | null>(mockLessonOrder ? track.lessons[mockLessonOrder - 1] : null);
  const [lang] = useExplainLang();
  const { view: lesson, loading: enLoading } = useLessonView(lessonRaw, lang);
  const [step, setStep] = useState<Step>(mockStep || { k: 'board' });
  const [picked, setPicked] = useState<number | null>(null);
  const [checkWrong, setCheckWrong] = useState(false);
  const [correct, setCorrect] = useState(0);
  const v = useVoice(persona.voice);
  const [replay, setReplay] = useState(0);
  const [talk, setTalk] = useState(false);
  const [freeTalk, setFreeTalk] = useState(false); // «دردشة حرة» from the map: this teacher's existing chat, no lesson scope
  const calls = useMemo(() => (lesson?.board ? toToolCalls(lesson.board) : []), [lesson]);
  const kidsBoard = !!(persona.kids && lesson?.kids);
  // 🔤 لمى (المرحلة 1): «اسمع واختر الحرف» (lessons 1–30) then «تتبّع الحرف» (1–5 + 30), between the board and the old questions.
  const lamaTrack = track.id === LAMA_TRACK_ID;
  const listenItems = useMemo(() => (lamaTrack && lessonRaw && !lessonRaw.pics ? lamaListenItems(lessonRaw) : []), [lamaTrack, lessonRaw]);
  const traceLetters = useMemo(() => (lamaTrack && lessonRaw && !lessonRaw.pics ? lamaTraceLetters(lessonRaw) : []), [lamaTrack, lessonRaw]);
  const afterBoard = (): Step => (listenItems.length ? { k: 'listen', i: 0 } : traceLetters.length ? { k: 'trace', i: 0 } : { k: 'check' });
  const boardNarration = lesson?.content ? (kidsBoard ? `${lesson.content.explanationAr} ${lesson.kids!.say}` : `${lesson.content.explanationAr} ${lesson.content.example.map(e => e.en).join('. ')}`) : '';
  // Board end → check question: this teacher's own cloud voice says the cue line, gold card + 3s countdown (first run only).
  const trans = useBoardNextTransition({
    active: !!lesson?.content && !lesson?.pics && step.k === 'board' && !talk,
    drawMs: kidsBoard ? 1500 : boardDrawMs(calls.length),
    say: (text, onEnd) => v.play(text, { done: onEnd, fail: onEnd }),
    stopSay: () => v.stop(),
    onAdvance: () => { v.stop(); setPicked(null); setCheckWrong(false); setStep(afterBoard()); },
    onReplay: () => { setReplay(r => r + 1); playBoard(boardNarration, true); },
    focusSel: '[data-testid=tutor-q]',
  });
  const playBoard = (text: string, replayed = false) => { trans.narrationStarted(replayed); v.play(text, { done: trans.narrationDone, fail: trans.narrationFailed }); };
  // «ردّد مع المعلم» after the exercises: same practice screen, this teacher's face + own cloud voice.
  const teacher: RepeatTeacher = useMemo(() => ({ id: persona.id, nameAr: persona.nameAr, face: persona.id, male: persona.gender === 'male',
    narrate: (text, b, f, e) => { void saraNarrate(text, b, f, e, persona.voice); }, stop: saraStopNarrator, unlock: saraUnlockNarrator }), [persona]);
  const repeatItems = useMemo(() => (lessonRaw ? extractLessonItems(lessonRaw) : []), [lessonRaw]);
  const spellItems = useMemo(() => (lessonRaw && !lessonRaw.exam ? spellingItemsFor(lessonRaw as any) : []), [lessonRaw]);
  const [repeatOpen, setRepeatOpen] = useState(false);
  const [storyCls, setStoryCls] = useState<LinaClass | null>(null); // 📖 لينا: end-of-class story (no progress change)
  const linaTrack = track.id === 'tutor-lina';
  const roselinaTrack = track.id === 'tutor-roselina';
  /** 📘 روزلينا: level card on the map — CEFR, the level's units, the end-of-level test rule and the «على نهج» note (reads nothing, stores nothing). */
  const roselinaBanner = (levelId: string) => {
    const lv = roselinaTrack ? roselinaLevelOf(levelId) : undefined;
    if (!lv) return null;
    const units = ROSELINA_UNITS.filter(u => u.level === lv.id);
    return (
      <div data-testid={`roselina-level-${lv.id}`} className="mt-1 flex flex-col gap-0.5">
        <p className="flex flex-wrap gap-1 text-[11px] font-black">
          <span className="px-2 py-0.5 rounded-full bg-white/25" dir="ltr">CEFR {lv.cefr}</span>
          {units.map(u => <span key={u.n} className="px-2 py-0.5 rounded-full bg-white/15">{u.icon} {t(`الوحدة ${u.n}: ${u.themeAr}`, `Unit ${u.n}: ${u.themeEn}`)}</span>)}
        </p>
        <p className="text-[10.5px] font-bold opacity-90">{t('كل وحدة: مفردات · قواعد · أصوات · قراءة · استماع · محادثة · كتابة · مراجعة — وبآخر المستوى اختبار تحتاج فيه 70٪', 'Each unit: vocabulary · grammar · sounds · reading · listening · speaking · writing · review, then an end-of-level test (70% to pass)')}</p>
        <p data-testid="roselina-note" className="text-[10px] font-bold opacity-80">{t('📘 منهج أصلي على نهج مناهج أكسفورد — غير تابع لأكسفورد رسمياً', '📘 An original course in the style of Oxford curricula, not officially affiliated with Oxford')}</p>
      </div>
    );
  };
  const land = useLandscapeSplit(); // tablet landscape: picture lessons + result screen use two columns
  const lamaLand = land && lamaTrack; // لمى: every lesson screen (board, listen, trace, questions, spelling) in two columns
  const splitLand = land && !lamaTrack; // other teachers: board action row, explanation and questions in two columns (Lama keeps her own layout)

  const shell = (head: React.ReactNode, body: React.ReactNode) => (
    <div data-testid="tutor-track" className="flex-1 min-h-0 p-3 flex flex-col gap-2 bg-[#001a38] text-white overflow-hidden">
      <div className="flex items-center gap-2 shrink-0">
        <button onClick={() => { v.stop(); if (lesson) setLesson(null); else onBack(); }} aria-label={t("رجوع", "Back")} className="p-1.5 rounded-lg bg-white/10"><ArrowRight size={16} /></button>
        <div className="min-w-0 flex-1">{head}</div>
        <ExplainLangToggle />
        {lesson?.content && <button onClick={() => { v.stop(); setTalk(true); }} data-testid={`tutor-lesson-talk-${persona.id}`} className="shrink-0 px-2.5 py-1.5 rounded-xl bg-[#0a2d5c] border border-[#C49E3A] text-amber-300 text-[11px] font-black">💬 {t("محاورة", "Talk with")} {NM}</button>}
      </div>
      {lesson?.content && !(land && lesson.pics) && !lamaLand && <LessonSteps at={step.k === 'done' ? 2 : step.k === 'check' || step.k === 'ex' || step.k === 'spell' || step.k === 'listen' || step.k === 'trace' ? 1 : 0} repeat={repeatItems.length > 0} />}
      {body}
      <TtsDebugOverlay />
    </div>
  );
  const VoiceBtn: React.FC<{ text: string; onPlay?: () => void }> = ({ text, onPlay }) => (
    <div className="flex items-center gap-2 shrink-0">
      {v.st === 'loading'
        ? <button onClick={v.stop} className="px-3 py-1.5 rounded-xl bg-amber-400 text-[#001a38] text-[12px] font-black"><Square size={13} className="inline" /> {t("إيقاف", "Stop")}</button>
        : <button onClick={() => (onPlay ? onPlay() : v.play(text))} data-testid="tutor-voice" className="px-3 py-1.5 rounded-xl bg-amber-400 text-[#001a38] text-[12px] font-black"><Volume2 size={13} className="inline" /> {v.st === 'failed' ? t('إعادة المحاولة', 'Try again') : t(`استمع لـ${persona.nameAr}`, `Listen to ${persona.nameEn}`)}</button>}
      {v.st === 'failed' && <span className="text-[10px] text-rose-300 font-bold">{t("الصوت غير متاح الآن", "Audio is not available right now")} <span data-no-i18n className="opacity-60">({saraLastReason()})</span></span>}
      {v.st === 'blocked' && <button onClick={() => (onPlay ? onPlay() : v.play(text))} className="px-3 py-1.5 rounded-xl bg-[#C49E3A] text-[#001a38] text-[12px] font-black animate-pulse">{t("اضغط للاستماع 🔊", "Tap to listen 🔊")}</button>}
    </div>
  );
  const nextBtn = (label: string, onClick: () => void, disabled = false) => (
    <button disabled={disabled} onClick={() => { v.stop(); onClick(); }} data-testid="tutor-next" className="shrink-0 w-full py-3 rounded-xl bg-amber-400 text-[#001a38] text-[15px] font-black disabled:opacity-40">{label}</button>
  );

  /** Open a lesson from the map (same steps the old list ran). */
  const openLesson = (l: TutorLesson) => { if (l.pics) { v.stop(); setLesson(l); setStep({ k: 'board' }); trans.reset(); setPicked(null); setCheckWrong(false); setCorrect(0); return; } setLesson(l); setStep({ k: 'board' }); trans.reset(); const cc = l.content!; const lk = persona.kids ? l.kids : undefined; if (lang === 'en') { v.stop(); trans.narrationStarted(); void englishLessonAsync(l).then(x => { const e2 = x.content!; playBoard(lk ? `${e2.explanationAr} ${lk.say}` : `${e2.explanationAr} ${e2.example.map(e => e.en).join('. ')}`); }); } else playBoard(lk ? `${cc.explanationAr} ${lk.say}` : `${cc.explanationAr} ${cc.example.map(e => e.en).join('. ')}`); setPicked(null); setCheckWrong(false); setCorrect(0); };

  // 📖 لينا: «قصة الفصل» (from the map or the class's last result screen) — 4 narrated pictures + 2 questions + the badge.
  if (storyCls) return (
    <div data-testid="tutor-track" className="flex-1 min-h-0 p-3 flex flex-col gap-2 bg-[#001a38] text-white overflow-hidden">
      <div className="flex items-center gap-2 shrink-0">
        <button onClick={() => { v.stop(); setStoryCls(null); }} aria-label={t("رجوع", "Back")} className="p-1.5 rounded-lg bg-white/10"><ArrowRight size={16} /></button>
        <div className="min-w-0 flex-1"><p className="text-[10px] text-amber-300 font-bold">{NM} — {t(storyCls.titleAr, storyCls.titleEn)}</p><p className="text-[13px] font-black truncate">📖 {t(`قصة الفصل: ${storyCls.story.titleAr}`, `Class story: ${storyCls.story.titleEn}`)}</p></div>
      </div>
      <LinaClassStory key={storyCls.id} cls={storyCls} uid={uid} t={t} accent={persona.kids?.accent || '#F97316'} say={text => v.play(text)} stop={v.stop} onClose={() => { v.stop(); setStoryCls(null); setLesson(null); }} />
      <TtsDebugOverlay />
    </div>
  );
  /** 🏅 لينا: a class badge is earned once the existing counter passes the class's last lesson (nothing new is stored). */
  const linaBadge = (levelId: string) => {
    const c = linaTrack ? LINA_CLASSES.find(x => x.id === levelId) : undefined;
    if (!c) return null;
    const got = linaClassDone(c, unlocked);
    const n = Math.max(0, Math.min(c.lastOrder, unlocked - 1) - c.firstOrder + 1);
    return <p data-testid={`lina-badge-${c.id}`} data-earned={got ? '1' : '0'} className="mt-1 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/25 text-[11px] font-black">{got ? `🏅 ${c.badgeEmoji} ${t(c.badgeAr, c.badgeEn)} ✓` : `🏅 ${t(`خلّص الفصل وتاخذ ${c.badgeAr} (${n}/${c.lastOrder - c.firstOrder + 1})`, `Finish the class to earn the ${c.badgeEn} (${n}/${c.lastOrder - c.firstOrder + 1})`)}`}</p>;
  };
  const linaLevelEnd = (levelId: string) => {
    const c = linaTrack ? LINA_CLASSES.find(x => x.id === levelId) : undefined;
    if (!c) return null;
    const got = linaClassDone(c, unlocked); const seen = linaStorySeen(c.id, uid);
    return (
      <div data-testid={`lina-class-end-${c.id}`} className="rounded-2xl border-2 p-3 flex items-center gap-3" style={{ borderColor: got ? '#F59E0B' : '#e5e7eb', background: got ? '#FFFBEB' : '#f8fafc' }}>
        <span className={`w-14 h-14 shrink-0 rounded-full flex items-center justify-center text-[28px] ${got ? '' : 'grayscale opacity-50'}`} style={{ background: got ? 'radial-gradient(circle at 30% 30%, #FDE68A, #F59E0B)' : '#e5e7eb', border: '3px solid #fff', boxShadow: '0 2px 6px rgba(0,0,0,.15)' }}>{c.badgeEmoji}</span>
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-black text-slate-800">🏅 {t(c.badgeAr, c.badgeEn)}{got ? ' ✓' : ''}</p>
          <p className="text-[11px] font-bold text-slate-500">{got ? t(`📖 قصة الفصل: ${c.story.titleAr}${seen ? ' ✓' : ''}`, `📖 Class story: ${c.story.titleEn}${seen ? ' ✓' : ''}`) : t('خلّص كل دروس الفصل وتنفتح لك الشارة وقصة الفصل', 'Finish every lesson in the class to get the badge and the class story')}</p>
        </div>
        <button data-testid={`lina-story-open-${c.id}`} disabled={!got} onClick={() => { v.stop(); setStoryCls(c); }} className="shrink-0 px-3 py-2 rounded-xl text-white text-[12px] font-black disabled:opacity-40" style={{ background: '#F97316' }}>{got ? t('📖 القصة', '📖 Story') : '🔒'}</button>
      </div>
    );
  };

  // Lesson map (same zigzag map as Sara's lessons; reads the saved counter only, never writes progress)
  if (!lesson) {
    if (freeTalk) return <TutorConversation persona={persona} onBack={() => setFreeTalk(false)} />;
    const style = teacherMapStyle(persona.id);
    return (
      <div data-testid="tutor-track" className="flex-1 min-h-0 flex flex-col bg-white overflow-hidden">
        <div className="shrink-0 flex items-center gap-2 px-3 py-2 bg-[#001a38] text-white">
          <button onClick={() => { v.stop(); onBack(); }} aria-label={t("رجوع", "Back")} className="p-1.5 rounded-lg bg-white/10"><ArrowRight size={16} /></button>
          <div className="min-w-0 flex-1"><p {...longPressDebug()} className="text-[10px] text-amber-300 font-bold select-none">{persona.emoji} {NM}</p><p className="text-[13px] font-black truncate">{t(track.titleAr, (track as { titleEn?: string }).titleEn || track.titleAr)}</p></div>
          <ExplainLangToggle />
        </div>
        <div data-testid="tutor-lessons" className="flex-1 min-h-0 flex flex-col">
          <SaraLessonMap lessons={track.comingSoon ? [...track.lessons, ...track.comingSoon] : track.lessons} levels={track.mapLevels || track.levels} unlocked={unlocked}
            isOpen={track.comingSoon ? (l => !l.soon && mapNodeOpen(l.order, unlocked)) : undefined} lang={lang === 'en' ? 'en' : 'ar'}
            trackTitleAr={track.titleAr} trackTitleEn={(track as { titleEn?: string }).titleEn} kind={style.kind} colorOffset={style.colorOffset} numbering="level"
            teacherImage={`/tutors/${persona.id}.webp`} teacherNameAr={persona.nameAr} teacherNameEn={persona.nameEn} teacherEmoji={persona.emoji}
            onOpen={l => openLesson(l)} onFreeChat={() => { v.stop(); setFreeTalk(true); }}
            renderLevelBanner={linaTrack ? linaBadge : roselinaTrack ? roselinaBanner : undefined} renderLevelEnd={linaTrack ? linaLevelEnd : undefined} split={lamaLand} />
        </div>
        <TtsDebugOverlay />
      </div>
    );
  }

  const c = lesson.content!;
  if (talk) return <TutorConversation persona={persona} onBack={() => setTalk(false)} lesson={{ titleEn: lesson.titleEn, titleAr: lesson.titleAr, examples: c.example.map(e => e.en) }} />;
  const total = lesson.pics ? picTotal(lesson.pics) : listenItems.length + 1 + c.exercises.length + spellItems.length;
  // 🏆 روزلينا: an end-of-level test only moves the counter on at the pass mark (70%); every other lesson behaves as before.
  const passMark = lesson.exam ? roselinaPassMark(total) : 0;
  const examPassed = correct >= passMark;
  const finish = () => {
    setStep({ k: 'done' });
    if (!examPassed) return;
    if (!mockStep && lesson.order >= unlocked && lesson.order < track.lessons.length + 1) { const nu = lesson.order + 1; setUnlocked(nu); saveUnlocked(track.id, uid, nu); }
  };
  const head = <><p {...longPressDebug()} className="text-[10px] text-amber-300 font-bold select-none">{NM} — {t('الدرس', 'Lesson')} {lesson.order}</p><p className="text-[13px] font-black truncate">{t(lesson.titleAr, lesson.titleEn)}{enLoading ? ' · …EN' : ''}</p></>;
  const kids = persona.kids && lesson.kids ? lesson.kids : null; // «من الصفر» teachers: picture-card board instead of tldraw
  const narration = kids ? `${c.explanationAr} ${kids.say}` : `${c.explanationAr} ${c.example.map(e => e.en).join('. ')}`;

  // 🖼️ لينا: picture lesson (sentence pictures → choose the picture → order the story → «وش الغلط؟»), then the same result screen + progress save.
  if (lesson.pics && step.k !== 'done') return shell(head, <LinaPictureLesson key={lesson.id} lessonId={lesson.id} pics={lesson.pics} theme={persona.kids || { accent: '#F97316', soft: '#FFF7ED', ink: '#7C2D12' }}
    t={t} teacherNameAr={persona.nameAr} teacherNameEn={persona.nameEn} faceId={persona.id} speaking={v.st === 'loading'} say={text => v.play(text)} stop={v.stop}
    onDone={n => { setCorrect(n); finish(); }} />);

  const toExercises = () => { v.stop(); setPicked(null); setCheckWrong(false); setStep(afterBoard()); };
  /** لمى: tapping a card says only that card's word (no explanation, no other cards). */
  const lamaCards = lamaTrack ? { pic: lamaCardPic, onCard: (card: { en: string }) => v.play(card.en) } : {};
  if (step.k === 'board' && kids && lamaLand) return shell(head, <div data-testid="lama-board-split" data-layout="split" className="flex-1 min-h-0 flex flex-row gap-3">
    <div className="flex-1 min-w-0 min-h-0">
      <KidsCardBoard persona={persona} listTitle={kids.listTitle} cards={kids.cards} speaking={v.st === 'loading'} onSpeak={() => playBoard(narration)} wide {...lamaCards} />
    </div>
    <div className="w-[min(30%,280px)] shrink-0 min-h-0 flex flex-col gap-2">
      <div onClickCapture={e => { if ((e.target as HTMLElement).closest('[data-testid=tutor-voice]')) setReplay(r => r + 1); }}><VoiceBtn text={narration} onPlay={() => playBoard(narration)} /></div>
      <p className="text-[12px] leading-6 font-bold text-white/85 overflow-y-auto min-h-0" data-testid="lama-board-explain">{c.explanationAr}</p>
      <p className="text-[11px] font-black text-amber-200">{t('👆 اضغط أي بطاقة وتسمع كلمتها', '👆 Tap a card to hear its word')}</p>
      <div className="flex-1" />
      {trans.banner}
      {!trans.banner && nextBtn(t('التمارين', 'Exercises'), toExercises)}
    </div>
  </div>);

  const boardVoice = <div onClickCapture={e => { if ((e.target as HTMLElement).closest('[data-testid=tutor-voice]')) setReplay(r => r + 1); }}><VoiceBtn text={narration} onPlay={() => playBoard(narration)} /></div>;
  if (step.k === 'board') return shell(head, <>
    {!splitLand && boardVoice}
    <div className="flex-1 min-h-0">
      {kids ? <KidsCardBoard persona={persona} listTitle={kids.listTitle} cards={kids.cards} speaking={v.st === 'loading'} onSpeak={() => playBoard(narration)} {...lamaCards} /> :
      <Suspense fallback={<div className="w-full h-full rounded-2xl border-2 border-amber-400/60 bg-[#0a2d5c] flex items-center justify-center text-[12px] font-bold text-amber-200">{t("جاري فتح السبورة…", "Opening the board…")}</div>}>
        <TutorTldrawBoard calls={calls} personaId={persona.id} lessonTitle={`${lesson.titleEn} (${lesson.titleAr})`} speaking={v.st === 'loading'} replayKey={replay} onSpeak={() => { setReplay(r => r + 1); playBoard(narration, true); }} />
      </Suspense>}
    </div>
    {splitLand
      ? <div data-testid="tutor-board-actions" data-layout="split" className="shrink-0 flex items-center gap-3">{boardVoice}<div className="flex-1 min-w-0">{trans.banner}</div>{!trans.banner && <div className="w-[min(40%,360px)]">{nextBtn(t('التمارين', 'Exercises'), toExercises)}</div>}</div>
      : <>{trans.banner}{!trans.banner && nextBtn(t('التمارين', 'Exercises'), toExercises)}</>}
  </>);

  // 👂 لمى: «اسمع واختر الحرف» (counts in «جاوبت س من ص» only; nothing new is stored)
  if (step.k === 'listen' && listenItems[step.i] && persona.kids) {
    const li = step.i;
    return shell(head, <LamaListenPick key={`${lesson.id}-l${li}`} item={listenItems[li]} n={li + 1} of={listenItems.length} qNo={li + 1} qTotal={total} k={persona.kids} t={t} land={lamaLand}
      speaking={v.st === 'loading'} say={w => v.play(w)} onAnswer={right => { if (right) setCorrect(x => x + 1); }}
      onNext={() => { v.stop(); setStep(li + 1 < listenItems.length ? { k: 'listen', i: li + 1 } : traceLetters.length ? { k: 'trace', i: 0 } : { k: 'check' }); }} />);
  }
  // ✍️ لمى: «تتبّع الحرف» (practice only: not scored, nothing stored)
  if (step.k === 'trace' && traceLetters[step.i] && persona.kids) {
    const ti = step.i; const L = traceLetters[ti];
    return shell(head, <LamaTraceLetter key={`${lesson.id}-t${ti}`} letter={L} word={lamaTraceWord(L, kids?.cards)} n={ti + 1} of={traceLetters.length} k={persona.kids} t={t} land={lamaLand}
      say={w => v.play(w)} onNext={() => { v.stop(); setPicked(null); setCheckWrong(false); setStep(ti + 1 < traceLetters.length ? { k: 'trace', i: ti + 1 } : { k: 'check' }); }} />);
  }

  if (step.k === 'explain') return shell(head, <>
    <VoiceBtn text={narration} />
    <div data-layout={splitLand ? 'split' : 'stack'} className={splitLand ? 'flex-1 min-h-0 grid grid-cols-2 gap-3 overflow-hidden' : 'flex-1 min-h-0 overflow-hidden flex flex-col gap-2'}>
      <p className={`text-[14px] leading-7 font-bold ${splitLand ? 'min-h-0 overflow-y-auto' : ''}`} data-testid="tutor-explain">{c.explanationAr}</p>
      <div className={splitLand ? 'min-h-0 overflow-y-auto flex flex-col gap-2' : 'contents'}>
      {c.example.map((e, i) => persona.kids ? (
        <div key={i} data-testid="kids-example" className="rounded-2xl bg-white px-3 py-2 flex items-center gap-2.5" style={{ border: `3px solid ${persona.kids.accent}` }}>
          {kids?.cards[i] && (lamaTrack && lamaCardPic(kids.cards[i])
            ? <LamaPic src={lamaCardPic(kids.cards[i])} emoji={kids.cards[i].emoji} eager={i === 0} className="w-12 h-12 shrink-0" emojiClassName="text-[28px]" />
            : <span className="text-[28px] leading-none shrink-0" aria-hidden>{kids.cards[i].emoji}</span>)}
          <span className="min-w-0 flex-1"><p dir="ltr" className="text-[16px] font-black text-start" style={{ color: persona.kids.ink }}>{e.en}</p>{t(e.ar, '') && <p className="text-[12px] text-slate-500 font-bold">{e.ar}</p>}</span>
        </div>
      ) : (
        <div key={i} className="rounded-xl bg-[#0a2d5c] border border-amber-400/30 px-3 py-2">
          <p dir="ltr" className="text-[14px] font-black text-start">{e.en}</p><p className="text-[12px] text-white/70 font-bold">{e.ar}</p>
        </div>
      ))}
      </div>
    </div>
    {nextBtn(t('سؤال سريع', 'Quick question'), () => { setPicked(null); setCheckWrong(false); setStep({ k: 'check' }); })}
  </>);

  if (step.k === 'spell' && spellItems[step.i]) {
    const si = step.i;
    return shell(head, <>
      <p className="text-[12px] font-black text-amber-200 shrink-0">{t('تمرين', 'Exercise')} {c.exercises.length + si + 1} / {total - 1 - listenItems.length} · {t('إملاء', 'Spelling')}</p>
      <div data-testid="tutor-spell" data-layout={lamaLand || splitLand ? 'split' : 'stack'} className={`rounded-2xl bg-white p-3 overflow-y-auto ${lamaLand || splitLand ? 'w-full max-w-3xl mx-auto min-h-0 shrink' : ''}`}>
        <SpellingExercise key={`${lesson.id}-sp-${si}`} kids={!!persona.kids} item={spellItems[si]} speak={w => v.play(w)}
          onDone={first => { if (first) setCorrect(x => x + 1); if (si + 1 < spellItems.length) setStep({ k: 'spell', i: si + 1 }); else finish(); }} />
      </div>
      <div className="flex-1" />
    </>);
  }

  if (step.k === 'check' || step.k === 'ex') {
    const q = step.k === 'check' ? c.check : c.exercises[step.i];
    const n = listenItems.length + (step.k === 'check' ? 1 : step.i + 2);
    const isLast = step.k === 'ex' && step.i === c.exercises.length - 1 && !spellItems.length;
    const lastEx = step.k === 'ex' && step.i === c.exercises.length - 1;
    const qHead = (
      <div className="flex items-center gap-2 shrink-0">
        <p data-testid="tutor-q" tabIndex={-1} className="flex-1 text-[11px] font-black text-amber-300 outline-none">{t('سؤال', 'Question')} {n} {t('من', 'of')} {total}</p>
        {step.k === 'check' && picked === null && <button onClick={() => { v.stop(); setStep({ k: 'explain' }); }} data-testid="tutor-read-explain" className="px-2 py-0.5 rounded-lg bg-white/10 text-[11px] font-black text-amber-200">{t('📖 اقرأ الشرح', '📖 Read the explanation')}</button>}
      </div>
    );
    const prompt = persona.kids ? (
        <div className="rounded-2xl bg-white p-3 shrink-0" style={{ border: `4px solid ${persona.kids.accent}`, background: persona.kids.soft }} data-testid="kids-question">
          <p className="text-[14px] font-black" style={{ color: persona.kids.ink }}><BidiText text={q.promptAr} /></p>
          {q.promptEn && <p dir="ltr" className="text-[18px] font-black text-start mt-1" style={{ color: persona.kids.ink }}>{q.promptEn.split('___').map((p, i, a) => <React.Fragment key={i}>{p}{i < a.length - 1 && <span className="inline-block w-12 mx-1 border-b-[3px] align-baseline" style={{ borderColor: persona.kids!.accent, background: '#fff' }}>&nbsp;</span>}</React.Fragment>)}</p>}
        </div>
      ) : (
      <div className="rounded-xl bg-[#0a2d5c] border border-amber-400/40 p-3 shrink-0">
        <p className="text-[14px] font-black"><BidiText text={q.promptAr} /></p>
        {q.promptEn && <p dir="ltr" className="text-[15px] font-black text-amber-200 text-start mt-1">{q.promptEn}</p>}
      </div>);
    const choices = <Choices big={!!persona.kids} pics={lamaTrack} land={lamaLand} q={q} picked={picked} onPick={i => { setPicked(i); if (i === q.correctIndex) setCorrect(x => x + 1); else if (step.k === 'check') setCheckWrong(true); }} />;
    const feedback = <>
      {picked !== null && <p className={`text-[13px] font-black shrink-0 ${picked === q.correctIndex ? 'text-emerald-300' : 'text-rose-300'}`}>{picked === q.correctIndex ? <><CheckCircle2 size={15} className="inline" /> {t('صح!', 'Correct!')}</> : <><XCircle size={15} className="inline" /> {t('الجواب:', 'Answer:')} <span dir="ltr">{q.options[q.correctIndex]}</span></>}</p>}
      {step.k === 'check' && checkWrong && <p className={`text-[12px] leading-6 font-bold text-white/85 rounded-xl bg-white/5 p-2 ${lamaLand || splitLand ? 'overflow-y-auto min-h-0' : 'overflow-hidden'}`} data-testid="tutor-alt">{c.altExplanationAr}</p>}
    </>;
    const next = nextBtn(isLast ? t('النتيجة', 'Result') : t('التالي', 'Next'), () => {
        setPicked(null);
        if (step.k === 'check') setStep({ k: 'ex', i: 0 });
        else if (!lastEx) setStep({ k: 'ex', i: step.i + 1 });
        else if (spellItems.length) setStep({ k: 'spell', i: 0 });
        else finish();
      }, picked === null);
    if (lamaLand || splitLand) return shell(head, <div data-testid="tutor-question-split" data-layout="split" className="flex-1 min-h-0 flex flex-row gap-3">
      <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-2">{qHead}{prompt}{feedback}</div>
      <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-2"><div className="flex-1" />{choices}<div className="flex-1" />{next}</div>
    </div>);
    return shell(head, <>
      {qHead}
      {prompt}
      {choices}
      {feedback}
      <div className="flex-1" />
      {next}
    </>);
  }

  const nextLesson = lesson.exam && !examPassed ? undefined : track.lessons[lesson.order];
  const endCls = linaTrack && lesson.pics ? linaClassOf(lesson.order) : undefined;
  const classEnd = endCls && endCls.lastOrder === lesson.order && linaClassDone(endCls, unlocked) ? endCls : undefined;
  return shell(head, <div data-testid="tutor-result-screen" data-layout={land ? 'split' : 'stack'} className={land ? 'flex-1 min-h-0 flex flex-row gap-4 items-stretch' : 'contents'}>
    <div className={`flex flex-col items-center justify-center gap-2 text-center ${land ? 'flex-1 min-w-0' : 'flex-1'}`}>
      <span className="text-[44px]">{persona.emoji}</span>
      <p className="text-[18px] font-black text-amber-300" data-testid="tutor-result">{t(`جاوبت ${correct} من ${total} صح`, `You got ${correct} of ${total} right`)}</p>
      {lesson.exam
        ? <p data-testid="tutor-exam-result" data-passed={examPassed ? '1' : '0'} className={`text-[13px] font-black ${examPassed ? 'text-emerald-300' : 'text-rose-200'}`}>{examPassed ? t(`🏆 نجحت في اختبار المستوى! (المطلوب ${passMark} من ${total})`, `🏆 You passed the level test! (pass mark ${passMark} of ${total})`) : t(`تحتاج ${passMark} من ${total} عشان تنجح. راجع دروس المراجعة وجرّب مرة ثانية.`, `You need ${passMark} of ${total} to pass. Look at the review lessons and try again.`)}</p>
        : <p className="text-[12px] font-bold text-white/80">{correct === total ? t('ممتاز!', 'Excellent!') : t('تقدر تعيد الدرس متى ما بغيت.', 'You can redo the lesson any time.')}</p>}
    </div>
    <div className={land ? 'flex-1 min-w-0 min-h-0 overflow-y-auto overscroll-contain flex flex-col justify-center gap-2' : 'contents'}>
    {classEnd && <div data-testid="lina-class-done" className="shrink-0 rounded-2xl p-2.5 flex items-center gap-2.5" style={{ background: '#FFFBEB', border: '3px solid #F59E0B' }}>
      <span className="w-12 h-12 shrink-0 rounded-full flex items-center justify-center text-[26px]" style={{ background: 'radial-gradient(circle at 30% 30%, #FDE68A, #F59E0B)', border: '3px solid #fff' }}>{classEnd.badgeEmoji}</span>
      <p className="flex-1 min-w-0 text-[13px] font-black text-[#7C2D12]">🏅 {t(`أخذت ${classEnd.badgeAr}! خلصت ${classEnd.titleAr}`, `You earned the ${classEnd.badgeEn}! ${classEnd.titleEn} is done`)}</p>
      <button data-testid="lina-class-story" onClick={() => { v.stop(); setStoryCls(classEnd); }} className="shrink-0 px-3 py-2.5 rounded-xl text-white text-[13px] font-black" style={{ background: '#F97316' }}>{t('📖 قصة الفصل', '📖 Class story')}</button>
    </div>}
    <div className="shrink-0">
      <ExercisesDoneCue say={(text, end) => v.play(text, { done: end })} onRepeat={repeatItems.length > 0 ? () => { v.stop(); setRepeatOpen(true); } : undefined}
        onNext={nextLesson ? () => { v.stop(); setLesson(nextLesson); setStep({ k: 'board' }); setCorrect(0); } : () => { v.stop(); setLesson(null); }}
        nextLabel={nextLesson ? t("الدرس التالي", "Next lesson") : t("قائمة الدروس", "Lesson list")} nextTestId={nextLesson ? 'tutor-next-lesson' : 'tutor-lesson-list'} />
    </div>
    <div className="flex gap-2 shrink-0">
      <button onClick={() => { v.stop(); setStep({ k: 'board' }); setCorrect(0); }} className="flex-1 px-3 py-2.5 rounded-xl bg-white/10 text-[13px] font-black">{t("أعد الدرس", "Redo lesson")}</button>
    </div>
    </div>
    {repeatOpen && lessonRaw && repeatItems.length > 0 && (
      <Suspense fallback={null}>
        <SaraRepeatPractice autoStart uid={uid} teacher={teacher} backLabel="رجوع للدرس" onClose={() => setRepeatOpen(false)}
          lesson={{ trackId: track.id, lessonId: lessonRaw.id, titleAr: lessonRaw.titleAr, titleEn: lessonRaw.titleEn, items: repeatItems }} />
      </Suspense>
    )}
  </div>);
};
export default TutorTrackPlayer;
