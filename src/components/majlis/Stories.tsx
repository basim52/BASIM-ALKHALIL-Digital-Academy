import React, { useRef, useState } from 'react';
import { Play, Square, Check, BookmarkPlus, BookmarkCheck } from 'lucide-react';
import { useLandscapeSplit } from '../../lib/useLandscapeSplit';
import { STORIES, type Story } from '../../data/majlis/stories';
import { addMistake, addNote, inNotebook, readDeck, readNotebook, readStories, saveDeck, saveNotebook, saveStoryResult, storyOfDay, levelMatches, type LevelPick, type NoteWord } from '../../lib/majlis';
import { SectionHeader, LevelChips, HearBtn, useSay, useT, useMajlisLang } from './ui';

/** 📖 قصة سارة اليومية — read and listen (Sara's cloud voice, one sentence at a time), save words, then answer questions. */
const Reader: React.FC<{ story: Story; onBack: () => void; onDone: () => void }> = ({ story, onBack, onDone }) => {
  const tr = useT(); const { en } = useMajlisLang(); const split = useLandscapeSplit(); const sp = useSay();
  const [showAr, setShowAr] = useState<Set<number>>(new Set());
  const [playing, setPlaying] = useState(-1);
  const playTok = useRef(0);
  const [notes, setNotes] = useState<NoteWord[]>(readNotebook);
  const [answers, setAnswers] = useState<(number | null)[]>(story.questions.map(() => null));
  const [tab, setTab] = useState<'read' | 'quiz'>('read');
  const score = answers.filter((a, i) => a === story.questions[i].correct).length;
  const finished = answers.every(a => a !== null);

  const playAll = (from = 0) => {
    const tok = ++playTok.current;
    const step = (i: number) => {
      if (tok !== playTok.current) return;
      if (i >= story.lines.length) { setPlaying(-1); return; }
      setPlaying(i); sp.say(story.lines[i].en, () => step(i + 1));
    };
    step(from);
  };
  const stopAll = () => { playTok.current++; setPlaying(-1); sp.stop(); };
  const save = (w: Story['words'][number]) => { const n = addNote(notes, { en: w.en, ar: w.ar, example: w.example, emoji: w.emoji, source: 'story' }); saveNotebook(n); setNotes(n); };
  const answer = (qi: number, oi: number) => {
    if (answers[qi] !== null) return;
    const next = answers.map((a, i) => i === qi ? oi : a); setAnswers(next);
    const q = story.questions[qi];
    if (oi !== q.correct && q.w !== undefined) { const w = story.words[q.w]; saveDeck(addMistake(readDeck(), { kind: 'word', front: w.en, back: w.ar, emoji: w.emoji, example: w.example, source: 'story' })); }
    if (next.every(a => a !== null)) { saveStoryResult(story.id, next.filter((a, i) => a === story.questions[i].correct).length, story.questions.length); onDone(); }
  };

  const reading = (
    <div className="flex flex-col gap-3">
      <div className="rounded-3xl bg-gradient-to-br from-[#002147] to-[#0a2d5c] text-white p-4 flex items-center gap-3">
        <span className="text-[52px] leading-none">{story.emoji}</span>
        <div className="min-w-0 flex-1"><p dir="ltr" className="text-[19px] font-black text-[#E8C766] text-start">{story.titleEn}</p>{!en && <p className="text-[12px] font-bold text-white/75">{story.titleAr} · {story.level}</p>}{en && <p className="text-[12px] font-bold text-white/75">{story.level}</p>}</div>
        {playing >= 0
          ? <button type="button" onClick={stopAll} data-testid="majlis-story-stop" className="shrink-0 inline-flex items-center gap-1.5 rounded-2xl bg-rose-600 px-3 py-2.5 text-[13px] font-black"><Square size={15} />{tr('إيقاف', 'Stop')}</button>
          : <button type="button" onClick={() => playAll(0)} data-testid="majlis-story-play" className="shrink-0 inline-flex items-center gap-1.5 rounded-2xl bg-[#C49E3A] text-[#002147] px-3 py-2.5 text-[13px] font-black"><Play size={15} />{tr('اسمع القصة', 'Listen')}</button>}
      </div>
      {!en && <p className="text-[11px] font-bold text-slate-500">{tr('اضغط أي جملة عشان تشوف معناها بالعربي', 'Tap a sentence to see it in Arabic')}</p>}
      <div className="rounded-2xl bg-white border border-slate-200 p-3 flex flex-col gap-1.5" data-testid="majlis-story-text">
        {story.lines.map((l, i) => (
          <div key={i} className={`rounded-xl px-2 py-1 transition ${playing === i ? 'bg-amber-100 ring-2 ring-amber-300' : ''}`}>
            <div className="flex items-start gap-1.5">
              <button type="button" onClick={() => { if (en) return; setShowAr(s => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; }); }} className="flex-1 min-w-0 text-start">
                <span dir="ltr" className="block text-[15.5px] leading-relaxed font-bold text-[#002147] text-start">{l.en}</span>
              </button>
              <HearBtn text={l.en} sp={sp} small />
            </div>
            {!en && showAr.has(i) && <p className="text-[12.5px] font-bold text-[#BE185D] pe-9">{l.ar}</p>}
          </div>
        ))}
      </div>
      <div className="rounded-2xl bg-white border border-slate-200 p-3">
        <p className="text-[13px] font-black text-[#002147] mb-2">📒 {tr('كلمات القصة (احفظها في دفترك)', 'Story words (save to your notebook)')}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {story.words.map(w => { const saved = inNotebook(notes, w.en); return (
            <div key={w.en} className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-2 py-1.5">
              <span className="text-[22px]">{w.emoji}</span>
              <div className="min-w-0 flex-1"><p dir="ltr" className="text-[13.5px] font-black text-[#002147] text-start">{w.en}</p>{!en && <p className="text-[11px] font-bold text-slate-500">{w.ar}</p>}</div>
              <HearBtn text={w.en} sp={sp} small />
              <button type="button" onClick={() => save(w)} disabled={saved} data-testid="majlis-save-word" aria-label={saved ? tr('محفوظة', 'Saved') : tr('احفظ', 'Save')}
                className={`w-8 h-8 shrink-0 inline-flex items-center justify-center rounded-xl ${saved ? 'bg-emerald-100 text-emerald-700' : 'bg-[#002147] text-white'}`}>{saved ? <BookmarkCheck size={15} /> : <BookmarkPlus size={15} />}</button>
            </div>
          ); })}
        </div>
      </div>
    </div>
  );

  const quiz = (
    <div className="flex flex-col gap-2.5" data-testid="majlis-story-quiz">
      <p className="text-[14px] font-black text-[#002147]">❓ {tr('أسئلة الفهم', 'Comprehension questions')}</p>
      {story.questions.map((q, qi) => { const a = answers[qi]; return (
        <div key={qi} className="rounded-2xl bg-white border border-slate-200 p-3">
          <p dir="ltr" className="text-[14px] font-black text-[#002147] text-start">{qi + 1}. {q.q}</p>
          {!en && <p className="text-[11px] font-bold text-slate-500 mb-2">{q.qAr}</p>}
          <div className="flex flex-col gap-1.5">
            {q.options.map((o, oi) => {
              const st = a === null ? 'idle' : oi === q.correct ? 'right' : oi === a ? 'wrong' : 'dim';
              return <button key={oi} type="button" disabled={a !== null} onClick={() => answer(qi, oi)} data-testid={`majlis-q${qi}-o${oi}`}
                className={`text-start rounded-xl border-2 px-3 py-2 text-[13.5px] font-bold ${st === 'right' ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : st === 'wrong' ? 'border-rose-400 bg-rose-50 text-rose-700' : st === 'dim' ? 'border-slate-100 text-slate-400' : 'border-slate-200 hover:border-[#C49E3A] text-[#002147]'}`}><span dir="ltr">{o}</span></button>;
            })}
          </div>
          {a !== null && <p className={`mt-1.5 text-[12px] font-bold ${a === q.correct ? 'text-emerald-700' : 'text-rose-700'}`}>{a === q.correct ? '✅ ' : '💡 '}{en ? q.whyEn : q.whyAr}</p>}
        </div>
      ); })}
      {finished && <div data-testid="majlis-story-result" className="rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-3 text-center">
        <p className="text-[16px] font-black text-[#002147]">{score === story.questions.length ? '🌟' : '👏'} {score}/{story.questions.length}</p>
        <p className="text-[12px] font-bold text-slate-600">{score === story.questions.length ? tr('فهمت القصة كلها!', 'You understood the whole story!') : tr('الكلمات اللي غلطت فيها راحت للمراجعة الذكية', 'Words you missed went to Smart review')}</p>
      </div>}
    </div>
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col" data-testid={`majlis-story-${story.id}`}>
      <SectionHeader emoji="📖" title={story.titleEn} sub={en ? story.level : `${story.titleAr} · ${story.level}`} onBack={() => { stopAll(); onBack(); }} />
      {split
        ? <div className="flex-1 min-h-0 grid grid-cols-2 gap-3 p-3"><div className="min-h-0 overflow-y-auto">{reading}</div><div className="min-h-0 overflow-y-auto">{quiz}</div></div>
        : <>
            <div className="shrink-0 flex gap-1.5 px-3 pt-2">
              {(['read', 'quiz'] as const).map(t => <button key={t} type="button" onClick={() => setTab(t)} data-testid={`majlis-story-tab-${t}`} className={`flex-1 py-2 rounded-xl text-[13px] font-black ${tab === t ? 'bg-[#002147] text-white' : 'bg-white border border-slate-200 text-slate-600'}`}>{t === 'read' ? tr('📖 القصة', '📖 Story') : tr(`❓ الأسئلة ${answers.filter(x => x !== null).length}/${story.questions.length}`, `❓ Questions ${answers.filter(x => x !== null).length}/${story.questions.length}`)}</button>)}
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3">{tab === 'read' ? reading : quiz}</div>
            {tab === 'read' && <div className="shrink-0 p-3 pt-0"><button type="button" onClick={() => { stopAll(); setTab('quiz'); }} data-testid="majlis-story-to-quiz" className="w-full py-3 rounded-2xl bg-[#C49E3A] text-[#002147] text-[14px] font-black">{tr('جاوب الأسئلة', 'Answer the questions')} ❓</button></div>}
          </>}
      {sp.err && <p className="shrink-0 px-3 pb-1 text-[11px] font-bold text-rose-600">{sp.err}</p>}
    </div>
  );
};

