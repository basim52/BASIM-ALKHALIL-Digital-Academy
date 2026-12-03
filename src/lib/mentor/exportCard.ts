/**
 * Export the weekly mentor report as a PNG.
 * Captures a dedicated 1080px sheet (not the on-screen card), so Android Chrome gets
 * a sharp, unclipped, high-contrast image with every line and goal visible.
 */
import { EXPORT_PIXEL_RATIO, EXPORT_WIDTH } from './exportModel';

const FONT = 'Cairo, "IBM Plex Sans Arabic", "Noto Naskh Arabic", Tahoma, sans-serif';

export type ExportResult = 'shared' | 'downloaded';

function withVisibleSheet(el: HTMLElement, run: () => Promise<Blob>): Promise<Blob> {
  const prev = {
    position: el.style.position,
    left: el.style.left,
    top: el.style.top,
    right: el.style.right,
    width: el.style.width,
    opacity: el.style.opacity,
    transform: el.style.transform,
    zIndex: el.style.zIndex,
    pointerEvents: el.style.pointerEvents,
    background: el.style.background,
  };
  // Park the sheet on-screen (under a preparing overlay) so html-to-image / html2canvas
  // actually paint it. Off-screen / opacity:0 / display:none often yield a blank or clipped PNG on Android Chrome.
  el.style.position = 'fixed';
  el.style.left = '0';
  el.style.top = '0';
  el.style.right = 'auto';
  el.style.width = `${EXPORT_WIDTH}px`;
  el.style.opacity = '1';
  el.style.transform = 'none';
  el.style.zIndex = '2147483000';
  el.style.pointerEvents = 'none';
  el.style.background = '#ffffff';
  const restore = () => { Object.assign(el.style, prev); };
  return run().finally(restore);
}

async function renderPngBlob(el: HTMLElement): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try { await document.fonts.ready; } catch { /* ignore */ }
  }
  await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  const width = Math.max(EXPORT_WIDTH, el.scrollWidth || 0, el.offsetWidth || 0);
  const height = Math.max(el.scrollHeight || 0, el.offsetHeight || 0, 1);
  const pin = (node: HTMLElement) => {
    node.style.position = 'relative';
    node.style.left = '0';
    node.style.top = '0';
    node.style.width = `${width}px`;
    node.style.maxWidth = `${width}px`;
    node.style.opacity = '1';
    node.style.transform = 'none';
    node.style.background = '#ffffff';
    node.style.fontFamily = FONT;
    node.dir = 'rtl';
  };
  try {
    const { toBlob } = await import('html-to-image');
    const blob = await toBlob(el, {
      pixelRatio: EXPORT_PIXEL_RATIO,
      cacheBust: true,
      backgroundColor: '#ffffff',
      width,
      height,
      style: {
        fontFamily: FONT,
        direction: 'rtl',
        width: `${width}px`,
        maxWidth: `${width}px`,
        position: 'relative',
        left: '0',
        top: '0',
        opacity: '1',
        transform: 'none',
        background: '#ffffff',
      },
    });
    if (blob && blob.size > 0) return blob;
  } catch { /* Android / oklch: fall back to html2canvas */ }
  const html2canvas = (await import('html2canvas')).default;
  const canvas = await html2canvas(el, {
    scale: EXPORT_PIXEL_RATIO,
    backgroundColor: '#ffffff',
    useCORS: true,
    allowTaint: true,
    width,
    height,
    windowWidth: width,
    windowHeight: height,
    scrollX: 0,
    scrollY: 0,
    onclone: (_doc, node) => pin(node as HTMLElement),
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

async function shareOrDownload(blob: Blob, filename: string): Promise<ExportResult> {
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
}

/** Capture the dedicated export sheet (1080px, solid colors) and share or download it. */
export async function exportElementPng(el: HTMLElement, filename: string): Promise<ExportResult> {
  const blob = await withVisibleSheet(el, () => renderPngBlob(el));
  return shareOrDownload(blob, filename);
}

/** Returns a PNG data URL of the sheet — used by tests and the local preview. */
export async function exportElementPngDataUrl(el: HTMLElement): Promise<string> {
  const blob = await withVisibleSheet(el, () => renderPngBlob(el));
  return await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ''));
    r.onerror = () => reject(new Error('read failed'));
    r.readAsDataURL(blob);
  });
}

/** Safe file stem for Arabic names (keeps letters, digits, dashes). */
export const exportFileName = (childName: string, weekId: string) =>
  `تقرير-المرشد-${(childName || 'طالب').replace(/\s+/g, '-').replace(/[^\w\u0600-\u06FF-]+/g, '')}-${weekId}.png`;
