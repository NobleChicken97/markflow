import type { ExportPayload, RecentFile } from '../types';
import { buildWebPrintHtml } from './export';

export function getDesktopApi() {
  return typeof window !== 'undefined' ? window.markflow ?? null : null;
}

export function isDesktop(): boolean {
  return Boolean(getDesktopApi());
}

export function isWindowsDesktop(): boolean {
  const api = getDesktopApi();
  return Boolean(api && (api.platform === 'win32' || api.platform === 'linux'));
}

export function basename(filePath: string): string {
  const parts = String(filePath || '').split(/[\\/]/).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : filePath;
}

export function sanitizeDownloadName(name: string, fallback: string): string {
  const cleaned = String(name || '')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/[. ]+$/g, '')
    .trim();
  return cleaned || fallback;
}

export function downloadBlob(fileName: string, content: string | Blob, mime = 'text/plain;charset=utf-8'): void {
  const blob = typeof content === 'string' ? new Blob([content], { type: mime }) : content;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function openExternalUrl(url: string): Promise<void> {
  const api = getDesktopApi();
  if (api) {
    try {
      await api.openExternal(url);
    } catch {
      /* ignore */
    }
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

/** Web fallback for PDF export: opens a clean print window in the same click. */
export function exportPdfInBrowser(payload: ExportPayload): { ok: boolean; error?: string } {
  let win: Window | null = null;
  try {
    win = window.open('', '_blank', 'width=900,height=1100,menubar=yes');
  } catch {
    win = null;
  }
  if (!win) {
    return {
      ok: false,
      error: 'Your browser blocked the print window. Allow pop-ups for MarkFlow, then export again.'
    };
  }
  win.document.open();
  win.document.write(buildWebPrintHtml(payload));
  win.document.close();
  return { ok: true };
}

export async function refreshRecentList(): Promise<RecentFile[]> {
  const api = getDesktopApi();
  if (!api) return [];
  try {
    return await api.getRecentFiles();
  } catch {
    return [];
  }
}
