@echo off
setlocal
cd /d "%~dp0"
title ARKAIZEN Launcher

if not exist ".env" (
    echo ERROR: .env file was not found.
    echo Keep this file beside package.json and .env.
    pause
    exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
    echo ERROR: Node.js was not found. Install Node.js, then try again.
    pause
    exit /b 1
)

REM Enable the existing Google Sign-In client for this server process.
set "GOOGLE_CLIENT_ID=25923977862-1rhamm9fouelljlnjuhjjv8c65m1m2cj.apps.googleusercontent.com"

if not exist "node_modules\" (
    echo Installing game packages for the first run...
    call npm install
    if errorlevel 1 (
        echo Package installation failed.
        pause
        exit /b 1
    )
)

echo Starting ARKAIZEN with Google Sign-In...
start "ARKAIZEN Server" cmd /k "cd /d ""%~dp0"" && npm start"

echo Waiting for the server on port 3000...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$end=(Get-Date).AddSeconds(90); do { Start-Sleep -Seconds 2; try { $r=Test-NetConnection 127.0.0.1 -Port 3000 -WarningAction SilentlyContinue; if ($r.TcpTestSucceeded) { Start-Process 'http://localhost:3000'; exit 0 } } catch {} } while ((Get-Date) -lt $end); Write-Host 'The server did not respond on port 3000. Check the ARKAIZEN Server window.'; exit 1"

if errorlevel 1 (
    echo Could not open the game automatically. Check the ARKAIZEN Server window.
    pause
)
endlocal
