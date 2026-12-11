@echo off
setlocal
cd /d "%~dp0"
title Life Ah Visualizer - Retro CD Player

echo ====================================================
echo   Life Ah Visualizer - Retro CD Player ^& Visualizer
echo ====================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js was not found in PATH.
  echo Please install Node.js 20+ from https://nodejs.org/ and try again.
  echo.
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo [ERROR] npm was not found in PATH.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules\" (
  echo Installing dependencies for first launch...
  call npm install
  if errorlevel 1 (
    echo.
    echo [ERROR] Dependency installation failed.
    pause
    exit /b 1
  )
)

echo Starting Life Ah Visualizer and opening your browser...
echo Keep this window open while using the app. Press Ctrl+C to stop.
echo.

call npm run dev -- --open
if errorlevel 1 (
  echo.
  echo [ERROR] Life Ah Visualizer stopped with an error.
  pause
)

endlocal
