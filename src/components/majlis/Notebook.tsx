import React, { useMemo, useState } from 'react';
import { Trash2, Plus, RotateCcw } from 'lucide-react';
import { useLandscapeSplit } from '../../lib/useLandscapeSplit';
import { VOCAB_LESSONS } from '../../data/saraTracks/vocabulary';
import { addMistake, addNote, cardId, gradeCard, inNotebook, lookupWord, readDeck, readNotebook, removeNote, saveDeck, saveNotebook, type LevelPick, type NoteWord } from '../../lib/majlis';
import { SectionHeader, HearBtn, useSay, useT, useMajlisLang } from './ui';

/**
 * 📒 دفتر كلماتي — the student's own words (from stories, role-plays, Sara's vocabulary list or typed in), each with
 * a picture (emoji) and an example, plus flip flashcards. «ما عرفتها» sends the word to «مراجعة ذكية».
 */
const LV: Record<string, string[]> = { all: ['a', 'b', 'c', 'd'], A1: ['a'], A2: ['b'], B1: ['c', 'd'] };
const EMOJIS = ['📝', '🏠', '🍎', '🐱', '⚽', '🚗', '📚', '❤️', '☀️', '👕', '✈️', '🎨'];

const Flashcards: React.FC<{ words: NoteWord[]; sp: ReturnType<typeof useSay> }> = ({ words, sp }) => {
  const tr = useT(); const { en } = useMajlisLang();
  const [order, setOrder] = useState(() => [...words].sort(() => Math.random() - 0.5));
  const [i, setI] = useState(0); const [flip, setFlip] = useState(false); const [tally, setTally] = useState({ know: 0, again: 0 });
  if (!order.length) return <p className="text-[13px] font-bold text-slate-500 p-3">{tr('احفظ كلمات أول عشان تراجعها بالبطاقات', 'Save some words first to use flashcards')}</p>;
  if (i >= order.length) return (
    <div data-testid="majlis-fc-end" className="rounded-3xl bg-emerald-50 border-2 border-emerald-300 p-5 text-center flex flex-col gap-2">
      <p className="text-[18px] font-black text-[#002147]">🎉 {tr('خلصت البطاقات', 'All cards done')}</p>
      <p className="text-[13px] font-bold text-slate-600">✅ {tally.know} · 🔁 {tally.again}</p>
      <button type="button" onClick={() => { setOrder(o => [...o].sort(() => Math.random() - 0.5)); setI(0); setFlip(false); setTally({ know: 0, again: 0 }); }} className="mx-auto inline-flex items-center gap-2 rounded-2xl bg-[#002147] text-white px-4 py-2.5 text-[14px] font-black"><RotateCcw size={15} />{tr('من جديد', 'Again')}</button>
    </div>
  );
  const w = order[i];
  const answer = (know: boolean) => {
    const id = cardId('word', w.en); let deck = readDeck();
    if (know) { if (deck.some(c => c.id === id)) deck = gradeCard(deck, id, true); }
    else deck = addMistake(deck, { kind: 'word', front: w.en, back: w.ar, emoji: w.emoji, example: w.example, source: 'notebook' });
    saveDeck(deck); setTally(t => know ? { ...t, know: t.know + 1 } : { ...t, again: t.again + 1 }); setI(i + 1); setFlip(false);
  };
  return (
    <div className="flex flex-col gap-3 h-full">
      <p className="text-[12px] font-bold text-slate-500 text-center">{i + 1}/{order.length} · {tr('اضغط البطاقة عشان تقلبها', 'Tap the card to flip')}</p>
      <button type="button" onClick={() => setFlip(f => !f)} data-testid="majlis-fc-card" data-flipped={flip}
        className={`flex-1 min-h-[180px] rounded-3xl border-2 p-5 flex flex-col items-center justify-center gap-2 shadow-lg transition ${flip ? 'bg-[#002147] border-[#C49E3A] text-white' : 'bg-white border-[#C49E3A]/60 text-[#002147]'}`}>
        <span className="text-[56px] leading-none">{w.emoji}</span>
        {!flip ? <span dir="ltr" className="text-[30px] font-black">{w.en}</span> : en ? <>
          {w.example ? <span dir="ltr" className="text-[18px] font-bold text-white/90 italic">“{w.example}”</span> : <span dir="ltr" className="text-[22px] font-black text-[#E8C766]">{w.en}</span>}
        </> : <>
          <span className="text-[26px] font-black text-[#E8C766]">{w.ar}</span>
          {w.example && <span dir="ltr" className="text-[14px] font-bold text-white/85 italic">“{w.example}”</span>}
        </>}
      </button>
      <div className="shrink-0 flex items-center gap-2">
        <HearBtn text={flip && w.example ? w.example : w.en} sp={sp} small />
        <button type="button" onClick={() => answer(false)} data-testid="majlis-fc-again" className="flex-1 py-3 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-700 text-[14px] font-black">🔁 {tr('ما عرفتها', 'Not yet')}</button>
        <button type="button" onClick={() => answer(true)} data-testid="majlis-fc-know" className="flex-1 py-3 rounded-2xl bg-emerald-600 text-white text-[14px] font-black">✅ {tr('عرفتها', 'I knew it')}</button>
      </div>
    </div>
  );
};

