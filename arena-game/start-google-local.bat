@echo off
cd /d "%~dp0"

REM Public Google OAuth Web Client ID (not a client secret).
set "GOOGLE_CLIENT_ID=25923977862-1rhamm9fouelljlnjuhjjv8c65m1m2cj.apps.googleusercontent.com"

set "NODE_EXE=node"
where node >nul 2>nul
if errorlevel 1 (
  if exist "%ProgramFiles%\nodejs\node.exe" (
    set "NODE_EXE=%ProgramFiles%\nodejs\node.exe"
  ) else (
    echo Node.js is not installed. Install it from https://nodejs.org then try again.
    pause
    exit /b 1
  )
)

echo Starting Three Gates with Google Sign-In enabled (local mode)...
"%NODE_EXE%" server\launch.js --local
pause
