import { L, useT } from '../lib/explainLang';
import { getExplainLang } from '../lib/explainLang';
import ExplainLangToggle from './ExplainLangToggle';
import ActivityArt from './visualCards/ActivityArt';
import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, Square, ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { playCloudAudioAs, cancelAllSpeech, fetchCloudVoice } from '../lib/audio';
import { BOARD_PERSONAS, personaById, type BoardPersona } from '../data/saraBoardPersonas';
import { toToolCalls, type BoardResult } from '../lib/boardActions';
const TutorTldrawBoard = lazy(() => import('./TutorTldrawBoard'));
import { useBoardNextTransition, boardDrawMs } from './BoardNextTransition';
import TutorTrackPlayer from './TutorTrackPlayer';
import { TUTOR_TRACKS, type TutorTrack } from '../data/tutorTracks';
import { SaraTracksHub } from './SaraTracksHub';
import { TUTOR_FILL_BLANK_TRACKS } from '../data/fillBlankTracks';
const FillBlankPlayer = lazy(() => import('./SaraFillBlankPlayer').then(m => ({ default: m.FillBlankPlayer })));
const SaraRepeatPractice = lazy(() => import('./SaraRepeatPractice'));
const AbboudTeacherActivity = lazy(() => import('./AbboudTeacherActivity'));
// «ركّب الجملة»: a picture sentence-building activity shared by every teacher's class (own static data, no XP/progress).
const PictureSentenceBuilder = lazy(() => import('./PictureSentenceBuilder'));
// «فصل عبود المباشر» entry: renders nothing unless the admin allowed this student and that class is live now.
const AbboudLiveJoin = lazy(() => import('./AbboudLiveJoin'));
import SaraVocabPlayer from './SaraVocabPlayer';
import { VOCAB_LESSONS } from '../data/saraTracks/vocabulary';

export interface SaraClassTool { id: string; icon: string; labelAr: string; labelEn: string; group: 'learn' | 'practice' | 'progress' | 'settings'; onClick: () => void; keepOpen?: boolean }
const CLASS_PATH: [string, string, string, string[]][] = [
  ['1', 'اعرف مستواك', 'Find your level', ['placement']],
  ['2', 'اسمع وتعلّم', 'Listen & learn', ['curricula', 'listening', 'daily', 'worksheet', 'whiteboard']],
  ['3', 'انطق صح', 'Say it right', ['pronunciation', 'phonetic', 'voicecoach']],
  ['4', 'تكلّم', 'Speak', ['free', 'roleplay', 'live', 'call']],
  ['5', 'تمرّن واختبر نفسك', 'Practise & test', ['abboud', 'grammar', 'speed', 'exam']],
  ['6', 'شوف تقدّمك', 'See your progress', ['achievements', 'notebook', 'memory', 'parent', 'archive-list', 'archive-now']],
];

const OWNER = 'sara-board';
type Step = 'pick' | 'board' | 'check' | 'done';

/** Persona cloud voice only (Gemini TTS via /api/tts). No browser voice fallback. */
const usePersonaVoice = () => {
  const [state, setState] = useState<'idle' | 'loading' | 'playing' | 'failed'>('idle');
  const stopRef = useRef<{ stop: () => void } | null>(null);
  const tok = useRef(0);
  const stop = () => { tok.current++; try { stopRef.current?.stop(); } catch { /* ignore */ } cancelAllSpeech(OWNER); setState('idle'); };
  useEffect(() => () => stop(), []); // eslint-disable-line react-hooks/exhaustive-deps
  /** cb.done = natural end, cb.fail = no audio / playback failed (ignored once stopped or superseded) */
  const play = async (text: string, voice: string, cb?: { done?: () => void; fail?: () => void }) => {
    stop(); setState('loading');
    const my = ++tok.current;
    const fail = () => { setState('failed'); if (my === tok.current) cb?.fail?.(); };
    try {
      const j = await fetchCloudVoice(text, voice);
      if (my !== tok.current) return;
      if (!j?.audio) { fail(); return; }
      setState('playing');
      const p = await playCloudAudioAs(OWNER, j.audio, () => { setState('idle'); if (my === tok.current) cb?.done?.(); });
      stopRef.current = p || null;
      if (!p) fail();
    } catch { fail(); }
  };
  return { state, play, stop };
};

