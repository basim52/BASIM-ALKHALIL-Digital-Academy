/**
 * 🧭 Sara's home in 3 clear hubs (declutter): ابدأ اليوم والاتصال · المسارات والأنشطة · تقدمي ودفتر الكلمات.
 * Pure launcher: every button calls an existing opener passed in from SaraTutor (nothing removed).
 * Smart review and track certificates modals live here (additive, local only).
 */
import React, { Suspense, lazy, useEffect, useState } from 'react';
import { useSaraUi, SaraSmartReviewModal } from './SaraSmartReviewModal';
import { SaraDailyPlanCard } from './SaraDailyPlan';
import { SaraTrackCertificateModal } from './SaraTrackCertificateModal';
import { deckStats, readDeck } from '../lib/saraSpacedRepetition';
const SaraReadingExpressionModal = lazy(() => import('./SaraReadingExpression'));

export type SaraHubId = 'start' | 'tracks' | 'progress';
const HUB_KEY = 'sara_home_hub_v1';
export const readSaraHub = (): SaraHubId => { try { const v = localStorage.getItem(HUB_KEY); return v === 'tracks' || v === 'progress' ? v : 'start'; } catch { return 'start'; } };
export const writeSaraHub = (h: SaraHubId) => { try { localStorage.setItem(HUB_KEY, h); } catch { /* ignore */ } };

export interface SaraHubActions {
  callSara: () => void; talkSara: () => void;
  videos: () => void; videosInteractive?: () => void; tracks: (f: 'all' | 'grammar' | 'conversation' | 'reading' | 'writing') => void;
  listening: () => void; pronunciation: () => void; fillBlank: () => void; vocabulary: () => void; daily: () => void; exam: () => void; roleplay: () => void;
  notebook: () => void; achievements: () => void; levelTests: () => void; parent: () => void; reports?: () => void;
}

const HUBS: { id: SaraHubId; icon: string; ar: string; en: string }[] = [
  { id: 'start', icon: '☀️', ar: 'ابدأ اليوم والاتصال', en: 'Start today & call' },
  { id: 'tracks', icon: '🧭', ar: 'المسارات والأنشطة', en: 'Tracks & activities' },
  { id: 'progress', icon: '📈', ar: 'تقدمي ودفتر الكلمات', en: 'My progress & words' },
];

const Tile: React.FC<{ id: string; icon: string; label: string; sub?: string; onClick: () => void; badge?: number; accent?: boolean }> = ({ id, icon, label, sub, onClick, badge, accent }) => (
  <button type="button" data-testid={'sara-hub-' + id} onClick={onClick}
    className={'relative min-w-0 rounded-2xl border-2 px-2 py-2 min-h-[68px] flex flex-col items-center justify-center gap-0.5 text-center transition-all active:scale-[0.97] ' + (accent ? 'bg-[#002147] border-[#C49E3A] text-white hover:bg-[#0a2d5c]' : 'bg-white border-amber-200 text-[#002147] hover:border-amber-400 hover:shadow-sm')}>
    <span className="text-[22px] leading-none" aria-hidden>{icon}</span>
    <span className="text-[12.5px] sm:text-[13px] font-black leading-tight">{label}</span>
    {sub && <span className={'text-[10.5px] font-bold leading-tight ' + (accent ? 'text-amber-300' : 'text-slate-500')}>{sub}</span>}
    {badge !== undefined && badge > 0 && <span data-testid={'sara-hub-' + id + '-badge'} className="absolute -top-1.5 -end-1.5 min-w-[22px] h-[22px] px-1 rounded-full bg-rose-500 text-white text-[11px] font-black flex items-center justify-center border-2 border-white">{badge}</span>}
  </button>
);

