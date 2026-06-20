# Windows 12 — desktop OS

A macOS-style desktop operating-system UI that runs in the browser and as a real
Electron app. Includes a window manager, Finder, Terminal, a Chromium browser
(Safari/Chrome) powered by Electron `BrowserView`, IELTSpire + 10 web shortcuts,
and Office apps (Word with a full ribbon, Excel with formulas, PowerPoint).

## Run on the desktop (full power — real Chromium browser)

```bash
npm install      # downloads Electron (first time)
npm start        # launches the OS
```

If the Electron download is blocked in your country (ECONNRESET), use a mirror:
```bash
set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
npm install
npm start
```

## Build a Windows .exe

```bash
npm run dist       # -> dist/Windows12-portable.exe  (no install needed)
npm run dist:full  # -> portable + an installer (Setup .exe)
```
Mirror for the builder binaries if needed:
```bash
set ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/
```

## Deploy as a website

`index.html` is a complete static app — host it anywhere:

- **Vercel:** `npx vercel` in this folder (or import the repo at vercel.com).
- **Netlify:** drag this folder onto app.netlify.com/drop.
- **GitHub Pages:** push to a repo, enable Pages on the root.

> Web vs. desktop: on the web the in-OS browser falls back to `<iframe>`, so sites
> that block embedding (Google, YouTube, Gmail…) won't load there. The **real
> Chromium browser** only works in the desktop (Electron) build. Office apps,
> Finder, Terminal, etc. work fully on the web too.

## Files
| File | Role |
|------|------|
| `index.html` | The whole OS UI + apps (one file). |
| `main.js` | Electron main process — BrowserView browser engine, UA spoofing, downloads. |
| `preload.js` | Safe bridge API for the OS UI. |
| `webview-preload.js` | Injected into web pages to look like real Chrome. |
| `verify.js` | Headless test that loads real sites. |
