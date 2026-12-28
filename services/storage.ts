import type { DocPrefs, DraftState, PageSizeId, ThemeId } from '../types';
import { THEME_IDS } from './themes';

export const DEFAULT_PREFS: DocPrefs = {
  theme: 'editorial',
  pageSize: 'A4',
  marginTopMm: 16,
  marginRightMm: 16,
  marginBottomMm: 16,
  marginLeftMm: 16,
  fontSize: 11,
  lineHeight: 1.65,
  pageNumbers: true,
  customCss: ''
};

const KEYS = {
  prefs: 'markflow:prefs:v1',
  draft: 'markflow:draft:v1',
  aiKey: 'markflow:aiKey:v1',
  split: 'markflow:split:v1',
  zoom: 'markflow:zoom:v1'
} as const;

const PAGE_SIZE_IDS: PageSizeId[] = ['A4', 'Letter', 'Legal'];

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

/** Removes constructs that could break out of a <style> element or load remote CSS. */
export function sanitizeCustomCss(css: string): string {
  return String(css || '')
    .replace(/<\/style/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/@import[^;]*;?/gi, '')
    .replace(/url\s*\(/gi, '(')
    .replace(/expression\s*\(/gi, '(')
    .replace(/javascript\s*:/gi, '')
    .replace(/behavior\s*:/gi, '')
    .slice(0, 30000)
    .trim();
}

function sanitizePrefs(raw: Partial<DocPrefs> | null | undefined): DocPrefs {
  const value = raw && typeof raw === 'object' ? raw : {};
  const theme = THEME_IDS.includes(value.theme as ThemeId) ? (value.theme as ThemeId) : DEFAULT_PREFS.theme;
  const pageSize = PAGE_SIZE_IDS.includes(value.pageSize as PageSizeId) ? (value.pageSize as PageSizeId) : DEFAULT_PREFS.pageSize;
  return {
    theme,
    pageSize,
    marginTopMm: Math.round(clamp(value.marginTopMm, 6, 35, DEFAULT_PREFS.marginTopMm)),
    marginRightMm: Math.round(clamp(value.marginRightMm, 6, 35, DEFAULT_PREFS.marginRightMm)),
    marginBottomMm: Math.round(clamp(value.marginBottomMm, 6, 35, DEFAULT_PREFS.marginBottomMm)),
    marginLeftMm: Math.round(clamp(value.marginLeftMm, 6, 35, DEFAULT_PREFS.marginLeftMm)),
    fontSize: Math.round(clamp(value.fontSize, 9, 14, DEFAULT_PREFS.fontSize) * 2) / 2,
    lineHeight: Math.round(clamp(value.lineHeight, 1.3, 2.1, DEFAULT_PREFS.lineHeight) * 100) / 100,
    pageNumbers: typeof value.pageNumbers === 'boolean' ? value.pageNumbers : DEFAULT_PREFS.pageNumbers,
    customCss: sanitizeCustomCss(typeof value.customCss === 'string' ? value.customCss : '')
  };
}

export function loadPrefs(): DocPrefs {
  const raw = readStorage(KEYS.prefs);
  if (!raw) return { ...DEFAULT_PREFS };
  try {
    return sanitizePrefs(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs: DocPrefs): void {
  writeStorage(KEYS.prefs, JSON.stringify({ ...prefs, customCss: sanitizeCustomCss(prefs.customCss) }));
}

export function loadDraft(): DraftState | null {
  const raw = readStorage(KEYS.draft);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<DraftState>;
    if (typeof parsed.markdown !== 'string') return null;
    return {
      markdown: parsed.markdown,
      savedContent: typeof parsed.savedContent === 'string' ? parsed.savedContent : parsed.markdown,
      filePath: typeof parsed.filePath === 'string' && parsed.filePath ? parsed.filePath : null,
      fileName: typeof parsed.fileName === 'string' && parsed.fileName ? parsed.fileName : 'Untitled.md',
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now()
    };
  } catch {
    return null;
  }
}

export function saveDraft(draft: DraftState): void {
  writeStorage(KEYS.draft, JSON.stringify(draft));
}

export function loadAiKey(): string {
  return readStorage(KEYS.aiKey) || '';
}

export function saveAiKey(key: string): void {
  const trimmed = key.trim();
  if (trimmed) writeStorage(KEYS.aiKey, trimmed);
  else {
    try {
      window.localStorage.removeItem(KEYS.aiKey);
    } catch {
      /* ignore */
    }
  }
}

export function loadSplit(): number {
  const value = Number(readStorage(KEYS.split));
  return Number.isFinite(value) && value >= 25 && value <= 75 ? value : 50;
}

export function saveSplit(value: number): void {
  writeStorage(KEYS.split, String(value));
}

export type ZoomSetting = 'fit' | number;

export function loadZoom(): ZoomSetting {
  const raw = readStorage(KEYS.zoom);
  if (!raw || raw === 'fit') return 'fit';
  const value = Number(raw);
  return Number.isFinite(value) && value >= 50 && value <= 160 ? value : 'fit';
}

export function saveZoom(value: ZoomSetting): void {
  writeStorage(KEYS.zoom, String(value));
}

export { sanitizePrefs };
