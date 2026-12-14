/**
 * Sara milestones on the account, not only the device (review fix M3).
 * - The child's device sends its local summary to POST /api/mentor/sara-stats; the server merges it into
 *   mentor/{uid}.saraStats (server-only write; rules unchanged: owner / linked parent can read mentor/{uid}).
 * - The first successful send is the one-time migration of what was saved on the device before this change.
 * - A parent on another device reads mentor/{childUid} and sees the same numbers.
 * - Offline / not signed in: the device numbers (localStorage) are used as before; the last cloud copy is cached.
 */
import { useEffect, useMemo, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { collectSaraLocalStats, type SaraLocalStats } from './saraMilestones';
import { readInteractive } from './saraInteractiveProgress';
import { cleanSaraSnapshot, mergeSaraSnapshots, type SaraStatsSnapshot } from './saraStatsCore';
import { riyadhDate, riyadhWeekId } from './mentor/core';

const cacheKey = (uid: string) => 'sara_stats_cloud_v1_' + uid;
const sentKey = (uid: string) => 'sara_stats_sent_v1_' + uid;
export const migratedKey = (uid: string) => 'sara_stats_migrated_v1_' + uid;
const lsGet = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* blocked */ } };

/** This device's numbers as a snapshot (read only on every local key). */
export function localSaraSnapshot(uid?: string | null, now = Date.now()): SaraStatsSnapshot {
  const s = collectSaraLocalStats(uid, now); const inter = Object.values(readInteractive(uid).lessons || {});
  return cleanSaraSnapshot({
    day: riyadhDate(now), weekId: riyadhWeekId(now), updatedAt: now,
    videosTotal: s.videosTotal, watched: s.watched, mastered: s.mastered, quizRight: s.quizRight, repeatCount: s.repeatCount, roleCount: s.roleCount,
    shadowScenes: s.shadowScenes, shadowGood: s.shadowGood, bestStreak: s.bestStreak, srsTotal: s.srs.total, srsMastered: s.srs.mastered, srsLearning: s.srs.learning, srsFresh: s.srs.fresh,
    interactiveDone: inter.filter(l => l && l.completedAt).length, interactiveStars: inter.reduce((n, l) => n + (Number(l?.stars) || 0), 0),
    streak: s.streak, srsDue: s.srs.due, weekDays: s.weekDays, srsMasteredThisWeek: s.srs.masteredThisWeek, srsReviewedThisWeek: s.srs.reviewedThisWeek,
    repeatAvg: s.repeatAvg, roleAvg: s.roleAvg, shadowAvg: s.shadowAvg,
  })!;
}
/** Back to the shape the existing screens use. */
export function snapshotToStats(x: SaraStatsSnapshot): SaraLocalStats {
  return {
    videosTotal: x.videosTotal, watched: x.watched, mastered: x.mastered, quizRight: x.quizRight, repeatAvg: x.repeatAvg, repeatCount: x.repeatCount, roleAvg: x.roleAvg, roleCount: x.roleCount,
    shadowScenes: x.shadowScenes, shadowAvg: x.shadowAvg, shadowGood: x.shadowGood,
    srs: { total: x.srsTotal, due: x.srsDue, mastered: x.srsMastered, learning: x.srsLearning, fresh: x.srsFresh, masteredThisWeek: x.srsMasteredThisWeek, reviewedThisWeek: x.srsReviewedThisWeek },
    streak: x.streak, bestStreak: x.bestStreak, weekDays: x.weekDays,
  };
}
export const cachedCloudSnapshot = (uid: string) => { try { return cleanSaraSnapshot(JSON.parse(lsGet(cacheKey(uid)) || 'null')); } catch { return null; } };

const comparable = (s: SaraStatsSnapshot) => JSON.stringify({ ...s, updatedAt: 0 });
/** Send this device's numbers (only for the signed-in child's own uid). Returns the merged account copy. */
export async function pushSaraStats(uid: string, force = false): Promise<SaraStatsSnapshot | null> {
  if (!uid || auth.currentUser?.uid !== uid) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
  const snap = localSaraSnapshot(uid);
  if (!force && lsGet(sentKey(uid)) === comparable(snap) && lsGet(migratedKey(uid)) === '1') return cachedCloudSnapshot(uid);
  try {
    const r = await fetch('/api/mentor/sara-stats', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ stats: snap }) });
    if (!r.ok) return null;
    const merged = cleanSaraSnapshot((await r.json())?.stats);
    if (!merged) return null;
    lsSet(cacheKey(uid), JSON.stringify(merged)); lsSet(sentKey(uid), comparable(snap)); lsSet(migratedKey(uid), '1');
    return merged;
  } catch { return null; }
}
/** Read the account copy (child or linked parent). Falls back to the cached copy. */
export async function loadCloudSaraStats(uid: string): Promise<SaraStatsSnapshot | null> {
  if (!uid) return null;
  try {
    const d = (await getDoc(doc(db, 'mentor', uid))).data();
    const s = cleanSaraSnapshot(d?.saraStats);
    if (s) lsSet(cacheKey(uid), JSON.stringify(s));
    return s || cachedCloudSnapshot(uid);
  } catch { return cachedCloudSnapshot(uid); }
}

/** Merged numbers for a child: this device + the account copy. source = 'account' once a cloud copy exists. */
export function useSaraStats(uid?: string | null, refresh: unknown = 0): { stats: SaraLocalStats; source: 'account' | 'device' } {
  const [cloud, setCloud] = useState<SaraStatsSnapshot | null>(() => (uid ? cachedCloudSnapshot(uid) : null));
  useEffect(() => {
    if (!uid) { setCloud(null); return; }
    let alive = true; setCloud(cachedCloudSnapshot(uid));
    void (async () => { const pushed = await pushSaraStats(uid); const c = pushed || await loadCloudSaraStats(uid); if (alive) setCloud(c); })();
    return () => { alive = false; };
  }, [uid, refresh]);
  return useMemo(() => {
    const local = localSaraSnapshot(uid);
    const merged = mergeSaraSnapshots(local, cloud) || local;
    return { stats: snapshotToStats(merged), source: cloud ? 'account' : 'device' };
  }, [uid, cloud, refresh]);
}

let started = false;
/** Keep the account copy fresh from the child's own device: when the app opens, when the tab is hidden, when back online. */
export function startSaraStatsAutoSync() {
  if (started || typeof window === 'undefined') return; started = true;
  const run = () => { const uid = auth.currentUser?.uid; if (uid) void pushSaraStats(uid); };
  run();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') run(); });
  window.addEventListener('online', run);
}
