/**
 * 🏅 شهادات مسارات سارة — milestone progress + a bilingual (RTL Arabic + English) certificate drawn on an
 * HTML5 canvas and saved as PNG in one click. Separate from the academy's certificate system (nothing is written).
 * Locked milestones show a live preview with a «معاينة» watermark and a progress bar.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Award, Download, Lock, X } from 'lucide-react';
import { computeSaraSkills, type SaraSkill } from '../lib/saraSkills';
import { saraMilestones, type SaraMilestone } from '../lib/saraMilestones';
import { useSaraStats } from '../lib/saraStatsSync';
import { useSaraUi } from './SaraSmartReviewModal';

const FONT = "Cairo, 'IBM Plex Sans Arabic', 'Noto Naskh Arabic', 'Noto Sans Arabic', Tahoma, sans-serif";
const W = 1600, H = 1131;

/** Draw the certificate; returns the canvas (exported for tests). */
export const drawSaraCertificate = async (m: SaraMilestone, studentName: string, date = new Date()): Promise<HTMLCanvasElement> => {
  try { await Promise.all([document.fonts?.load('900 60px Cairo'), document.fonts?.load('700 30px Cairo')]); } catch { /* system font */ }
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); if (!x) return c;
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#fffdf6'); g.addColorStop(1, '#f6ecd2');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // frame
  x.strokeStyle = '#002147'; x.lineWidth = 26; x.strokeRect(26, 26, W - 52, H - 52);
  x.strokeStyle = '#C49E3A'; x.lineWidth = 6; x.strokeRect(62, 62, W - 124, H - 124);
  x.strokeStyle = 'rgba(196,158,58,0.45)'; x.lineWidth = 2; x.strokeRect(80, 80, W - 160, H - 160);
  // corner ornaments
  x.fillStyle = '#C49E3A'; for (const [cx, cy] of [[110, 110], [W - 110, 110], [110, H - 110], [W - 110, H - 110]]) { x.beginPath(); x.arc(cx, cy, 14, 0, Math.PI * 2); x.fill(); }
  const text = (s: string, y: number, font: string, color: string, dir: CanvasDirection = 'rtl') => { x.direction = dir; x.textAlign = 'center'; x.fillStyle = color; x.font = font + ' ' + FONT; x.fillText(s, W / 2, y); };
  text('أكاديمية باسم الخليل الرقمية', 165, '800 34px', '#8a6a12');
  text('BASIM ALKHALIL DIGITAL ACADEMY · SARA', 210, '700 24px', '#8a6a12', 'ltr');
  text('شهادة إتمام', 315, '900 84px', '#002147');
  text('Certificate of Completion', 375, '700 40px', '#0a5c8a', 'ltr');
  text('تُمنح هذه الشهادة بكل فخر إلى', 455, '700 30px', '#334155');
  text('This certificate is proudly presented to', 497, '600 24px', '#64748b', 'ltr');
  const name = (studentName || '').trim() || 'بطل سارة';
  text(name, 600, '900 78px', '#002147', /[\u0600-\u06FF]/.test(name) ? 'rtl' : 'ltr');
  x.strokeStyle = '#C49E3A'; x.lineWidth = 3; x.beginPath(); x.moveTo(W / 2 - 330, 632); x.lineTo(W / 2 + 330, 632); x.stroke();
  text(m.icon + '  ' + m.titleAr, 715, '900 46px', '#8a6a12');
  text(m.titleEn, 768, '700 30px', '#0a5c8a', 'ltr');
  text('مع المعلمة الذكية سارة · تعلّم الإنجليزي بالمواقف والصوت', 830, '600 24px', '#475569');
  // seal
  const sx = W / 2, sy = 935; x.fillStyle = '#002147'; x.beginPath(); x.arc(sx, sy, 76, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#C49E3A'; x.lineWidth = 6; x.beginPath(); x.arc(sx, sy, 64, 0, Math.PI * 2); x.stroke();
  text('SARA', sy - 6 + 0, '900 30px', '#FCD34D', 'ltr'); text('★ ★ ★', sy + 32, '700 20px', '#FCD34D', 'ltr');
  // date + signature
  x.direction = 'ltr'; x.textAlign = 'left'; x.fillStyle = '#334155'; x.font = '700 24px ' + FONT;
  x.fillText(date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), 170, 950);
  x.font = '600 20px ' + FONT; x.fillStyle = '#64748b'; x.fillText('Date', 170, 985);
  x.direction = 'rtl'; x.textAlign = 'right'; x.font = '700 24px ' + FONT; x.fillStyle = '#334155';
  x.fillText(date.toLocaleDateString('ar-SA', { day: 'numeric', month: 'long', year: 'numeric', calendar: 'gregory' }), W - 170, 950);
  x.font = '600 20px ' + FONT; x.fillStyle = '#64748b'; x.fillText('التاريخ', W - 170, 985);
  if (!m.unlocked) {
    x.save(); x.translate(W / 2, H / 2); x.rotate(-0.42); x.globalAlpha = 0.16; x.fillStyle = '#b91c1c';
    x.direction = 'rtl'; x.textAlign = 'center'; x.font = '900 150px ' + FONT; x.fillText('معاينة · PREVIEW', 0, 40); x.restore();
    x.globalAlpha = 1; x.direction = 'rtl'; x.textAlign = 'center'; x.fillStyle = '#b91c1c'; x.font = '800 26px ' + FONT;
    x.fillText('التقدّم ' + m.current + ' / ' + m.target + ' · تُفتح الشهادة عند الإكمال', W / 2, 1050);
  }
  return c;
};

