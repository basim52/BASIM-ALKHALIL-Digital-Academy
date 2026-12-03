import React from 'react';
import { createRoot } from 'react-dom/client';
import './preview.css';
import { MentorParentReport } from '../../src/components/mentor/MentorParentReport';
import { riyadhWeekId } from '../../src/lib/mentor/core';
import { exportElementPng, exportFileName } from '../../src/lib/mentor/exportCard';

const doneAt = Date.parse('2026-12-02T12:00:00Z');
const kids = [
  { uid: 'k1', displayName: 'Abood B', data: {} },
  { uid: 'k2', displayName: 'محمد', data: {} },
];
const progress = (passedByTrack: Record<string, number>) => ({
  report: null, passedByTrack,
  rows: Object.entries(passedByTrack).map(([trackId, passed]) => ({ trackId, teacherAr: trackId.includes('lama') ? 'لمى' : 'نورة', personaId: trackId.includes('lama') ? 'lama' : 'grammar', trackAr: trackId.includes('lama') ? 'الحروف' : 'القواعد', passed, total: 20 })),
  pool: [], weakLessonIds: [] as string[], weakTitles: [] as string[], lastLessonAr: 'حرف b',
});

const readers = {
  loadChildProgress: async (uid: string) => progress(uid === 'k1' ? { 'tutor-noura': 10, 'tutor-lama': 5 } : { 'tutor-lama': 1 }),
  loadSummary: async (uid: string) => ({ stars: uid === 'k1' ? 12 : 3, weeks: { [riyadhWeekId()]: { hwDays: uid === 'k1' ? ['2026-12-01', '2026-12-02'] : [], stars: uid === 'k1' ? 6 : 0, correctFirst: 3, total: 4 } } }),
  loadGoals: async (uid: string) => uid === 'k1' ? [
    { id: 'g-done', trackId: 'tutor-noura', teacherAr: 'نورة', trackAr: 'الأخطاء الشائعة', target: 5, baseline: 5, completedAt: doneAt },
    { id: 'g-open', trackId: 'tutor-lama', teacherAr: 'لمى', trackAr: 'الحروف', target: 3, baseline: 4 },
  ] : [],
  loadGoalHistory: async (uid: string) => uid === 'k1' ? [{ weekId: '2026-11-22', goals: [
    { id: 'g-old', trackId: 'tutor-noura', teacherAr: 'نورة', trackAr: 'الجملة الاسمية', target: 2, baseline: 0, completedAt: Date.parse('2026-11-24T10:00:00Z') },
  ] }] : [],
  loadAlerts: async () => [],
  loadChatPage: async () => ({ items: [] as { id: string; from: 'child' | 'mentor'; text: string; createdAt: number }[] }),
  saveGoals: async () => true,
};

const root = document.getElementById('root')!;
createRoot(root).render(
  <div className="min-h-screen p-3 sm:p-4" dir="rtl">
    <MentorParentReport parentUid="dad" kids={kids as any} readers={readers} />
  </div>,
);

const ready = () => {
  (window as any).__mentorReady = true;
  (window as any).__openArchive = () => {
    document.querySelectorAll('[data-testid="mentor-goals-archive"]').forEach(d => { (d as HTMLDetailsElement).open = true; });
  };
  (window as any).__exportMentorPng = async () => {
    const card = document.querySelector('[data-testid="mentor-parent-child"]') as HTMLElement | null;
    if (!card) throw new Error('no card');
    (window as any).__openArchive();
    card.querySelectorAll('[data-archive-chevron]').forEach((c: any) => { c.style.transform = 'rotate(180deg)'; });
    const { toPng } = await import('html-to-image');
    if (document.fonts?.ready) await document.fonts.ready;
    const hide = card.querySelectorAll('[data-export-hide]');
    const prev = [...hide].map(n => (n as HTMLElement).style.display);
    hide.forEach(n => { (n as HTMLElement).style.display = 'none'; });
    try {
      return await toPng(card, { pixelRatio: 2, cacheBust: true, backgroundColor: '#ffffff', style: { fontFamily: 'Cairo, "Noto Naskh Arabic", Tahoma, sans-serif', direction: 'rtl' } });
    } finally {
      hide.forEach((n, i) => { (n as HTMLElement).style.display = prev[i] || ''; });
    }
  };
  (window as any).__exportFileName = exportFileName(kids[0].displayName, riyadhWeekId());
  (window as any).__exportElementPng = exportElementPng;
};
const wait = async () => {
  for (let i = 0; i < 40; i++) {
    if (document.querySelector('[data-testid="mentor-parent-child"]')) { await document.fonts.ready; ready(); return; }
    await new Promise(r => setTimeout(r, 50));
  }
};
void wait();
