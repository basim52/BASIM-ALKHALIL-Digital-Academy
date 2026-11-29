import React from 'react';
import { useT } from '../lib/explainLang';
import type { BoardPersona } from '../data/saraBoardPersonas';
import type { KidsCard } from '../data/tutorTracks/nouraL1';
import { TutorVideoFace } from './tutor3d/TutorVideoFace';
import './tutor3d/tutorBoard.css';
import LamaPic from './lama/LamaPic';

/** Mark the lesson word inside a sentence card (whole word, first match). */
const Marked: React.FC<{ en: string; hl?: string; color: string }> = ({ en, hl, color }) => {
  if (!hl) return <>{en}</>;
  const m = new RegExp(`(^|[^\\w'])(${hl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?![\\w'])`).exec(en);
  if (!m) return <>{en}</>;
  const at = m.index + m[1].length;
  return <>{en.slice(0, at)}<span className="px-1 rounded-md text-white" style={{ background: color }}>{m[2]}</span>{en.slice(at + m[2].length)}</>;
};

/** «من الصفر» board: the teacher's video face + numbered picture cards (emoji, bold English, Arabic under it) in her own bright frame.
 *  Optional (لمى): `pic` swaps a card's emoji for its 3D picture (emoji stays the fallback), `onCard` makes each card a button that
 *  says only that card's word, and `wide` lays the word cards out 5 across (tablet landscape) so the whole board fits without scrolling. */
export const KidsCardBoard: React.FC<{ persona: BoardPersona; listTitle: string; cards: KidsCard[]; speaking: boolean; onSpeak: () => void;
  pic?: (c: KidsCard) => string | undefined; onCard?: (c: KidsCard, i: number) => void; wide?: boolean }> = ({ persona, listTitle, cards, speaking, onSpeak, pic, onCard, wide }) => {
  const t = useT(); const k = persona.kids!;
  const NM = t(persona.nameAr, persona.nameEn);
  const sentences = cards.some(c => c.en.includes(' '));
  return (
    <div data-testid="kids-board" data-persona={persona.id} className="w-full h-full rounded-3xl overflow-hidden flex flex-col" style={{ background: k.soft, border: `5px solid ${k.accent}` }}>
      <div className="shrink-0 flex items-center gap-2.5 px-3 pt-2.5 pb-2" style={{ background: '#fff', borderBottom: `3px dashed ${k.accent}55` }}>
        <button type="button" onClick={onSpeak} aria-label={t(`استمع لـ${persona.nameAr}`, `Listen to ${persona.nameEn}`)} data-testid="kids-face"
          className="relative shrink-0 w-[68px] h-[68px] rounded-full" style={{ border: `4px solid ${k.accent}`, boxShadow: speaking ? `0 0 16px ${k.accent}` : undefined }}>
          <TutorVideoFace id={persona.id} alt={NM} isSpeaking={speaking} onFail={() => {}} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-black" style={{ color: k.accent }}>{persona.emoji} {NM}</p>
          <p dir="ltr" className="text-[17px] leading-tight font-black text-start" style={{ color: k.ink }} data-testid="kids-list-title">{listTitle}</p>
        </div>
      </div>
      <ol data-testid="kids-cards" data-wide={wide ? '1' : '0'} className={`flex-1 min-h-0 p-2.5 grid gap-2 ${wide ? 'overflow-hidden' : 'overflow-y-auto content-start'} ${sentences ? (wide ? 'grid-cols-2 content-start' : 'grid-cols-1') : wide ? 'grid-cols-5' : 'grid-cols-2'}`}
        style={wide && !sentences ? { gridTemplateRows: `repeat(${Math.ceil(cards.length / 5)}, minmax(0, 1fr))` } : undefined} dir="ltr">
        {cards.map((c, i) => {
          const src = pic?.(c);
          const Tag = onCard ? 'button' : 'div';
          return (
          <li key={i} className={wide && !sentences ? 'min-h-0 flex' : 'flex'}>
          <Tag {...(onCard ? { type: 'button' as const, onClick: () => onCard(c, i), 'aria-label': t(`اسمع ${c.en}`, `Listen: ${c.en}`) } : {})} data-testid="kids-card" data-pic={src ? '1' : '0'}
            className={`relative w-full rounded-2xl bg-white shadow-sm flex ${onCard ? 'active:scale-[.97] transition-transform' : ''} ${sentences ? 'flex-row items-center gap-2.5 px-2.5 py-2 text-start' : `flex-col items-center text-center px-2 ${wide ? 'pt-1.5 pb-1 min-h-0 h-full' : 'pt-3 pb-2'}`}`} style={{ border: `3px solid ${k.accent}40` }}>
            <span className={`${sentences ? 'static' : 'absolute top-1.5 left-1.5 z-[1]'} shrink-0 w-6 h-6 rounded-full text-white text-[12px] font-black flex items-center justify-center`} style={{ background: k.accent }}>{i + 1}</span>
            {src
              ? <span className={sentences ? 'shrink-0 w-12 h-12' : wide ? 'flex-1 min-h-0 w-full flex items-center justify-center' : 'w-full flex justify-center'}>
                  <LamaPic src={src} emoji={c.emoji} eager={i === 0} className={sentences ? 'w-12 h-12' : wide ? 'h-full w-auto max-w-full' : 'w-[88px] h-[88px]'} emojiClassName={sentences ? 'text-[30px]' : 'text-[40px]'} testId="kids-card-pic" />
                </span>
              : <span className={`${sentences ? 'text-[30px]' : 'text-[40px]'} leading-none ${wide && !sentences ? 'flex-1 min-h-0 flex items-center' : ''}`} aria-hidden>{c.emoji}</span>}
            <span className={`min-w-0 ${sentences ? 'flex-1 text-start' : 'shrink-0'}`}>
              <span className={`block font-black ${sentences ? 'text-[16px] leading-snug' : `${wide ? 'text-[18px] leading-tight' : 'text-[19px] mt-1'}`}`} style={{ color: k.ink }}><Marked en={c.en} hl={c.hl} color={k.accent} /></span>
              {t(c.ar, '') && <span dir="rtl" className={`block text-[13px] font-bold text-slate-500 ${sentences ? 'text-end' : ''} ${wide && !sentences ? 'leading-tight' : ''}`}>{c.ar}</span>}
            </span>
          </Tag>
          </li>
          );
        })}
      </ol>
    </div>
  );
};
export default KidsCardBoard;