export const Stories: React.FC<{ level: LevelPick; setLevel: (l: LevelPick) => void; onBack: () => void }> = ({ level, setLevel, onBack }) => {
  const tr = useT(); const { en } = useMajlisLang();
  const [open, setOpen] = useState<Story | null>(null);
  const [rec, setRec] = useState(readStories);
  if (open) return <Reader story={open} onBack={() => setOpen(null)} onDone={() => setRec(readStories())} />;
  const today = storyOfDay(STORIES, level);
  const list = STORIES.filter(s => levelMatches(level, s.level));
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <SectionHeader emoji="📖" title={tr('قصة سارة اليومية', 'Sara’s daily story')} sub={tr(`${STORIES.length} قصة بثلاث مستويات`, `${STORIES.length} stories, 3 levels`)} onBack={onBack} />
      <div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-3">
        <LevelChips value={level} onChange={setLevel} />
        <button type="button" onClick={() => setOpen(today)} data-testid="majlis-story-today" className="text-start rounded-3xl bg-gradient-to-br from-[#002147] to-[#0a2d5c] text-white p-4 flex items-center gap-3 shadow-lg border border-[#C49E3A]/60">
          <span className="text-[50px] leading-none">{today.emoji}</span>
          <span className="min-w-0 flex-1"><span className="block text-[11px] font-black text-amber-300">☀️ {tr('قصة اليوم', 'Today’s story')} · {today.level}</span><span dir="ltr" className="block text-[18px] font-black text-[#E8C766] text-start">{today.titleEn}</span>{!en && <span className="block text-[12px] font-bold text-white/75">{today.titleAr}</span>}</span>
          {rec[today.id] && <span className="shrink-0 rounded-full bg-emerald-500 text-white text-[11px] font-black px-2 py-1"><Check size={12} className="inline" /> {rec[today.id].score}/{rec[today.id].total}</span>}
        </button>
        <p className="text-[13px] font-black text-[#002147]">{tr('كل القصص', 'All stories')}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2" data-testid="majlis-story-list">
          {list.map(s => (
            <button key={s.id} type="button" onClick={() => setOpen(s)} data-testid={`majlis-story-open-${s.id}`} className="text-start rounded-2xl bg-white border border-slate-200 hover:border-[#C49E3A] p-3 flex items-center gap-3 shadow-sm">
              <span className="text-[30px]">{s.emoji}</span>
              <span className="min-w-0 flex-1"><span dir="ltr" className="block text-[14px] font-black text-[#002147] text-start truncate">{s.titleEn}</span><span className="block text-[11px] font-bold text-slate-500">{en ? `${s.level} · ${s.lines.length} ${tr('جمل', 'lines')}` : `${s.titleAr} · ${s.level} · ${s.lines.length} ${tr('جمل', 'lines')}`}</span></span>
              {rec[s.id] && <span className="shrink-0 text-[11px] font-black text-emerald-700">✓ {rec[s.id].score}/{rec[s.id].total}</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
export default Stories;
