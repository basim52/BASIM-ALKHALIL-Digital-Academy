import React, { useEffect, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ShieldCheck } from 'lucide-react';
import { hasMicConsent, grantMicConsent, withdrawMicConsentAll, MIC_CONSENT_EVENT, MIC_DISCLOSURE_AR } from '../lib/micConsent';
import { checkParentGate, makeParentGate, type ParentGate } from '../lib/parentGate';

/**
 * Shared parental mic-consent gate (review fix M2). Every SpeechRecognition start in Sara's activities goes
 * through ensureMicConsent(): if the parent has not agreed yet, a dialog with the mentor's disclosure text and the
 * grown-up check opens; the mic only starts after «تأكيد». Declining keeps the listen-and-repeat fallback.
 */
export const MicConsentDialog: React.FC<{ onDone: (ok: boolean) => void; extraAr?: string }> = ({ onDone, extraAr }) => {
  const [gate, setGate] = useState<ParentGate | null>(null);
  const [typed, setTyped] = useState('');
  const [miss, setMiss] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (gate) inputRef.current?.focus(); }, [gate]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onDone(false); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onDone]);
  const confirm = () => { if (gate && checkParentGate(gate, typed)) { grantMicConsent(); onDone(true); } else { setMiss(true); setGate(makeParentGate()); setTyped(''); } };
  return (
    <div className="fixed inset-0 z-[2147483000] flex items-center justify-center bg-black/50 p-3" dir="rtl" onClick={e => { if (e.target === e.currentTarget) onDone(false); }}>
      <div data-testid="mic-consent-gate" role="dialog" aria-modal="true" aria-label="موافقة ولي الأمر على المايك"
        className="w-full max-w-[460px] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-2xl border-2 border-[#C49E3A] bg-amber-50 p-4 text-[#001a38] shadow-2xl">
        <p className="flex items-center gap-2 text-[15px] font-black"><ShieldCheck size={20} className="shrink-0 text-[#002147]" />موافقة ولي الأمر</p>
        {!gate ? <>
          <p className="mt-2 text-[13.5px] font-bold leading-relaxed">{MIC_DISCLOSURE_AR}</p>
          {extraAr && <p className="mt-1 text-[12.5px] font-bold leading-relaxed text-slate-700">{extraAr}</p>}
          <p className="mt-1 text-[12px] font-bold text-slate-600">تقدر تلغي الموافقة في أي وقت من زر «إلغاء موافقة المايك».</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" data-testid="mic-consent-agree" onClick={() => setGate(makeParentGate())} className="min-h-[44px] px-4 rounded-xl bg-[#002147] text-white text-[14px] font-black">أوافق (ولي الأمر)</button>
            <button type="button" data-testid="mic-consent-cancel" onClick={() => onDone(false)} className="min-h-[44px] px-4 rounded-xl bg-white border border-amber-300 text-[14px] font-black">لا، بدون مايك</button>
          </div>
        </> : <>
          <p data-testid="parent-gate-prompt" className="mt-2 text-[14px] font-black leading-relaxed">{gate.promptAr}</p>
          {miss && <p className="mt-1 text-[12px] font-bold text-rose-700">الرقم ما طابق، هذا رقم جديد.</p>}
          <form className="mt-3 flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); confirm(); }}>
            <input ref={inputRef} data-testid="parent-gate-input" inputMode="numeric" autoComplete="off" value={typed} onChange={e => setTyped(e.target.value.slice(0, 6))} dir="ltr" aria-label="الرقم بالأرقام"
              className="w-32 min-h-[44px] rounded-xl border border-amber-300 bg-white px-3 text-[18px] font-black" />
            <button type="submit" data-testid="parent-gate-confirm" className="min-h-[44px] px-4 rounded-xl bg-[#002147] text-white text-[14px] font-black">تأكيد</button>
            <button type="button" onClick={() => onDone(false)} className="min-h-[44px] px-4 rounded-xl bg-white border border-amber-300 text-[14px] font-black">إلغاء</button>
          </form>
        </>}
      </div>
    </div>
  );
};

let pending: Promise<boolean> | null = null;
/** Resolves true when the mic may start (already agreed, or the parent agrees now). */
export function ensureMicConsent(): Promise<boolean> {
  if (hasMicConsent()) return Promise.resolve(true);
  if (typeof document === 'undefined') return Promise.resolve(false);
  if (pending) return pending;
  pending = new Promise<boolean>(resolve => {
    const host = document.createElement('div'); host.setAttribute('data-mic-consent-host', ''); document.body.appendChild(host);
    let root: Root | null = createRoot(host);
    const done = (ok: boolean) => { const r = root; root = null; pending = null; setTimeout(() => { try { r?.unmount(); } catch { /* ignore */ } host.remove(); }, 0); resolve(ok); };
    root.render(<MicConsentDialog onDone={done} />);
  });
  return pending;
}

/** Live consent state for small «إلغاء موافقة المايك» buttons. */
export function useMicConsent() {
  const [ok, setOk] = useState(hasMicConsent);
  useEffect(() => { const f = () => setOk(hasMicConsent()); window.addEventListener(MIC_CONSENT_EVENT, f); window.addEventListener('storage', f); return () => { window.removeEventListener(MIC_CONSENT_EVENT, f); window.removeEventListener('storage', f); }; }, []);
  return { ok, withdraw: withdrawMicConsentAll };
}
export const MicConsentWithdraw: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { ok, withdraw } = useMicConsent();
  if (!ok) return null;
  return <button type="button" data-testid="mic-consent-withdraw" onClick={withdraw} className={`min-h-[44px] px-2 text-[11.5px] font-bold text-slate-500 underline ${className}`}>إلغاء موافقة المايك</button>;
};
