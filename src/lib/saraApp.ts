/**
 * «سارة» Android app mode.
 * The Android app (a Trusted Web Activity that runs this same site inside Chrome) starts at `/?app=sara`.
 * In that mode the site skips the landing page and the Sara/academy chooser and opens Sara directly.
 * The flag is kept for the whole app session (sessionStorage) so it survives the Google sign-in redirect.
 */
export const SARA_APP_PARAM = 'app';
export const SARA_APP_VALUE = 'sara';
const KEY = 'academy_app_mode';

export function isSaraAppMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (new URLSearchParams(window.location.search).get(SARA_APP_PARAM) === SARA_APP_VALUE) {
      try { sessionStorage.setItem(KEY, SARA_APP_VALUE); } catch { /* ignore */ }
      return true;
    }
    return sessionStorage.getItem(KEY) === SARA_APP_VALUE;
  } catch {
    return false;
  }
}
