/**
 * One parental mic consent for the whole academy (review fix M2). Same key as «لينا» and «المرشد»
 * (localStorage `lina_mic_consent`), so a parent agrees once and can withdraw from any screen.
 * If storage is blocked, the agreement only lasts for this page session.
 */
export const MIC_CONSENT_KEY = 'lina_mic_consent';
/** The mentor's disclosure text, now shared by every mic screen. */
export const MIC_DISCLOSURE_AR = 'المايك يحتاج موافقة ولي الأمر. المتصفح قد يرسل صوت الطفل لخدمة Google لتحويله لنص. التطبيق نفسه ما يحفظ الصوت ولا يرفعه.';
/** Review fix M5: what the mentor chat sends to the AI. */
export const MENTOR_AI_DISCLOSURE_AR = 'في «المرشد»: اسم الطفل ونص رسائله (المكتوبة أو المحوّلة من الصوت) تُرسل إلى Google Gemini لتوليد الرد، والرسائل تُحفظ 30 يوماً ويقدر ولي الأمر يطّلع عليها.';
export const MIC_CONSENT_EVENT = 'academy-mic-consent';

let sessionOk = false;
const emit = () => { try { window.dispatchEvent(new Event(MIC_CONSENT_EVENT)); } catch { /* no window */ } };
export const micConsentStored = () => { try { return localStorage.getItem(MIC_CONSENT_KEY) === '1'; } catch { return false; } };
/** Agreed on this device (stored) or in this session (storage blocked). */
export const hasMicConsent = () => sessionOk || micConsentStored();
/** Save the agreement. Returns true when it was stored (false → kept for this session only). */
export const grantMicConsent = () => { sessionOk = true; let stored = false; try { localStorage.setItem(MIC_CONSENT_KEY, '1'); stored = micConsentStored(); } catch { /* blocked */ } emit(); return stored; };
export const withdrawMicConsentAll = () => { sessionOk = false; try { localStorage.removeItem(MIC_CONSENT_KEY); } catch { /* ignore */ } emit(); };