export const Notebook: React.FC<{ level: LevelPick; onBack: () => void }> = ({ level, onBack }) => {
  const tr = useT(); const { en: enOnly } = useMajlisLang(); const split = useLandscapeSplit(); const sp = useSay();
  const [notes, setNotes] = useState<NoteWord[]>(readNotebook);
  const [tab, setTab] = useState<'list' | 'cards' | 'add'>('list');
  const [en, setEn] = useState(''); const [ar, setAr] = useState(''); const [ex, setEx] = useState(''); const [emo, setEmo] = useState('📝');
  const [topic, setTopic] = useState(() => VOCAB_LESSONS.find(l => LV[level].includes(l.levelId))?.id || VOCAB_LESSONS[0].id);
  const topics = useMemo(() => VOCAB_LESSONS.filter(l => LV[level].includes(l.levelId)), [level]);
  const cur = VOCAB_LESSONS.find(l => l.id === topic) || topics[0];
  const commit = (n: NoteWord[]) => { saveNotebook(n); setNotes(n); };
  const fillFromLookup = (v: string) => { setEn(v); const lk = lookupWord(v); if (lk) { if (!ar) setAr(lk.ar); if (lk.emoji) setEmo(lk.emoji); if (lk.example && !ex) setEx(lk.example); } };
  const addTyped = () => { if (!en.trim() || !ar.trim()) return; commit(addNote(notes, { en: en.trim(), ar: ar.trim(), example: ex.trim(), emoji: emo, source: 'notebook' })); setEn(''); setAr(''); setEx(''); setEmo('📝'); setTab('list'); };

  const list = (
    <div className="flex flex-col gap-1.5" data-testid="majlis-nb-list">
      {!notes.length && <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-4 text-center text-[13px] font-bold text-slate-500">{tr('دفترك فاضي. احفظ كلمات من القصص، أو أضف من قاموس سارة.', 'Your notebook is empty. Save words from stories, or add from Sara’s list.')}</div>}
      {notes.map(w => (
        <div key={w.en} className="flex items-center gap-2 rounded-2xl bg-white border border-slate-200 px-2.5 py-2">
          <span className="text-[28px] w-9 text-center">{w.emoji}</span>
          <div className="min-w-0 flex-1"><p dir="ltr" className="text-[15px] font-black text-[#002147] text-start">{w.en}{!enOnly && <span className="text-[12px] text-[#BE185D]" dir="rtl"> · {w.ar}</span>}</p>{w.example && <p dir="ltr" className="text-[12px] font-bold text-slate-500 text-start truncate">{w.example}</p>}</div>
          <HearBtn text={w.en} sp={sp} small />
          <button type="button" onClick={() => commit(removeNote(notes, w.en))} aria-label={tr('حذف', 'Delete')} className="w-8 h-8 inline-flex items-center justify-center rounded-xl bg-slate-100 text-slate-500"><Trash2 size={14} /></button>
        </div>
      ))}
    </div>
  );
  const add = (
    <div className="flex flex-col gap-3">
      <div className="rounded-2xl bg-white border border-slate-200 p-3 flex flex-col gap-2" data-testid="majlis-nb-form">
        <p className="text-[13px] font-black text-[#002147]">✍️ {tr('أضف كلمة بنفسك', 'Add your own word')}</p>
        <input dir="ltr" value={en} onChange={e => fillFromLookup(e.target.value)} placeholder="English word" data-testid="majlis-nb-en" className="rounded-xl border-2 border-slate-200 px-3 py-2 text-[14px] font-bold" />
        <input value={ar} onChange={e => setAr(e.target.value)} placeholder={tr('المعنى بالعربي', 'Meaning in Arabic')} data-testid="majlis-nb-ar" className="rounded-xl border-2 border-slate-200 px-3 py-2 text-[14px] font-bold" />
        <input dir="ltr" value={ex} onChange={e => setEx(e.target.value)} placeholder="Example sentence (optional)" className="rounded-xl border-2 border-slate-200 px-3 py-2 text-[14px] font-bold" />
        <div className="flex flex-wrap gap-1">{EMOJIS.includes(emo) ? null : <span className="w-9 h-9 rounded-xl bg-amber-100 border-2 border-[#C49E3A] flex items-center justify-center text-[20px]">{emo}</span>}{EMOJIS.map(e => <button key={e} type="button" onClick={() => setEmo(e)} className={`w-9 h-9 rounded-xl text-[20px] ${emo === e ? 'bg-amber-100 border-2 border-[#C49E3A]' : 'bg-slate-50 border border-slate-200'}`}>{e}</button>)}</div>
        <button type="button" onClick={addTyped} disabled={!en.trim() || !ar.trim() || inNotebook(notes, en)} data-testid="majlis-nb-add" className="py-2.5 rounded-xl bg-[#002147] text-white text-[14px] font-black disabled:opacity-40"><Plus size={15} className="inline" /> {inNotebook(notes, en) ? tr('موجودة بدفترك', 'Already saved') : tr('أضف للدفتر', 'Add to notebook')}</button>
      </div>
      <div className="rounded-2xl bg-white border border-slate-200 p-3 flex flex-col gap-2">
        <p className="text-[13px] font-black text-[#002147]">📚 {tr('من قاموس سارة', 'From Sara’s word list')}</p>
        <select value={cur?.id} onChange={e => setTopic(e.target.value)} data-testid="majlis-nb-topic" className="rounded-xl border-2 border-slate-200 px-2 py-2 text-[13px] font-bold bg-white">
          {topics.map(t => <option key={t.id} value={t.id}>{t.icon} {tr(t.titleAr, t.titleEn)}</option>)}
        </select>
        <div className="grid grid-cols-2 gap-1.5">
          {cur?.words.map(w => { const saved = inNotebook(notes, w.en); return (
            <button key={w.en} type="button" disabled={saved} onClick={() => commit(addNote(notes, { en: w.en, ar: w.ar, example: w.example, emoji: w.emoji, source: 'notebook' }))} data-testid="majlis-nb-vocab"
              className={`text-start rounded-xl border px-2 py-1.5 flex items-center gap-1.5 ${saved ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'}`}>
              <span className="text-[20px]">{w.emoji}</span><span className="min-w-0"><span dir="ltr" className="block text-[13px] font-black text-[#002147] truncate">{w.en}</span><span className="block text-[11px] font-bold text-slate-500 truncate">{saved ? '✓ ' : '+ '}{enOnly ? (saved ? tr('محفوظة', 'Saved') : '') : w.ar}</span></span>
            </button>
          ); })}
        </div>
      </div>
    </div>
  );
  const tabs = (
    <div className="shrink-0 flex gap-1.5">
      {([['list', `📒 ${tr('كلماتي', 'My words')} (${notes.length})`], ['cards', `🃏 ${tr('بطاقات', 'Flashcards')}`], ['add', `➕ ${tr('أضف', 'Add')}`]] as const).map(([id, label]) =>
        <button key={id} type="button" onClick={() => setTab(id)} data-testid={`majlis-nb-tab-${id}`} className={`flex-1 py-2 rounded-xl text-[13px] font-black ${tab === id ? 'bg-[#002147] text-white' : 'bg-white border border-slate-200 text-slate-600'}`}>{label}</button>)}
    </div>
  );
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <SectionHeader emoji="📒" title={tr('دفتر كلماتي', 'My word notebook')} sub={tr(`${notes.length} كلمة محفوظة`, `${notes.length} saved words`)} onBack={onBack} />
      {split
        ? <div className="flex-1 min-h-0 grid grid-cols-2 gap-3 p-3">
            <div className="min-h-0 flex flex-col gap-2">{tabs}<div className="flex-1 min-h-0 overflow-y-auto">{tab === 'add' ? add : list}</div></div>
            <div className="min-h-0 flex flex-col"><Flashcards key={notes.length} words={notes} sp={sp} /></div>
          </div>
        : <div className="flex-1 min-h-0 flex flex-col gap-2 p-3">{tabs}<div className="flex-1 min-h-0 overflow-y-auto">{tab === 'list' ? list : tab === 'add' ? add : <Flashcards words={notes} sp={sp} />}</div></div>}
    </div>
  );
};
export default Notebook;