export const SaraHomeHubs: React.FC<{ hub: SaraHubId; onHub: (h: SaraHubId) => void; uid?: string; isRtl?: boolean; studentName?: string; notebookWords?: string[]; actions: SaraHubActions; className?: string }> = ({ hub, onHub, uid, isRtl, studentName, notebookWords, actions: a, className = '' }) => {
  const { rtl, T } = useSaraUi(isRtl);
  const [review, setReview] = useState(false);
  const [certs, setCerts] = useState(false);
  const [readingExpr, setReadingExpr] = useState(false);
  const [due, setDue] = useState(() => deckStats(readDeck(uid)).due);
  useEffect(() => { setDue(deckStats(readDeck(uid)).due); }, [uid, hub, review]);
  return (
    <section data-testid="sara-home-hubs" dir={rtl ? 'rtl' : 'ltr'} className={'space-y-3 ' + className}>
      <div role="tablist" aria-label={T('أقسام سارة', "Sara's sections")} className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-white border-2 border-amber-200 shadow-sm">
        {HUBS.map(h => (
          <button key={h.id} type="button" role="tab" aria-selected={hub === h.id} data-testid={'sara-hub-tab-' + h.id} onClick={() => { onHub(h.id); writeSaraHub(h.id); }}
            className={'min-w-0 rounded-xl min-h-[48px] px-1.5 py-1 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 text-[12px] sm:text-[14px] font-black leading-tight transition-colors ' + (hub === h.id ? 'bg-[#002147] text-amber-300 shadow' : 'text-[#002147] hover:bg-amber-50')}>
            <span className="text-[18px] leading-none" aria-hidden>{h.icon}</span><span className="min-w-0">{T(h.ar, h.en)}</span>
            {h.id === 'progress' && due > 0 && <span className="hidden sm:inline rounded-full bg-rose-500 text-white text-[10px] font-black px-1.5">{due}</span>}
          </button>
        ))}
      </div>

      {hub === 'start' && (
        <div data-testid="sara-hub-panel-start" role="tabpanel" className="grid gap-3 md:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] landscape:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <SaraDailyPlanCard uid={uid} notebookWords={notebookWords} isRtl={rtl} />
          <div className="grid grid-cols-2 md:grid-cols-1 landscape:grid-cols-1 gap-2 content-start">
            <Tile id="call" icon="📞" label={T('اتصل بسارة', 'Call Sara')} sub={T('محادثة صوتية حرة', 'Free voice call')} onClick={a.callSara} accent />
            <Tile id="talk" icon="💬" label={T('تكلّم مع سارة', 'Talk to Sara')} sub={T('دردشة وكمّل من وين وقفت', 'Chat & continue')} onClick={a.talkSara} />
          </div>
        </div>
      )}

      {hub === 'tracks' && (
        <div data-testid="sara-hub-panel-tracks" role="tabpanel" className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 landscape:grid-cols-6 gap-2">
          <Tile id="videos" icon="🎬" label={T('50 موقف فيديو 3D', '50 3D video scenes')} onClick={a.videos} accent />
          {a.videosInteractive && <Tile id="interactive-videos" icon="✨" label={T('الفيديو التفاعلي', 'Interactive video')} sub={T('قواعد + تهذيب · جديد', 'Grammar + manners · New')} onClick={a.videosInteractive} accent />}
          <Tile id="reading-expression" icon="📗" label={T('القراءة والتعبير', 'Reading & expression')} sub={T('اقرأ معي + صِف الصورة · جديد', 'Read with me + describe · New')} onClick={() => setReadingExpr(true)} accent />
          <Tile id="grammar" icon="🧠" label={T('التأسيس والقواعد', 'Foundations & grammar')} onClick={() => a.tracks('grammar')} />
          <Tile id="conversation" icon="💬" label={T('المحادثة', 'Conversation')} onClick={() => a.tracks('conversation')} />
          <Tile id="reading" icon="📖" label={T('القراءة', 'Reading')} onClick={() => a.tracks('reading')} />
          <Tile id="writing" icon="✍️" label={T('الكتابة', 'Writing')} onClick={() => a.tracks('writing')} />
          <Tile id="listening" icon="🎧" label={T('الاستماع', 'Listening')} onClick={a.listening} />
          <Tile id="pronunciation" icon="🗣️" label={T('النطق', 'Pronunciation')} onClick={a.pronunciation} />
          <Tile id="fillblank" icon="🧩" label={T('أكمل الفراغ', 'Fill the blank')} onClick={a.fillBlank} />
          <Tile id="vocabulary" icon="🔤" label={T('المفردات', 'Vocabulary')} onClick={a.vocabulary} />
          <Tile id="daily" icon="🌍" label={T('إنجليزي الحياة اليومية', 'Everyday English')} onClick={a.daily} />
          <Tile id="exam" icon="🎓" label={T('التحضير للاختبارات', 'Exam prep')} onClick={a.exam} />
          <Tile id="roleplay" icon="🎭" label={T('لعب الأدوار', 'Role-play')} onClick={a.roleplay} />
          <Tile id="all-tracks" icon="📚" label={T('كل المسارات', 'All tracks')} onClick={() => a.tracks('all')} />
        </div>
      )}

      {hub === 'progress' && (
        <div data-testid="sara-hub-panel-progress" role="tabpanel" className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 landscape:grid-cols-6 gap-2">
          <Tile id="smart-review" icon="🔁" label={T('المراجعة الذكية', 'Smart review')} sub={due ? T(due + ' مستحقة', due + ' due') : T('1←3←7←14 يوم', '1→3→7→14 days')} onClick={() => setReview(true)} badge={due} accent />
          <Tile id="notebook" icon="📓" label={T('دفتر الكلمات والأخطاء', 'Words & mistakes notebook')} onClick={a.notebook} />
          <Tile id="achievements" icon="🏆" label={T('الإنجازات', 'Achievements')} onClick={a.achievements} />
          <Tile id="level-tests" icon="📝" label={T('اختبارات المستوى', 'Level tests')} onClick={a.levelTests} />
          <Tile id="parent" icon="👨‍👩‍👧" label={T('ملخص ولي الأمر', 'Parent summary')} onClick={a.parent} />
          <Tile id="certificates" icon="🏅" label={T('شهادات المسارات', 'Track certificates')} onClick={() => setCerts(true)} />
          {a.reports && <Tile id="reports" icon="📊" label={T('تقارير سارة', "Sara's reports")} onClick={a.reports} />}
        </div>
      )}

      <SaraSmartReviewModal isOpen={review} onClose={() => setReview(false)} uid={uid} notebookWords={notebookWords} isRtl={rtl} />
      {readingExpr && <Suspense fallback={null}><SaraReadingExpressionModal isOpen={readingExpr} onClose={() => setReadingExpr(false)} uid={uid} isRtl={rtl} /></Suspense>}
      <SaraTrackCertificateModal isOpen={certs} onClose={() => setCerts(false)} uid={uid} studentName={studentName} isRtl={rtl} />
    </section>
  );
};
export default SaraHomeHubs;
