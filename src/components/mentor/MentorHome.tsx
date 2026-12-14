import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Mic, Square, Send, Volume2, Star, Flame, HelpCircle, RotateCcw, GraduationCap, Loader2, WifiOff, Trophy } from 'lucide-react';
import { auth } from '../../lib/firebase';
import { BidiText } from '../BidiText';
import { saraNarrate, saraStopNarrator } from '../SaraTrackPlayer';
import {
  DAILY_MINUTES, MAX_HINTS, MAX_MSG_LEN, MAX_TRIES, badgesFor, goalEncouragement, goalProgress, hintFor, judgeTry, missedYouMessage, nextBadge,
  type GoalProgress, type HomeworkTask,
} from '../../lib/mentor/core';
import {
  addMinute, checkParentGate, flushPending, makeParentGate, mentorChat, mentorMood, mentorSeen, micConsented, prepareHomework, MIC_DISCLOSURE_AR, MENTOR_AI_DISCLOSURE_AR, type ParentGate,
  readLocalSeen, readMinutes, saveLocalHomework, saveLocalSeen, saveMicConsent, submitHomework, summaryFor, withdrawMicConsent, type ChildProgress, type LocalHomework, type SeenInfo, type MentorReaders, REAL_READERS,
} from '../../lib/mentor/client';

/**
 * 🧭 «المرشد» — the child's own mentor page. Tablet landscape: two columns (chat | homework + stars); portrait/phone: stacked.
 * Reads progress only. Stars/grades come from the server. Voice needs the parent's OK (same card/key as لينا).
 */
type Msg = { id: string; from: 'child' | 'mentor'; text: string };
type MicState = 'idle' | 'listening' | 'thinking' | 'speaking';
const KIND_AR: Record<HomeworkTask['kind'], string> = { easy: 'سهلة 🌱', lesson: 'من درسك 📘', review: 'مراجعة 🔁' };
const getSR = (): any => (typeof window !== 'undefined' ? ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition) : null);
const firstName = (s?: string | null) => (s || '').trim().split(/\s+/)[0] || '';

