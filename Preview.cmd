@echo off
setlocal
cd /d "%~dp0"
echo Pithami - Cloudflare Pages preview
where node >nul 2>nul || (echo Install Node.js LTS first. & pause & exit /b 1)
where npx >nul 2>nul || (echo The npm tools are missing. & pause & exit /b 1)
node tools\preview.mjs
set "result=%errorlevel%"
pause
exit /b %result%
