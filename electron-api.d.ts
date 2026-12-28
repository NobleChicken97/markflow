import type { ExportPayload, RecentFile } from './types';

export interface OpenDialogResult {
  canceled?: boolean;
  filePath?: string;
  name?: string;
  content?: string;
  error?: string;
}

export interface ReadFileResult {
  ok: boolean;
  filePath?: string;
  name?: string;
  content?: string;
  error?: string;
}

export interface SaveFileResult {
  ok?: boolean;
  canceled?: boolean;
  filePath?: string;
  name?: string;
  error?: string;
}

export interface ExportResult {
  canceled?: boolean;
  filePath?: string;
  name?: string;
  bytes?: number;
  error?: string;
}

export interface MarkflowAppInfo {
  version: string;
  platform: string;
  electron: string;
  isPackaged: boolean;
}

export interface PrintPayload {
  html: string;
  css: string;
  title: string;
}

export interface AiGenerateRequest {
  apiKey: string;
  model: string;
  system: string;
  prompt: string;
}

export interface AiGenerateResult {
  ok: boolean;
  status: number;
  text?: string;
  error?: string;
}

export interface MarkflowDesktopApi {
  isDesktop: true;
  platform: string;
  openFileDialog(): Promise<OpenDialogResult>;
  readFile(filePath: string): Promise<ReadFileResult>;
  saveFile(filePath: string, content: string): Promise<SaveFileResult>;
  saveFileAs(content: string, defaultName: string): Promise<SaveFileResult>;
  saveHtmlFile(content: string, defaultName: string): Promise<SaveFileResult>;
  getRecentFiles(): Promise<RecentFile[]>;
  exportPdf(payload: ExportPayload): Promise<ExportResult>;
  aiGenerate(payload: AiGenerateRequest): Promise<AiGenerateResult>;
  openExternal(url: string): Promise<{ ok: boolean }>;
  getAppInfo(): Promise<MarkflowAppInfo>;
  getLaunchFile(): Promise<string | null>;
  getPathForFile(file: File): string;
  onMenuAction(callback: (action: string) => void): () => void;
  onOpenFile(callback: (filePath: string) => void): () => void;
  printViewReady(): void;
  onPrintPayload(callback: (payload: PrintPayload) => void): () => void;
  printRendered(ok: boolean, error?: string): void;
}

declare global {
  interface Window {
    markflow?: MarkflowDesktopApi;
    __markflow?: {
      getExportPayload: () => ExportPayload;
    };
  }
}

export {};
