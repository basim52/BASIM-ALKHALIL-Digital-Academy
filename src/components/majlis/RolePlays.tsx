import React, { useEffect, useRef, useState } from 'react';
import { Send, RotateCcw } from 'lucide-react';
import { useLandscapeSplit } from '../../lib/useLandscapeSplit';
import { playCloudAudioAs, cancelAllSpeech } from '../../lib/audio';
import { ROLEPLAYS, rolePlayScenario, type RolePlay, type MajlisLevel } from '../../data/majlis/roleplays';
import { addMistake, readDeck, saveDeck, saraGrammarCheck, levelMatches, type GrammarResult, type LevelPick } from '../../lib/majlis';
import { SectionHeader, LevelChips, HearBtn, DictateBtn, useSay, useT, useMajlisLang } from './ui';

/**
 * 🎭 مواقف من الحياة — Sara plays the other person in a real place. Replies stream from the existing conversation route
 * (/api/sara/call-turn: NDJSON sentences + Sara's cloud voice), exactly like the teachers' «محاورة». Sara's call itself
 * is not opened or changed. Each student line is also checked by the existing /api/sara/grammar-check, and real
 * mistakes go to «مراجعة ذكية».
 */
const OWNER = 'majlis-roleplay';
export const SCENE_TURNS = 6;
type Line = { role: 'sara' | 'me'; text: string; check?: GrammarResult | null | 'pending'; tid?: number };

