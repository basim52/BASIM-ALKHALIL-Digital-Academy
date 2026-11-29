import { riyadhDate } from './core';
/** Tiny (kept out of the mentor chunk): remember the child's last academy visit day on this device → days away (for «اشتقنا لك»). */
export const markAppVisit = (uid: string): number => {
  const k = `mentor_visit_${uid}`; let prev: string | null = null;
  try { prev = localStorage.getItem(k); } catch { /* blocked */ }
  const today = riyadhDate();
  try { localStorage.setItem(k, today); } catch { /* blocked */ }
  return prev && /^\d{4}-\d{2}-\d{2}$/.test(prev) ? Math.max(0, Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${prev}T00:00:00Z`)) / 864e5)) : 0;
};
