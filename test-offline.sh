#!/bin/bash
set -u
cd /downloads/pwa
PROFILE=/tmp/pwa-profile
rm -rf "$PROFILE"
Q=$(python3 -c "import urllib.parse;print(urllib.parse.quote('التوسط مع الفتح'))")
CHROME() {
  google-chrome --headless=new --disable-gpu --no-sandbox --disable-dev-shm-usage --hide-scrollbars \
    --user-data-dir="$PROFILE" --virtual-time-budget=12000 "$@" 2>/dev/null
}

python3 -m http.server 8765 --bind 127.0.0.1 >/tmp/http.log 2>&1 &
SERVER=$!
sleep 1

echo "== 1. first load (server up) =="
CHROME --dump-dom http://127.0.0.1:8765/ > /tmp/pwa-first.html
echo -n "index rendered: "; grep -c "اسأل عن مسألة" /tmp/pwa-first.html
echo -n "service worker file requested: "; grep -c "sw.js" /tmp/http.log
sleep 2
echo -n "cache entries on disk: "; ls "$PROFILE/Default/Service Worker/CacheStorage" 2>/dev/null | wc -l

echo "== 2. server down, reload =="
kill $SERVER 2>/dev/null
wait $SERVER 2>/dev/null
sleep 1
CHROME --dump-dom http://127.0.0.1:8765/ > /tmp/pwa-offline.html
echo -n "offline index rendered: "; grep -c "اسأل عن مسألة" /tmp/pwa-offline.html
echo -n "offline topic card: "; grep -c "تقدم البدل على ذوات الياء" /tmp/pwa-offline.html

echo "== 3. offline search =="
CHROME --dump-dom "http://127.0.0.1:8765/#/q/$Q" > /tmp/pwa-search.html
grep -o "أقرب [^<]*نصًّا[^<]*" /tmp/pwa-search.html | head -1
echo -n "result cards: "; grep -o "wr-ask-hit-link" /tmp/pwa-search.html | wc -l

echo "== 4. offline reader =="
CHROME --dump-dom "http://127.0.0.1:8765/#/r/kh-36" > /tmp/pwa-reader.html
echo -n "reader text block: "; grep -o "wr-reader-text" /tmp/pwa-reader.html | wc -l
grep -o "نص الصفحة كما وردت[^<]*" /tmp/pwa-reader.html | head -1

echo "== 5. screenshots (server down) =="
CHROME --window-size=390,1400 --screenshot=/downloads/pwa-index-390.png http://127.0.0.1:8765/
CHROME --window-size=390,1400 --screenshot=/downloads/pwa-search-390.png "http://127.0.0.1:8765/#/q/$Q"
ls -la /downloads/pwa-*.png
