@echo off
cd /d "%~dp0"
title Git Pull

echo.
echo  ========================================
echo   Git Pull - update this PC to latest
echo  ========================================
echo.
echo  Current status:
git status
echo.
echo  Fetching latest from GitHub...
git fetch origin main
echo.
echo  Pulling...
git pull origin main
if errorlevel 1 (
  echo.
  echo  ERROR: pull failed.
  echo  If conflict, resolve manually or ask Claude.
  goto :end
)
echo.
echo  ========================================
echo   PULL SUCCESS
echo  ========================================
echo  This PC is now synced with GitHub main.
echo.

:end
echo.
pause
