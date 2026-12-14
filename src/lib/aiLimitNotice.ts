/** Friendly, non-blocking Arabic notice when the server's daily AI cap is reached (429 DAILY_LIMIT). Never throws. */
let lastLimitNotice = 0;
export function showDailyLimitNotice(message?: string) {
  try {
    if (typeof document === 'undefined' || Date.now() - lastLimitNotice < 120000) return;
    lastLimitNotice = Date.now();
    try { window.dispatchEvent(new CustomEvent('academy-ai-daily-limit', { detail: { message } })); } catch { /* ignore */ }
    const el = document.createElement('div');
    el.setAttribute('role', 'status');
    el.setAttribute('dir', 'rtl');
    el.setAttribute('data-testid', 'ai-daily-limit-notice');
    el.textContent = message || 'وصلت للحد اليومي لاستخدام الذكاء الاصطناعي في الأكاديمية 🌙 يتجدّد الحد بكرة إن شاء الله.';
    el.style.cssText = 'position:fixed;left:50%;top:max(12px, env(safe-area-inset-top));transform:translateX(-50%);z-index:2147483647;max-width:min(92vw,520px);background:#002147;color:#fff;padding:12px 16px;border-radius:14px;font:600 14px/1.6 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25);text-align:center;cursor:pointer';
    el.onclick = () => el.remove();
    document.body.appendChild(el);
    setTimeout(() => { try { el.remove(); } catch { /* ignore */ } }, 7000);
  } catch { /* never break the caller */ }
}
