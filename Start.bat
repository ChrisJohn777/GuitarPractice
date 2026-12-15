@echo off
cd /d "%~dp0"
echo Open http://localhost:8000 in your browser. Keep this window open.
where py >nul 2>nul
if errorlevel 1 (
  python -m http.server 8000 --bind 127.0.0.1 --directory dist
) else (
  py -3 -m http.server 8000 --bind 127.0.0.1 --directory dist
)
pause
