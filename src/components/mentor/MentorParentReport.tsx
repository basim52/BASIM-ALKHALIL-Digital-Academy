import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Trash2, Save, MessageCircle, AlertTriangle, ImageDown, ChevronDown } from 'lucide-react';
import { auth } from '../../lib/firebase';
import { loadLinkedChildren, type LinkedChild } from '../../lib/linkedChildren';
import { BidiText } from '../BidiText';
import {
  daysAway, goalProgress, riyadhDate, riyadhWeekId, stuckItems, weeklyReportLines, MAX_GOALS,
  stampCompletedGoals, goalsNeedStamp, isGoalArchived, formatGoalCompletedDate,
  type WeeklyGoal, type ReviewItem, type GoalProgress,
} from '../../lib/mentor/core';
import { ALL_TRACKS, PERSONA_AR, REAL_READERS, trackById, type ChildProgress, type MentorReaders } from '../../lib/mentor/client';
import { exportElementPng, exportFileName } from '../../lib/mentor/exportCard';
import { collectGoalLists, type MentorExportPayload } from '../../lib/mentor/exportModel';
import { MentorExportSheet } from './MentorExportSheet';

/**
 * 🧭 «تقرير المرشد» in the parent area: per linked child (filter «الجميع» or one child) — 3-line weekly report, stuck flag,
 * weekly goals (parent writes; child reads), completed goals move to a collapsible archive, worry alerts and a read-only
 * view of the mentor chat. Progress is read only. The card can be exported as a PNG.
 */
interface GoalHistory { weekId: string; goals: WeeklyGoal[] }
interface ChildData { child: LinkedChild; progress: ChildProgress; summary: any; goals: WeeklyGoal[]; history: GoalHistory[]; alerts: { id: string; excerpt: string; createdAt: number }[] }

