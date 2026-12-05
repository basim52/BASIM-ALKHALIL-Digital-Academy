import { BidiText } from './BidiText';
import React, { useState } from 'react';
import { P2_FORMAT_LABEL, type P2Format } from '../data/saraP2Visuals';

interface Props {
  examples: { en: string; ar: string }[];
  images: string[];
  format: P2Format;
  activeSeg: number;
  L: (ar: string, en: string) => string;
  say: (text: string) => void;
}

/** «مثال حي» for Advanced Grammar Part 2: one illustrated scene per example. Tap the picture to enlarge it, tap the sentence to hear it. */
export const SaraP2Examples: React.FC<Props> = ({ examples, images, format, activeSeg, L, say }) => {
  const [zoom, setZoom] = useState<number | null>(null);
  const badge = P2_FORMAT_LABEL[format];
  const z = zoom !== null ? examples[zoom] : null;
  return (
    <>
      <div className="rounded-2xl p-2 bg-[#002147] text-white space-y-1" data-testid="p2-examples">
        <div className="flex items-center gap-2">
          <p className="text-[10px] font-black text-amber-300">{L('مثال حي', 'Live example')}</p>
          <span className="flex-1" />
          <span data-testid="p2-format" className="px-1.5 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/50 text-[10px] font-black text-amber-200">{L(badge.ar, badge.en)}</span>
        </div>
        {examples.map((e, i) => (
          <div key={i} className={`flex items-center gap-2 rounded-lg px-1 ${activeSeg === i + 2 ? 'bg-amber-400/30' : ''}`}>
            {images[i] && (
              <button type="button" onClick={() => setZoom(i)} data-testid={`p2-thumb-${i}`} aria-label={L('كبّر الصورة', 'Enlarge picture')}
                className="shrink-0 w-11 h-11 rounded-lg overflow-hidden border-2 border-amber-300/70 bg-white/10">
                <img src={images[i]} alt="" loading="lazy" width={44} height={44} className="w-full h-full object-cover" />
              </button>
            )}
            <button type="button" onClick={() => say(e.en)} className="flex-1 min-w-0 text-start" aria-label={L('اسمع الجملة', 'Hear the sentence')}>
              <span dir="ltr" className="block text-[13px] leading-snug font-bold text-start" style={{ direction: 'ltr' }}>{e.en}</span>
              <span className="block text-[11px] leading-snug text-amber-100/80"><BidiText text={e.ar} /></span>
            </button>
          </div>
        ))}
      </div>
      {z && zoom !== null && (
        <div className="fixed inset-0 z-[260] bg-slate-950/80 flex items-center justify-center p-3" onClick={() => setZoom(null)} data-testid="p2-zoom">
          <div className="w-full max-w-xl max-h-[96dvh] bg-[#fdfaf3] rounded-2xl p-3 grid gap-3 overflow-y-auto [@media(orientation:landscape)_and_(min-width:640px)]:max-w-4xl [@media(orientation:landscape)_and_(min-width:640px)]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] items-center" onClick={ev => ev.stopPropagation()}>
            <img src={images[zoom]} alt={z.en} className="w-full aspect-square object-cover rounded-xl max-w-[60dvh] [@media(orientation:landscape)]:max-w-[82dvh] mx-auto" />
            <div className="flex flex-col gap-2 min-w-0">
              <p dir="ltr" className="text-[15px] font-black text-[#002147] text-start" style={{ direction: 'ltr' }}>{z.en}</p>
              <p className="text-[13px] font-semibold text-slate-600"><BidiText text={z.ar} /></p>
              <div className="flex gap-2">
                <button type="button" onClick={() => say(z.en)} data-testid="p2-zoom-say" className="flex-1 py-2 rounded-xl bg-amber-400 text-slate-950 text-[13px] font-black">🔊 {L('اسمع', 'Listen')}</button>
                {examples.length > 1 && <button type="button" onClick={() => setZoom((zoom + 1) % examples.length)} className="flex-1 py-2 rounded-xl bg-white border-2 border-[#002147]/20 text-[#002147] text-[13px] font-black">{L('الصورة التالية', 'Next picture')}</button>}
              </div>
              <button type="button" onClick={() => setZoom(null)} data-testid="p2-zoom-close" className="py-2 rounded-xl bg-[#002147] text-white text-[13px] font-black">✕ {L('إغلاق', 'Close')}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