export const SaraTrackCertificateModal: React.FC<{ isOpen: boolean; onClose: () => void; uid?: string; studentName?: string; isRtl?: boolean }> = ({ isOpen, onClose, uid, studentName = '', isRtl }) => {
  const { rtl, T } = useSaraUi(isRtl);
  const [skills, setSkills] = useState<SaraSkill[]>([]);
  const [name, setName] = useState(studentName);
  const [sel, setSel] = useState<string | null>(null);
  const [img, setImg] = useState<string>('');
  const [saved, setSaved] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => { if (!isOpen) return; let alive = true; computeSaraSkills(uid).then(r => { if (alive) setSkills(r.skills); }).catch(() => {}); return () => { alive = false; }; }, [isOpen, uid]);
  useEffect(() => { setName(studentName); }, [studentName]);
  const { stats } = useSaraStats(isOpen ? uid : null, isOpen); // M3: device + account numbers (milestone rules unchanged)
  const list = useMemo(() => (isOpen ? saraMilestones(stats, skills) : []), [isOpen, stats, skills]);
  const cur = list.find(m => m.id === sel) || list.find(m => m.unlocked) || list[0];
  useEffect(() => {
    if (!isOpen || !cur) return; let alive = true; setSaved(false);
    drawSaraCertificate(cur, name).then(c => { if (!alive) return; canvasRef.current = c; try { setImg(c.toDataURL('image/png')); } catch { setImg(''); } });
    return () => { alive = false; };
  }, [isOpen, cur?.id, cur?.current, name]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!isOpen) return null;
  const unlockedN = list.filter(m => m.unlocked).length;
  const download = () => {
    const c = canvasRef.current; if (!c || !cur) return;
    const file = 'sara-certificate-' + cur.id + '.png';
    const go = (url: string, revoke?: boolean) => { const a = document.createElement('a'); a.href = url; a.download = file; document.body.appendChild(a); a.click(); a.remove(); if (revoke) setTimeout(() => URL.revokeObjectURL(url), 4000); setSaved(true); };
    if (c.toBlob) c.toBlob(b => (b ? go(URL.createObjectURL(b), true) : go(c.toDataURL('image/png'))), 'image/png'); else go(c.toDataURL('image/png'));
  };
  const node = (
    <div className="fixed inset-0 z-[400] bg-slate-950/75 flex items-center justify-center p-2 sm:p-4" dir={rtl ? 'rtl' : 'ltr'} data-testid="sara-cert-modal">
      <div className="w-full max-w-5xl max-h-[96dvh] bg-[#fdfaf3] rounded-3xl shadow-2xl border-2 border-[#C49E3A] flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center gap-2 px-3 py-2 bg-[#002147] text-white">
          <Award size={20} className="text-amber-300" />
          <p className="flex-1 min-w-0 text-[14px] sm:text-[15px] font-black truncate">{T('شهادات مسارات سارة', "Sara's track certificates")}</p>
          <span className="rounded-full bg-amber-400 text-[#002147] text-[11px] font-black px-2 py-0.5">{T('مفتوحة ' + unlockedN + '/' + list.length, 'Unlocked ' + unlockedN + '/' + list.length)}</span>
          <button type="button" data-testid="cert-close" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10" aria-label={T('إغلاق', 'Close')}><X size={18} /></button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto landscape:overflow-hidden p-2.5 sm:p-3 grid gap-3 landscape:grid-cols-[minmax(0,0.9fr)_minmax(0,1.25fr)]">
          <div className="landscape:order-2 landscape:min-h-0 landscape:overflow-y-auto space-y-2">
            {cur && <>
              <div className="rounded-2xl overflow-hidden border-2 border-amber-300 bg-white">
                {img ? <img data-testid="cert-preview-img" src={img} alt={T('معاينة الشهادة', 'Certificate preview')} className="w-full h-auto block landscape:max-h-[calc(100dvh-230px)] landscape:object-contain" /> : <div className="aspect-[1600/1131] animate-pulse bg-amber-50" />}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex-1 min-w-[150px] flex items-center gap-1.5 text-[12px] font-black text-slate-600">{T('الاسم:', 'Name:')}
                  <input data-testid="cert-name" dir="auto" value={name} onChange={e => setName(e.target.value)} placeholder={T('اسم الطالب', 'Student name')} className="flex-1 min-w-0 rounded-xl border border-amber-300 bg-white px-2 py-1.5 text-[13px] font-bold text-[#002147]" />
                </label>
                <button type="button" data-testid="cert-download" onClick={download} disabled={!img}
                  className={'min-h-[44px] px-4 rounded-2xl font-black text-[13.5px] inline-flex items-center gap-1.5 ' + (cur.unlocked ? 'bg-[#C49E3A] text-[#002147]' : 'bg-white border-2 border-slate-300 text-slate-600')}>
                  <Download size={17} />{cur.unlocked ? T('حفظ الشهادة PNG', 'Save certificate PNG') : T('حفظ المعاينة PNG', 'Save preview PNG')}
                </button>
              </div>
              {saved && <p data-testid="cert-saved" className="text-[12px] font-black text-emerald-700">✓ {T('تم حفظ الصورة في التنزيلات', 'Saved to your downloads')}</p>}
            </>}
          </div>
          <div data-testid="cert-list" className="landscape:order-1 landscape:min-h-0 landscape:overflow-y-auto space-y-1.5 landscape:pe-1">
            {list.map(m => {
              const p = m.target ? Math.round((m.current / m.target) * 100) : 0;
              return (
                <button key={m.id} type="button" data-testid={'cert-item-' + m.id} aria-pressed={cur?.id === m.id} onClick={() => setSel(m.id)}
                  className={'w-full text-start rounded-2xl border-2 px-2.5 py-2 transition-colors ' + (cur?.id === m.id ? 'border-[#C49E3A] bg-amber-50' : 'border-slate-200 bg-white hover:border-amber-300')}>
                  <span className="flex items-center gap-2">
                    <span className="text-[20px]" aria-hidden>{m.icon}</span>
                    <span className="flex-1 min-w-0 text-[13px] font-black text-[#002147] leading-tight">{T(m.titleAr, m.titleEn)}</span>
                    {m.unlocked ? <span className="shrink-0 rounded-full bg-emerald-600 text-white text-[10.5px] font-black px-2 py-0.5">{T('مفتوحة 🎉', 'Unlocked 🎉')}</span> : <Lock size={14} className="shrink-0 text-slate-400" />}
                  </span>
                  <span className="mt-1.5 flex items-center gap-2">
                    <span className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden"><span className={'block h-full ' + (m.unlocked ? 'bg-emerald-500' : 'bg-[#C49E3A]')} style={{ width: p + '%' }} /></span>
                    <span className="text-[11px] font-black text-slate-500 tabular-nums">{m.current}/{m.target}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
  return createPortal(node, document.body);
};
export default SaraTrackCertificateModal;
