/**
 * 🎙️ «قلّدي المشهد بصوتك» — per-clip shadowing results (local only, additive key saraVideoShadow:v1:<uid>).
 * Each line of a clip gets 1–3 stars; the scene rating is the rounded average of its lines (best kept).
 */
type KV = { getItem(k: string): string | null; setItem(k: string, v: string): void };
const ls = (): KV | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };
export interface ShadowResult { best: number; lines: number[]; at: number }
export type ShadowMap = Record<string, ShadowResult>;
export const shadowKey = (uid?: string | null) => 'saraVideoShadow:v1:' + (uid || 'guest');
export const readShadow = (uid?: string | null, store: KV | null = ls()): ShadowMap => {
  try { const o = JSON.parse(store?.getItem(shadowKey(uid)) || '{}'); return o && typeof o === 'object' ? o as ShadowMap : {}; } catch { return {}; }
};
/** Overall scene stars from per-line stars (0 when a line is missing). */
export const sceneShadowStars = (lines: number[], total: number) => {
  if (!total) return 0;
  const sum = Array.from({ length: total }, (_, i) => Math.max(0, Math.min(3, lines[i] || 0))).reduce((a, b) => a + b, 0);
  return Math.round(sum / total);
};
export const saveShadow = (uid: string | null | undefined, sceneId: string, lines: number[], total: number, now = Date.now(), store: KV | null = ls()): ShadowMap => {
  const all = readShadow(uid, store); const cur = all[sceneId];
  const merged = Array.from({ length: total }, (_, i) => Math.max(cur?.lines?.[i] || 0, lines[i] || 0));
  all[sceneId] = { best: Math.max(cur?.best || 0, sceneShadowStars(merged, total)), lines: merged, at: now };
  try { store?.setItem(shadowKey(uid), JSON.stringify(all)); } catch { /* ignore */ }
  return all;
};
export const shadowSummary = (m: ShadowMap) => { const v = Object.values(m); return { scenes: v.length, avg: v.length ? v.reduce((a, b) => a + b.best, 0) / v.length : 0 }; };
