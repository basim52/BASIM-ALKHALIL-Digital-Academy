import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';

const dom = new JSDOM('<html><body></body></html>', { url: 'http://localhost/' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, localStorage: dom.window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
(dom.window.HTMLElement.prototype as any).scrollIntoView = () => {};
(globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
(globalThis as any).IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
(globalThis as any).fetch = async () => ({ ok: false, status: 503, json: async () => ({}) });

const { seed } = await import('./test-stubs/saraReportsSeed.mjs');
(globalThis as any).__FAKE_FS__ = seed();
const writes: any[] = (globalThis as any).__FAKE_FS_WRITES__ ||= [];
const { createRoot } = await import('react-dom/client');
const { SaraReportsHub } = await import('../src/components/SaraReportsHub');
const { SaraTools } = await import('../src/components/SaraTools');
const { ParentWeeklyStepsReport } = await import('../src/components/ParentWeeklyStepsReport');

const tick = (ms = 30) => new Promise(r => setTimeout(r, ms));
async function mount(el: React.ReactElement) {
  const host = document.createElement('div'); document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => { root.render(el); });
  const settle = async () => { for (let i = 0; i < 15; i++) await act(async () => { await tick(); }); };
  await settle();
  return { host, root, settle, qa: (s: string) => Array.from(host.querySelectorAll(s)) as HTMLElement[] };
}
const click = async (el: Element | undefined | null) => { assert.ok(el, 'element exists'); await act(async () => { (el as HTMLElement).click(); await tick(); }); };

test('Sara reports hub: «الجميع» + every linked child, each child gets all Sara reports, and the Mentor report', async () => {
  const m = await mount(<SaraReportsHub />);
  const btns = m.qa('[data-testid="sara-reports-filter"] button').map(b => b.textContent?.trim());
  assert.deepEqual(btns, ['الجميع', 'عبود', 'محمد']);
  assert.equal(m.qa('[data-testid="sara-reports-filter"] button')[0].getAttribute('aria-pressed'), 'true');
  assert.equal(m.qa('[data-testid="sara-reports-child"]').length, 2);
  assert.equal(m.qa('[data-testid="sara-progress-panel"]').length >= 1, true, 'Sara + Teachers progress');
  assert.equal(m.qa('[data-testid="sara-level-tests-report"]').length, 2, 'level tests per child');
  assert.equal(m.qa('[data-testid="parent-weekly-steps-report"]').length, 2, 'weekly summary per child');
  assert.ok(m.host.textContent!.includes('جلسات المعلمة سارة الذكية'), 'Sara sessions card');
  assert.ok(m.host.textContent!.includes('تدرب عبود على الألوان والأرقام'), 'real session summary shown');
  assert.equal(m.qa('[data-testid="mentor-parent-report"]').length, 1);
  assert.equal(m.qa('[data-testid="mentor-parent-report"] [role="group"]').length, 0, 'one filter only (the hub\'s)');
  assert.equal(m.qa('[data-testid="mentor-parent-child"]').length, 2, 'mentor card per child');
  // One child only
  await click(m.qa('[data-testid="sara-reports-filter"] button')[1]); await m.settle();
  const kids = m.qa('[data-testid="sara-reports-child"]');
  assert.equal(kids.length, 1); assert.ok(kids[0].textContent!.includes('عبود'));
  assert.equal(m.qa('[data-testid="sara-level-tests-report"]').length, 1);
  assert.equal(m.qa('[data-testid="parent-weekly-steps-report"]').length, 1, 'weekly summary follows the filter');
  assert.ok(m.qa('[data-testid="parent-weekly-steps-report"]')[0].textContent!.includes('عبود'));
  assert.equal(m.qa('[data-testid="mentor-parent-child"]').length, 1, 'mentor report follows the filter');
  // Back to everyone
  await click(m.qa('[data-testid="sara-reports-filter"] button')[0]); await m.settle();
  assert.equal(m.qa('[data-testid="sara-reports-child"]').length, 2);
  assert.deepEqual(writes, [], 'viewing reports writes nothing to Firestore');
  m.root.unmount();
});

test('no linked children → clear empty message, no reports', async () => {
  const m = await mount(<SaraReportsHub kids={[]} />);
  assert.equal(m.qa('[data-testid="sara-reports-empty"]').length, 1);
  assert.equal(m.qa('[data-testid="sara-reports-child"]').length, 0);
  assert.equal(m.qa('[data-testid="sara-reports-filter"]').length, 0);
  m.root.unmount();
});

test('the hub is a Sara tool page: «📊 تقارير سارة»', async () => {
  const m = await mount(<SaraTools tool="reports" onClose={() => {}} uid="dad" />);
  assert.equal(m.qa('[data-testid="sara-tool-title"]')[0].textContent, '📊 تقارير سارة');
  assert.equal(m.qa('[data-testid="sara-reports-hub"]').length, 1);
  m.root.unmount();
});

test('the weekly summary renders on its own (no duplicated Sara progress panel inside)', async () => {
  const m = await mount(<ParentWeeklyStepsReport student={{ uid: 'k1', displayName: 'عبود' }} parentUid="dad" />);
  assert.equal(m.qa('[data-testid="parent-weekly-steps-report"]').length, 1);
  assert.equal(m.qa('[data-testid="sara-progress-panel"]').length, 0);
  m.root.unmount();
});

test('wiring: parent dashboard links to Sara reports; Sara page shows the banner to parents and opens on #sara-reports', () => {
  const app = fs.readFileSync(new URL('../src/AuthenticatedApp.tsx', import.meta.url), 'utf8');
  for (const gone of ['<SaraParentCard', '<SaraLevelTestsReport', '<MentorParentReport']) assert.ok(!app.includes(gone), `${gone} moved out of the academy dashboard`);
  assert.ok(app.includes('data-testid="open-sara-reports"') && app.includes("'#sara-reports'") && app.includes("onNavigate('sara-tutor')"));
  assert.ok(!app.includes('<ParentWeeklyStepsReport'), 'weekly summary moved to Sara reports');
  const sa = fs.readFileSync(new URL('../src/components/Academic/SmartAnalytics.tsx', import.meta.url), 'utf8');
  assert.ok(!sa.includes('<SaraProgressPanel') && !sa.includes('<SaraLevelTestsReport'), 'analytics page no longer carries Sara reports');
  assert.ok(sa.includes('data-testid="analytics-open-sara-reports"') && sa.includes("'#sara-reports'"));
  const tutor = fs.readFileSync(new URL('../src/components/SaraTutor.tsx', import.meta.url), 'utf8');
  assert.ok(tutor.includes("window.location.hash === '#sara-reports' ? 'reports'"));
  assert.ok(/canSeeSaraReports && <div[^>]*>\{renderReportsBanner\(\)\}/.test(tutor));
  assert.ok(/canSeeSaraReports = [^\n]*UserRole\.PARENT[^\n]*UserRole\.ADMIN/.test(tutor));
});
