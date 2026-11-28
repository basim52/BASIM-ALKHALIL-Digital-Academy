import React, { useMemo, useState } from 'react';
import { Mic, ChevronRight, ChevronLeft } from 'lucide-react';
import { useLandscapeSplit } from '../../lib/useLandscapeSplit';
import { useRepeatRecognition } from '../SaraRepeatPractice';
import { PRON_ITEMS, SOUND_TIPS, type SoundFocus } from '../../data/majlis/pronunciation';
import { addMistake, lookupWord, markWords, readDeck, readPron, saveDeck, savePronStars, starsFor, levelMatches, type LevelPick, type WordMark } from '../../lib/majlis';
import { SectionHeader, LevelChips, HearBtn, Stars, MicConsentCard, useMicConsent, useSay, useT, useMajlisLang } from './ui';

/**
 * 🎤 تحدي النطق — the student says a sentence; the browser's speech recognition (same hook as «ردّد مع سارة») gives the
 * transcript, every word of the sentence is marked (green / orange near-sound / red missed), and stars come from that
 * real accuracy. Missed words go to «مراجعة ذكية». No audio is recorded or uploaded by the app.
 */
const FOCUS_NAMES: Record<SoundFocus, [string, string]> = { pb: ['P و B', 'P & B'], fv: ['F و V', 'F & V'], th: ['TH', 'TH'], chsh: ['CH و SH', 'CH & SH'], vowels: ['الحركات', 'Vowels'], ed: ['نهاية ed', '-ed endings'], silent: ['حروف ساكتة', 'Silent letters'], clusters: ['حروف متجمعة', 'Clusters'] };

