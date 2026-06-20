// Headless verification: load real external sites with the same Chrome spoofing
// the app uses, and report pass/fail. Run with:  npm run verify
const { app, BrowserWindow, session } = require('electron');

const CHROME_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const CH_UA = '"Chromium";v="126", "Google Chrome";v="126", "Not.A/Brand";v="24"';
app.userAgentFallback = CHROME_UA;
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const SITES = [
  'https://google.com',
  'https://youtube.com',
  'https://gmail.com',
  'https://chatgpt.com',
  'https://github.com',
  'https://wikipedia.org',
  'https://reddit.com',
  'https://x.com'
];

function spoof(ses) {
  ses.setUserAgent(CHROME_UA);
  ses.webRequest.onBeforeSendHeaders((details, cb) => {
    const h = details.requestHeaders;
    h['User-Agent'] = CHROME_UA;
    for (const k of Object.keys(h)) if (k.toLowerCase().startsWith('sec-ch-ua')) delete h[k];
    h['sec-ch-ua'] = CH_UA; h['sec-ch-ua-mobile'] = '?0'; h['sec-ch-ua-platform'] = '"Windows"';
    cb({ requestHeaders: h });
  });
}

function load(url) {
  return new Promise((resolve) => {
    const w = new BrowserWindow({ show: false, webPreferences: { offscreen: true } });
    let done = false;
    const finish = (r) => { if (done) return; done = true; try { w.destroy(); } catch (e) {} resolve(r); };
    w.webContents.setUserAgent(CHROME_UA);
    w.webContents.once('did-finish-load', () => finish('OK   "' + (w.webContents.getTitle() || '').slice(0, 40) + '"'));
    w.webContents.once('did-fail-load', (e, code, desc) => {
      if (code === -3) finish('OK   (redirect) "' + (w.webContents.getTitle() || '').slice(0, 40) + '"');
      else finish('FAIL ' + code + ' ' + desc);
    });
    w.loadURL(url);
    setTimeout(() => finish('TIMEOUT'), 30000);
  });
}

app.whenReady().then(async () => {
  spoof(session.defaultSession);
  let ok = 0;
  console.log('\n=== Windows 12 browser engine verification ===');
  for (const url of SITES) {
    const r = await load(url);
    console.log((r.startsWith('OK') ? '  ✓  ' : '  ✗  ') + url.padEnd(28) + r);
    if (r.startsWith('OK')) ok++;
  }
  console.log('\nRESULT: ' + ok + '/' + SITES.length + ' sites loaded successfully.\n');
  app.exit(ok === SITES.length ? 0 : 1);
});
