/**
 * Sara milestone numbers as one small summary per child (review fix M3). Pure: imported by the server (native ESM)
 * and by the browser. Only the SUMMARY is stored (mentor/{uid}.saraStats, written by the server only), never each
 * event. Existing local progress keys (sara_interactive_videos_v1_<uid>, video stars, SRS deck…) stay as they are.
 */
export const SARA_COUNT_FIELDS = ['videosTotal', 'watched', 'mastered', 'quizRight', 'repeatCount', 'roleCount', 'shadowScenes', 'shadowGood', 'bestStreak', 'srsTotal', 'srsMastered', 'srsLearning', 'srsFresh', 'interactiveDone', 'interactiveStars'] as const;
export const SARA_DAY_FIELDS = ['streak', 'srsDue'] as const;
export const SARA_WEEK_FIELDS = ['weekDays', 'srsMasteredThisWeek', 'srsReviewedThisWeek'] as const;
export const SARA_AVG_FIELDS = { repeatAvg: 'repeatCount', roleAvg: 'roleCount', shadowAvg: 'shadowScenes' } as const;
type CountF = typeof SARA_COUNT_FIELDS[number]; type DayF = typeof SARA_DAY_FIELDS[number]; type WeekF = typeof SARA_WEEK_FIELDS[number]; type AvgF = keyof typeof SARA_AVG_FIELDS;
export type SaraStatsSnapshot = { v: 1; day: string; weekId: string; updatedAt: number } & Record<CountF | DayF | WeekF | AvgF, number>;

const MAX_COUNT = 100000;
const num = (v: unknown, max = MAX_COUNT) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0; };
const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

/** Validate / clamp anything (device body or stored doc). null when it is not a snapshot. */
export function cleanSaraSnapshot(raw: unknown): SaraStatsSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (!isDay(o.day) || !isDay(o.weekId)) return null;
  const out: Record<string, unknown> = { v: 1, day: o.day, weekId: o.weekId, updatedAt: Math.floor(num(o.updatedAt, 8.64e15)) };
  for (const f of SARA_COUNT_FIELDS) out[f] = Math.floor(num(o[f]));
  for (const f of SARA_DAY_FIELDS) out[f] = Math.floor(num(o[f], 10000));
  for (const f of SARA_WEEK_FIELDS) out[f] = Math.floor(num(o[f], f === 'weekDays' ? 7 : 10000));
  for (const f of Object.keys(SARA_AVG_FIELDS) as AvgF[]) out[f] = Math.round(num(o[f], 3) * 100) / 100;
  return out as SaraStatsSnapshot;
}

/**
 * Merge two devices' summaries. Totals keep the larger value (progress never goes backwards when a device is
 * cleared); averages follow the side with more data; day/week numbers come from the newer day/week (max if equal).
 */
export function mergeSaraSnapshots(a: SaraStatsSnapshot | null, b: SaraStatsSnapshot | null): SaraStatsSnapshot | null {
  if (!a) return b; if (!b) return a;
  const out = { ...a } as SaraStatsSnapshot;
  for (const f of SARA_COUNT_FIELDS) out[f] = Math.max(a[f], b[f]);
  for (const [f, by] of Object.entries(SARA_AVG_FIELDS) as [AvgF, CountF][]) out[f] = b[by] > a[by] ? b[f] : a[f];
  const newerDay = a.day === b.day ? null : a.day > b.day ? a : b;
  for (const f of SARA_DAY_FIELDS) out[f] = newerDay ? newerDay[f] : Math.max(a[f], b[f]);
  const newerWeek = a.weekId === b.weekId ? null : a.weekId > b.weekId ? a : b;
  for (const f of SARA_WEEK_FIELDS) out[f] = newerWeek ? newerWeek[f] : Math.max(a[f], b[f]);
  out.day = a.day > b.day ? a.day : b.day; out.weekId = a.weekId > b.weekId ? a.weekId : b.weekId;
  out.updatedAt = Math.max(a.updatedAt, b.updatedAt);
  return out;
}
