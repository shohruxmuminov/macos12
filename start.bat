@echo off
title macOS (Aurora edition)
cd /d "%~dp0"

echo ================================================
echo   macOS (Aurora edition) - launching the desktop
echo ================================================
echo.

where npm >nul 2>nul
if errorlevel 1 (
  echo [!] Node.js is not installed.
  echo     Install it from https://nodejs.org  then run this file again.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules\electron\dist\electron.exe" (
  echo Installing Electron ^(first run only, ~150 MB^)...
  call npm install --no-audit --no-fund
)

if not exist "node_modules\electron\dist\electron.exe" (
  echo.
  echo [!] Default download failed. Retrying via an alternate mirror ^(for firewalls^)...
  set "ELECTRON_MIRROR=https://registry.npmmirror.com/-/binary/electron/"
  call npm install --no-audit --no-fund
)

if not exist "node_modules\electron\dist\electron.exe" (
  echo.
  echo [X] Electron could not be downloaded. You are likely behind a proxy/firewall.
  echo     Fix: set HTTPS_PROXY and ELECTRON_MIRROR, then run:  npm install
  echo     See README.md "Troubleshooting".
  echo.
  pause
  exit /b 1
)

echo.
echo Launching macOS...
call npm start
pause
