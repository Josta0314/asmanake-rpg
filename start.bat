@echo off
cd /d "%~dp0"
set "PY=import http.server as h;H=h.SimpleHTTPRequestHandler;e=H.end_headers;H.end_headers=lambda s:(s.send_header('Cache-Control','no-cache'),e(s))[1];h.ThreadingHTTPServer(('',8766),H).serve_forever()"
start "" http://localhost:8766
python -c "%PY%" || py -c "%PY%"
pause