const boardSpeech = (b: BoardResult) => b.boardActions.map(a =>
  a.kind === 'example' ? a.en : a.kind === 'fix' ? `Not "${a.wrong}". Say "${a.right}".` : a.kind === 'arrow' ? `${a.from}, becomes ${a.to}.` : a.text).join('. ');

const VoiceBtn: React.FC<{ v: ReturnType<typeof usePersonaVoice>; text: string; p: BoardPersona; onPlay?: () => void }> = ({ v, text, p, onPlay }) => (
  <div className="flex items-center gap-2 shrink-0">
    {v.state === 'loading' || v.state === 'playing'
      ? <button onClick={v.stop} data-testid="board-voice-stop" className="px-3 py-1.5 rounded-xl bg-amber-400 text-[#001a38] text-[12px] font-black"><Square size={13} className="inline" /> {L("إيقاف", "Stop")}</button>
      : <button onClick={() => (onPlay ? onPlay() : void v.play(text, p.voice))} data-testid="board-voice-play" className="px-3 py-1.5 rounded-xl bg-amber-400 text-[#001a38] text-[12px] font-black"><Volume2 size={13} className="inline" /> {v.state === 'failed' ? L('إعادة المحاولة', 'Try again') : L(`استمع لـ${p.nameAr}`, `Listen to ${p.nameEn}`)}</button>}
    {v.state === 'failed' && <span className="text-[10px] text-rose-300 font-bold">{L("الصوت غير متاح الآن", "Audio is not available right now")}</span>}
  </div>
);

/** Teacher portrait (/tutors/{id}.webp) in a gold ring; falls back to the persona emoji if the photo is missing. */
const TeacherPhoto: React.FC<{ p: BoardPersona; size: number; ring?: string; className?: string }> = ({ p, size, ring = '#C49E3A', className = '' }) => {
  const [bad, setBad] = useState(false);
  if (bad) return <span className={`leading-none ${className}`} style={{ fontSize: Math.round(size * 0.55) }}>{p.emoji}</span>;
  return <img src={`/tutors/${p.id}.webp`} alt={L(p.nameAr, p.nameEn)} loading="lazy" decoding="async" draggable={false} onError={() => setBad(true)} width={size} height={size}
    className={`rounded-full object-cover shrink-0 ${className}`} style={{ width: size, height: size, boxShadow: `0 0 0 3px ${ring}` }} />;
};