export const MentorParentReport: React.FC<{ parentUid?: string; kids?: LinkedChild[]; readers?: Partial<MentorReaders>; /** «تقارير سارة» already has its own «الجميع»/child filter. */ hideFilter?: boolean }> = ({ parentUid, kids: given, readers, hideFilter = false }) => {
  const R = useMemo(() => ({ ...REAL_READERS, ...readers }), [readers]);
  const me = parentUid || auth.currentUser?.uid || '';
  const [data, setData] = useState<ChildData[] | null>(null);
  const [filter, setFilter] = useState<string>('all');
  useEffect(() => {
    if (!me) return; let alive = true;
    (async () => {
      const kids = given || await loadLinkedChildren(me);
      const rows = await Promise.all(kids.map(async child => {
        const [progress, summary, rawGoals, alerts, history] = await Promise.all([
          R.loadChildProgress(child.uid), R.loadSummary(child.uid), R.loadGoals(child.uid), R.loadAlerts(child.uid),
          R.loadGoalHistory ? R.loadGoalHistory(child.uid) : Promise.resolve([] as GoalHistory[]),
        ]);
        const goals = stampCompletedGoals(rawGoals, progress.passedByTrack);
        if (goalsNeedStamp(rawGoals, goals)) {
          const ok = await R.saveGoals(child.uid, me, goals);
          if (!ok) { /* stamp is kept in memory; save can be retried with «احفظ الأهداف» */ }
        }
        return { child, progress, summary, goals, history, alerts };
      }));
      if (alive) setData(rows);
    })();
    return () => { alive = false; };
  }, [me, given, R]);
  if (!me || (data && !data.length)) return null;
  const shown = (data || []).filter(d => filter === 'all' || d.child.uid === filter);
  return (
    <section data-testid="mentor-parent-report" className="rounded-3xl border border-[#C49E3A]/70 bg-gradient-to-l from-[#001a38] to-[#0a2d5c] p-3 sm:p-5 text-white shadow-lg" dir="rtl">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-[18px] sm:text-[22px] font-black text-[#E8C766]">🧭 تقرير المرشد الأسبوعي</h2>
        {!hideFilter && <div className="ms-auto flex flex-wrap gap-1.5" role="group" aria-label="اختيار الطالب">
          {[{ uid: 'all', name: 'الجميع' }, ...(data || []).map(d => ({ uid: d.child.uid, name: d.child.displayName }))].map(o => (
            <button key={o.uid} onClick={() => setFilter(o.uid)} aria-pressed={filter === o.uid}
              className={`min-h-[44px] px-3.5 rounded-full text-[13px] font-black border ${filter === o.uid ? 'bg-[#C49E3A] text-[#002147] border-[#C49E3A]' : 'bg-[#002147] text-white border-[#C49E3A]/40'}`}><span className="max-w-[140px] truncate inline-block align-bottom">{o.name}</span></button>
          ))}
        </div>}
      </div>
      {!data && <p className="mt-3 text-[13px] font-bold text-white/70">نجهّز التقرير…</p>}
      <div className="mt-3 grid gap-3 [@media(min-width:900px)]:grid-cols-2">
        {shown.map(d => <ChildCard key={d.child.uid} d={d} parentUid={me} R={R} onGoals={g => setData(v => (v || []).map(x => x.child.uid === d.child.uid ? { ...x, goals: g } : x))} />)}
      </div>
    </section>
  );
};

const ChildCard: React.FC<{ d: ChildData; parentUid: string; R: MentorReaders; onGoals: (g: WeeklyGoal[]) => void }> = ({ d, parentUid, R, onGoals }) => {
  const name = d.child.displayName.split(/\s+/)[0];
  const week = riyadhWeekId(); const ws = d.summary?.weeks?.[week] || {};
  const review: ReviewItem[] = Array.isArray(d.summary?.review) ? d.summary.review : [];
  const stuck = stuckItems(review);
  const gp = goalProgress(d.goals, d.progress.passedByTrack);
  const weakId = stuck[0]?.lessonId || review[0]?.lessonId || d.progress.weakLessonIds[0];
  const weakLesson = weakId ? ALL_TRACKS.flatMap(t => t.lessons.map(l => ({ l, t }))).find(x => x.l.id === weakId) : undefined;
  const lines = weeklyReportLines({
    name, homeworkDays: (ws.hwDays || []).length, stars: Number(ws.stars) || 0, correctFirst: Number(ws.correctFirst) || 0, total: Number(ws.total) || 0,
    strongTrackAr: d.progress.rows[0] ? `${d.progress.rows[0].trackAr}` : undefined, weakLessonAr: weakLesson?.l.titleAr || d.progress.weakTitles[0], weakTeacherAr: weakLesson ? PERSONA_AR[weakLesson.t.personaId] : undefined,
    lastLessonAr: d.progress.lastLessonAr, stuck: stuck.length, goals: gp, concerns: d.alerts.length, daysAway: daysAway(d.summary?.lastActiveDay, riyadhDate()),
  });
  const [chatOpen, setChatOpen] = useState(false);
  const [chat, setChat] = useState<{ id: string; from: string; text: string }[] | null>(null);
  const [exportState, setExportState] = useState<'idle' | 'busy' | 'shared' | 'downloaded' | 'failed'>('idle');
  const sheetRef = useRef<HTMLDivElement>(null);
  const lists = collectGoalLists(d.goals, d.history, d.progress.passedByTrack);
  const payload: MentorExportPayload = {
    childName: d.child.displayName, stars: Number(d.summary?.stars) || 0, weekId: week,
    strength: lines.strength, followUp: lines.followUp, dinner: lines.dinner, stuck: lines.stuck, away: lines.away,
    alerts: d.alerts, active: lists.active, archived: lists.archived,
  };
  const exportCard = async () => {
    if (!sheetRef.current || exportState === 'busy') return;
    setExportState('busy');
    try {
      const result = await exportElementPng(sheetRef.current, exportFileName(d.child.displayName, week));
      setExportState(result);
    } catch (e: unknown) {
      if ((e as { name?: string })?.name === 'AbortError') { setExportState('idle'); return; }
      setExportState('failed');
    }
  };
  return (
    <article data-testid="mentor-parent-child" className="min-w-0 rounded-2xl bg-white text-[#001a38] p-3.5 flex flex-col gap-2" style={{ fontFamily: 'Cairo, "IBM Plex Sans Arabic", "Noto Naskh Arabic", Tahoma, sans-serif' }}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-[17px] font-black">{d.child.displayName}</h3>
        <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[12px] font-black">⭐ {Number(d.summary?.stars) || 0} نجمة</span>
        <button type="button" data-testid="mentor-export-png" data-export-hide onClick={() => void exportCard()} disabled={exportState === 'busy'}
          className="ms-auto min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-[#002147] text-white text-[12.5px] font-black disabled:opacity-60">
          <ImageDown size={15} />{exportState === 'busy' ? 'نجهّز الصورة…' : 'تصدير صورة'}
        </button>
      </div>
      {exportState === 'downloaded' && <p data-export-hide className="text-[12px] font-black text-emerald-800">نزلت الصورة ✅ تقدر ترسلها من ملفات التحميل أو تشاركها.</p>}
      {exportState === 'shared' && <p data-export-hide className="text-[12px] font-black text-emerald-800">تم فتح المشاركة ✅</p>}
      {exportState === 'failed' && <p data-export-hide className="text-[12px] font-black text-rose-700">ما قدرت أجهّز الصورة، جرّب مرة ثانية.</p>}
      {d.alerts.length > 0 && (
        <div data-testid="mentor-parent-alert" role="alert" className="rounded-xl border-2 border-rose-400 bg-rose-50 p-2.5 text-[13px] font-bold text-rose-900">
          <p className="font-black inline-flex items-center gap-1"><AlertTriangle size={15} /> تنبيه لطيف: {name} كتب شي يحتاج منك اهتمام</p>
          {d.alerts.slice(0, 3).map(a => <p key={a.id} className="mt-1" dir="auto">«{a.excerpt}» · {new Date(a.createdAt).toLocaleDateString('ar-SA', { timeZone: 'Asia/Riyadh' })}</p>)}
        </div>
      )}
      <ul className="grid gap-1.5 text-[13.5px] font-bold leading-relaxed">
        <li data-testid="mentor-report-strength">💪 <BidiText text={lines.strength} /></li>
        <li data-testid="mentor-report-follow">🔎 <BidiText text={lines.followUp} /></li>
        <li data-testid="mentor-report-dinner">🍽️ <BidiText text={lines.dinner} /></li>
        {lines.stuck && <li className="text-rose-700">{lines.stuck}</li>}
        {lines.away && <li className="text-amber-700">🕊️ {lines.away}</li>}
      </ul>
      <GoalsEditor childUid={d.child.uid} parentUid={parentUid} save={R.saveGoals} goals={d.goals} history={d.history} progress={d.progress} onSaved={onGoals} />
      <button data-export-hide onClick={async () => { setChatOpen(o => !o); if (!chat) setChat((await R.loadChatPage(d.child.uid)).items); }} className="self-start min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-slate-100 text-[12.5px] font-black"><MessageCircle size={15} />{chatOpen ? 'إخفاء محادثة المرشد' : 'شوف محادثة المرشد'}</button>
      {chatOpen && <div data-export-hide className="max-h-56 overflow-y-auto rounded-xl bg-slate-50 p-2 grid gap-1 text-[12.5px] font-bold">{(chat || []).length ? chat!.map(m => <p key={m.id} dir="auto" className={m.from === 'child' ? 'text-slate-800' : 'text-[#0a2d5c]'}>{m.from === 'child' ? `${name}: ` : 'المرشد: '}<BidiText text={m.text} /></p>) : <p className="text-slate-500">ما فيه محادثات (تنحذف تلقائياً بعد ٣٠ يوم).</p>}</div>}
      {typeof document !== 'undefined' && createPortal(
        <div ref={sheetRef} data-testid="mentor-export-sheet" data-child={d.child.uid}
          style={{ position: 'fixed', left: -12000, top: 0, width: 1080, background: '#ffffff', pointerEvents: 'none' }}>
          <MentorExportSheet data={payload} />
        </div>,
        document.body,
      )}
    </article>
  );
};

/** Parent sets weekly goals for ANY teacher/section; baseline = passed lessons now, so only this week's lessons count. Completed goals move to «الأرشيف». */
const GoalsEditor: React.FC<{ childUid: string; parentUid: string; save: MentorReaders['saveGoals']; goals: WeeklyGoal[]; history: GoalHistory[]; progress: ChildProgress; onSaved: (g: WeeklyGoal[]) => void }> = ({ childUid, parentUid, save: saveFn, goals, history, progress, onSaved }) => {
  const [list, setList] = useState<WeeklyGoal[]>(goals);
  const [trackId, setTrackId] = useState(ALL_TRACKS[0].id);
  const [target, setTarget] = useState(3);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  useEffect(() => setList(goals), [goals]);
  const gp = useMemo(() => goalProgress(list, progress.passedByTrack), [list, progress]);
  const active = gp.filter(g => !isGoalArchived(g));
  const archivedHere = gp.filter(g => isGoalArchived(g));
  const archivedPast: (GoalProgress & { weekId?: string })[] = history.flatMap(h =>
    goalProgress(h.goals, progress.passedByTrack).filter(g => isGoalArchived(g) && !archivedHere.some(a => a.id === g.id)).map(g => ({ ...g, weekId: h.weekId })));
  const archived: (GoalProgress & { weekId?: string })[] = [...archivedHere, ...archivedPast].sort((a, b) => (Number(b.completedAt) || 0) - (Number(a.completedAt) || 0));
  const add = () => {
    const t = trackById(trackId); if (!t || active.length >= MAX_GOALS) return;
    if (list.length >= MAX_GOALS) return;
    const g: WeeklyGoal = { id: `g${Date.now().toString(36)}`, trackId: t.id, teacherAr: PERSONA_AR[t.personaId] || 'سارة', trackAr: t.titleAr.slice(0, 120), target, baseline: Math.max(0, Math.floor(progress.passedByTrack[t.id] || 0)) };
    setList(l => [...l.filter(x => x.trackId !== t.id || isGoalArchived(goalProgress([x], progress.passedByTrack)[0])), g]); setState('idle');
  };
  const save = async () => { setState('saving'); const ok = await saveFn(childUid, parentUid, list); setState(ok ? 'saved' : 'failed'); if (ok) onSaved(list); };
  return (
    <div data-testid="mentor-goals-editor" className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <p className="text-[13.5px] font-black text-emerald-900">🎯 أهداف هالأسبوع</p>
        <div data-export-hide className="ms-auto flex flex-wrap items-center gap-1.5">
          <button onClick={add} className="min-h-[44px] inline-flex items-center gap-1 px-3 rounded-lg bg-white border border-emerald-400 text-[12.5px] font-black text-emerald-900"><Plus size={14} />أضف</button>
          <button data-testid="mentor-goals-save" onClick={() => void save()} disabled={state === 'saving'} className="min-h-[44px] inline-flex items-center gap-1 px-3 rounded-lg bg-emerald-700 text-white text-[12.5px] font-black"><Save size={14} />{state === 'saving' ? 'نحفظ…' : 'احفظ الأهداف'}</button>
        </div>
      </div>
      {active.length > 0 ? (
        <ul className="mt-1.5 grid gap-1">{active.map(g => (
          <li key={g.id} data-testid="mentor-goal-row" className="flex items-center gap-2 text-[12.5px] font-bold">
            <span className="min-w-0 flex-1 truncate">⏳ {g.teacherAr}: <BidiText text={g.trackAr} /></span>
            <span className="shrink-0 rounded-full bg-white px-2 py-0.5 font-black">ما تم بعد · {g.done} من {g.target}</span>
            <button data-export-hide aria-label="حذف الهدف" onClick={() => { setList(l => l.filter(x => x.id !== g.id)); setState('idle'); }} className="shrink-0 w-11 h-11 flex items-center justify-center rounded-lg text-rose-700"><Trash2 size={15} /></button>
          </li>))}</ul>
      ) : (
        <p className="mt-1.5 text-[12px] font-bold text-emerald-800/80">{archivedHere.length ? 'ما فيه أهداف قائمة هالأسبوع. المنتهية في الأرشيف.' : 'ما حطّيت أهداف هالأسبوع بعد.'}</p>
      )}
      <div data-export-hide className="mt-2 flex flex-wrap items-center gap-1.5">
        <select value={trackId} onChange={e => setTrackId(e.target.value)} aria-label="المعلم والقسم" className="min-w-0 flex-1 min-h-[44px] rounded-lg border border-emerald-300 bg-white px-2 text-[12.5px] font-bold">
          {ALL_TRACKS.map(t => <option key={t.id} value={t.id}>{PERSONA_AR[t.personaId] || 'سارة'} — {t.titleAr}</option>)}
        </select>
        <select value={target} onChange={e => setTarget(Number(e.target.value))} aria-label="عدد الدروس" className="min-h-[44px] rounded-lg border border-emerald-300 bg-white px-2 text-[12.5px] font-bold">
          {Array.from({ length: 14 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n} {n === 1 ? 'درس' : n <= 10 ? 'دروس' : 'درس'}</option>)}
        </select>
      </div>
      {state === 'saved' && <p data-export-hide className="mt-1 text-[12px] font-black text-emerald-800">انحفظت ✅ وبتطلع لطفلك عند المرشد.</p>}
      {state === 'failed' && <p data-export-hide className="mt-1 text-[12px] font-black text-rose-700">ما انحفظت. إذا ما نُشرت قواعد المرشد بعد في Firebase، الحفظ يشتغل بعد نشرها.</p>}
      {archived.length > 0 && (
        <details data-testid="mentor-goals-archive" className="mt-2 rounded-lg border border-emerald-200 bg-white/70 p-2 group">
          <summary className="min-h-[44px] cursor-pointer list-none flex items-center gap-1.5 text-[13px] font-black text-emerald-900">
            <ChevronDown size={16} data-export-hide className="shrink-0 transition-transform group-open:rotate-180 [[open]_&]:rotate-180" />
            الأرشيف
            <span className="font-bold text-emerald-700">({archived.length})</span>
          </summary>
          <ul className="mt-1.5 grid gap-1">{archived.map(g => (
            <li key={`${g.weekId || 'w'}:${g.id}`} data-testid="mentor-goal-archive-row" className="flex flex-wrap items-center gap-2 text-[12.5px] font-bold">
              <span className="min-w-0 flex-1">✅ {g.teacherAr}: <BidiText text={g.trackAr} /></span>
              <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 font-black">تم · {g.done} من {g.target}</span>
              {(g.completedAt || g.weekId) && (
                <span className="shrink-0 text-[11px] font-bold text-emerald-800/80">
                  {g.completedAt ? formatGoalCompletedDate(g.completedAt) : `أسبوع ${g.weekId}`}
                </span>
              )}
            </li>
          ))}</ul>
        </details>
      )}
    </div>
  );
};
export default MentorParentReport;
