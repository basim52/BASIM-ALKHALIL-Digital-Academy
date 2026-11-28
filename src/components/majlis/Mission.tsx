import React, { useState } from 'react';
import { Check, X as XIcon, Send } from 'lucide-react';
import { useLandscapeSplit } from '../../lib/useLandscapeSplit';
import { MISSIONS, coveredPoints, missionForDate, weekKey, wordCount } from '../../data/majlis/missions';
import type { MajlisLevel } from '../../data/majlis/roleplays';
import { addMistake, chunkText, dayNumber, readDeck, readMissions, saraGrammarCheck, saveDeck, saveMission, type GrammarResult, type LevelPick, type MissionEntry } from '../../lib/majlis';
import { SectionHeader, LevelChips, HearBtn, DictateBtn, useSay, useT, useMajlisLang } from './ui';

/**
 * 🗓️ مهمة الأسبوع — one mini-project per week (voice or text). Sara's feedback: the mission's checklist, the length goal,
 * and real corrections from the existing /api/sara/grammar-check (long answers are checked in up to 3 parts).
 */
export const Mission: React.FC<{ level: LevelPick; setLevel: (l: LevelPick) => void; onBack: () => void; now?: Date }> = ({ level, setLevel, onBack, now }) => {
  const tr = useT(); const { en } = useMajlisLang(); const split = useLandscapeSplit(); const sp = useSay();
  const date = now || new Date();
  const week = weekKey(date);
  const [records, setRecords] = useState(readMissions);
  const saved = records[week];
  const [lv, setLv] = useState<MajlisLevel>(saved?.level || (level === 'all' ? 'A1' : level));
  const mission = missionForDate(date);
  const m = mission.levels[lv];
  const [text, setText] = useState(saved?.text || '');
  const [busy, setBusy] = useState(false);
  const [checks, setChecks] = useState<GrammarResult[] | null>(saved?.mistakes ? [{ isCorrect: !saved.mistakes.length, corrected: saved.corrected || '', mistakes: saved.mistakes }] : null);
  const [showModel, setShowModel] = useState(false);
  const [aiFailed, setAiFailed] = useState(false);
  const words = wordCount(text);
  const covered = coveredPoints(text, m.points);
  const submitted = !!saved && saved.text === text && saved.level === lv;

  const submit = async () => {
    if (words < 3 || busy) return;
    setBusy(true); setAiFailed(false);
    const parts = chunkText(text);
    const res = (await Promise.all(parts.map(p => saraGrammarCheck(p, lv, en ? 'en' : 'ar')))).filter(Boolean) as GrammarResult[];
    setAiFailed(res.length < parts.length);
    setChecks(res);
    const mistakes = res.flatMap(r => r.mistakes).slice(0, 8);
    if (mistakes.length) { let deck = readDeck(); for (const x of mistakes.slice(0, 4)) if (x.right && x.wrong) deck = addMistake(deck, { kind: 'fix', front: x.right, back: x.wrong, note: x.reasonAr, source: 'mission' }); saveDeck(deck); }
    const entry: MissionEntry = { missionId: mission.id, level: lv, text, day: dayNumber(date), words, covered, corrected: res.map(r => r.corrected).join(' '), mistakes };
    setRecords(saveMission(week, entry)); setBusy(false);
  };

  const brief = (
    <div className="flex flex-col gap-3">
      <div className="rounded-3xl bg-gradient-to-br from-[#002147] to-[#0a2d5c] text-white p-4 flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <span className="text-[44px] leading-none">{mission.emoji}</span>
          <div className="min-w-0 flex-1"><p className="text-[11px] font-black text-amber-300">🗓️ {tr('مهمة هالأسبوع', 'This week’s mission')} · {week}</p><p className="text-[19px] font-black text-[#E8C766]">{tr(mission.titleAr, mission.titleEn)}</p></div>
          <HearBtn text={m.promptEn} sp={sp} small />
        </div>
        <p dir="ltr" className="text-[15px] font-bold text-start" data-testid="majlis-mission-prompt">{m.promptEn}</p>
        {!en && <p className="text-[12px] font-bold text-white/75">{m.promptAr}</p>}
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[12px] font-black text-slate-600">{tr('مستوى المهمة:', 'Mission level:')}</span>
        {(['A1', 'A2', 'B1'] as MajlisLevel[]).map(l => <button key={l} type="button" onClick={() => setLv(l)} data-testid={`majlis-mlv-${l}`} className={`rounded-full px-3 py-1 text-[12px] font-black border-2 ${lv === l ? 'bg-[#C49E3A] border-[#C49E3A] text-[#002147]' : 'bg-white border-slate-200 text-slate-600'}`}>{l}</button>)}
      </div>
      <div className="rounded-2xl bg-white border border-slate-200 p-3" data-testid="majlis-mission-points">
        <p className="text-[13px] font-black text-[#002147] mb-1.5">✅ {tr('لازم تذكر:', 'Make sure you include:')}</p>
        {m.points.map((p, i) => <p key={i} className={`flex items-center gap-1.5 text-[13px] font-bold ${covered[i] ? 'text-emerald-700' : 'text-slate-500'}`}>{covered[i] ? <Check size={15} /> : <span className="w-[15px] h-[15px] rounded-full border-2 border-slate-300 inline-block" />}{tr(p.ar, p.en)}</p>)}
        <p className={`mt-1 text-[12px] font-black ${words >= m.minWords ? 'text-emerald-700' : 'text-amber-700'}`}>📏 {words}/{m.minWords} {tr('كلمة', 'words')}</p>
      </div>
      <div className="rounded-2xl bg-white border border-slate-200 p-3">
        <p className="text-[13px] font-black text-[#002147] mb-1.5">💡 {tr('جمل تساعدك', 'Helpful phrases')}</p>
        <div className="flex flex-wrap gap-1.5">{m.phrases.map(p => <button key={p.en} type="button" onClick={() => setText(t => (t ? `${t.trim()} ` : '') + p.en.replace(/…/g, '').trim() + ' ')} className="rounded-xl bg-amber-50 border border-amber-200 px-2.5 py-1 text-start"><span dir="ltr" className="block text-[12.5px] font-black text-[#002147]">{p.en}</span>{!en && <span className="block text-[10.5px] font-bold text-slate-500">{p.ar}</span>}</button>)}</div>
      </div>
    </div>
  );
  const textBox = (
    <textarea dir="ltr" value={text} onChange={e => setText(e.target.value.slice(0, 1200))} data-testid="majlis-mission-text" placeholder="Write or speak your answer in English…"
      className="flex-1 min-h-[140px] rounded-2xl border-2 border-slate-200 focus:border-[#C49E3A] focus:outline-none bg-white p-3 text-[15px] font-bold text-[#002147] leading-relaxed resize-none" />
  );
  const actions = (
    <div className="shrink-0 flex items-center gap-2">
      <DictateBtn big onText={t => setText(x => `${x.trim()} ${t}`.trim() + ' ')} disabled={busy} testId="majlis-mission-mic" />
      <button type="button" onClick={() => void submit()} disabled={busy || words < 3} data-testid="majlis-mission-submit" className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#002147] text-white py-3 text-[15px] font-black disabled:opacity-40"><Send size={16} />{busy ? tr('سارة تقرأ…', 'Sara is reading…') : submitted ? tr('أرسل مرة ثانية', 'Send again') : tr('أرسل لسارة', 'Send to Sara')}</button>
    </div>
  );
  const editor = <div className="flex flex-col gap-2 min-h-0 flex-1">{textBox}{actions}</div>;
  const feedback = checks && (
    <div className="rounded-2xl bg-white border-2 border-[#C49E3A]/60 p-3 flex flex-col gap-2" data-testid="majlis-mission-feedback">
      <div className="flex items-center gap-2"><img src="/tutors/sara.webp" alt="" width={36} height={36} className="w-9 h-9 rounded-full object-cover border-2 border-[#C49E3A]" /><p className="text-[14px] font-black text-[#002147]">{tr('ملاحظات سارة', 'Sara’s feedback')}</p></div>
      <p className="text-[13px] font-bold text-slate-700">
        {covered.every(Boolean) && words >= m.minWords ? tr('🌟 رهيب! غطيت كل نقاط المهمة وكتبت الطول المطلوب.', '🌟 Amazing! You covered every point and reached the length goal.')
          : tr(`👏 حلو! ${covered.filter(Boolean).length} من ${covered.length} نقاط${words < m.minWords ? `، وحاول توصل ${m.minWords} كلمة` : ''}.`, `👏 Nice! ${covered.filter(Boolean).length} of ${covered.length} points${words < m.minWords ? `; try to reach ${m.minWords} words` : ''}.`)}
      </p>
      {m.points.map((p, i) => !covered[i] && <p key={i} className="text-[12px] font-bold text-amber-700 flex items-center gap-1"><XIcon size={13} /> {tr(`ناقص: ${p.ar}`, `Missing: ${p.en}`)}</p>)}
      {aiFailed && <p className="text-[12px] font-bold text-rose-600">{tr('تصحيح سارة ما وصل كامل الحين (تأكد إنك مسجّل دخول). نقاط المهمة فوق محسوبة.', 'Sara’s corrections didn’t fully arrive (make sure you are signed in). The checklist above still counts.')}</p>}
      {checks.flatMap(c => c.mistakes).length === 0 && checks.length > 0 && <p className="text-[13px] font-black text-emerald-700">✅ {tr('ما لقت سارة أغلاط قواعد. ممتاز!', 'Sara found no grammar mistakes. Excellent!')}</p>}
      {checks.flatMap(c => c.mistakes).slice(0, 8).map((x, i) => <div key={i} className="text-[12.5px] font-bold text-slate-700"><p dir="ltr" className="text-start"><span className="line-through text-rose-600">{x.wrong}</span> → <span className="text-emerald-700 font-black">{x.right}</span></p>{x.reasonAr && <p dir={en ? 'ltr' : 'rtl'} className={`text-[11.5px] text-slate-500 ${en ? 'text-start' : ''}`}>{x.reasonAr}</p>}</div>)}
      {checks.some(c => !c.isCorrect) && <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2"><p className="text-[11px] font-black text-emerald-800">{tr('نصّك بعد التصحيح:', 'Your text, corrected:')}</p><p dir="ltr" className="text-[13px] font-bold text-[#002147] text-start">{checks.map(c => c.corrected).join(' ')}</p></div>}
      <button type="button" onClick={() => setShowModel(s => !s)} data-testid="majlis-mission-model-btn" className="self-start text-[12px] font-black text-[#002147] underline">{showModel ? tr('خبّ إجابة سارة', 'Hide Sara’s answer') : tr('شوف إجابة سارة النموذجية', 'See Sara’s model answer')}</button>
      {showModel && <div className="rounded-xl bg-amber-50 border border-amber-200 p-2 flex gap-2 items-start"><p dir="ltr" className="flex-1 text-[13px] font-bold text-[#002147] text-start" data-testid="majlis-mission-model">{m.model}</p><HearBtn text={m.model} sp={sp} small /></div>}
    </div>
  );
  const past = Object.entries(records).filter(([k]) => k !== week).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 6);
  const history = past.length > 0 && (
    <div className="rounded-2xl bg-white border border-slate-200 p-3">
      <p className="text-[13px] font-black text-[#002147] mb-1">📁 {tr('مهامك السابقة', 'Past missions')}</p>
      {past.map(([k, e]) => { const mm = MISSIONS.find(x => x.id === e.missionId); return <p key={k} className="text-[12px] font-bold text-slate-600">{mm?.emoji} {k} · {mm ? tr(mm.titleAr, mm.titleEn) : e.missionId} · {e.level} · {e.words} {tr('كلمة', 'words')} · {e.covered.filter(Boolean).length}/{e.covered.length} ✅</p>; })}
    </div>
  );
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <SectionHeader emoji="🗓️" title={tr('مهمة الأسبوع', 'Weekly mission')} sub={tr(`${MISSIONS.length} مهمة تتبدل كل أسبوع`, `${MISSIONS.length} missions, a new one every week`)} onBack={() => { sp.stop(); onBack(); }}
        right={<div className="hidden sm:block"><LevelChips value={level} onChange={l => { setLevel(l); if (l !== 'all') setLv(l); }} compact /></div>} />
      {split
        ? <div className="flex-1 min-h-0 grid grid-cols-2 gap-3 p-3"><div className="min-h-0 overflow-y-auto flex flex-col gap-3">{brief}{history}</div><div className="min-h-0 flex flex-col gap-2">{feedback ? <><div className="max-h-[55%] min-h-0 overflow-y-auto">{feedback}</div>{editor}</> : editor}</div></div>
        : <><div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-3">{brief}<div className="flex flex-col h-[200px] shrink-0">{textBox}</div>{feedback}{history}</div><div className="shrink-0 px-3 pb-3 pt-1">{actions}</div></>}
    </div>
  );
};
export default Mission;
