import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Timer, Flame, Play } from 'lucide-react';
import { useLandscapeSplit } from '../../lib/useLandscapeSplit';
import {
  REVIEW_SECONDS, buildReviewQ, dueCards, finishReviewDay, gradeCard, readDeck, readReviewStats, saveDeck, starterCards, vocabFor, dayNumber,
  type DeckCard, type LevelPick, type ReviewQ,
} from '../../lib/majlis';
import { SectionHeader, HearBtn, useSay, useT, useMajlisLang } from './ui';

/**
 * 🧠 مراجعة ذكية — a 5-minute daily session of the student's own mistakes (Leitner boxes: 1, 2, 4, 7, 15 days).
 * Mistakes come from stories, role-plays, pronunciation, missions and flashcards; when few are due, real words from
 * Sara's vocabulary track fill the session. A missed card comes back later in the same session.
 */
export const MIN_SESSION = 8;
const SRC_AR: Record<DeckCard['source'], [string, string]> = { story: ['من القصة', 'from a story'], pron: ['من تحدي النطق', 'from pronunciation'], roleplay: ['من المواقف', 'from a role-play'], mission: ['من مهمة الأسبوع', 'from the mission'], notebook: ['من دفترك', 'from your notebook'], starter: ['كلمة جديدة', 'new word'] };
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export const Review: React.FC<{ level: LevelPick; onBack: () => void }> = ({ level, onBack }) => {
  const tr = useT(); const { lang } = useMajlisLang(); const split = useLandscapeSplit(); const sp = useSay();
  const [deck, setDeck] = useState<DeckCard[]>(readDeck);
  const [stats, setStats] = useState(readReviewStats);
  const today = dayNumber();
  const due = useMemo(() => dueCards(deck, today), [deck, today]);
  const [phase, setPhase] = useState<'start' | 'run' | 'end'>('start');
  const [queue, setQueue] = useState<DeckCard[]>([]);
  const [q, setQ] = useState<ReviewQ | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [left, setLeft] = useState(REVIEW_SECONDS);
  const [tally, setTally] = useState({ right: 0, wrong: 0 });
  const tallyRef = useRef(tally);
  const pool = useMemo(() => [...vocabFor(level), ...deck.filter(c => c.kind === 'word' && c.back).map(c => ({ en: c.front, ar: c.back }))], [level, deck]);
  const newCount = Math.max(0, MIN_SESSION - due.length);

  const start = () => {
    const extra = starterCards(level, newCount, deck, today);
    const d2 = [...deck, ...extra.map(c => ({ ...c, box: 1 }))];
    setDeck(d2); saveDeck(d2);
    const qu = [...due, ...extra.map(c => ({ ...c, box: 1 }))];
    setQueue(qu.slice(1)); setQ(qu[0] ? buildReviewQ(qu[0], pool, Math.random, lang) : null); setPicked(null);
    setLeft(REVIEW_SECONDS); setTally({ right: 0, wrong: 0 }); tallyRef.current = { right: 0, wrong: 0 }; setPhase(qu.length ? 'run' : 'end');
  };
  const end = () => { setPhase('end'); setStats(finishReviewDay(readReviewStats(), tallyRef.current.right)); sp.stop(); };
  useEffect(() => {
    if (phase !== 'run') return;
    const id = window.setInterval(() => setLeft(s => s - 1), 1000);
    return () => window.clearInterval(id);
  }, [phase]);
  useEffect(() => { if (phase === 'run' && left <= 0) { const t = window.setTimeout(end, 0); return () => window.clearTimeout(t); } }, [left, phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (i: number) => {
    if (!q || picked !== null) return;
    setPicked(i); const ok = i === q.correct;
    const d2 = gradeCard(deck, q.card.id, ok, today); setDeck(d2); saveDeck(d2);
    const t2 = ok ? { ...tally, right: tally.right + 1 } : { ...tally, wrong: tally.wrong + 1 };
    tallyRef.current = t2; setTally(t2);
    if (!ok) setQueue(qu => { const at = Math.min(3, qu.length); return [...qu.slice(0, at), q.card, ...qu.slice(at)]; });
    if (q.type !== 'fix') sp.say(q.card.front);
  };
  const next = () => {
    if (!queue.length) { end(); return; }
    const [c, ...rest] = queue; setQueue(rest); setQ(buildReviewQ(c, pool, Math.random, lang)); setPicked(null);
  };

  if (phase === 'start' || phase === 'end') {
    const boxes = [1, 2, 3, 4, 5].map(b => deck.filter(c => c.box === b).length);
    const summary = (
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-white border border-slate-200 p-3 text-center"><p className="text-[24px] font-black text-[#BE185D]" data-testid="majlis-due">{due.length}</p><p className="text-[11px] font-bold text-slate-500">{tr('مستحقة اليوم', 'Due today')}</p></div>
          <div className="rounded-2xl bg-white border border-slate-200 p-3 text-center"><p className="text-[24px] font-black text-[#002147]">{deck.length}</p><p className="text-[11px] font-bold text-slate-500">{tr('بطاقة', 'cards')}</p></div>
          <div className="rounded-2xl bg-white border border-slate-200 p-3 text-center"><p className="text-[24px] font-black text-amber-600"><Flame size={20} className="inline" /> {stats.streak}</p><p className="text-[11px] font-bold text-slate-500">{tr('أيام متتالية', 'day streak')}</p></div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-3">
          <p className="text-[12px] font-black text-[#002147] mb-2">📦 {tr('صناديق الحفظ (كل ما تعرف الكلمة تنتقل لصندوق أبعد)', 'Memory boxes (each right answer moves a card further)')}</p>
          <div className="flex items-end gap-1.5 h-20">
            {boxes.map((n, i) => <div key={i} className="flex-1 flex flex-col items-center justify-end gap-1"><span className="text-[11px] font-black text-[#002147]">{n}</span><div className="w-full rounded-t-lg bg-[#C49E3A]" style={{ height: `${Math.max(6, Math.min(56, n * 6))}px`, opacity: 0.45 + i * 0.13 }} /><span className="text-[10px] font-bold text-slate-500">{[1, 2, 4, 7, 15][i]}{tr('ي', 'd')}</span></div>)}
          </div>
        </div>
      </div>
    );
    return (
      <div className="flex-1 min-h-0 flex flex-col">
        <SectionHeader emoji="🧠" title={tr('مراجعة ذكية', 'Smart review')} sub={tr('٥ دقايق يوميًا لأغلاطك', '5 minutes a day on your mistakes')} onBack={onBack} />
        <div className={`flex-1 min-h-0 overflow-y-auto p-3 ${split ? 'grid grid-cols-2 gap-3 content-start' : 'flex flex-col gap-3'}`}>
          <div className="flex flex-col gap-3">
            {phase === 'end' && <div data-testid="majlis-review-end" className="rounded-3xl bg-emerald-50 border-2 border-emerald-300 p-4 text-center">
              <p className="text-[18px] font-black text-[#002147]">🎉 {tr('خلصت مراجعة اليوم', 'Today’s review is done')}</p>
              <p className="text-[13px] font-bold text-slate-600">✅ {tally.right} · ❌ {tally.wrong}</p>
              <p className="text-[12px] font-bold text-slate-500 mt-1">{tr('الغلط يرجع لك بكرة، والصح يتأجل أكثر', 'Missed cards return tomorrow; right ones wait longer')}</p>
            </div>}
            <div className="rounded-3xl bg-gradient-to-br from-[#002147] to-[#0a2d5c] text-white p-4 flex flex-col gap-2">
              <p className="text-[15px] font-black text-[#E8C766]">⏱️ {tr('جلسة ٥ دقايق', '5-minute session')}</p>
              <p className="text-[12.5px] font-bold text-white/85">{due.length ? tr(`${due.length} بطاقة من أغلاطك مستحقة`, `${due.length} of your mistake cards are due`) : tr('ما عندك أغلاط مستحقة اليوم 👏', 'No mistake cards due today 👏')}{newCount ? tr(` + ${newCount} كلمات جديدة من قاموس سارة`, ` + ${newCount} new words from Sara’s list`) : ''}</p>
              <button type="button" onClick={start} data-testid="majlis-review-start" className="mt-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#C49E3A] text-[#002147] py-3 text-[15px] font-black"><Play size={17} /> {phase === 'end' ? tr('جلسة ثانية', 'Another session') : tr('ابدأ المراجعة', 'Start review')}</button>
            </div>
          </div>
          {summary}
        </div>
      </div>
    );
  }

  if (!q) return null;
  const isWord = q.type !== 'fix';
  const prompt = (
    <div className="rounded-3xl bg-white border-2 border-[#C49E3A]/60 p-4 flex flex-col items-center gap-2 text-center" data-testid={`majlis-rq-${q.type}`}>
      <span className="text-[11px] font-black rounded-full bg-slate-100 text-slate-600 px-2 py-0.5">{tr(...SRC_AR[q.card.source])} · 📦 {q.card.box}</span>
      {q.card.emoji && q.type === 'meaning' && <span className="text-[46px] leading-none">{q.card.emoji}</span>}
      {q.type === 'meaning' && <><p dir="ltr" className="text-[26px] font-black text-[#002147]">{q.prompt}</p><p className="text-[12px] font-bold text-slate-500">{tr('وش معناها؟', 'What does it mean?')}</p></>}
      {q.type === 'english' && <><p className="text-[24px] font-black text-[#002147]">{q.prompt}</p><p className="text-[12px] font-bold text-slate-500">{tr('وش الكلمة بالإنجليزي؟', 'Which English word?')}</p></>}
      {q.type === 'listen' && <><p className="text-[15px] font-black text-[#002147]">{tr('اسمع واختر الكلمة', 'Listen and pick the word')}</p></>}
      {q.type === 'fix' && <><p className="text-[15px] font-black text-[#002147]">{tr('أي جملة هي الصح؟', 'Which one is correct?')}</p>{picked !== null && q.card.note && <p className="text-[12px] font-bold text-slate-600">💡 {q.card.note}</p>}</>}
      {isWord && <HearBtn text={q.card.front} sp={sp} testId="majlis-rq-hear" />}
      {picked !== null && q.card.example && <p dir="ltr" className="text-[13px] font-bold text-slate-600 italic">“{q.card.example}”</p>}
    </div>
  );
  const options = (
    <div className="flex flex-col gap-2">
      {q.options.map((o, i) => {
        const st = picked === null ? 'idle' : i === q.correct ? 'right' : i === picked ? 'wrong' : 'dim';
        return <button key={i} type="button" disabled={picked !== null} onClick={() => pick(i)} data-testid={`majlis-ro-${i}`}
          className={`rounded-2xl border-2 px-3 py-3 text-[15px] font-black text-center ${st === 'right' ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : st === 'wrong' ? 'border-rose-400 bg-rose-50 text-rose-700' : st === 'dim' ? 'border-slate-100 text-slate-400 bg-white' : 'border-slate-200 bg-white hover:border-[#C49E3A] text-[#002147]'}`}>
          <span dir={/[A-Za-z]/.test(o) ? 'ltr' : 'rtl'}>{o}</span></button>;
      })}
    </div>
  );
  const nextBtn = <button type="button" onClick={next} disabled={picked === null} data-testid="majlis-review-next" className="w-full py-3 rounded-2xl bg-[#002147] text-white text-[15px] font-black disabled:opacity-30">{tr('التالي', 'Next')}</button>;
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <SectionHeader emoji="🧠" title={tr('مراجعة ذكية', 'Smart review')} sub={`✅ ${tally.right} · ❌ ${tally.wrong} · ${tr('باقي', 'left')} ${queue.length + 1}`} onBack={end}
        right={<span data-testid="majlis-timer" className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[13px] font-black ${left <= 30 ? 'bg-rose-600' : 'bg-white/15'}`}><Timer size={14} />{fmt(Math.max(0, left))}</span>} />
      {split
        ? <div className="flex-1 min-h-0 grid grid-cols-2 gap-3 p-3"><div className="min-h-0 overflow-y-auto flex flex-col justify-center">{prompt}</div><div className="min-h-0 flex flex-col gap-2"><div className="flex-1 min-h-0 overflow-y-auto flex flex-col justify-center">{options}</div>{nextBtn}</div></div>
        : <><div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-3">{prompt}{options}</div><div className="shrink-0 p-3 pt-0">{nextBtn}</div></>}
    </div>
  );
};
export default Review;
