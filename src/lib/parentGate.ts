/**
 * Grown-up check before the mic consent (review fix L4). The old check was «12–29 × 3–9», which an older child can
 * solve. Now the parent types a 3-digit number written out in Arabic words (e.g. «أربعمئة وسبعة وثلاثون» → 437):
 * easy for an adult, hard for a young child, and no maths needed. It is a friendly barrier, not a security control.
 */
const HUNDREDS = ['', 'مئة', 'مئتان', 'ثلاثمئة', 'أربعمئة', 'خمسمئة', 'ستمئة', 'سبعمئة', 'ثمانمئة', 'تسعمئة'];
const ONES = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة'];
const TEENS = ['عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
const TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];

/** 1–999 in Arabic words (masculine counting form). */
export function arabicNumberWords(n: number): string {
  const v = Math.floor(n); if (!(v >= 1 && v <= 999)) throw new RangeError('1..999');
  const h = Math.floor(v / 100), r = v % 100, t = Math.floor(r / 10), u = r % 10;
  const rest = r === 0 ? '' : r < 10 ? ONES[r] : r < 20 ? TEENS[r - 10] : u ? `${ONES[u]} و${TENS[t]}` : TENS[t];
  return [HUNDREDS[h], rest].filter(Boolean).join(' و');
}
/** Arabic-Indic / Persian digits → ASCII, everything else dropped. */
export const normalizeDigits = (s: string) => String(s || '').replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06F0)).replace(/\D/g, '');

export interface ParentGate { words: string; answer: number; promptAr: string }
/** A number 121–999 with a two-word remainder (never a round number), written in words. */
export function makeParentGate(rnd: () => number = Math.random): ParentGate {
  const h = 1 + Math.floor(rnd() * 9);
  let r = 21 + Math.floor(rnd() * 79); if (r % 10 === 0) r += 1;
  const answer = h * 100 + r; const words = arabicNumberWords(answer);
  return { words, answer, promptAr: `سؤال لولي الأمر: اكتب هذا الرقم بالأرقام: «${words}»` };
}
export const checkParentGate = (g: Pick<ParentGate, 'answer'>, typed: string) => { const d = normalizeDigits(typed); return !!d && Number(d) === g.answer; };