/** Speak slowly-ish: cloud voice first, browser voice (rate 0.85) as a fallback. */
function speak(text: string, onDone: () => void) {
  const fallback = () => {
    try { const u = new SpeechSynthesisUtterance(text); u.lang = 'ar-SA'; u.rate = 0.85; u.onend = onDone; u.onerror = onDone; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch { onDone(); }
  };
  void saraNarrate(text, fallback, fallback, onDone);
}

export const MentorHome: React.FC<{ uid?: string; name?: string; readers?: Partial<MentorReaders> }> = ({ uid: uidProp, name: nameProp, readers }) => {
  const R = { ...REAL_READERS, ...readers };
  const uid = uidProp || auth.currentUser?.uid || '';
  const name = firstName(nameProp || auth.currentUser?.displayName) || 'بطل';
  const [progress, setProgress] = useState<ChildProgress | null>(null);
  const [seen, setSeen] = useState<SeenInfo | null>(() => (uid ? readLocalSeen(uid) : null));
  const [hw, setHw] = useState<LocalHomework | null>(null);
  const [goals, setGoals] = useState<GoalProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine !== false);
  const [minutes, setMinutes] = useState(() => (uid ? readMinutes(uid) : 0));
  const [missStreak, setMissStreak] = useState(0);
  const [ease, setEase] = useState(false);

  // load: progress (read only) → seen (server) → homework (cache/offline first) → goals
  useEffect(() => {
    if (!uid) { setLoading(false); return; }
    let alive = true;
    (async () => {
      const p = await R.loadChildProgress(uid); if (!alive) return; setProgress(p);
      const s = await mentorSeen(); let si = seen;
      if (s.ok && s.data) { si = s.data; saveLocalSeen(uid, s.data); if (alive) setSeen(s.data); }
      void flushPending(uid);
      const h = await prepareHomework(uid, p, si); if (alive) setHw(h);
      const g = await R.loadGoals(uid); if (alive) setGoals(goalProgress(g, p.passedByTrack));
      if (alive) setLoading(false);
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);
  useEffect(() => {
    const on = () => { setOnline(true); if (uid) void flushPending(uid).then(n => { if (n && hw) setHw(h => h ? { ...h, pending: false } : h); }); };
    const off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, [uid, hw]);
  // daily time limit (device): one tick per visible minute
  useEffect(() => {
    if (!uid) return;
    const t = setInterval(() => { if (document.visibilityState === 'visible') setMinutes(addMinute(uid)); }, 60000);
    return () => clearInterval(t);
  }, [uid]);
  const timeUp = minutes >= DAILY_MINUTES;

  const streak = seen?.streak || 0;
  const stars = seen?.stars || 0;
  const missed = missedYouMessage(seen?.daysAway || 0, name);
  const goalLine = goalEncouragement(goals, name);
  const nb = nextBadge(stars); const badges = badgesFor(stars);

  if (!uid) return <div className="flex-1 flex items-center justify-center p-6 text-center text-[15px] font-bold text-slate-600">سجّل دخولك عشان يعرف المرشد وين وصلت 🌟</div>;

  return (
    <div data-testid="mentor-page" className="flex-1 min-h-0 flex flex-col bg-[#fdfaf3]" dir="rtl">
      {/* top strip: greeting, streak, stars, reminders, goals */}
      <div className="shrink-0 px-3 pt-2.5 pb-2 border-b border-amber-200/70 bg-gradient-to-l from-[#001a38] to-[#0a2d5c] text-white">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[16px] sm:text-[18px] font-black text-[#E8C766]">هلا {name}! 🧭</p>
          <span data-testid="mentor-streak" className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[12px] font-black"><Flame size={14} className="text-orange-300" />{streak} {streak === 1 ? 'يوم' : 'أيام'} متتالية</span>
          <span data-testid="mentor-stars" className="inline-flex items-center gap-1 rounded-full bg-[#C49E3A] text-[#002147] px-2.5 py-1 text-[12px] font-black"><Star size={14} fill="currentColor" />{stars} نجمة</span>
          {badges.length > 0 && <span className="text-[12px] font-black" title={badges.map(b => b.ar).join('، ')}>{badges.map(b => b.icon).join('')}</span>}
          {nb && <span className="text-[11px] font-bold text-white/70">باقي {nb.stars - stars} لوسام «{nb.ar}» {nb.icon}</span>}
          {!online && <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/80 px-2 py-0.5 text-[11px] font-black"><WifiOff size={12} />بدون نت: واجبك يشتغل، ونرسله لما يرجع النت</span>}
        </div>
        {(missed || goalLine || progress?.lastLessonAr) && (
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] font-bold">
            {missed && <span data-testid="mentor-missed-you" className="text-amber-200">{missed}</span>}
            {progress?.lastLessonAr && <span data-testid="mentor-last-lesson" className="text-white/85">آخر شي وصلته: <BidiText text={`«${progress.lastLessonAr}» مع ${progress.lastTeacherAr}`} /></span>}
            {goalLine && <span data-testid="mentor-goal-line" className="text-emerald-200">{goalLine}</span>}
          </div>
        )}
      </div>

      {timeUp ? (
        <div data-testid="mentor-time-up" className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
          <p className="text-[40px]">🌙</p>
          <p className="text-[18px] font-black text-[#002147]">شطّور يا {name}! اشتغلت {DAILY_MINUTES} دقيقة اليوم.</p>
          <p className="text-[14px] font-bold text-slate-600">وقت راحة الحين. بكرة نكمل سوا 💛</p>
        </div>
      ) : (
        <div className="mentor-grid flex-1 min-h-0 grid grid-cols-1 gap-3 p-3 overflow-y-auto [@media(orientation:landscape)_and_(min-width:900px)]:grid-cols-2 [@media(orientation:landscape)_and_(min-width:900px)]:overflow-hidden">
          <MentorChat uid={uid} name={name} loadPage={R.loadChatPage} progress={progress} level={seen?.level || 0} ease={ease || missStreak >= 2} />
          <div className="min-h-0 flex flex-col gap-3 [@media(orientation:landscape)_and_(min-width:900px)]:overflow-y-auto">
            {goals.length > 0 && <GoalsCard goals={goals} />}
            <HomeworkPanel uid={uid} name={name} hw={hw} loading={loading} online={online} onChange={setHw}
              onMiss={m => { setMissStreak(m); if (m >= 2) setEase(true); }}
              onGraded={s => setSeen(v => v ? { ...v, stars: v.stars + s } : v)} />
            <WeeklyChallenge uid={uid} progress={progress} />
          </div>
        </div>
      )}
    </div>
  );
};

const GoalsCard: React.FC<{ goals: GoalProgress[] }> = ({ goals }) => (
  <section data-testid="mentor-goals" className="rounded-3xl border border-emerald-300 bg-emerald-50 p-3">
    <h3 className="text-[15px] font-black text-emerald-900">🎯 أهداف الأسبوع من ماما وبابا</h3>
    <ul className="mt-2 grid gap-1.5">
      {goals.map(g => (
        <li key={g.id} className="flex items-center gap-2 text-[13px] font-bold text-emerald-950">
          <span className="min-w-0 flex-1 truncate">{g.met ? '✅' : '⏳'} {g.teacherAr}: <BidiText text={g.trackAr} /></span>
          <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[12px] font-black">{g.done} من {g.target}</span>
        </li>
      ))}
    </ul>
  </section>
);

// ───────────────────────── chat ─────────────────────────
const MentorChat: React.FC<{ uid: string; name: string; loadPage: MentorReaders['loadChatPage']; progress: ChildProgress | null; level: number; ease: boolean }> = ({ uid, name, loadPage, progress, level, ease }) => {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [cursor, setCursor] = useState<any>(undefined);
  const [text, setText] = useState('');
  const [mic, setMic] = useState<MicState>('idle');
  const [note, setNote] = useState('');
  const [consent, setConsent] = useState(micConsented);
  const [sessionOk, setSessionOk] = useState(false);
  const [gate, setGate] = useState<ParentGate | null>(null);
  const [gateTyped, setGateTyped] = useState('');
  const [askConsent, setAskConsent] = useState(false);
  const recRef = useRef<any>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const supported = !!getSR();

  useEffect(() => { let alive = true; void loadPage(uid).then(p => { if (!alive) return; setMsgs(p.items.map(i => ({ id: i.id, from: i.from, text: i.text }))); setCursor(p.cursor); }); return () => { alive = false; }; }, [uid]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [msgs.length]);
  useEffect(() => () => { try { recRef.current?.abort(); } catch { /* ignore */ } saraStopNarrator(); }, []);
  const older = async () => { const p = await loadPage(uid, cursor); setMsgs(m => [...p.items.map(i => ({ id: i.id, from: i.from, text: i.text })), ...m]); setCursor(p.cursor); };

  const send = useCallback(async (raw: string, mode: 'chat' | 'explain-again' | 'teach-back' | 'help' = 'chat', voice = false) => {
    const t = raw.trim().slice(0, MAX_MSG_LEN); if (!t || mic === 'thinking') return;
    setText(''); setNote('');
    const mine: Msg = { id: `l${Date.now()}`, from: 'child', text: t };
    setMsgs(m => [...m, mine]); setMic('thinking');
    const recent = msgs.slice(-6).map(m => ({ from: m.from, text: m.text }));
    const r = await mentorChat({ text: t, mode, name, summary: progress ? summaryFor(name, progress, level) : `الطالب: ${name}`, recent: ease ? [...recent, { from: 'child', text: '(متعب)' }] : recent });
    const reply = r.data?.reply || (r.status === 0 ? 'ما فيه نت الحين 📶 جرّب بعدين، وواجبك يشتغل بدون نت.' : 'ما قدرت أرد الحين، جرّب بعد شوي 🌿');
    setMsgs(m => [...m, { id: `m${Date.now()}`, from: 'mentor', text: reply }]);
    if (voice && r.data?.voice) { setMic('speaking'); speak(r.data.voice, () => setMic('idle')); } else setMic('idle');
  }, [mic, msgs, name, progress, level, ease]);

  const allowed = () => consent && (sessionOk || micConsented());
  const startMic = () => {
    if (!supported) { setNote('جهازك ما يدعم المايك هنا، اكتب لي بدلها ✍️'); return; }
    if (!allowed()) { setAskConsent(true); return; }
    saraStopNarrator();
    const SR = getSR(); const rec = new SR(); recRef.current = rec;
    rec.lang = 'ar-SA'; rec.interimResults = true; rec.continuous = false;
    let final = '';
    rec.onresult = (e: any) => { let s = ''; for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript; final = s; setText(s); };
    rec.onerror = (e: any) => { setMic('idle'); if (e?.error === 'not-allowed') setNote('المايك مقفول من الإعدادات. تقدر تكتب لي ✍️'); };
    rec.onend = () => { if (final.trim()) void send(final, 'chat', true); else setMic(m => (m === 'listening' ? 'idle' : m)); };
    try { rec.start(); setMic('listening'); } catch { setMic('idle'); }
  };
  const stopMic = () => { try { recRef.current?.stop(); } catch { /* ignore */ } };
  const agree = () => { const saved = saveMicConsent(); setSessionOk(!saved); setConsent(true); setAskConsent(false); setGate(null); setGateTyped(''); };

  const micLabel = mic === 'listening' ? 'أسمعك… اضغط لما تخلص' : mic === 'thinking' ? 'أفكّر…' : mic === 'speaking' ? 'أتكلم… اضغط للإيقاف' : 'اضغط وتكلّم';
  return (
    <section data-testid="mentor-chat" className="min-h-[360px] [@media(orientation:landscape)_and_(min-width:900px)]:min-h-0 flex flex-col rounded-3xl border border-[#C49E3A]/60 bg-white shadow-sm overflow-hidden">
      <header className="shrink-0 flex items-center gap-2 px-3 py-2 bg-[#002147] text-white">
        <span className="text-[20px]">🧭</span>
        <h2 className="text-[15px] font-black text-[#E8C766]">تكلّم مع المرشد</h2>
        {consent && <button onClick={() => { withdrawMicConsent(); setConsent(false); setSessionOk(false); }} className="ms-auto text-[11px] font-bold text-white/60 underline min-h-[44px] px-1">إلغاء موافقة المايك</button>}
      </header>
      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2 flex flex-col gap-2" aria-live="polite" aria-relevant="additions" data-testid="mentor-messages">
        {cursor && <button onClick={() => void older()} className="self-center min-h-[44px] px-3 text-[12px] font-black text-[#002147] underline">رسائل أقدم</button>}
        {!msgs.length && <p className="m-auto max-w-[32ch] text-center text-[14px] font-bold text-slate-600">هلا {name}! أنا المرشد. اسألني عن أي درس، أو قل لي «علّمني اللي تعلمته اليوم» 🌟</p>}
        {msgs.map(m => (
          <div key={m.id} className={`max-w-[85%] rounded-2xl px-3 py-2 text-[14.5px] leading-relaxed font-bold ${m.from === 'child' ? 'self-start bg-amber-100 text-slate-900' : 'self-end bg-[#0a2d5c] text-white'}`} dir="auto">
            <BidiText text={m.text} />
            {m.from === 'mentor' && <button aria-label="اسمع" onClick={() => { setMic('speaking'); speak(m.text, () => setMic('idle')); }} className="ms-2 inline-flex align-middle items-center justify-center w-11 h-11 rounded-full bg-white/10"><Volume2 size={15} /></button>}
          </div>
        ))}
        <div ref={endRef} />
      </div>
      {askConsent && (
        <div data-testid="mentor-mic-consent" role="dialog" aria-label="موافقة ولي الأمر على المايك" className="shrink-0 m-2 rounded-2xl border-2 border-[#C49E3A] bg-amber-50 p-3 text-[#001a38]">
          {!gate ? <>
            <p className="text-[13px] font-bold leading-relaxed">{MIC_DISCLOSURE_AR}</p>
            <p data-testid="mentor-ai-disclosure" className="mt-1 text-[12.5px] font-bold leading-relaxed text-slate-700">{MENTOR_AI_DISCLOSURE_AR}</p>
            <div className="mt-2 flex gap-2"><button onClick={() => setGate(makeParentGate())} className="min-h-[44px] px-4 rounded-xl bg-[#002147] text-white text-[13px] font-black">أوافق (ولي الأمر)</button><button onClick={() => setAskConsent(false)} className="min-h-[44px] px-4 rounded-xl bg-white border border-amber-300 text-[13px] font-black">أكتب بدلها</button></div>
          </> : <>
            <p data-testid="parent-gate-prompt" className="text-[13px] font-black leading-relaxed">{gate.promptAr}</p>
            <div className="mt-2 flex gap-2"><input data-testid="parent-gate-input" inputMode="numeric" autoComplete="off" value={gateTyped} onChange={e => setGateTyped(e.target.value.slice(0, 6))} className="w-28 min-h-[44px] rounded-xl border border-amber-300 px-3 text-[16px] font-black" dir="ltr" aria-label="الرقم بالأرقام" />
              <button data-testid="parent-gate-confirm" onClick={() => { if (checkParentGate(gate, gateTyped)) agree(); else { setGate(makeParentGate()); setGateTyped(''); } }} className="min-h-[44px] px-4 rounded-xl bg-[#002147] text-white text-[13px] font-black">تأكيد</button></div>
          </>}
        </div>
      )}
      <div className="shrink-0 border-t border-amber-100 p-2 flex flex-col gap-2">
        <div className="flex flex-wrap gap-1.5">
          <button data-testid="mentor-didnt-get-it" onClick={() => void send('ما فهمت، اشرحها لي بطريقة ثانية', 'explain-again')} className="min-h-[44px] px-3 rounded-xl bg-amber-100 border border-amber-300 text-[13px] font-black text-[#002147] inline-flex items-center gap-1"><RotateCcw size={14} />ما فهمت</button>
          <button onClick={() => void send('أبي مساعدة، عطني تلميح', 'help')} className="min-h-[44px] px-3 rounded-xl bg-amber-100 border border-amber-300 text-[13px] font-black text-[#002147] inline-flex items-center gap-1"><HelpCircle size={14} />أبي مساعدة</button>
          <button data-testid="mentor-teach-back" onClick={() => { setText(''); setNote('اكتب أو قل اللي تعلمته اليوم بجملتين، وأنا أسمعك 🎓'); setMsgs(m => [...m, { id: `tb${Date.now()}`, from: 'mentor', text: `يلا يا ${name}! علّمني اللي تعلمته اليوم بجملتين 🎓` }]); }} className="min-h-[44px] px-3 rounded-xl bg-amber-100 border border-amber-300 text-[13px] font-black text-[#002147] inline-flex items-center gap-1"><GraduationCap size={14} />علّمني اللي تعلمته اليوم</button>
        </div>
        {note && <p className="text-[12px] font-bold text-slate-600">{note}</p>}
        <div className="flex items-center gap-2">
          <button data-testid="mentor-mic" data-state={mic} onClick={() => (mic === 'listening' ? stopMic() : mic === 'speaking' ? (saraStopNarrator(), window.speechSynthesis?.cancel(), setMic('idle')) : startMic())} disabled={mic === 'thinking'}
            aria-label={micLabel} className={`shrink-0 w-16 h-16 rounded-full flex items-center justify-center shadow-md transition-colors ${mic === 'listening' ? 'bg-rose-500 text-white animate-pulse' : mic === 'thinking' ? 'bg-slate-300 text-slate-600' : mic === 'speaking' ? 'bg-emerald-500 text-white' : 'bg-[#C49E3A] text-[#002147]'}`}>
            {mic === 'listening' ? <Square size={26} /> : mic === 'thinking' ? <Loader2 size={26} className="animate-spin" /> : mic === 'speaking' ? <Volume2 size={26} /> : <Mic size={28} />}
          </button>
          <span className="sr-only" aria-live="assertive">{micLabel}</span>
          <form className="min-w-0 flex-1 flex items-center gap-2" onSubmit={e => { e.preventDefault(); const tb = note.startsWith('اكتب أو قل اللي تعلمته'); void send(text, tb ? 'teach-back' : 'chat'); }}>
            <input value={text} onChange={e => setText(e.target.value.slice(0, MAX_MSG_LEN))} placeholder={micLabel === 'اضغط وتكلّم' ? 'اكتب للمرشد…' : micLabel} dir="auto" aria-label="رسالتك للمرشد"
              className="min-w-0 flex-1 min-h-[48px] rounded-2xl border border-amber-300 bg-amber-50/50 px-3 text-[15px] font-bold" />
            <button type="submit" disabled={!text.trim() || mic === 'thinking'} aria-label="أرسل" className="shrink-0 w-12 h-12 rounded-2xl bg-[#002147] text-white flex items-center justify-center disabled:opacity-40"><Send size={20} /></button>
          </form>
        </div>
        <p className="text-[11px] font-bold text-slate-500" data-testid="mentor-mic-state">{micLabel}</p>
      </div>
    </section>
  );
};

// ───────────────────────── homework ─────────────────────────
const HomeworkPanel: React.FC<{ uid: string; name: string; hw: LocalHomework | null; loading: boolean; online: boolean; onChange: (h: LocalHomework) => void; onMiss: (n: number) => void; onGraded: (stars: number) => void }> = ({ uid, name, hw, loading, online, onChange, onMiss, onGraded }) => {
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [hidden, setHidden] = useState<Record<string, number[]>>({});
  const [busy, setBusy] = useState(false);
  const started = useRef<Record<string, number>>({});
  const misses = useRef(0);
  if (loading && !hw) return <section className="rounded-3xl border border-amber-200 bg-white p-4 text-[14px] font-bold text-slate-500">المرشد يجهّز واجبك… <Loader2 size={14} className="inline animate-spin" /></section>;
  if (!hw) return <section data-testid="mentor-homework-empty" className="rounded-3xl border border-amber-200 bg-white p-4 text-[14px] font-bold text-slate-600">خلّص أول درس مع أي معلم، وبعدها المرشد يعطيك واجب يومي من دروسك 📘</section>;
  const done = (t: HomeworkTask) => { const a = hw.answers.find(x => x.taskId === t.id); return !!a && (a.picks.includes(t.correctIndex) || a.picks.length >= MAX_TRIES); };
  const allDone = hw.tasks.every(done);
  const update = (h: LocalHomework) => { saveLocalHomework(uid, h); onChange(h); };
  const pick = (t: HomeworkTask, i: number) => {
    if (hw.result || done(t)) return;
    const a = hw.answers.find(x => x.taskId === t.id) || { taskId: t.id, picks: [], hints: 0, ms: 0 };
    if (a.picks.includes(i)) return;
    const picks = [...a.picks, i];
    const ms = Date.now() - (started.current[t.id] || Date.now());
    const r = judgeTry(t, i, picks.length, name);
    const answers = [...hw.answers.filter(x => x.taskId !== t.id), { ...a, picks, ms: a.ms || ms }];
    // the UI eases right away; the server works out its own miss streak from its answer key (L2)
    if (picks.length === 1) { misses.current = r.correct ? 0 : misses.current + 1; onMiss(misses.current); if (hw.issued) void mentorMood(hw.day, answers); }
    setMsg(m => ({ ...m, [t.id]: r.messageAr }));
    if (r.eliminate !== undefined) setHidden(h => ({ ...h, [t.id]: [...new Set([...(h[t.id] || []), r.eliminate!])] }));
    update({ ...hw, answers });
  };
  const help = (t: HomeworkTask) => {
    const a = hw.answers.find(x => x.taskId === t.id) || { taskId: t.id, picks: [], hints: 0, ms: 0 };
    if (a.hints >= MAX_HINTS) return;
    const h = hintFor(t, a.hints + 1, a.picks); if (!h) return;
    setMsg(m => ({ ...m, [t.id]: h.textAr }));
    if (h.eliminate !== undefined) setHidden(x => ({ ...x, [t.id]: [...new Set([...(x[t.id] || []), h.eliminate!])] }));
    update({ ...hw, answers: [...hw.answers.filter(x => x.taskId !== t.id), { ...a, hints: a.hints + 1 }] });
  };
  const finish = async () => { setBusy(true); const r = await submitHomework(uid, hw); setBusy(false); onChange(r); if (r.result) onGraded(r.result.stars); };
  return (
    <section data-testid="mentor-homework" className="rounded-3xl border border-[#C49E3A]/60 bg-white p-3 shadow-sm">
      <div className="flex items-center gap-2">
        <h2 className="text-[16px] font-black text-[#002147]">📝 واجب اليوم: ٣ مهام قصيرة</h2>
        <span className="ms-auto text-[12px] font-black text-slate-500">{hw.tasks.filter(done).length} من {hw.tasks.length}</span>
      </div>
      <ol className="mt-2 grid gap-2.5">
        {hw.tasks.map((t, n) => {
          const a = hw.answers.find(x => x.taskId === t.id); const fin = done(t); const won = !!a?.picks.includes(t.correctIndex);
          const g = hw.result?.graded.find(x => x.taskId === t.id);
          return (
            <li key={t.id} data-testid={`mentor-task-${n + 1}`} className={`rounded-2xl border p-2.5 ${fin ? (won ? 'border-emerald-300 bg-emerald-50' : 'border-amber-300 bg-amber-50') : 'border-slate-200 bg-slate-50'}`} onPointerDown={() => { if (!started.current[t.id]) started.current[t.id] = Date.now(); }}>
              <div className="flex items-center gap-2 text-[11.5px] font-black text-slate-500">
                <span className="rounded-full bg-white px-2 py-0.5 border border-slate-200">{KIND_AR[t.kind]}</span>
                <span className="truncate">مع {t.teacherAr} · <BidiText text={t.titleAr} /></span>
                {g && <span className="ms-auto shrink-0 text-[#C49E3A]">{'★'.repeat(g.stars)}</span>}
              </div>
              <p className="mt-1.5 text-[15px] font-black text-[#001a38] leading-snug" dir="auto"><BidiText text={t.promptAr} /></p>
              {t.promptEn && <p className="mt-0.5 text-[14px] font-bold text-slate-700" dir="ltr">{t.promptEn}</p>}
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {t.options.map((o, i) => {
                  if ((hidden[t.id] || []).includes(i) && !a?.picks.includes(i)) return null;
                  const picked = a?.picks.includes(i); const right = fin && i === t.correctIndex;
                  return <button key={i} onClick={() => pick(t, i)} disabled={fin || !!hw.result} dir="auto"
                    className={`min-h-[48px] rounded-xl border px-3 text-start text-[15px] font-bold transition-colors ${right ? 'bg-emerald-500 border-emerald-600 text-white' : picked ? 'bg-amber-200 border-amber-400 text-slate-800' : 'bg-white border-slate-300 text-slate-900 hover:border-[#C49E3A]'}`}><bdi>{o}</bdi></button>;
                })}
              </div>
              <div className="mt-1.5 flex items-start gap-2">
                {msg[t.id] && <p className="min-w-0 flex-1 text-[13px] font-bold text-[#0a2d5c]" aria-live="polite" dir="auto"><BidiText text={msg[t.id]} /></p>}
                {!fin && <button onClick={() => help(t)} disabled={(a?.hints || 0) >= MAX_HINTS} className="ms-auto shrink-0 min-h-[44px] px-3 rounded-xl bg-white border border-amber-300 text-[12.5px] font-black text-[#002147] disabled:opacity-40">أبي مساعدة ({MAX_HINTS - (a?.hints || 0)})</button>}
              </div>
            </li>
          );
        })}
      </ol>
      {hw.result ? (
        <div data-testid="mentor-homework-result" className="mt-3 rounded-2xl bg-[#002147] p-3 text-white text-center">
          <p className="text-[18px] font-black text-[#E8C766]"><Trophy size={18} className="inline" /> كسبت {hw.result.stars} نجمة يا {name}!</p>
          <p className="text-[12.5px] font-bold text-white/80">{hw.result.level > 0 ? 'بكرة نرفع التحدي شوي 💪' : hw.result.level < 0 ? 'بكرة نخليها أخف وأحلى 🌿' : 'تعبك يبان، بكرة نكمل 🌟'}</p>
        </div>
      ) : hw.pending ? (
        <p data-testid="mentor-homework-pending" className="mt-3 rounded-2xl bg-amber-100 p-2.5 text-center text-[13px] font-black text-[#002147]">حفظنا إجاباتك ✅ ونرسلها للمرشد أول ما يرجع النت.</p>
      ) : (
        <button data-testid="mentor-homework-submit" onClick={() => void finish()} disabled={!allDone || busy}
          className="mt-3 w-full min-h-[52px] rounded-2xl bg-[#C49E3A] text-[#002147] text-[16px] font-black disabled:opacity-40 shadow-md">{busy ? 'نصحّح…' : allDone ? (online ? 'خلصت! صحّح لي واجبي ⭐' : 'خلصت! احفظ لين يرجع النت') : 'جاوب الثلاث مهام وبعدين نصحّح'}</button>
      )}
    </section>
  );
};

// ───────────────────────── weekly challenge (optional) ─────────────────────────
const WeeklyChallenge: React.FC<{ uid: string; progress: ChildProgress | null }> = ({ uid, progress }) => {
  const word = useMemo(() => {
    const ex = (progress?.pool || []).flatMap(l => l.questions.flatMap(q => q.options)).map(String).filter(w => /^[a-z]{3,8}$/i.test(w));
    if (!ex.length) return null;
    const wk = Math.floor(Date.now() / (7 * 864e5)); return ex[wk % ex.length].toLowerCase();
  }, [progress]);
  const key = `mentor_challenge_${uid}_${Math.floor(Date.now() / (7 * 864e5))}`;
  const [solved, setSolved] = useState(() => { try { return localStorage.getItem(key) === '1'; } catch { return false; } });
  const [typed, setTyped] = useState(''); const [tries, setTries] = useState(0);
  if (!word) return null;
  const scrambled = word.split('').sort().join(' ').toUpperCase();
  const check = () => { if (typed.trim().toLowerCase() === word) { setSolved(true); try { localStorage.setItem(key, '1'); } catch { /* ignore */ } } else setTries(n => n + 1); };
  return (
    <section data-testid="mentor-challenge" className="rounded-3xl border border-indigo-200 bg-indigo-50 p-3">
      <h3 className="text-[15px] font-black text-indigo-900">🧩 لغز الأسبوع (اختياري)</h3>
      {solved ? <p className="mt-1 text-[14px] font-black text-emerald-700">🏅 حليت لغز الأسبوع! الكلمة: <bdi dir="ltr">{word}</bdi></p> : <>
        <p className="mt-1 text-[13px] font-bold text-indigo-950">رتّب الحروف وتطلع كلمة من دروسك: <bdi dir="ltr" className="font-black tracking-widest">{scrambled}</bdi></p>
        <div className="mt-2 flex gap-2"><input value={typed} onChange={e => setTyped(e.target.value.slice(0, 12))} dir="ltr" aria-label="الكلمة" className="min-w-0 flex-1 min-h-[44px] rounded-xl border border-indigo-200 px-3 text-[15px] font-bold" />
          <button onClick={check} className="shrink-0 min-h-[44px] px-4 rounded-xl bg-indigo-700 text-white text-[13px] font-black">تحقق</button></div>
        {tries > 0 && <p className="mt-1 text-[12px] font-bold text-indigo-800">قريب! {tries >= 2 ? `تبدأ بحرف ${word[0].toUpperCase()}` : 'جرّب ترتيب ثاني'}</p>}
      </>}
    </section>
  );
};
export default MentorHome;
