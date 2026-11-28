/** School language for «مجلس سارة». Tiny module so the page chrome can follow it without pulling the whole school. */
export type MajlisLang = 'all' | 'en';
export const LANG_EVT = 'sara-majlis-lang';
const KEY = 'saraMajlis_v1:lang';
export const readLang = (): MajlisLang => { try { return JSON.parse(localStorage.getItem(KEY) || '') === 'en' ? 'en' : 'all'; } catch { return 'all'; } };
export const saveLang = (l: MajlisLang) => {
  try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* blocked */ }
  try { window.dispatchEvent(new CustomEvent(LANG_EVT, { detail: l })); } catch { /* ignore */ }
};
export const isEnOnly = (l: MajlisLang) => l === 'en';
