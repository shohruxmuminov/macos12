// macOS (Aurora edition) — Electron main process (real Chromium browser engine)
// The in-OS Safari/Chrome renders each tab in a BrowserView = a real, separate
// Chromium WebContents (NOT an iframe). The renderer draws the chrome (tabs,
// toolbar) and reports the content rectangle; the main process positions the
// BrowserView there and shows it only while that browser window is focused and
// not covered by an OS overlay, so it coexists with the windowed desktop.
const { app, BrowserWindow, BrowserView, session, shell, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

// Find the user's installed Google Chrome (Windows locations).
function findChrome() {
  const candidates = [
    process.env['ProgramFiles'] && path.join(process.env['ProgramFiles'], 'Google\\Chrome\\Application\\chrome.exe'),
    process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'], 'Google\\Chrome\\Application\\chrome.exe'),
    process.env['LOCALAPPDATA'] && path.join(process.env['LOCALAPPDATA'], 'Google\\Chrome\\Application\\chrome.exe')
  ].filter(Boolean);
  for (const p of candidates) { try { if (fs.existsSync(p)) return p; } catch (e) {} }
  return null;
}

// Renderer asks the OS to open the real Google Chrome.
ipcMain.handle('win12-launch-chrome', (e, url) => {
  const exe = findChrome();
  if (!exe) return { ok: false };
  try {
    const child = spawn(exe, url ? [url] : [], { detached: true, stdio: 'ignore' });
    child.unref();
    return { ok: true, path: exe };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

const CHROME_MAJOR = '126';
const CHROME_FULL = '126.0.0.0';
const CHROME_UA = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CHROME_FULL} Safari/537.36`;
const CH_UA = `"Chromium";v="${CHROME_MAJOR}", "Google Chrome";v="${CHROME_MAJOR}", "Not.A/Brand";v="24"`;

// Chromium flags for a Chrome-like experience.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); // let media autoplay
app.commandLine.appendSwitch('enable-features', 'WebRTCPipeWireCapturer,PlatformHEVCDecoderSupport');
app.commandLine.appendSwitch('disable-features', 'OutOfBlinkCors');
app.userAgentFallback = CHROME_UA; // strips the "Electron/x.y.z" token everywhere

let mainWin = null;

/* ============================================================
   In-OS Chromium browser — one BrowserView per tab
   ============================================================ */
const bvTabs = new Map();   // tabId -> BrowserView
let bvCounter = 0;
let bvAttached = null;       // tabId currently added to the window (visible)

function sendBrowser(payload) {
  if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('browser:event', payload);
}
function wireView(tabId, view) {
  const wc = view.webContents;
  const navInfo = () => ({ tabId, url: wc.getURL(), canBack: wc.canGoBack(), canFwd: wc.canGoForward() });
  wc.setWindowOpenHandler(({ url }) => { sendBrowser({ type: 'newtab', tabId, url }); return { action: 'deny' }; });
  wc.on('page-title-updated', (e, title) => sendBrowser({ type: 'title', tabId, title }));
  wc.on('did-navigate', () => sendBrowser(Object.assign({ type: 'nav' }, navInfo())));
  wc.on('did-navigate-in-page', (e, url, isMain) => { if (isMain) sendBrowser(Object.assign({ type: 'nav' }, navInfo())); });
  wc.on('did-start-loading', () => sendBrowser({ type: 'loading', tabId, loading: true }));
  wc.on('did-stop-loading', () => sendBrowser(Object.assign({ type: 'loading', loading: false }, navInfo())));
  wc.on('did-fail-load', (e, code, desc, url, isMain) => { if (isMain && code !== -3) sendBrowser({ type: 'fail', tabId, code, desc, url }); });
}
function detachView(tabId) {
  if (bvAttached === tabId && mainWin && !mainWin.isDestroyed()) {
    const v = bvTabs.get(tabId);
    if (v) { try { mainWin.removeBrowserView(v); } catch (e) {} }
    bvAttached = null;
  }
}

ipcMain.handle('browser:new', (e, opts) => {
  if (!mainWin) return null;
  const view = new BrowserView({
    webPreferences: {
      partition: 'persist:browser',  // shared, persistent cookies/storage (logins survive restart)
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      backgroundThrottling: false
    }
  });
  const tabId = ++bvCounter;
  bvTabs.set(tabId, view);
  wireView(tabId, view);
  view.webContents.loadURL((opts && opts.url) || 'https://www.google.com');
  return tabId;
});
ipcMain.on('browser:show', (e, { tabId, bounds }) => {
  const view = bvTabs.get(tabId);
  if (!view || !mainWin || mainWin.isDestroyed()) return;
  if (bvAttached !== tabId) {
    const prev = bvTabs.get(bvAttached);
    if (prev) { try { mainWin.removeBrowserView(prev); } catch (e) {} }
    try { mainWin.addBrowserView(view); } catch (e) {}
    bvAttached = tabId;
  }
  try { mainWin.setTopBrowserView(view); } catch (e) {}
  if (bounds) view.setBounds(bounds);
});
ipcMain.on('browser:hide', (e, { tabId }) => { detachView(tabId); });
ipcMain.on('browser:bounds', (e, { tabId, bounds }) => { const v = bvTabs.get(tabId); if (v && bounds) v.setBounds(bounds); });
ipcMain.on('browser:nav', (e, { tabId, url }) => { const v = bvTabs.get(tabId); if (v) v.webContents.loadURL(url); });
ipcMain.on('browser:back', (e, { tabId }) => { const v = bvTabs.get(tabId); if (v && v.webContents.canGoBack()) v.webContents.goBack(); });
ipcMain.on('browser:forward', (e, { tabId }) => { const v = bvTabs.get(tabId); if (v && v.webContents.canGoForward()) v.webContents.goForward(); });
ipcMain.on('browser:reload', (e, { tabId }) => { const v = bvTabs.get(tabId); if (v) v.webContents.reload(); });
ipcMain.on('browser:stop', (e, { tabId }) => { const v = bvTabs.get(tabId); if (v) v.webContents.stop(); });
ipcMain.on('browser:close', (e, { tabId }) => {
  const v = bvTabs.get(tabId);
  if (!v) return;
  detachView(tabId);
  try { v.webContents.destroy(); } catch (e) {}
  bvTabs.delete(tabId);
});

// Make a session look exactly like desktop Chrome, persist data, and allow everything a browser does.
function hardenSession(ses) {
  ses.setUserAgent(CHROME_UA);

  // Force a real Chrome UA + client hints on every outgoing request.
  // (Sites like Google/Gmail/ChatGPT reject embedded engines via Sec-CH-UA, not just UA.)
  ses.webRequest.onBeforeSendHeaders((details, cb) => {
    const h = details.requestHeaders;
    h['User-Agent'] = CHROME_UA;
    for (const k of Object.keys(h)) if (k.toLowerCase().startsWith('sec-ch-ua')) delete h[k];
    h['sec-ch-ua'] = CH_UA;
    h['sec-ch-ua-mobile'] = '?0';
    h['sec-ch-ua-platform'] = '"Windows"';
    cb({ requestHeaders: h });
  });

  // Drop headers that forbid embedding (harmless for top-level webview; helps any iframe content).
  ses.webRequest.onHeadersReceived((details, cb) => {
    const h = details.responseHeaders || {};
    for (const k of Object.keys(h)) {
      const lk = k.toLowerCase();
      if (lk === 'x-frame-options' || lk === 'content-security-policy' || lk === 'content-security-policy-report-only') delete h[k];
    }
    cb({ responseHeaders: h });
  });

  // Behave like a normal browser: grant camera / mic / notifications / geolocation when sites ask.
  ses.setPermissionRequestHandler((wc, perm, callback) => callback(true));
  ses.setPermissionCheckHandler(() => true);

  // Downloads: save straight to the OS Downloads folder and notify the UI.
  ses.on('will-download', (e, item) => {
    try {
      const fp = path.join(app.getPath('downloads'), item.getFilename());
      item.setSavePath(fp);
      item.once('done', (ev, state) => {
        if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('win12-download', { name: item.getFilename(), state, path: fp });
      });
    } catch (err) { /* fall back to default save dialog */ }
  });
}

function createWindow() {
  mainWin = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    title: 'macOS',
    webPreferences: {
      webviewTag: true,            // enables the in-OS browser's <webview>
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true,
      backgroundThrottling: false,
      preload: path.join(__dirname, 'preload.js')
    }
  });
  mainWin.loadFile(path.join(__dirname, 'index.html'));
  mainWin.on('closed', () => { mainWin = null; });
}

app.whenReady().then(() => {
  // Route popups / window.open / target=_blank into the same tab (no stray OS windows),
  // and give every guest webview the clean Chrome UA.
  app.on('web-contents-created', (e, contents) => {
    contents.setWindowOpenHandler(({ url }) => {
      if (contents.getType() === 'webview') {
        if (/^https?:/i.test(url)) contents.loadURL(url);
        return { action: 'deny' };
      }
      if (/^https?:/i.test(url)) shell.openExternal(url);
      return { action: 'deny' };
    });
    if (contents.getType() === 'webview') contents.setUserAgent(CHROME_UA);
  });

  hardenSession(session.defaultSession);
  hardenSession(session.fromPartition('persist:browser')); // the browser app's persistent profile
  createWindow();

  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
