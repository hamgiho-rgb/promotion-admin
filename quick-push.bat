@echo off
cd /d "%~dp0"
title Push Sample Invoices

echo.
echo  ========================================
echo   Commit + Push: sample invoices feature
echo  ========================================
echo.

git add -A
git commit -m "feat: sample invoice billing page + VAT mode option (exclusive/none)"
if errorlevel 1 (
  echo.
  echo  Nothing new to commit, or commit failed.
  goto :end
)

echo.
echo  Pushing to GitHub...
git push
if errorlevel 1 (
  echo.
  echo  ERROR: push failed.
  goto :end
)

echo.
echo  ========================================
echo   PUSHED - Cloudflare Pages auto-deploys
echo   in about 1-2 minutes
echo  ========================================

:end
echo.
pause
