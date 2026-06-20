// Main-window preload. Exposes a tiny, safe API to the OS UI (no Node leaked to the page).
const { contextBridge, ipcRenderer } = require('electron');
const path = require('path');

const CHROME_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

contextBridge.exposeInMainWorld('win12', {
  isElectron: true,
  chromeUA: CHROME_UA,
  // file:// URL of the guest preload injected into every browser <webview>.
  webviewPreload: 'file:///' + path.join(__dirname, 'webview-preload.js').replace(/\\/g, '/'),
  // Download completion events from the main process.
  onDownload: (cb) => ipcRenderer.on('win12-download', (e, d) => cb(d)),
  // Launch the real installed Google Chrome (optional helper).
  launchChrome: (url) => ipcRenderer.invoke('win12-launch-chrome', url),
  // Real Chromium browser (one BrowserView per tab).
  browser: {
    newTab: (url) => ipcRenderer.invoke('browser:new', { url }),
    show: (tabId, bounds) => ipcRenderer.send('browser:show', { tabId, bounds }),
    hide: (tabId) => ipcRenderer.send('browser:hide', { tabId }),
    bounds: (tabId, bounds) => ipcRenderer.send('browser:bounds', { tabId, bounds }),
    navigate: (tabId, url) => ipcRenderer.send('browser:nav', { tabId, url }),
    back: (tabId) => ipcRenderer.send('browser:back', { tabId }),
    forward: (tabId) => ipcRenderer.send('browser:forward', { tabId }),
    reload: (tabId) => ipcRenderer.send('browser:reload', { tabId }),
    stop: (tabId) => ipcRenderer.send('browser:stop', { tabId }),
    close: (tabId) => ipcRenderer.send('browser:close', { tabId }),
    onEvent: (cb) => ipcRenderer.on('browser:event', (e, d) => cb(d))
  }
});
