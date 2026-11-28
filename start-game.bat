@echo off
setlocal
title BLOCK OPS MULTIPLAYER CLIENT
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 20.19 or newer is required for Vite 7. Install Node.js LTS first.
  pause
  exit /b 1
)
if not exist "node_modules\vite\bin\vite.js" (
  echo Installing BLOCK OPS client dependencies (internet required the first time)...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo Dependency installation failed.
    pause
    exit /b 1
  )
)
echo.
echo Open http://localhost:5173 in this computer.
echo Other LAN computers can use http://HOST-LAN-IP:5173
echo.
call npm run dev -- --host 0.0.0.0
pause
