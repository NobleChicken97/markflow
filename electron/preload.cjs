// Secure bridge between the sandboxed renderer and the Electron main process.
const { contextBridge, ipcRenderer, webUtils } = require('electron');

function subscribe(channel, callback) {
  const listener = (_event, ...args) => callback(...args);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('markflow', {
  isDesktop: true,
  platform: process.platform,

  // Files
  openFileDialog: () => ipcRenderer.invoke('dialog:open-file'),
  readFile: (filePath) => ipcRenderer.invoke('file:read', filePath),
  saveFile: (filePath, content) => ipcRenderer.invoke('file:save', { filePath, content }),
  saveFileAs: (content, defaultName) => ipcRenderer.invoke('file:save-as', { content, defaultName }),
  saveHtmlFile: (content, defaultName) => ipcRenderer.invoke('file:save-html', { content, defaultName }),
  getRecentFiles: () => ipcRenderer.invoke('file:recent'),

  // Export
  exportPdf: (payload) => ipcRenderer.invoke('pdf:export', payload),

  // AI (request is made by the main process to avoid file:// CORS limits)
  aiGenerate: (payload) => ipcRenderer.invoke('ai:generate', payload),

  // Shell & app
  openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  getLaunchFile: () => ipcRenderer.invoke('app:launch-file'),
  getPathForFile: (file) => {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return '';
    }
  },

  // Events
  onMenuAction: (callback) => subscribe('menu:action', callback),
  onOpenFile: (callback) => subscribe('app:open-file', callback),

  // Print window handshake
  printViewReady: () => ipcRenderer.send('print:view-ready'),
  onPrintPayload: (callback) => subscribe('print:payload', callback),
  printRendered: (ok, error) => ipcRenderer.send('print:rendered', { ok, error: error ? String(error) : undefined })
});
