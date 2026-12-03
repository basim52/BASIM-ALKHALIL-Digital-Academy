/**
 * Export a weekly mentor report card to a PNG. Prefers the Web Share API (Android Chrome)
 * and falls back to an <a download> click. Arabic RTL is kept on the source node (dir=rtl).
 * Interactive chrome is marked with data-export-hide and stripped from the image.
 */
const FONT = 'Cairo, "IBM Plex Sans Arabic", "Noto Naskh Arabic", Tahoma, sans-serif';

export type ExportResult = 'shared' | 'downloaded';

function prepareForExport(el: HTMLElement): () => void {
  const details = Array.from(el.querySelectorAll('details'));
  const wasOpen = details.map(d => d.open);
  details.forEach(d => { d.open = true; });
  return () => { details.forEach((d, i) => { d.open = wasOpen[i] ?? false; }); };
}

async function renderPngBlob(el: HTMLElement): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try { await document.fonts.ready; } catch { /* ignore */ }
  }
  const filter = (node: unknown) => {
    if (!(node instanceof Element)) return true;
    return !node.hasAttribute('data-export-hide');
  };
  try {
    const { toBlob } = await import('html-to-image');
    const blob = await toBlob(el, {
      pixelRatio: 2,
      cacheBust: true,
      backgroundColor: '#ffffff',
      style: { fontFamily: FONT, direction: 'rtl' },
      filter,
    });
    if (blob && blob.size > 0) return blob;
  } catch { /* Android / oklch: fall back to html2canvas */ }
  const html2canvas = (await import('html2canvas')).default;
  const canvas = await html2canvas(el, {
    scale: 2,
    backgroundColor: '#ffffff',
    useCORS: true,
    allowTaint: true,
    onclone: (_doc, node) => {
      node.querySelectorAll('[data-export-hide]').forEach(n => { (n as HTMLElement).style.display = 'none'; });
      (node as HTMLElement).style.fontFamily = FONT;
      (node as HTMLElement).dir = 'rtl';
    },
  });
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob || blob.size <= 0) throw new Error('empty image');
  return blob;
}

function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Render `el` as a PNG file and share it (or download when share is unavailable / fails). */
export async function exportElementPng(el: HTMLElement, filename: string): Promise<ExportResult> {
  const restore = prepareForExport(el);
  try {
    const blob = await renderPngBlob(el);
    const file = new File([blob], filename, { type: 'image/png' });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean; share?: (d: ShareData) => Promise<void> };
    try {
      if (nav.canShare?.({ files: [file] }) && nav.share) {
        await nav.share({ files: [file], title: 'تقرير المرشد الأسبوعي', text: 'تقرير المرشد الأسبوعي' });
        return 'shared';
      }
    } catch (e: unknown) {
      if ((e as { name?: string })?.name === 'AbortError') throw e;
    }
    downloadFile(file);
    return 'downloaded';
  } finally {
    restore();
  }
}

/** Safe file stem for Arabic names (keeps letters, digits, dashes). */
export const exportFileName = (childName: string, weekId: string) =>
  `تقرير-المرشد-${(childName || 'طالب').replace(/\s+/g, '-').replace(/[^\w\u0600-\u06FF-]+/g, '')}-${weekId}.png`;
