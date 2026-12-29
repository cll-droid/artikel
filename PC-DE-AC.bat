@echo off
cd /d "%~dp0"
where python >nul 2>nul
if %errorlevel%==0 (
  start "" "http://localhost:8766/"
  python -m http.server 8766 --bind 127.0.0.1
  goto :eof
)
where py >nul 2>nul
if %errorlevel%==0 (
  start "" "http://localhost:8766/"
  py -m http.server 8766 --bind 127.0.0.1
  goto :eof
)
start "" "%~dp0index.html"