const Scene: React.FC<{ rp: RolePlay; level: MajlisLevel; onBack: () => void }> = ({ rp, level, onBack }) => {
  const tr = useT(); const { en } = useMajlisLang(); const split = useLandscapeSplit(); const sp = useSay();
  const lv = rp.levels[level];
  const [lines, setLines] = useState<Line[]>([{ role: 'sara', text: lv.opening }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const turn = useRef(0);
  const endRef = useRef<HTMLDivElement | null>(null);
  const myTurns = lines.filter(l => l.role === 'me').length;
  const done = myTurns >= SCENE_TURNS;
  const fixes = lines.filter(l => l.role === 'me' && l.check && l.check !== 'pending' && !l.check.isCorrect).length;
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [lines]);
  useEffect(() => () => { turn.current++; cancelAllSpeech(OWNER); }, []);

  const playQueue = async (t: number, q: { audio?: string | null }[], finished: () => boolean) => {
    let i = 0;
    while (t === turn.current) {
      const seg = q[i];
      if (!seg || seg.audio === undefined) { if (finished() && i >= q.length) return; await new Promise(r => setTimeout(r, 120)); continue; }
      i++; if (!seg.audio) continue;
      await new Promise<void>(res => { void playCloudAudioAs(OWNER, seg.audio!, () => res()).then(p => { if (!p) res(); }); });
    }
  };

  const send = async (raw: string) => {
    const m = raw.trim(); if (!m || busy || done) return;
    sp.stop(); cancelAllSpeech(OWNER); const t = ++turn.current;
    setErr(''); setText('');
    const history = lines.slice(-8).map(l => ({ role: l.role === 'sara' ? 'model' : 'user', text: l.text }));
    const myIdx = lines.length;
    setLines(ls => [...ls, { role: 'me', text: m, check: 'pending' }]);
    // kind correction (runs alongside Sara's reply)
    void saraGrammarCheck(m, level, en ? 'en' : 'ar').then(res => {
      setLines(ls => ls.map((l, i) => i === myIdx ? { ...l, check: res } : l));
      if (res && !res.isCorrect && res.mistakes.length) {
        let deck = readDeck();
        for (const x of res.mistakes.slice(0, 3)) if (x.right && x.wrong) deck = addMistake(deck, { kind: 'fix', front: x.right, back: x.wrong, note: x.reasonAr, source: 'roleplay' });
        saveDeck(deck);
      }
    });
    setBusy(true);
    const q: { text: string; audio?: string | null }[] = [];
    let finished = false, first = true, failed = false;
    try {
      const r = await fetch('/api/sara/call-turn', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: m, history, scenario: rolePlayScenario(rp, level), level, context: '' }) });
      if (!r.ok || !r.body) throw new Error(String(r.status));
      const reader = r.body.getReader(); const dec = new TextDecoder(); let buf = '';
      void playQueue(t, q, () => finished);
      const handle = (line: string) => {
        if (!line.trim() || t !== turn.current) return;
        let ev: any; try { ev = JSON.parse(line); } catch { return; }
        if (ev.t === 's') {
          q[ev.i] = { text: ev.text, audio: q[ev.i]?.audio };
          // one Sara bubble per turn (found by its turn id, so batched updates can't merge it into the student's line)
          setLines(ls => { const at = ls.findIndex(l => l.tid === t); return at < 0 ? [...ls, { role: 'sara', text: ev.text, tid: t }] : ls.map((l, i) => i === at ? { ...l, text: `${l.text} ${ev.text}` } : l); });
          first = false;
        } else if (ev.t === 'a') { if (q[ev.i]) q[ev.i].audio = ev.audio || null; }
        else if (ev.t === 'error') failed = true;
      };
      for (;;) { const { value, done: d } = await reader.read(); if (d) break; buf += dec.decode(value, { stream: true }); let nl: number; while ((nl = buf.indexOf('\n')) >= 0) { handle(buf.slice(0, nl)); buf = buf.slice(nl + 1); } }
      handle(buf);
      q.forEach(s => { if (s && s.audio === undefined) s.audio = null; });
      if (failed && first) throw new Error('AI');
    } catch { if (t === turn.current) setErr(tr('سارة ما قدرت ترد الحين. تأكد إنك مسجّل دخول وجرّب مرة ثانية.', 'Sara could not reply right now. Make sure you are signed in and try again.')); }
    finally { finished = true; setBusy(false); }
  };
  const restart = () => { turn.current++; cancelAllSpeech(OWNER); sp.stop(); setLines([{ role: 'sara', text: lv.opening }]); setErr(''); setText(''); };

  const info = (
    <div className="flex flex-col gap-2.5">
      <div className="rounded-2xl bg-white border border-slate-200 p-3 shadow-sm">
        <p className="text-[12px] font-black text-[#BE185D]">🎯 {tr('مهمتك', 'Your goal')}</p>
        <p className="text-[14px] font-black text-[#002147]">{tr(lv.goalAr, lv.goalEn)}</p>
        <p className="mt-1 text-[11px] font-bold text-slate-500">{tr(`سارة هنا: ${rp.titleAr}. رد بصوتك أو اكتب، و${SCENE_TURNS} ردود تكفي.`, `Sara is ${rp.saraRole}. Reply by voice or text; ${SCENE_TURNS} replies finish the scene.`)}</p>
        <div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden flex justify-start"><span className="h-full bg-[#C49E3A] rounded-full transition-all" style={{ width: `${Math.min(100, myTurns / SCENE_TURNS * 100)}%` }} /></div>
      </div>
      <div className="rounded-2xl bg-white border border-slate-200 p-3 shadow-sm">
        <p className="text-[12px] font-black text-[#002147] mb-1.5">💡 {tr('جمل تساعدك (اضغطها عشان تستخدمها)', 'Helpful phrases (tap to use)')}</p>
        <div className="flex flex-col gap-1.5">
          {lv.phrases.map(p => (
            <div key={p.en} className="flex items-center gap-1.5">
              <button type="button" data-testid="majlis-phrase" onClick={() => setText(p.en)} className="flex-1 min-w-0 text-start rounded-xl bg-amber-50 border border-amber-200 px-2.5 py-1.5">
                <span dir="ltr" className="block text-[13px] font-black text-[#002147] text-start">{p.en}</span>
                {!en && <span className="block text-[11px] font-bold text-slate-500">{p.ar}</span>}
              </button>
              <HearBtn text={p.en} sp={sp} small />
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const chat = (
    <div className="flex-1 min-h-0 flex flex-col gap-2">
      <div dir="ltr" className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-2 rounded-2xl bg-[#0a2d5c] p-2.5" data-testid="majlis-rp-lines">
        {lines.map((l, i) => (
          <div key={i} className={`flex flex-col gap-1 max-w-[88%] ${l.role === 'sara' ? 'self-start items-start' : 'self-end items-end'}`}>
            <div className="flex items-end gap-1.5" dir="ltr">
              {l.role === 'sara' && <img src="/tutors/sara.webp" alt="" width={28} height={28} className="w-7 h-7 rounded-full object-cover border border-[#C49E3A]" />}
              <p className={`px-3 py-2 rounded-2xl text-[14px] font-bold leading-snug ${l.role === 'sara' ? 'bg-white text-[#001a38]' : 'bg-[#C49E3A] text-[#001a38]'}`}>{l.text}</p>
              {l.role === 'sara' && <HearBtn text={l.text} sp={sp} small />}
            </div>
            {l.role === 'me' && l.check === 'pending' && <p dir="auto" className="text-[10px] font-bold text-white/60">{tr('سارة تراجع جملتك…', 'Sara is checking…')}</p>}
            {l.role === 'me' && l.check && l.check !== 'pending' && (l.check.isCorrect
              ? <p data-testid="majlis-rp-ok" dir="auto" className="text-[11px] font-black text-emerald-300">✅ {tr('جملتك صحيحة، كفو!', 'Your sentence is correct!')}</p>
              : <div data-testid="majlis-rp-fix" className="rounded-xl bg-white/95 text-[#001a38] px-2.5 py-1.5 text-[12px] font-bold max-w-full flex flex-col gap-0.5">
                  <p dir="auto" className="text-[11px] font-black text-[#BE185D]">✏️ {tr('سارة تقترح:', 'Sara suggests:')}</p>
                  <p className="font-black text-emerald-700">{l.check.corrected}</p>
                  {l.check.mistakes.slice(0, 2).map((x, k) => <div key={k} className="text-[11px] text-slate-600"><p dir="ltr"><span className="line-through text-rose-600">{x.wrong}</span> → <span className="text-emerald-700 font-black">{x.right}</span></p>{x.reasonAr && <p dir={en ? 'ltr' : 'auto'} className={en ? 'text-start' : ''}>{x.reasonAr}</p>}</div>)}
                </div>)}
          </div>
        ))}
        {busy && <p dir="auto" className="self-start text-[11px] font-bold text-amber-200">{tr('سارة تكتب…', 'Sara is typing…')}</p>}
        {done && <div data-testid="majlis-rp-done" dir="auto" className="self-center text-center rounded-2xl bg-emerald-50 border-2 border-emerald-300 px-4 py-3 text-[#002147]">
          <p className="text-[15px] font-black">🎉 {tr('خلّصت الموقف!', 'Scene complete!')}</p>
          <p className="text-[12px] font-bold text-slate-600">{fixes ? tr(`${fixes} جمل فيها تصحيح انحفظت في المراجعة الذكية`, `${fixes} corrected sentences were saved to Smart review`) : tr('ولا غلطة! برافو 👏', 'No mistakes! Bravo 👏')}</p>
        </div>}
        <div ref={endRef} />
      </div>
      {err && <p className="shrink-0 text-[12px] font-bold text-rose-600" data-testid="majlis-rp-err">{err}</p>}
      <div className="shrink-0 flex items-center gap-2">
        {done
          ? <button type="button" onClick={restart} data-testid="majlis-rp-restart" className="flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-2xl bg-[#002147] text-white text-[14px] font-black"><RotateCcw size={16} /> {tr('أعد الموقف', 'Play again')}</button>
          : <>
            <DictateBtn onText={t => void send(t)} disabled={busy} testId="majlis-rp-mic" />
            <input dir="ltr" value={text} maxLength={300} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') void send(text); }}
              placeholder="Reply in English…" data-testid="majlis-rp-input" className="flex-1 min-w-0 rounded-2xl border-2 border-slate-200 bg-white px-3 py-3 text-[14px] font-bold text-[#002147] focus:outline-none focus:border-[#C49E3A]" />
            <button type="button" onClick={() => void send(text)} disabled={busy || !text.trim()} data-testid="majlis-rp-send" aria-label={tr('إرسال', 'Send')} className="p-3 rounded-2xl bg-[#002147] text-white disabled:opacity-40"><Send size={18} /></button>
          </>}
      </div>
    </div>
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col" data-testid={`majlis-scene-${rp.id}`}>
      <SectionHeader emoji={rp.emoji} title={tr(rp.titleAr, rp.titleEn)} sub={`${level} · ${tr('سارة تلعب الدور', 'Sara plays the role')}`} onBack={() => { turn.current++; cancelAllSpeech(OWNER); sp.stop(); onBack(); }}
        right={<HearBtn text={lv.opening} sp={sp} testId="majlis-rp-hear-open" label={tr('البداية', 'Start')} />} />
      {split
        ? <div className="flex-1 min-h-0 grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-3 p-3"><div className="min-h-0 overflow-y-auto">{info}</div>{chat}</div>
        : <div className="flex-1 min-h-0 flex flex-col gap-2 p-2.5">
            <details className="shrink-0 rounded-2xl bg-white border border-slate-200 px-3 py-2"><summary className="text-[13px] font-black text-[#002147] cursor-pointer">🎯 {tr(lv.goalAr, lv.goalEn)} · 💡 {tr('جمل تساعدك', 'Phrases')}</summary><div className="mt-2 max-h-[38dvh] overflow-y-auto">{info}</div></details>
            {chat}
          </div>}
      {sp.err && <p className="shrink-0 px-3 pb-1 text-[11px] font-bold text-rose-600">{sp.err}</p>}
    </div>
  );
};

export const RolePlays: React.FC<{ level: LevelPick; setLevel: (l: LevelPick) => void; onBack: () => void }> = ({ level, setLevel, onBack }) => {
  const tr = useT(); const { en } = useMajlisLang();
  const [open, setOpen] = useState<{ rp: RolePlay; level: MajlisLevel } | null>(null);
  if (open) return <Scene rp={open.rp} level={open.level} onBack={() => setOpen(null)} />;
  const levels: MajlisLevel[] = level === 'all' ? ['A1', 'A2', 'B1'] : [level];
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <SectionHeader emoji="🎭" title={tr('مواقف من الحياة', 'Real-life role-plays')} sub={tr(`${ROLEPLAYS.length} مكان × ٣ مستويات`, `${ROLEPLAYS.length} places × 3 levels`)} onBack={onBack} />
      <div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-3">
        <LevelChips value={level} onChange={setLevel} />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5" data-testid="majlis-rp-list">
          {ROLEPLAYS.flatMap(rp => levels.filter(l => levelMatches(level, l)).map(l => (
            <button key={`${rp.id}-${l}`} type="button" data-testid={`majlis-rp-${rp.id}-${l}`} onClick={() => setOpen({ rp, level: l })}
              className="text-start rounded-2xl bg-white border border-slate-200 hover:border-[#C49E3A] p-3 shadow-sm active:scale-[0.98] transition flex flex-col gap-1">
              <span className="flex items-center justify-between"><span className="text-[30px] leading-none">{rp.emoji}</span><span className="text-[10px] font-black rounded-full bg-[#002147] text-[#E8C766] px-2 py-0.5">{l}</span></span>
              <span className="text-[14px] font-black text-[#002147]">{en ? rp.titleEn : tr(rp.titleAr, rp.titleEn)}</span>
              <span className="text-[11px] font-bold text-slate-500 line-clamp-2">{tr(rp.levels[l].goalAr, rp.levels[l].goalEn)}</span>
            </button>
          )))}
        </div>
      </div>
    </div>
  );
};
export default RolePlays;
