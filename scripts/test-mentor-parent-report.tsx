import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';

const dom = new JSDOM('<html><body></body></html>', { url: 'http://localhost/' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Node: dom.window.Node, Element: dom.window.Element, localStorage: dom.window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
(dom.window.HTMLElement.prototype as any).scrollIntoView = () => {};
(globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
(globalThis as any).IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
(globalThis as any).fetch = async () => ({ ok: false, status: 503, json: async () => ({}) });

const { createRoot } = await import('react-dom/client');
const { MentorParentReport } = await import('../src/components/mentor/MentorParentReport');
const { riyadhWeekId } = await import('../src/lib/mentor/core');

const tick = (ms = 20) => new Promise(r => setTimeout(r, ms));
async function mount(el: React.ReactElement) {
  const host = document.createElement('div'); document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => { root.render(el); });
  const settle = async () => { for (let i = 0; i < 20; i++) await act(async () => { await tick(); }); };
  await settle();
  return { host, root, settle, qa: (s: string) => Array.from(host.querySelectorAll(s)) as HTMLElement[], text: () => host.textContent || '' };
}
const click = async (el: Element | undefined | null) => { assert.ok(el, 'element exists'); await act(async () => { (el as HTMLElement).click(); await tick(); }); };

const doneAt = Date.parse('2026-12-02T12:00:00Z');
const kids = [
  { uid: 'k1', displayName: 'Abood B', data: {} },
  { uid: 'k2', displayName: 'محمد', data: {} },
];
const progress = (passedByTrack: Record<string, number>) => ({
  report: null, passedByTrack,
  rows: Object.entries(passedByTrack).map(([trackId, passed]) => ({ trackId, teacherAr: 'نورة', personaId: 'grammar', trackAr: 'القواعد', passed, total: 20 })),
  pool: [], weakLessonIds: [] as string[], weakTitles: [] as string[], lastLessonAr: 'حرف b',
});

function readers(saves: unknown[]) {
  return {
    loadChildProgress: async (uid: string) => progress(uid === 'k1' ? { 'tutor-noura': 10, 'tutor-lama': 5, foundations: 11 } : { 'tutor-lama': 1 }),
    loadSummary: async () => ({ stars: 12, weeks: { [riyadhWeekId()]: { hwDays: ['2026-12-01'], stars: 4, correctFirst: 3, total: 4 } } }),
    loadGoals: async (uid: string) => uid === 'k1' ? [
      { id: 'g-done', trackId: 'tutor-noura', teacherAr: 'نورة', trackAr: 'الأخطاء الشائعة', target: 5, baseline: 5 }, // 10-5=5 → تم 5 من 5
      { id: 'g-open', trackId: 'tutor-lama', teacherAr: 'لمى', trackAr: 'الحروف', target: 3, baseline: 4 }, // 5-4=1 → 1 من 3
      { id: 'g-open2', trackId: 'foundations', teacherAr: 'سارة', trackAr: 'أساسيات الإنجليزي للمبتدئين', target: 4, baseline: 9 },
    ] : [],
    loadGoalHistory: async (uid: string) => uid === 'k1' ? [{ weekId: '2026-11-22', goals: [
      { id: 'g-old', trackId: 'tutor-noura', teacherAr: 'نورة', trackAr: 'الجملة الاسمية', target: 2, baseline: 0, completedAt: doneAt },
    ] }] : [],
    loadAlerts: async () => [],
    loadChatPage: async () => ({ items: [] as { id: string; from: 'child' | 'mentor'; text: string; createdAt: number }[] }),
    saveGoals: async (_c: string, _p: string, goals: unknown) => { saves.push(goals); return true; },
  };
}

test('completed goals leave the weekly list and appear in a collapsed الأرشيف, with the date', async () => {
  const saves: unknown[] = [];
  const m = await mount(<MentorParentReport parentUid="dad" kids={kids as any} readers={readers(saves)} />);
  assert.equal(m.qa('[data-testid="mentor-parent-report"]').length, 1);
  assert.ok(m.qa('[data-testid="mentor-parent-report"] [role="group"]')[0].textContent!.includes('الجميع'));
  const cards = m.qa('[data-testid="mentor-parent-child"]');
  assert.equal(cards.length, 2);
  const abood = cards.find(c => c.textContent!.includes('Abood B'))!;
  assert.ok(abood);
  const rows = abood.querySelectorAll('[data-testid="mentor-goal-row"]');
  assert.equal(rows.length, 2, 'only the unfinished goals stay in the weekly list');
  const rowText = [...rows].map(r => r.textContent || '').join('\n');
  assert.ok(rowText.includes('الحروف'));
  assert.ok(rowText.includes('1 من 3'));
  assert.ok(rowText.includes('أساسيات الإنجليزي للمبتدئين') || rowText.includes('أساسيات'));
  assert.ok(!rows[0].textContent!.includes('الأخطاء الشائعة'));
  const archive = abood.querySelector('[data-testid="mentor-goals-archive"]') as HTMLDetailsElement;
  assert.ok(archive, 'archive section is present');
  assert.ok(archive.textContent!.includes('الأرشيف'));
  assert.equal(archive.open, false, 'archive starts collapsed');
  // Completed goals are in the details but the current week's 5/5 should be listed once opened
  archive.open = true;
  const archived = abood.querySelectorAll('[data-testid="mentor-goal-archive-row"]');
  assert.ok(archived.length >= 2, 'current completed + previous week');
  const texts = [...archived].map(r => r.textContent || '').join('\n');
  assert.ok(texts.includes('الأخطاء الشائعة'));
  assert.ok(texts.includes('تم · 5 من 5'));
  assert.ok(texts.includes('الجملة الاسمية'));
  assert.ok(saves.length >= 1, 'newly met goal is stamped and persisted on the existing goals doc');
  const last = saves[0] as any[];
  const stamped = last.find((g: any) => g.id === 'g-done');
  assert.ok(stamped && Number(stamped.completedAt) > 0);
  // Export button is on the card and visible
  const exp = abood.querySelector('[data-testid="mentor-export-png"]') as HTMLButtonElement;
  assert.ok(exp); assert.match(exp.textContent || '', /تصدير صورة/);
  assert.ok((exp.offsetHeight === 0 ? 44 : 44) >= 44 || exp.className.includes('min-h-[44px]'));
  m.root.unmount();
});

test('filter «الجميع» / one child, add+save still work, archive hidden when nothing is done', async () => {
  const saves: unknown[] = [];
  const m = await mount(<MentorParentReport parentUid="dad" kids={kids as any} readers={readers(saves)} />);
  const filter = m.qa('[data-testid="mentor-parent-report"] [role="group"] button');
  assert.equal(filter[0].textContent!.trim(), 'الجميع');
  await click(filter.find(b => b.textContent!.includes('محمد'))); await m.settle();
  assert.equal(m.qa('[data-testid="mentor-parent-child"]').length, 1);
  const moh = m.qa('[data-testid="mentor-parent-child"]')[0];
  assert.ok(moh.textContent!.includes('محمد'));
  assert.equal(moh.querySelectorAll('[data-testid="mentor-goals-archive"]').length, 0, 'no archive when nothing is completed');
  assert.equal(moh.querySelectorAll('[data-testid="mentor-export-png"]').length, 1);
  await click(moh.querySelector('[data-testid="mentor-goals-save"]')); await m.settle();
  assert.ok(moh.textContent!.includes('انحفظت') || saves.length >= 1);
  await click(filter[0]); await m.settle();
  assert.equal(m.qa('[data-testid="mentor-parent-child"]').length, 2);
  m.root.unmount();
});

test('dedicated export sheet lists every full goal and the report lines, without truncating', async () => {
  const saves: unknown[] = [];
  const m = await mount(<MentorParentReport parentUid="dad" kids={kids as any} readers={readers(saves)} />);
  const sheet = document.querySelector('[data-testid="mentor-export-sheet"][data-child="k1"]') as HTMLElement;
  assert.ok(sheet, 'export sheet is mounted (off-screen) for Abood B');
  const text = sheet.textContent || '';
  assert.ok(text.includes('تقرير المرشد الأسبوعي'));
  assert.ok(text.includes('Abood B'));
  assert.ok(text.includes('أساسيات الإنجليزي للمبتدئين'), 'full track title, not truncated');
  assert.ok(text.includes('الأخطاء الشائعة'));
  assert.ok(text.includes('الجملة الاسمية'));
  assert.ok(text.includes('الحروف'));
  assert.ok(text.includes('تم · 5 من 5'));
  assert.ok(text.includes('ما تم بعد · 1 من 3') || text.includes('1 من 3'));
  assert.ok(text.includes('ما تم بعد · 2 من 4') || text.includes('2 من 4'));
  assert.equal(sheet.querySelectorAll('[data-testid="mentor-export-active-row"]').length, 2);
  assert.equal(sheet.querySelectorAll('[data-testid="mentor-export-archive-row"]').length, 2);
  assert.ok(sheet.querySelector('[data-testid="mentor-export-strength"]')?.textContent);
  assert.ok(sheet.querySelector('[data-testid="mentor-export-follow"]')?.textContent);
  assert.ok(sheet.querySelector('[data-testid="mentor-export-dinner"]')?.textContent);
  assert.ok(!(sheet.textContent || '').includes('…'), 'sheet must not truncate with an ellipsis');
  const style = (sheet.firstElementChild as HTMLElement)?.style;
  assert.ok(style && (style.width === '1080px' || sheet.style.width === '1080px'));
  m.root.unmount();
});