export const Pronounce: React.FC<{ level: LevelPick; setLevel: (l: LevelPick) => void; onBack: () => void }> = ({ level, setLevel, onBack }) => {
  const tr = useT(); const { en } = useMajlisLang(); const split = useLandscapeSplit(); const sp = useSay();
  const rec = useRepeatRecognition(); const consent = useMicConsent(); const [ask, setAsk] = useState(false);
  const [focus, setFocus] = useState<SoundFocus | 'all'>('all');
  const items = useMemo(() => PRON_ITEMS.filter(p => levelMatches(level, p.level) && (focus === 'all' || p.focus === focus)), [level, focus]);
  const [idx, setIdx] = useState(0);
  const [best, setBest] = useState(readPron);
  const [res, setRes] = useState<{ marks: WordMark[]; accuracy: number; heard: string } | null>(null);
  const item = items[Math.min(idx, items.length - 1)];
  const go = (d: number) => { rec.abort(); sp.stop(); setRes(null); setIdx(i => (i + d + items.length) % items.length); };
  const listen = (force = false) => {
    if (!item) return;
    if (!force && !consent.ok) { setAsk(true); return; }
    sp.stop(); setRes(null);
    rec.start(item.en, r => {
      const m = markWords(item.en, r.transcript);
      setRes({ ...m, heard: r.transcript });
      setBest(savePronStars(item.id, starsFor(m.accuracy)));
      const missed = m.marks.filter(x => x.status === 'miss').map(x => x.text.replace(/[^A-Za-z'’-]/g, '')).filter(w => w.length > 2);
      if (missed.length) {
        let deck = readDeck();
        for (const w of missed.slice(0, 3)) { const lk = lookupWord(w); deck = addMistake(deck, { kind: 'word', front: w.toLowerCase(), back: lk?.ar || '', emoji: lk?.emoji, example: item.en, source: 'pron' }); }
        saveDeck(deck);
      }
    });
  };

  const recErr = (() => {
    const e = rec.error; if (!e || !en) return e;
    if (/مايك|المتصفح منع|غير مدعوم/.test(e)) return 'The browser blocked the mic, or it is not supported. Allow it in site settings, or type.';
    if (/ما وصلني|ما سمعت/.test(e)) return 'I didn’t hear you. Tap the mic and say the sentence clearly.';
    if (/خطأ في المايك|انقطع/.test(e)) return 'The mic cut out. Tap and try again.';
    if (/سمعتك تقول/.test(e)) return e.replace(/سمعتك تقول:\s*«([^»]+)»/, 'I heard: “$1”').replace(/^.*?(I heard:)/, 'The sentence wasn’t quite right. $1');
    return 'Something went wrong with the mic. Try again, or listen to Sara first.';
  })();
  const stars = res ? starsFor(res.accuracy) : 0;
  const total = items.reduce((s, p) => s + (best[p.id] || 0), 0);

  const filters = (
    <div className="flex flex-col gap-2">
      <LevelChips value={level} onChange={l => { setLevel(l); setIdx(0); setRes(null); }} compact />
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={tr('الصوت', 'Sound')} data-testid="majlis-focus">
        {(['all', ...Object.keys(SOUND_TIPS)] as (SoundFocus | 'all')[]).map(f => (
          <button key={f} type="button" role="radio" aria-checked={focus === f} onClick={() => { setFocus(f); setIdx(0); setRes(null); }} data-testid={`majlis-focus-${f}`}
            className={`rounded-full px-2.5 py-1 text-[11px] font-black border-2 ${focus === f ? 'bg-[#002147] border-[#002147] text-white' : 'bg-white border-slate-200 text-slate-600'}`}>{f === 'all' ? tr('الجميع', 'All') : tr(...FOCUS_NAMES[f])}</button>
        ))}
      </div>
    </div>
  );
  if (!item) return (
    <div className="flex-1 min-h-0 flex flex-col"><SectionHeader emoji="🎤" title={tr('تحدي النطق', 'Pronunciation challenge')} onBack={onBack} /><div className="p-3">{filters}<p className="mt-3 text-[13px] font-bold text-slate-500">{tr('ما فيه جمل بهذا الاختيار، اختر «الجميع».', 'No sentences for this choice; pick «All».')}</p></div></div>
  );
  const card = (
    <div className="rounded-3xl bg-white border-2 border-[#C49E3A]/60 p-4 flex flex-col gap-3" data-testid="majlis-pron-card">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-black rounded-full bg-[#002147] text-[#E8C766] px-2 py-0.5">{item.level} · {tr(...FOCUS_NAMES[item.focus])}</span>
        <span className="text-[11px] font-bold text-slate-500">{Math.min(idx, items.length - 1) + 1}/{items.length} · {best[item.id] ? `⭐×${best[item.id]}` : ''}</span>
      </div>
      <p dir="ltr" className="text-[22px] sm:text-[24px] leading-snug font-black text-start" data-testid="majlis-pron-sentence">
        {res ? res.marks.map((m, i) => <span key={i} data-mark={m.status} className={`${m.status === 'ok' ? 'text-emerald-600' : m.status === 'near' ? 'text-amber-500 underline decoration-wavy' : 'text-rose-600 underline decoration-2'}`}>{m.text}{i < res.marks.length - 1 ? ' ' : ''}</span>) : <span className="text-[#002147]">{item.en}</span>}
      </p>
      {!en && <p className="text-[13px] font-bold text-slate-500">{item.ar}</p>}
      <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3 py-2 text-[12.5px] font-bold text-[#7c4a03]">👄 {en ? SOUND_TIPS[item.focus].en : SOUND_TIPS[item.focus].ar}</div>
    </div>
  );
  const result = res ? (
    <div className="rounded-3xl bg-white border border-slate-200 p-4 flex flex-col items-center gap-1.5 text-center" data-testid="majlis-pron-result">
      <Stars n={stars} size={30} />
      <p className="text-[22px] font-black text-[#002147]">{Math.round(res.accuracy * 100)}%</p>
      <p className="text-[13px] font-bold text-slate-600">{stars === 3 ? tr('نطق ممتاز! 🌟', 'Excellent! 🌟') : stars === 2 ? tr('حلو! انتبه للكلمات الملونة', 'Nice! Check the coloured words') : tr('جرّب مرة ثانية بهدوء، اسمع سارة أول', 'Try again slowly; listen to Sara first')}</p>
      <p className="text-[11px] font-bold text-slate-400" dir="ltr">“{res.heard}”</p>
      <div className="flex gap-3 text-[11px] font-bold mt-1"><span className="text-emerald-600">● {tr('صح', 'right')}</span><span className="text-amber-500">● {tr('قريب', 'close')}</span><span className="text-rose-600">● {tr('ما انسمع', 'missed')}</span></div>
    </div>
  ) : (
    <div className="rounded-3xl bg-slate-50 border border-dashed border-slate-300 p-4 text-center text-[13px] font-bold text-slate-500">{tr('اسمع سارة، بعدين اضغط المايك وقل الجملة', 'Listen to Sara, then tap the mic and say the sentence')}</div>
  );
  const actions = (
    <div className="flex flex-col gap-2">
      {recErr && <p data-testid="majlis-pron-err" className="text-[12px] font-bold text-rose-600">{recErr}</p>}
      {!rec.supported && <p className="text-[12px] font-bold text-rose-600">{tr('متصفحك ما يدعم التعرّف على الصوت. جرّب Chrome أو Safari.', 'Your browser has no speech recognition. Try Chrome or Safari.')}</p>}
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => go(-1)} aria-label={tr('السابق', 'Previous')} data-testid="majlis-pron-prev" className="p-3 rounded-2xl bg-white border border-slate-200 text-[#002147]">{en ? <ChevronLeft size={20} /> : <ChevronRight size={20} />}</button>
        <HearBtn text={item.en} sp={sp} testId="majlis-pron-hear" />
        <button type="button" onClick={() => (rec.listening ? rec.abort() : listen())} disabled={!rec.supported} data-testid="majlis-pron-mic"
          className={`flex-1 inline-flex items-center justify-center gap-2 rounded-2xl py-3 text-[15px] font-black disabled:opacity-40 ${rec.listening ? 'bg-rose-600 text-white animate-pulse' : 'bg-[#002147] text-white'}`}><Mic size={18} />{rec.listening ? tr('أسمعك…', 'Listening…') : tr('قلها', 'Say it')}</button>
        <button type="button" onClick={() => go(1)} aria-label={tr('التالي', 'Next')} data-testid="majlis-pron-next" className="p-3 rounded-2xl bg-[#C49E3A] text-[#002147]">{en ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}</button>
      </div>
      {consent.ok && <button type="button" onClick={consent.withdraw} className="self-start text-[11px] font-bold text-slate-400 underline">{tr('إلغاء موافقة المايك', 'Withdraw mic consent')}</button>}
    </div>
  );
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <SectionHeader emoji="🎤" title={tr('تحدي النطق', 'Pronunciation challenge')} sub={tr(`نجومك هنا: ${total}`, `Your stars here: ${total}`)} onBack={() => { rec.abort(); sp.stop(); onBack(); }} />
      {split
        ? <div className="flex-1 min-h-0 grid grid-cols-2 gap-3 p-3"><div className="min-h-0 overflow-y-auto flex flex-col gap-3">{filters}{card}</div><div className="min-h-0 flex flex-col gap-3"><div className="flex-1 min-h-0 overflow-y-auto">{result}</div>{actions}</div></div>
        : <><div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-3">{filters}{card}{result}</div><div className="shrink-0 p-3 pt-0">{actions}</div></>}
      {sp.err && <p className="shrink-0 px-3 pb-1 text-[11px] font-bold text-rose-600">{sp.err}</p>}
      {ask && <div className="fixed inset-0 z-[320] bg-black/50 flex items-center justify-center p-4" onClick={() => setAsk(false)}><div className="w-full max-w-sm" onClick={e => e.stopPropagation()}><MicConsentCard onAllow={() => { consent.allow(); setAsk(false); listen(true); }} onCancel={() => setAsk(false)} /></div></div>}
    </div>
  );
};
export default Pronounce;
