import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { auth } from '../lib/firebase';
import { loadLinkedChildren, type LinkedChild } from '../lib/linkedChildren';
import { useExplainLang } from '../lib/explainLang';
import { SaraProgressPanel } from './SaraProgressPanel';

/**
 * 📊 «تقارير سارة» — every Sara report that used to sit in the academy parent dashboard, now inside Sara's own area
 * (a SaraTools page). Same components and the same Firestore reads as before (read only): nothing new is written.
 *  - ParentWeeklyStepsReport (weekly summary in 3 steps + the parent's weekly lesson goal)
 *  - SaraProgressPanel (Sara + Teachers' Class progress)
 *  - SaraParentCard (Sara chat sessions, words, mistakes)
 *  - SaraLevelTestsReport (end-of-level tests, exam prep, calls; image export)
 *  - MentorParentReport (🧭 the Mentor's weekly report + goals; the Mentor lives in Sara's area)
 * Filter: «الجميع» + one button per linked child.
 */
const SaraParentCard = lazy(() => import('./SaraParentCard').then(m => ({ default: m.SaraParentCard })));
const SaraLevelTestsReport = lazy(() => import('./SaraLevelTestsReport').then(m => ({ default: m.SaraLevelTestsReport })));
const MentorParentReport = lazy(() => import('./mentor/MentorParentReport'));
const ParentWeeklyStepsReport = lazy(() => import('./ParentWeeklyStepsReport').then(m => ({ default: m.ParentWeeklyStepsReport })));

export const SARA_REPORTS_HASH = '#sara-reports';
const NO_KIDS: LinkedChild[] = [];

interface Props {
  /** Signed-in parent uid (defaults to auth). */
  parentUid?: string;
  /** Tests/preview: skip loading and use these children. */
  kids?: LinkedChild[];
}

const Wait: React.FC<{ text: string }> = ({ text }) => <div className="rounded-3xl border border-[#C49E3A]/30 bg-white/70 p-4 text-[12px] font-bold text-slate-500">{text}</div>;

export const SaraReportsHub: React.FC<Props> = ({ parentUid, kids: given }) => {
  const [lang] = useExplainLang(); const en = lang === 'en';
  const T = (ar: string, e: string) => (en ? e : ar);
  const me = parentUid || auth.currentUser?.uid || '';
  const [loaded, setLoaded] = useState<LinkedChild[] | null>(null);
  const kids = given || (me ? loaded : NO_KIDS);
  const [filter, setFilter] = useState<string>('all');
  useEffect(() => {
    if (given || !me) return;
    let alive = true;
    void loadLinkedChildren(me).then(k => { if (alive) setLoaded(k); }).catch(() => { if (alive) setLoaded([]); });
    return () => { alive = false; };
  }, [me, given]);

  const shown = useMemo(() => (kids || []).filter(k => filter === 'all' || k.uid === filter), [kids, filter]);
  return (
    <div data-testid="sara-reports-hub" dir={en ? 'ltr' : 'rtl'} className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
      <div className="mx-auto w-full max-w-6xl px-3 py-3 sm:px-5 sm:py-4 space-y-4">
        <div className="rounded-3xl border border-[#C49E3A]/70 bg-gradient-to-l from-[#001a38] via-[#002147] to-[#0a2d5c] p-3 sm:p-4 text-white shadow-lg">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="min-w-0 flex-1">
              <h2 className="text-[18px] sm:text-[22px] font-black text-[#E8C766] leading-tight">{T('📊 تقارير سارة', "📊 Sara's reports")}</h2>
              <p className="mt-0.5 text-[12px] sm:text-[13px] font-bold text-white/80">{T('التقرير الأسبوعي، جلسات سارة، تقدم الدروس، اختبارات المستوى وتقرير المرشد — بيانات حقيقية فقط', "Weekly summary, Sara's sessions, lesson progress, level tests and the Mentor's report — real data only")}</p>
            </div>
            {kids && kids.length > 0 && (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={T('اختيار الطالب', 'Choose a student')} data-testid="sara-reports-filter">
                {[{ uid: 'all', name: T('الجميع', 'Everyone') }, ...kids.map(k => ({ uid: k.uid, name: k.displayName }))].map(o => (
                  <button key={o.uid} type="button" onClick={() => setFilter(o.uid)} aria-pressed={filter === o.uid}
                    className={`min-h-[44px] px-4 rounded-full text-[13px] font-black border transition-colors ${filter === o.uid ? 'bg-[#C49E3A] text-[#002147] border-[#C49E3A]' : 'bg-[#002147] text-white border-[#C49E3A]/40'}`}>
                    <span className="max-w-[150px] truncate inline-block align-bottom">{o.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {kids === null && <Wait text={T('نجهّز التقارير…', 'Getting the reports ready…')} />}
        {kids && kids.length === 0 && (
          <div data-testid="sara-reports-empty" className="rounded-3xl border border-dashed border-[#C49E3A]/50 bg-white p-5 text-center text-[13px] font-bold text-slate-600">
            {T('ما فيه أبناء مربوطين بحسابك. اربط حساب ابنك من لوحة ولي الأمر، وبعدها تطلع تقارير سارة هنا.', "No children are linked to your account. Link your child from the parent dashboard and Sara's reports will show here.")}
          </div>
        )}

        {shown.map(k => (
          <section key={k.uid} data-testid="sara-reports-child" className="space-y-3">
            <h3 className="flex items-center gap-2 text-[16px] sm:text-[18px] font-black text-[#002147]">
              <span className="w-2.5 h-6 rounded-full bg-[#C49E3A]" />
              <span className="truncate">{k.displayName}</span>
              {k.level && <span className="rounded-full bg-[#002147] px-2 py-0.5 text-[11px] font-black text-[#E8C766]">{k.level}</span>}
            </h3>
            {/* Two columns from tablet landscape up (≥900px), one column on portrait/phone. */}
            <div className="grid gap-3 [@media(min-width:900px)]:grid-cols-2 items-start">
              <div className="space-y-3 min-w-0">
                <SaraProgressPanel uid={k.uid} />
                <Suspense fallback={<Wait text={T('جاري تحميل اختبارات المستوى…', 'Loading level tests…')} />}>
                  <SaraLevelTestsReport studentId={k.uid} isRtl={!en} level={k.level} />
                </Suspense>
              </div>
              <div className="space-y-3 min-w-0">
                <Suspense fallback={<Wait text={T('جاري تحميل التقرير الأسبوعي…', 'Loading the weekly summary…')} />}>
                  <ParentWeeklyStepsReport student={{ uid: k.uid, displayName: k.displayName }} parentUid={me} />
                </Suspense>
                <Suspense fallback={<Wait text={T('جاري تحميل جلسات سارة…', 'Loading Sara sessions…')} />}>
                  <SaraParentCard studentId={k.uid} studentName={k.displayName || T('الطالب', 'Student')} lang={en ? 'en' : 'ar'} isRtl={!en} />
                </Suspense>
              </div>
            </div>
          </section>
        ))}

        {kids && kids.length > 0 && (
          <div data-testid="sara-reports-mentor">
            <Suspense fallback={<Wait text={T('جاري تحميل تقرير المرشد…', "Loading the Mentor's report…")} />}>
              <MentorParentReport parentUid={me} kids={shown} hideFilter />
            </Suspense>
          </div>
        )}
      </div>
    </div>
  );
};
export default SaraReportsHub;
