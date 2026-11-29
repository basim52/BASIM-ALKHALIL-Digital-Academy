import React, { useEffect, useState } from 'react';
import { Volume2, CheckCircle2, XCircle } from 'lucide-react';
import type { KidsTheme } from '../../data/saraBoardPersonas';
import type { LamaListenItem } from '../../data/tutorTracks/lamaPhase1';
import { lamaWordPic, LAMA_WORD_EMOJI } from '../../data/tutorTracks/lamaPhase1';
import LamaPic from './LamaPic';

type T = (ar: string, en: string) => string;

/**
 * 👂 «اسمع واختر الحرف»: the word is hidden; «اسمع» plays it in Lama's own voice; 3 big letter buttons;
 * after the pick the word shows (with its picture when there is one) and is said again, then «التالي».
 * Landscape: listen card in one column, letters + «التالي» in the other (always on screen).
 */
export const LamaListenPick: React.FC<{ item: LamaListenItem; n: number; of: number; qNo: number; qTotal: number; k: KidsTheme; t: T; land: boolean; speaking: boolean;
  say: (text: string) => void; onAnswer: (right: boolean) => void; onNext: () => void }> = ({ item, n, of, qNo, qTotal, k, t, land, speaking, say, onAnswer, onNext }) => {
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => { say(item.word); }, [item.word]); // eslint-disable-line react-hooks/exhaustive-deps
  const right = picked === item.answer;
  const pick = (o: string) => { if (picked) return; setPicked(o); onAnswer(o === item.answer); say(item.word); };
  const w = item.word.toLowerCase();

  const listenCard = (
    <div data-testid="lama-listen-card" className="rounded-3xl bg-white flex flex-col items-center justify-center gap-2 p-3 flex-1 min-h-0" style={{ border: `4px solid ${k.accent}`, background: k.soft }}>
      <p className="text-[14px] font-black text-center" style={{ color: k.ink }}>{t('اسمع الكلمة واختر أول حرف فيها', 'Listen to the word and pick its first letter')}</p>
      <button data-testid="lama-listen-play" onClick={() => say(item.word)} aria-label={t('اسمع', 'Listen')}
        className={`rounded-full text-white flex items-center justify-center gap-2 font-black shadow-lg active:scale-95 ${land ? 'w-28 h-28 text-[18px] flex-col' : 'px-6 py-3 text-[18px]'} ${speaking ? 'animate-pulse' : ''}`} style={{ background: k.accent }}>
        <Volume2 size={land ? 40 : 24} /> {t('اسمع', 'Listen')}
      </button>
      {picked ? (
        <div data-testid="lama-listen-reveal" className="flex flex-col items-center gap-1 min-h-0">
          <LamaPic src={lamaWordPic(w)} emoji={LAMA_WORD_EMOJI[w] || '🔤'} eager className={land ? 'w-28 h-28' : 'w-20 h-20'} emojiClassName="text-[44px]" testId="lama-listen-pic" />
          <p dir="ltr" className="text-[28px] font-black leading-none" style={{ color: k.ink }}><span className="px-1 rounded-md text-white" style={{ background: k.accent }}>{item.word.slice(0, item.answer.length)}</span>{item.word.slice(item.answer.length)}</p>
        </div>
      ) : <p data-testid="lama-listen-hidden" className="text-[30px] font-black tracking-[0.3em] text-slate-300" dir="ltr" aria-label={t('الكلمة مخفية', 'The word is hidden')}>? ? ?</p>}
    </div>
  );
  const letters = (
    <div className="grid grid-cols-3 gap-2 shrink-0" dir="ltr">
      {item.options.map((o, i) => {
        const st = !picked ? { background: '#fff', borderColor: k.accent + '88', color: k.ink }
          : o === item.answer ? { background: '#d1fae5', borderColor: '#10b981', color: '#065f46' }
          : o === picked ? { background: '#ffe4e6', borderColor: '#f43f5e', color: '#9f1239' } : { background: '#fff', borderColor: '#e2e8f0', color: '#94a3b8' };
        return <button key={o} data-testid="lama-listen-option" aria-label={t(`الخيار ${i + 1}: ${o}`, `Option ${i + 1}: ${o}`)} disabled={!!picked} onClick={() => pick(o)}
          className={`rounded-2xl border-4 font-black active:scale-95 ${land ? 'h-[min(28vh,140px)] text-[56px]' : 'h-20 text-[40px]'}`} style={st}>{o}</button>;
      })}
    </div>
  );
  const feedback = picked && (
    <p data-testid="lama-listen-feedback" className={`text-[14px] font-black shrink-0 ${right ? 'text-emerald-300' : 'text-rose-300'}`}>
      {right ? <><CheckCircle2 size={15} className="inline" /> {t('صح! ', 'Correct! ')}<span dir="ltr">{item.word}</span> {t('تبدأ بـ', 'starts with')} <span dir="ltr">{item.answer}</span></>
        : <><XCircle size={15} className="inline" /> {t('الجواب: ', 'Answer: ')}<span dir="ltr">{item.answer}</span> {t('— ', '— ')}<span dir="ltr">{item.word}</span></>}
    </p>
  );
  const next = <button data-testid="tutor-next" disabled={!picked} onClick={onNext} className="shrink-0 w-full py-3 rounded-xl bg-amber-400 text-[#001a38] text-[15px] font-black disabled:opacity-40">{t('التالي', 'Next')}</button>;
  const head = <p data-testid="tutor-q" tabIndex={-1} className="text-[11px] font-black text-amber-300 shrink-0 outline-none">👂 {t('اسمع واختر الحرف', 'Listen and pick the letter')} {n}/{of} · {t('سؤال', 'Question')} {qNo} {t('من', 'of')} {qTotal}</p>;

  if (land) return (
    <div data-testid="lama-listen" data-layout="split" className="flex-1 min-h-0 flex flex-row gap-3">
      <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-2">{head}{listenCard}</div>
      <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-2"><div className="flex-1" />{letters}{feedback}<div className="flex-1" />{next}</div>
    </div>
  );
  return (
    <div data-testid="lama-listen" data-layout="stack" className="flex-1 min-h-0 flex flex-col gap-2">
      {head}{listenCard}{letters}{feedback}{next}
    </div>
  );
};
export default LamaListenPick;
