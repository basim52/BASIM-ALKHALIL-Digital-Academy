import ExplainLangToggle from './ExplainLangToggle';
import { useT } from '../lib/explainLang';
import React, { useEffect, useState } from 'react';
import { syncTrackProgress } from '../lib/saraProgressSync';
import { X, Lock } from 'lucide-react';
import { SaraTrackPlayer, readUnlocked } from './SaraTrackPlayer';
import { useLandscapeSplit } from '../lib/useLandscapeSplit';
import { FOUNDATIONS_TRACK } from '../data/saraTracks/foundations';
import { ADVANCED_TRACK } from '../data/saraTracks/advanced';
import { ADVANCED_PART2_TRACK } from '../data/saraTracks/advancedPart2';
import { CONVERSATION_TRACK } from '../data/saraTracks/conversation';
import { READING_TRACK } from '../data/saraTracks/reading';
import { WRITING_TRACK } from '../data/saraTracks/writing';
import type { SaraTrack } from '../data/saraTracks/foundations';
import { SaraFillBlankPlayer } from './SaraFillBlankPlayer';
import { FILL_BLANK_LESSONS } from '../data/saraTracks/fillBlank';

interface Props { isOpen: boolean; onClose: () => void; uid?: string; unlockAll?: boolean; filter?: 'all' | 'grammar' | 'conversation' | 'reading' | 'writing'; /** Open straight into «أكمل الفراغ» (from Sara's activities hub). */ initialBlank?: boolean }

