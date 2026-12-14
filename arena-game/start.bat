@echo off
cd /d "%~dp0"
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
"%NODE_EXE%" server\launch.js %*
pause
