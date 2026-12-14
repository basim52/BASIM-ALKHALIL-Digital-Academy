/**
 * 📅 الملخص الأسبوعي لولي الأمر — one glance: clips done (X/50), words mastered & due, day streak, and
 * strengths vs. focus areas (pronunciation, listening, vocabulary, conversation/reading). Read-only.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Award } from 'lucide-react';
import { computeSaraSkills, type SaraSkill } from '../lib/saraSkills';
import { areaScores } from '../lib/saraMilestones';
import { useSaraStats } from '../lib/saraStatsSync';
import { useSaraUi } from './SaraSmartReviewModal';
import { SaraTrackCertificateModal } from './SaraTrackCertificateModal';

export const SaraWeeklySummary: React.FC<{ uid?: string; studentName?: string; isRtl?: boolean }> = ({ uid, studentName, isRtl }) => {
  const { rtl, T } = useSaraUi(isRtl);
  const [skills, setSkills] = useState<SaraSkill[]>([]);
  const [certs, setCerts] = useState(false);
  useEffect(() => { let alive = true; computeSaraSkills(uid).then(r => { if (alive) setSkills(r.skills); }).catch(() => {}); return () => { alive = false; }; }, [uid]);
  // M3: this device + the account copy (mentor/{uid}.saraStats), so a parent on another device sees the same numbers
  const { stats: s, source } = useSaraStats(uid, certs);
  const areas = useMemo(() => areaScores(s, skills), [s, skills]);
  const strengths = areas.filter(a => a.score !== null && a.score >= 60);
  const focus = areas.filter(a => a.score === null || a.score < 60);
  const tile = (testid: string, icon: string, big: string, label: string, sub: string) => (
    <div data-testid={testid} className="rounded-2xl bg-slate-900/70 border border-white/10 p-2.5 min-w-0">
      <p className="text-[11px] font-black text-slate-400 truncate">{icon} {label}</p>
      <p className="text-[20px] font-black text-white leading-tight tabular-nums">{big}</p>
      <p className="text-[10.5px] font-bold text-slate-400 truncate">{sub}</p>
    </div>
  );
  return (
    <div data-testid="sara-weekly-summary" dir={rtl ? 'rtl' : 'ltr'} className="p-3.5 rounded-3xl bg-gradient-to-br from-slate-800 to-[#0b2a4a] border border-amber-400/40 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex-1 min-w-0 text-[13.5px] font-black text-amber-300">📅 {T('الملخص الأسبوعي بنظرة وحدة', 'This week at a glance')}{studentName ? ' · ' + studentName : ''}</p>
        <span data-testid="weekly-source" className="text-[10.5px] font-bold text-slate-400">{source === 'account' ? T('☁️ محفوظ في الحساب', '☁️ Saved to the account') : T('📱 من هذا الجهاز', '📱 From this device')}</span>
        <button type="button" data-testid="weekly-open-certs" onClick={() => setCerts(true)} className="inline-flex items-center gap-1.5 rounded-xl min-h-[38px] px-3 bg-amber-400 text-slate-950 text-[12px] font-black"><Award size={15} />{T('شهادات المسارات', 'Track certificates')}</button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {tile('weekly-videos', '🎬', s.watched + ' / ' + s.videosTotal, T('مواقف الفيديو', 'Video scenes'), T('أتقن ' + s.mastered + ' بثلاث نجوم', s.mastered + ' mastered (3★)'))}
        {tile('weekly-words', '🧠', String(s.srs.mastered), T('كلمات أتقنها', 'Words mastered'), T('مستحقة للمراجعة: ' + s.srs.due, 'Due for review: ' + s.srs.due))}
        {tile('weekly-streak', '🔥', String(s.streak), T('سلسلة الأيام', 'Day streak'), T('أنجز ' + s.weekDays + '/7 أيام هالأسبوع', s.weekDays + '/7 days this week'))}
        {tile('weekly-shadow', '🎙️', s.shadowScenes ? s.shadowAvg.toFixed(1) + ' ★' : '—', T('تقليد المشاهد', 'Scene shadowing'), T(s.shadowScenes + ' مشهد', s.shadowScenes + ' scenes'))}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div data-testid="weekly-strengths" className="rounded-2xl bg-emerald-500/10 border border-emerald-400/30 p-2.5 space-y-1.5">
          <p className="text-[12px] font-black text-emerald-300">💪 {T('نقاط القوة', 'Strengths')}</p>
          {strengths.length ? strengths.map(a => (
            <div key={a.id} className="flex items-center gap-2 text-[12px] font-bold text-white"><span className="flex-1">{T(a.labelAr, a.labelEn)}</span><span className="w-20 h-1.5 rounded-full bg-white/15 overflow-hidden"><span className="block h-full bg-emerald-400" style={{ width: a.score + '%' }} /></span><span className="w-9 text-end tabular-nums text-emerald-200">{a.score}%</span></div>
          )) : <p className="text-[11.5px] font-bold text-slate-400">{T('تظهر هنا بعد أول أيام من التدريب.', 'They appear after the first days of practice.')}</p>}
        </div>
        <div data-testid="weekly-focus" className="rounded-2xl bg-amber-500/10 border border-amber-400/30 p-2.5 space-y-1.5">
          <p className="text-[12px] font-black text-amber-300">🎯 {T('نقاط التحسين', 'Focus areas')}</p>
          {focus.map(a => (
            <div key={a.id} className="text-[12px] font-bold text-white">
              <div className="flex items-center gap-2"><span className="flex-1">{T(a.labelAr, a.labelEn)}</span><span className="tabular-nums text-amber-200">{a.score === null ? T('لا بيانات بعد', 'No data yet') : a.score + '%'}</span></div>
              <p className="text-[11px] text-slate-300">↳ {T(a.tipAr, a.tipEn)}</p>
            </div>
          ))}
          {!focus.length && <p className="text-[11.5px] font-bold text-slate-300">{T('ممتاز! كل المهارات فوق 60٪ 👏', 'Great! Every skill is above 60% 👏')}</p>}
        </div>
      </div>
      <SaraTrackCertificateModal isOpen={certs} onClose={() => setCerts(false)} uid={uid} studentName={studentName} isRtl={rtl} />
    </div>
  );
};
export default SaraWeeklySummary;
