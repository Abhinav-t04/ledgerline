@echo off
rem Ledgerline: install, build and start locally, then open the browser.
title Ledgerline (local)
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is not installed. Install the LTS from https://nodejs.org and run this again. & pause & exit /b 1)
if not exist node_modules (
  echo Installing packages, first run only...
  call npm ci || (echo Install failed. & pause & exit /b 1)
)
echo Building...
call npm run build || (echo Build failed. & pause & exit /b 1)
echo Starting on http://localhost:3000  (close this window to stop)
start "" http://localhost:3000
call npm start
