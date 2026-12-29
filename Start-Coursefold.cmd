@echo off
setlocal
if not exist "%~dp0dist\index.html" (
  echo Build the app first with npm.cmd run build
  pause
  exit /b 1
)
echo Open http://127.0.0.1:48651 in a desktop browser.
echo Keep this window open while using Coursefold. Press Ctrl+C to stop.
python -m http.server 48651 --bind 127.0.0.1 --directory "%~dp0dist"
if errorlevel 1 pause
