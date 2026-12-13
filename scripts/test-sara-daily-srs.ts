import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addWords, DAY, deckStats, dueCards, logMistakeWord, logMistakeWords, readDeck, reviewCard, scheduleCard, sceneWords, srsKey, SRS_INTERVAL_DAYS, type SrsCard } from '../src/lib/saraSpacedRepetition';
import { addDays, buildBlankExercise, dailyPlanKey, liveStreak, localDay, markDailyStep, readDailyPlan, todayPlan, weekDoneDays } from '../src/lib/saraDailyPlan';
import { readShadow, saveShadow, sceneShadowStars } from '../src/lib/saraShadowing';
import { areaScores, collectSaraLocalStats, saraMilestones } from '../src/lib/saraMilestones';
import { SARA_VIDEO_SCENES } from '../src/data/saraVideoScenes';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, m }; };
const T0 = new Date(2026, 11, 13, 10, 0).getTime();

test('SRS: Leitner intervals 1 → 3 → 7 → 14 days, hard keeps the box, forgot goes back to 1 day', () => {
  assert.deepEqual([...SRS_INTERVAL_DAYS], [0, 1, 3, 7, 14]);
  let c: SrsCard = { id: 'hands', word: 'hands', source: 'video', box: 0, due: T0, reps: 0, lapses: 0, addedAt: T0 };
  const days: number[] = [];
  for (let i = 0; i < 5; i++) { c = scheduleCard(c, 'easy', T0); days.push(Math.round((c.due - T0) / DAY)); }
  assert.deepEqual(days, [1, 3, 7, 14, 14]);
  const hard = scheduleCard({ ...c, box: 2 }, 'hard', T0); assert.equal(hard.box, 2); assert.equal(Math.round((hard.due - T0) / DAY), 3);
  const forgot = scheduleCard({ ...c, box: 4 }, 'forgot', T0); assert.equal(forgot.box, 1); assert.equal(Math.round((forgot.due - T0) / DAY), 1); assert.equal(forgot.lapses, c.lapses + 1);
});

test('SRS: words, mistakes, due order and stats (per-user additive key)', () => {
  const s = mem();
  assert.equal(srsKey('u1'), 'sara_srs_v1_u1');
  addWords('u1', [{ word: 'Tidy' }, { word: 'kitchen', meaning: 'مطبخ' }], 'notebook', T0, s);
  logMistakeWords('u1', ['the', 'vegetables'], 'Please wash the vegetables.', T0 + 1, s); // 'the' is skipped
  logMistakeWord('u1', 'brush teeth', 'ينظف أسنانه', undefined, T0 + 2, s);
  const d = readDeck('u1', s);
  assert.deepEqual(Object.keys(d.cards).sort(), ['brushteeth', 'kitchen', 'tidy', 'vegetables']);
  assert.equal(dueCards(d, T0 + 5)[0].source, 'mistake');
  reviewCard('u1', 'kitchen', 'easy', T0 + 10, s); reviewCard('u1', 'kitchen', 'easy', T0 + 11, s); reviewCard('u1', 'kitchen', 'easy', T0 + 12, s);
  const st = deckStats(readDeck('u1', s), T0 + 20);
  assert.equal(st.total, 4); assert.equal(st.mastered, 1); assert.equal(st.due, 3);
  // a mistake on a mastered word sends it back to 1 day
  logMistakeWords('u1', ['kitchen'], undefined, T0 + 30, s);
  assert.equal(readDeck('u1', s).cards.kitchen.box, 1);
  assert.equal(readDeck('u2', s).cards.kitchen, undefined);
});

test('SRS: video vocabulary seed words carry Arabic meanings', () => {
  const w = sceneWords('12-broken-toy');
  assert.ok(w.length >= 3);
  assert.ok(w.every(x => x.context && x.word.length >= 3));
  assert.ok(w.some(x => x.meaning));
});

test('Daily plan: 3 steps, streak grows on consecutive days and resets after a gap', () => {
  const s = mem();
  assert.equal(dailyPlanKey('u1'), 'sara_daily_plan_v1_u1');
  const day1 = todayPlan('u1', T0, s).day;
  assert.ok(SARA_VIDEO_SCENES.some(x => x.id === day1.sceneId));
  markDailyStep('u1', 'video', T0, s); markDailyStep('u1', 'review', T0, s);
  assert.equal(readDailyPlan('u1', s).streak.current, 0);
  const r = markDailyStep('u1', 'exercise', T0, s); assert.equal(r.justFinished, true);
  assert.equal(readDailyPlan('u1', s).streak.current, 1);
  assert.equal(markDailyStep('u1', 'exercise', T0 + 1000, s).justFinished, false); // same day: no double count
  const T1 = T0 + DAY; for (const k of ['video', 'review', 'exercise'] as const) markDailyStep('u1', k, T1, s);
  assert.equal(readDailyPlan('u1', s).streak.current, 2);
  assert.equal(liveStreak(readDailyPlan('u1', s), T1 + DAY), 2); // still alive the next day
  assert.equal(liveStreak(readDailyPlan('u1', s), T1 + 2 * DAY), 0); // missed a day
  const T4 = T1 + 3 * DAY; for (const k of ['video', 'review', 'exercise'] as const) markDailyStep('u1', k, T4, s);
  const st = readDailyPlan('u1', s).streak; assert.equal(st.current, 1); assert.equal(st.best, 2);
  assert.equal(weekDoneDays(readDailyPlan('u1', s), T4), 3);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01'); assert.equal(localDay(T0), '2026-12-13');
});

test('Daily plan: fill-the-blank uses a real word of the clip and 3 different options', () => {
  for (const sc of SARA_VIDEO_SCENES) {
    const ex = buildBlankExercise(sc, 7);
    assert.equal(new Set(ex.options.map(o => o.toLowerCase())).size, 3, sc.id);
    assert.ok(ex.options.includes(ex.answer), sc.id);
    assert.ok(ex.line.includes(ex.answer), sc.id);
  }
});

test('Shadowing: per-line stars → scene stars, best kept per clip', () => {
  const s = mem();
  assert.equal(sceneShadowStars([3, 1], 2), 2); assert.equal(sceneShadowStars([3], 2), 2); assert.equal(sceneShadowStars([], 1), 0);
  saveShadow('u1', '12-broken-toy', [3, 1], 2, T0, s); saveShadow('u1', '12-broken-toy', [1, 3], 2, T0 + 1, s);
  const r = readShadow('u1', s)['12-broken-toy']; assert.deepEqual(r.lines, [3, 3]); assert.equal(r.best, 3);
});

test('Milestones and parent areas have no invented data', () => {
  const st = collectSaraLocalStats('nobody');
  const ms = saraMilestones(st, [{ id: 'listening', labelAr: 'الاستماع', labelEn: 'Listening', passed: 10, total: 10, pct: 100, testBest: null }]);
  assert.equal(ms.find(m => m.id === 'videos-50')!.target, 50);
  assert.equal(ms.find(m => m.id === 'videos-50')!.unlocked, false);
  assert.equal(ms.find(m => m.id === 'track-listening')!.unlocked, true);
  const areas = areaScores(st, []);
  assert.ok(areas.every(a => a.score === null));
});