export const SaraBoardTutor: React.FC<{ uid?: string; unlockAll?: boolean; tools?: SaraClassTool[]; initialPersona?: string; initialToolsOpen?: boolean; mock?: { step: Step; persona?: string; board?: BoardResult } }> = ({ uid, unlockAll, tools, initialPersona, initialToolsOpen, mock }) => {
  const [step, setStep] = useState<Step>(mock?.step || 'pick');
  const [persona, setPersona] = useState<BoardPersona>(personaById(mock?.persona || initialPersona || 'grammar'));
  const [topic, setTopic] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [board, setBoard] = useState<BoardResult | null>(mock?.board || null);
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [saved, setSaved] = useState<'no' | 'ok' | 'fail'>('no');
  useT(); // re-render on the ع/EN switch
  const voice = usePersonaVoice();
  const [track, setTrack] = useState<TutorTrack | null>(null);
  const [saraHub, setSaraHub] = useState(false);
  const [vocabOpen, setVocabOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(!!initialToolsOpen);
  const [fbOpen, setFbOpen] = useState(false);
  const [repeatOpen, setRepeatOpen] = useState(false); // «ردّد مع سارة» (pilot: Sara only)
  const [sentenceOpen, setSentenceOpen] = useState(false); // «ركّب الجملة» with the selected class teacher
  const [abboudOpen, setAbboudOpen] = useState(false); // «عبود المعلّم» (teaching virtual AI students)
  // Practise the student's last passed Sara lesson; null → the built-in sentences (level pick).
  const [repeatLesson, setRepeatLesson] = useState<import('../lib/repeatPractice').RepeatLessonSource | null>(null);
  const openRepeat = () => {
    import('../lib/saraRepeatLesson')
      .then(m => setRepeatLesson(m.resolveSaraRepeatLesson(uid)), () => setRepeatLesson(null))
      .finally(() => setRepeatOpen(true));
  };
  const calls = useMemo(() => (board ? ((board as any).toolCalls || toToolCalls(board.boardActions)) : []), [board]);
  const [boardReplay, setBoardReplay] = useState(0);
  const startCheck = () => { voice.stop(); setQi(0); setPicked(null); setCorrect(0); setStep('check'); };
  // Board end → check questions, in this teacher's own cloud voice (only when the board has checks).
  const trans = useBoardNextTransition({
    active: step === 'board' && !!board && board.checks.length > 0 && !track,
    drawMs: boardDrawMs(calls.length),
    say: (text, onEnd) => void voice.play(text, persona.voice, { done: onEnd, fail: onEnd }),
    stopSay: () => voice.stop(),
    onAdvance: startCheck,
    onReplay: () => { if (board) { setBoardReplay(r => r + 1); playBoard(true); } },
    focusSel: '[data-testid=board-q]',
  });
  const playBoard = (replayed = false) => { if (!board) return; trans.narrationStarted(replayed); void voice.play(boardSpeech(board), persona.voice, { done: trans.narrationDone, fail: trans.narrationFailed }); };

  const ask = async () => {
    const t = topic.trim(); if (!t || busy) return;
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/sara/board', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ persona: persona.id, topic: t, lang: getExplainLang() }) });
      if (r.status === 429) { setErr(L('وصلت الحد المؤقت للسبورة، جرّب بعد شوي.', 'Board limit reached for now, try again later.')); return; }
      if (!r.ok) throw new Error(String(r.status));
      setBoard(await r.json()); setQi(0); setPicked(null); setCorrect(0); setSaved('no'); setStep('board');
    } catch { setErr(L(`${persona.nameAr} مشغول الحين، جرّب بعد شوي.`, `${persona.nameEn} is busy right now, try again later.`)); }
    finally { setBusy(false); }
  };

  const finish = async (finalCorrect: number) => {
    setStep('done'); voice.stop();
    if (!uid || !board || mock) return;
    try {
      await addDoc(collection(db, 'users', uid, 'saraBoardSessions'), { personaId: persona.id, topic: topic.trim().slice(0, 300), checksTotal: board.checks.length, checksCorrect: finalCorrect, createdAt: serverTimestamp() });
      setSaved('ok');
    } catch { setSaved('fail'); }
  };

  const shell = (children: React.ReactNode, extra = 'overflow-hidden') => (
    <div data-testid="sara-board-tutor" className={`flex-1 min-h-0 p-3 flex flex-col gap-2 bg-[#001a38] text-white ${extra}`}>{children}</div>
  );

  if (track) return <TutorTrackPlayer track={track} uid={uid} onBack={() => setTrack(null)} />;
  const personaTrack = TUTOR_TRACKS.find(t => t.personaId === persona.id);
  const fbTrack = TUTOR_FILL_BLANK_TRACKS.find(t => t.personaId === persona.id);

  // Pick screen: scrolls when the screen is short (iPad landscape) instead of clipping the lower buttons;
  // on landscape screens the teachers sit in one column and the topic/actions in another (see .class-pick in index.css).
  if (step === 'pick') return shell(<>
    <div className="contents class-pick-col class-pick-teachers" data-testid="class-pick-teachers">
    <div className="flex items-center gap-2 shrink-0"><p className="flex-1 text-[11px] text-amber-200/90 font-bold">{L("اختر المعلم واكتب وش تبي تتعلم، ويشرحه لك على السبورة.", "Pick a teacher and type what you want to learn; they explain it on the board.")}</p><ExplainLangToggle /></div>
    <div className="grid grid-cols-5 gap-1 shrink-0" data-testid="board-main-teachers">
      {BOARD_PERSONAS.filter(p => !p.kids).map(p => {
        const card = (
        <button key={p.id} data-testid={`board-persona-${p.id}`} onClick={() => { setPersona(p); if (p.id === 'sara' && !mock) { voice.stop(); setSaraHub(true); } }}
          className={`rounded-2xl border p-1.5 pt-2 flex flex-col items-center gap-0.5 transition-transform active:scale-95 ${persona.id === p.id ? 'bg-amber-400 text-[#001a38] border-amber-300' : 'bg-[#0a2d5c] border-white/10'}`}>
          <TeacherPhoto p={p} size={48} ring={persona.id === p.id ? '#001a38' : '#C49E3A'} className="mb-0.5" />
          <span className="text-[13px] font-black">{L(p.nameAr, p.nameEn)}</span>
          <span className={`text-[9px] font-bold text-center leading-tight ${persona.id === p.id ? 'text-[#001a38]/80' : 'text-white/70'}`}>{L(p.roleAr, p.roleEn || p.roleAr)}</span>
        </button>
        );
        if (p.id !== 'sara') return card;
        // Sara's card carries the «ردّد مع سارة» pilot button (other teachers later).
        return (
          <div key={p.id} className="flex flex-col gap-1 min-w-0">
            {card}
            <button type="button" onClick={() => { voice.stop(); openRepeat(); }} data-testid="sara-repeat-open"
              className="w-full rounded-xl bg-[#C49E3A] hover:bg-[#d4ae4a] text-[#002147] border border-[#E8C766] px-1 py-1 text-[10px] sm:text-[11px] font-black leading-tight shadow-md active:scale-95 transition-transform">🎙️ ردّد مع سارة</button>
            <button type="button" onClick={() => { voice.stop(); setAbboudOpen(true); }} data-testid="sara-abboud-teacher-open"
              className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white border border-emerald-400/50 px-1 py-1 text-[10px] sm:text-[11px] font-black leading-tight shadow-md active:scale-95 transition-transform flex items-center justify-center gap-1">
              <span>👨‍🏫</span><span>{L("عبود المعلّم", "Teacher Abboud")}</span>
            </button>
          </div>
        );
      })}
    </div>
    {repeatOpen && <Suspense fallback={null}><SaraRepeatPractice uid={uid} lesson={repeatLesson} onClose={() => setRepeatOpen(false)} /></Suspense>}
    {abboudOpen && <Suspense fallback={null}><AbboudTeacherActivity uid={uid} onClose={() => setAbboudOpen(false)} /></Suspense>}
    <button type="button" onClick={() => { voice.stop(); setSentenceOpen(true); }} data-testid="class-sentence-builder-open"
      className="shrink-0 w-full rounded-2xl border-2 border-indigo-400/70 bg-[#0A1533] px-3 py-2 flex items-center gap-2 text-right active:scale-[0.99] transition-transform" style={{ boxShadow: '0 0 14px #6366f199' }}>
      <span className="w-9 h-9 rounded-full bg-yellow-300 text-[#0A1533] flex items-center justify-center text-lg shrink-0">🧩</span>
      <span className="flex-1 min-w-0"><span className="block text-[13px] font-black text-yellow-300">{L(`ركّب الجملة مع ${persona.nameAr}`, `Build the sentence with ${persona.nameEn}`)}</span>
      <span className="block text-[10.5px] font-bold text-white/70">{L('صور وجمل كاملة، وركّب الجملة من كلماتها — ٣ محاولات', 'Pictures and full sentences; build one from its words, 3 tries')}</span></span>
    </button>
    {sentenceOpen && <Suspense fallback={null}><PictureSentenceBuilder classroomId={persona.id} teacherNameAr={persona.nameAr} teacherGender={persona.gender} voiceName={persona.voice} onClose={() => setSentenceOpen(false)} /></Suspense>}
    <div data-testid="kids-teachers" className="shrink-0 rounded-2xl bg-[#fdfaf3] border-2 border-[#C49E3A] p-2">
      <p className="text-[12px] font-black text-[#002147] mb-1.5">{L("🌱 من الصفر — للصغار والكبار", "🌱 From zero, for kids and adults")}</p>
      <div className="grid grid-cols-5 gap-1">
        {BOARD_PERSONAS.filter(p => p.kids).map(p => {
          const on = persona.id === p.id, k = p.kids!;
          return (
            <button key={p.id} data-testid={`board-persona-${p.id}`} onClick={() => setPersona(p)}
              className="rounded-2xl p-1.5 flex flex-col items-center gap-0.5 bg-white transition-transform active:scale-95" style={{ border: `3px solid ${on ? k.accent : k.accent + '40'}`, background: on ? k.soft : '#fff' }}>
              <img src={`/tutors/${p.id}.webp`} alt={L(p.nameAr, p.nameEn)} loading="lazy" draggable={false} className="w-11 h-11 rounded-full object-cover" style={{ boxShadow: `0 0 0 3px ${k.accent}` }} />
              <span className="text-[13px] font-black" style={{ color: k.ink }}>{L(p.nameAr, p.nameEn)}</span>
              <span className="text-[9px] font-bold text-center leading-tight text-slate-600">{L(p.roleAr, p.roleEn || p.roleAr)}</span>
            </button>
          );
        })}
      </div>
    </div>
    </div>
    <div className="contents class-pick-col class-pick-actions" data-testid="class-pick-actions">
    <input dir="ltr" value={topic} maxLength={300} onChange={e => setTopic(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') void ask(); }}
      placeholder={persona.examplesAr[0]} data-testid="board-topic"
      className="shrink-0 rounded-xl bg-[#0a2d5c] border border-amber-400/40 px-3 py-2 text-[14px] font-bold text-white placeholder:text-white/30 outline-none focus:border-amber-400" />
    <div className="flex flex-wrap gap-1.5 shrink-0">
      {persona.examplesAr.map(e => <button key={e} onClick={() => setTopic(e)} className="px-2 py-1 rounded-full bg-white/5 border border-white/15 text-[11px] font-bold" dir="ltr">{e}</button>)}
    </div>
    {err && <p className="text-[12px] font-bold text-rose-300 shrink-0">{err}</p>}
    {persona.id === 'sara' && (
      <button onClick={() => { voice.stop(); setSaraHub(true); }} data-testid="sara-curricula-open"
        className="shrink-0 rounded-xl border border-amber-400/60 bg-[#0a2d5c] px-3 py-2 text-start flex items-center gap-2">
        <span className="text-[20px]">📚</span>
        <span className="flex-1 min-w-0"><span className="block text-[13px] font-black text-amber-300">{L("مناهج سارة", "Sara's Curricula")}</span><span className="block text-[11px] font-bold text-white/75 truncate">{L("القواعد · المحادثة · القراءة · الكتابة — على السبورة بصوت سارة", "Grammar · Conversation · Reading · Writing, on the board in Sara's voice")}</span></span>
      </button>
    )}
    {persona.id === 'sara' && (
      <button onClick={() => { voice.stop(); setVocabOpen(true); }} data-testid="sara-class-vocab-open"
        className="shrink-0 rounded-xl border border-amber-400/60 bg-[#0a2d5c] px-3 py-2 text-start flex items-center gap-2">
        <span className="text-[20px]">🔤</span>
        <span className="flex-1 min-w-0"><span className="block text-[13px] font-black text-amber-300">{L("مفردات سارة", "Sara's Vocabulary")}</span><span className="block text-[11px] font-bold text-white/75 truncate">{L(`${VOCAB_LESSONS.length} درس · بطاقات مصورة وتمرين بالصور`, `${VOCAB_LESSONS.length} lessons · picture cards & picture quiz`)}</span></span>
      </button>
    )}
    {persona.id === 'sara' && !mock && <Suspense fallback={null}><AbboudLiveJoin uid={uid} /></Suspense>}
    {persona.id === 'sara' && (
      <button onClick={() => { voice.stop(); setAbboudOpen(true); }} data-testid="sara-class-abboud-open"
        className="shrink-0 rounded-xl border border-emerald-400/60 bg-[#0a2d5c] px-3 py-2 text-start flex items-center gap-2">
        <span className="text-[20px]">👨‍🏫</span>
        <span className="flex-1 min-w-0"><span className="block text-[13px] font-black text-emerald-300">{L("عبود المعلّم", "Teacher Abboud")}</span><span className="block text-[11px] font-bold text-white/75 truncate">{L("عبود يشرح لطالبين افتراضيين وسارة تشرف وتوجه", "Abboud teaches two virtual AI students; Sara supervises")}</span></span>
        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">{L("نشاط صفي", "Class")}</span>
      </button>
    )}
    {persona.id === 'sara' && !!tools?.length && (
      <button onClick={() => { voice.stop(); setToolsOpen(true); }} data-testid="sara-class-tools-open"
        className="shrink-0 rounded-xl border border-amber-400/60 bg-[#0a2d5c] px-3 py-2 text-start flex items-center gap-2">
        <span className="text-[20px]">🧰</span>
        <span className="flex-1 min-w-0"><span className="block text-[13px] font-black text-amber-300">{L("أنشطة سارة", "Sara's activities")}</span><span className="block text-[11px] font-bold text-white/75 truncate">{L("الاستماع · النطق · المحادثة · الاختبارات · تقدّمك", "Listening · Pronunciation · Talk · Tests · Progress")}</span></span>
      </button>
    )}
    {toolsOpen && tools && (
      <div className="fixed inset-0 z-[215] bg-slate-950/60 flex items-stretch justify-center" data-testid="sara-class-tools" onClick={() => setToolsOpen(false)}>
        <div className="w-full max-w-xl h-[100dvh] bg-[#fdfaf3] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
          <div className="shrink-0 flex items-center gap-2 px-3 py-2 bg-[#002147] text-white">
            <span className="text-lg">🧰</span><p className="flex-1 text-sm font-black">{L("أنشطة سارة", "Sara's activities")}</p>
            <button onClick={() => setToolsOpen(false)} className="px-2 py-1 rounded-lg hover:bg-white/10 text-[13px] font-black" aria-label="close">✕</button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto p-3 grid gap-3 content-start">
            {(() => {
              const tap = (x: SaraClassTool) => { voice.stop(); if (!x.keepOpen) setToolsOpen(false); x.onClick(); };
              const used = new Set(CLASS_PATH.flatMap(p => p[3]));
              const steps = CLASS_PATH.map(([n, ar, en, ids]) => [n, ar, en, ids.map(id => tools.find(t => t.id === id)).filter(Boolean) as SaraClassTool[]] as const);
              const extra = tools.filter(t => !used.has(t.id) && t.group !== 'settings');
              const settings = tools.filter(t => !used.has(t.id) && t.group === 'settings');
              return <>
                <p className="text-[12px] font-bold text-slate-600 text-center">{L('امشِ مع بندق وسلمى ويوسف خطوة خطوة 👣', 'Walk the path step by step 👣')}</p>
                {steps.map(([n, ar, en, items], si) => !items.length ? null : (
                  <section key={n} className="relative ps-10" data-testid={`sara-class-step-${n}`}>
                    {si < steps.length - 1 && <span className="absolute start-[15px] top-8 bottom-[-14px] w-1 rounded bg-amber-300" />}
                    <span className="absolute start-0 top-0 w-8 h-8 rounded-full bg-[#002147] border-2 border-[#C49E3A] text-amber-300 font-black text-sm flex items-center justify-center">{n}</span>
                    <h3 className="text-[14px] font-black text-[#002147] mb-1.5 pt-1">{L(ar, en)}</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {items.map(x => (
                        <button key={x.id} data-testid={`sara-class-tool-${x.id}`} onClick={() => tap(x)}
                          className="rounded-2xl bg-white border-2 border-amber-200 overflow-hidden flex flex-col active:scale-95 transition-transform text-center">
                          <ActivityArt id={x.id} className="w-full aspect-[4/3] block" />
                          <span className="px-1 py-1.5 text-[12px] font-black text-[#002147] leading-tight">{L(x.labelAr, x.labelEn)}</span>
                        </button>
                      ))}
                    </div>
                  </section>))}
                {extra.length > 0 && <div className="grid grid-cols-2 gap-2">{extra.map(x => (
                  <button key={x.id} data-testid={`sara-class-tool-${x.id}`} onClick={() => tap(x)} className="rounded-2xl bg-white border-2 border-amber-200 overflow-hidden flex flex-col">
                    <ActivityArt id={x.id} className="w-full aspect-[4/3] block" /><span className="py-1.5 text-[12px] font-black text-[#002147]">{L(x.labelAr, x.labelEn)}</span></button>))}</div>}
                {settings.length > 0 && <section className="rounded-2xl bg-white border border-slate-200 p-2">
                  <h3 className="text-[12px] font-black text-slate-500 mb-1.5">{L('⚙️ الإعدادات', '⚙️ Settings')}</h3>
                  <div className="grid grid-cols-4 gap-1.5">{settings.map(x => (
                    <button key={x.id} data-testid={`sara-class-tool-${x.id}`} onClick={() => tap(x)} className="rounded-xl bg-[#fdfaf3] border border-amber-200 overflow-hidden flex flex-col">
                      <ActivityArt id={x.id} className="w-full aspect-[4/3] block" /><span className="py-1 text-[10px] font-black text-[#002147] leading-tight">{L(x.labelAr, x.labelEn)}</span></button>))}</div>
                </section>}
              </>;
            })()}
          </div>
        </div>
      </div>
    )}
    {vocabOpen && <SaraVocabPlayer isOpen uid={uid} unlockAll={unlockAll} onClose={() => { cancelAllSpeech(); setVocabOpen(false); }} />}
    {saraHub && <SaraTracksHub isOpen uid={uid} unlockAll={unlockAll} onClose={() => setSaraHub(false)} />}
    {personaTrack && (
      <button onClick={() => { voice.stop(); setTrack(personaTrack); }} data-testid="tutor-track-open"
        className="shrink-0 rounded-xl border border-amber-400/60 bg-[#0a2d5c] px-3 py-2 text-start flex items-center gap-2">
        <span className="text-[20px]">📚</span>
        <span className="flex-1 min-w-0"><span className="block text-[13px] font-black text-amber-300">{L(`دروس ${persona.nameAr}`, `${persona.nameEn}'s lessons`)}</span><span className="block text-[11px] font-bold text-white/75 truncate">{L(personaTrack.titleAr, personaTrack.titleEn)} · {personaTrack.lessons.length} {L("درس", "lessons")}</span></span>
      </button>
    )}
    {fbTrack && (
      <button onClick={() => { voice.stop(); setFbOpen(true); }} data-testid="tutor-fill-blank-open"
        className="shrink-0 rounded-xl border border-amber-400/60 bg-[#0a2d5c] px-3 py-2 text-start flex items-center gap-2">
        <span className="text-[20px]">🧩</span>
        <span className="flex-1 min-w-0"><span className="block text-[13px] font-black text-amber-300">{L(fbTrack.titleAr, fbTrack.titleEn)}</span><span className="block text-[11px] font-bold text-white/75 truncate">{L("اختر الكلمة الناقصة", "Pick the missing word")} · {fbTrack.lessons.length} {L("درس", "lessons")}</span></span>
      </button>
    )}
    {fbOpen && fbTrack && <Suspense fallback={null}><FillBlankPlayer isOpen track={fbTrack} uid={uid} onClose={() => setFbOpen(false)} /></Suspense>}
    <div className="flex-1" />
    <button onClick={() => void ask()} disabled={!topic.trim() || busy} data-testid="board-ask"
      className="class-pick-ask shrink-0 w-full py-3 rounded-xl bg-amber-400 text-[#001a38] text-[15px] font-black disabled:opacity-40">{busy ? L(`${persona.nameAr} ${persona.gender === 'female' ? 'تجهّز' : 'يجهّز'} السبورة…`, `${persona.nameEn} is preparing the board…`) : L('اشرح لي على السبورة', 'Explain it on the board')}</button>
    </div>
  </>, 'overflow-y-auto overscroll-contain class-pick');

  if (!board) return shell(null);

  if (step === 'board') return shell(<>
    <div className="flex items-center justify-between gap-2 shrink-0">
      <p className="text-[12px] font-black text-amber-300 flex items-center gap-2"><TeacherPhoto p={persona} size={28} /> {L(persona.nameAr, persona.nameEn)} — {L(persona.roleAr, persona.roleEn || persona.roleAr)}</p>
      <VoiceBtn v={voice} text={boardSpeech(board)} p={persona} onPlay={() => playBoard()} />
    </div>
    <div data-testid="board-surface" className="flex-1 min-h-0">
      <Suspense fallback={<div className="w-full h-full rounded-2xl border-2 border-amber-400/60 bg-[#0a2d5c] flex items-center justify-center text-[12px] font-bold text-amber-200">{L("جاري فتح السبورة…", "Opening the board…")}</div>}>
        <TutorTldrawBoard calls={calls} personaId={persona.id} lessonTitle={topic} speaking={voice.state === 'loading' || voice.state === 'playing'} replayKey={boardReplay} onSpeak={() => { setBoardReplay(r => r + 1); playBoard(true); }} />
      </Suspense>
    </div>
    {board.explanationAr && <p className="text-[12px] font-bold text-white/85 shrink-0 line-clamp-3">{board.explanationAr}</p>}
    {trans.banner}
    {!trans.banner && <div className="flex gap-2 shrink-0">
      <button onClick={() => { voice.stop(); setStep('pick'); }} className="px-3 py-3 rounded-xl bg-white/10 text-[13px] font-black">{L("موضوع ثاني", "Another topic")}</button>
      <button onClick={() => { voice.stop(); if (board.checks.length) startCheck(); else void finish(0); }} data-testid="board-next"
        className="flex-1 py-3 rounded-xl bg-amber-400 text-[#001a38] text-[14px] font-black">{board.checks.length ? L('تأكد إنك فهمت', 'Check you understood') : L('تم', 'Done')} <ArrowLeft size={14} className="inline" /></button>
    </div>}
  </>);

  if (step === 'check') {
    const c = board.checks[qi];
    const last = qi === board.checks.length - 1;
    return shell(<>
      <p data-testid="board-q" tabIndex={-1} className="text-[11px] font-black text-amber-300 shrink-0 outline-none">{L('سؤال', 'Question')} {qi + 1} {L('من', 'of')} {board.checks.length}</p>
      <div className="rounded-xl bg-[#0a2d5c] border border-amber-400/40 p-3 shrink-0"><p dir="ltr" className="text-[15px] font-black text-start">{c.q}</p></div>
      <div className="grid gap-1.5 shrink-0">
        {c.options.map((o, i) => {
          const st = picked === null ? 'bg-white text-[#001a38] border-amber-300' : i === c.correctIndex ? 'bg-emerald-100 text-emerald-900 border-emerald-500' : i === picked ? 'bg-rose-100 text-rose-900 border-rose-500' : 'bg-white/60 text-slate-600 border-slate-200';
          return <button key={i} dir="ltr" data-testid="board-option" disabled={picked !== null} onClick={() => { setPicked(i); if (i === c.correctIndex) setCorrect(n => n + 1); }} className={`px-3 py-2.5 rounded-xl border text-[14px] font-bold text-start ${st}`}>{o}</button>;
        })}
      </div>
      {picked !== null && <p className={`text-[13px] font-black shrink-0 ${picked === c.correctIndex ? 'text-emerald-300' : 'text-rose-300'}`}>{picked === c.correctIndex ? <><CheckCircle2 size={15} className="inline" /> {L("صح!", "Correct!")}</> : <><XCircle size={15} className="inline" /> {L("الجواب الصحيح:", "Correct answer:")} <span dir="ltr">{c.options[c.correctIndex]}</span></>}</p>}
      <div className="flex-1" />
      <button disabled={picked === null} data-testid="board-check-next" onClick={() => { if (last) void finish(correct); else { setQi(qi + 1); setPicked(null); } }}
        className="shrink-0 w-full py-3 rounded-xl bg-amber-400 text-[#001a38] text-[15px] font-black disabled:opacity-40">{last ? L('النتيجة', 'Result') : L('التالي', 'Next')}</button>
    </>);
  }

  const total = board.checks.length;
  return shell(<>
    <div className="flex-1 flex flex-col items-center justify-center gap-2 text-center">
      <TeacherPhoto p={persona} size={72} className="mb-1" />
      <p className="text-[18px] font-black text-amber-300">{total ? L(`جاوبت ${correct} من ${total} صح`, `You got ${correct} of ${total} right`) : L('خلصنا الشرح', 'Explanation finished')}</p>
      <p className="text-[12px] font-bold text-white/80">{total && correct === total ? L('ممتاز، فهمت الفكرة.', 'Excellent, you got the idea.') : L('راجع السبورة مرة ثانية إذا تحب.', 'Review the board again if you like.')}</p>
      {saved === 'fail' && <p className="text-[11px] font-bold text-rose-300">{L("ما انحفظت الجلسة، بس ما يأثر على دروسك.", "The session was not saved, but your lessons are not affected.")}</p>}
    </div>
    <div className="flex gap-2 shrink-0">
      <button onClick={() => setStep('board')} className="px-3 py-3 rounded-xl bg-white/10 text-[13px] font-black">{L("رجوع للسبورة", "Back to the board")}</button>
      <button onClick={() => { setTopic(''); setBoard(null); setStep('pick'); }} data-testid="board-new" className="flex-1 py-3 rounded-xl bg-amber-400 text-[#001a38] text-[14px] font-black">{L("موضوع جديد", "New topic")}</button>
    </div>
  </>);
};
export default SaraBoardTutor;