/** 📚 Track picker: foundations + advanced grammar (advanced opens after foundations lesson 1). */
export const SaraTracksHub: React.FC<Props> = ({ isOpen, onClose, uid, unlockAll, filter = 'all', initialBlank }) => {
  const t = useT(); const T = (o: { titleAr: string; titleEn?: string }) => t(o.titleAr, o.titleEn || o.titleAr);
  const [active, setActive] = useState<SaraTrack | null>(null);
  const land = useLandscapeSplit(); // tablet landscape: wider page, cards in two columns
  const [blankOpen, setBlankOpen] = useState(false);
  useEffect(() => { if (isOpen && initialBlank) setBlankOpen(true); }, [isOpen, initialBlank]);
  const [, setSyncTick] = useState(0);
  // Pull cloud progress (other device / reinstall) when the hub opens; push anything newer from this device.
  useEffect(() => {
    if (!isOpen || !uid) return;
    let alive = true;
    syncTrackProgress(uid, [FOUNDATIONS_TRACK, ADVANCED_TRACK, ADVANCED_PART2_TRACK, CONVERSATION_TRACK, READING_TRACK, WRITING_TRACK].map(t => t.id))
      .then(changed => { if (alive && changed) setSyncTick(n => n + 1); });
    return () => { alive = false; };
  }, [isOpen, uid]);
  if (!isOpen) return null;
  const advancedOpen = !!unlockAll || readUnlocked(FOUNDATIONS_TRACK.id, uid) >= 2;
  // 🚀 Part 2 opens only after the whole of Part 1 is passed. Additive: Part 1 and Part 2 progress are only
  // read, never changed — early starters stay locked until 150/150, but their saved Part 2 progress is kept.
  const p1Total = ADVANCED_TRACK.lessons.length;
  const p1Done = Math.min(p1Total, Math.max(0, readUnlocked(ADVANCED_TRACK.id, uid) - 1));
  const p2Open = !!unlockAll || p1Done >= p1Total;
  // 💬, 📖 and ✍️ each have a single track: open it directly (its list shows the level sections) once unlocked.
  const direct = filter === 'conversation' || ((filter === 'reading' || filter === 'writing') && advancedOpen); // conversation is always open
  if (blankOpen) return <SaraFillBlankPlayer isOpen onClose={() => setBlankOpen(false)} uid={uid} unlockAll={unlockAll} />;
  if (active || direct) {
    const t = active || (filter === 'reading' ? READING_TRACK : filter === 'writing' ? WRITING_TRACK : CONVERSATION_TRACK);
    return <SaraTrackPlayer isOpen onClose={() => (direct && !active ? onClose() : setActive(null))} track={t} uid={uid} unlockAll={unlockAll} />;
  }
  const built = (t: SaraTrack) => t.lessons.filter(l => l.content).length;
  const cards: { track: SaraTrack; open: boolean; note: string; icon: string }[] = [
    { track: FOUNDATIONS_TRACK, open: true, note: t(`${FOUNDATIONS_TRACK.lessons.length} درس`, `${FOUNDATIONS_TRACK.lessons.length} lessons`), icon: '🌱' },
    { track: ADVANCED_TRACK, open: advancedOpen, icon: '🎓',
      note: advancedOpen ? t(`${ADVANCED_TRACK.levels!.length} مستويات · ${built(ADVANCED_TRACK)} درس جاهز`, `${ADVANCED_TRACK.levels!.length} levels · ${built(ADVANCED_TRACK)} lessons ready`) : t('يفتح بعد إنهاء الدرس الأول من الأساسيات', 'Opens after the first Foundations lesson') },
    { track: ADVANCED_PART2_TRACK, open: p2Open, icon: '🚀',
      note: p2Open ? t(`الجزء الثاني · ${ADVANCED_PART2_TRACK.levels!.length} وحدات · ${built(ADVANCED_PART2_TRACK)} درس مصوّر`, `Part 2 · ${ADVANCED_PART2_TRACK.levels!.length} units · ${built(ADVANCED_PART2_TRACK)} illustrated lessons`) : t(`🔒 يفتح بعد إنهاء الجزء الأول كاملًا · أنجزت ${p1Done}/${p1Total} درس`, `🔒 Opens after you finish all of Part 1 · ${p1Done}/${p1Total} lessons done`) },
    { track: CONVERSATION_TRACK, open: true, icon: '💬',
      note: true ? t(`${CONVERSATION_TRACK.levels!.length} مستويات · ${built(CONVERSATION_TRACK)} درس جاهز`, `${CONVERSATION_TRACK.levels!.length} levels · ${built(CONVERSATION_TRACK)} lessons ready`) : t('يفتح بعد إنهاء الدرس الأول من الأساسيات', 'Opens after the first Foundations lesson') },
    { track: READING_TRACK, open: advancedOpen, icon: '📖',
      note: advancedOpen ? t(`${READING_TRACK.levels!.length} مستويات · ${built(READING_TRACK)} درس جاهز`, `${READING_TRACK.levels!.length} levels · ${built(READING_TRACK)} lessons ready`) : t('يفتح بعد إنهاء الدرس الأول من الأساسيات', 'Opens after the first Foundations lesson') },
    { track: WRITING_TRACK, open: advancedOpen, icon: '✍️',
      note: advancedOpen ? t(`${WRITING_TRACK.levels!.length} مستويات · ${built(WRITING_TRACK)} درس جاهز`, `${WRITING_TRACK.levels!.length} levels · ${built(WRITING_TRACK)} lessons ready`) : t('يفتح بعد إنهاء الدرس الأول من الأساسيات', 'Opens after the first Foundations lesson') }
  ].filter(c => filter === 'all'
    || (filter === 'grammar' ? (c.track.id === FOUNDATIONS_TRACK.id || c.track.id === ADVANCED_TRACK.id || c.track.id === ADVANCED_PART2_TRACK.id)
      : filter === 'reading' ? c.track.id === READING_TRACK.id : filter === 'writing' ? c.track.id === WRITING_TRACK.id : c.track.id === CONVERSATION_TRACK.id));
  return (
    <div className="fixed inset-0 z-[210] bg-slate-950/60 flex items-stretch justify-center" dir={t("rtl", "ltr")}>
      <div className={`w-full ${land ? 'max-w-5xl' : 'max-w-xl'} h-[100dvh] bg-[#fdfaf3] flex flex-col overflow-hidden`}>
        <div className="shrink-0 flex items-center gap-2 px-3 py-2 bg-[#002147] text-white">
          <span className="text-lg">📚</span>
          <p className="flex-1 text-sm font-black">{t("مناهج سارة", "Sara's Curricula")}</p>
          <ExplainLangToggle />
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10" aria-label="close"><X size={18} /></button>
        </div>
        <div className={`flex-1 min-h-0 overflow-y-auto p-3 grid gap-2 content-start ${land ? 'grid-cols-2' : ''}`}>
          {cards.map(c => (
            <button key={c.track.id} disabled={!c.open} onClick={() => setActive(c.track)} data-testid={`track-card-${c.track.id}`} data-locked={!c.open || undefined}
              className={`w-full min-w-0 overflow-hidden flex items-center gap-3 p-3 rounded-2xl border-2 text-start ${c.open ? 'bg-white border-amber-300 shadow-sm' : `bg-slate-100 border-slate-200 ${c.track.id === ADVANCED_PART2_TRACK.id ? 'opacity-90 border-dashed' : 'opacity-60'}`}`}>
              <span className="text-2xl">{c.icon}</span>
              <span className="flex-1 min-w-0">
                <span className="block text-[14px] font-black text-[#002147]">{T(c.track)}</span>
                <span className={`block text-[11px] ${!c.open && c.track.id === ADVANCED_PART2_TRACK.id ? 'text-slate-700 font-bold' : 'text-slate-500'}`}>{c.note}</span>
                {!c.open && c.track.id === ADVANCED_PART2_TRACK.id && (
                  <span data-testid="p2-lock-progress" className="mt-1 block h-1.5 w-full rounded-full bg-slate-300 overflow-hidden" aria-hidden>
                    <span className="block h-full bg-amber-500" style={{ width: `${Math.round((p1Done / p1Total) * 100)}%` }} />
                  </span>
                )}
                {c.track.levels && <span className="block text-[11px] text-amber-700 font-bold truncate">{c.track.levels.map(l => T(l as any)).join(' · ')}</span>}
              </span>
              {!c.open && <Lock size={16} className="text-slate-400" />}
            </button>
          ))}
          {(filter === 'all' || filter === 'grammar') && (
            <button data-testid="open-fill-blank" onClick={() => setBlankOpen(true)}
              className="w-full min-w-0 overflow-hidden flex items-center gap-3 p-3 rounded-2xl border-2 text-start bg-[#002147] border-[#C49E3A] shadow-sm">
              <span className="text-2xl">🧩</span>
              <span className="flex-1 min-w-0">
                <span className="block text-[14px] font-black text-amber-300">{t('أكمل الجملة مع سارة', 'Complete the Sentence with Sara')}</span>
                <span className="block text-[11px] text-white/80">{t(`${FILL_BLANK_LESSONS.length} درس · اختر الكلمة الناقصة قبل ما تقولها سارة`, `${FILL_BLANK_LESSONS.length} lesson${FILL_BLANK_LESSONS.length > 1 ? 's' : ''} · pick the missing word before Sara says it`)}</span>
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default SaraTracksHub;
