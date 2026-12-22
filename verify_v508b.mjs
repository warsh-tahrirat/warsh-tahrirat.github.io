// فحص v508 النهائي: فرش البقرة + صفحة أصول، مع صور للكارت.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 9357, profile = '/tmp/shot-v508c', SPORT = 8793;
fs.rmSync(profile, { recursive: true, force: true });
const server = spawn('python3', ['-m', 'http.server', String(SPORT), '--bind', '127.0.0.1'], { cwd: '/downloads/pwa', stdio: 'ignore' });
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=430,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function target() {
  for (let i = 0; i < 60; i++) {
    try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = l.find(t => t.type === 'page'); if (p) return p; } catch {}
    await sleep(250);
  }
  throw new Error('no target');
}
class CDP {
  constructor(ws) { this.ws = ws; this.id = 0; this.waiting = new Map(); }
  static async connect(u) { const ws = new WebSocket(u); await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; }); const c = new CDP(ws);
    ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && c.waiting.has(m.id)) { const { resolve, reject } = c.waiting.get(m.id); c.waiting.delete(m.id); m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result); } }; return c; }
  send(method, params = {}) { const id = ++this.id; this.ws.send(JSON.stringify({ id, method, params })); return new Promise((resolve, reject) => this.waiting.set(id, { resolve, reject })); }
  async ev(expression) { const r = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; }
}
const t = await target();
const cdp = await CDP.connect(t.webSocketDebuggerUrl);
await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
await cdp.send('Page.navigate', { url: `http://127.0.0.1:${SPORT}/#/farsh/2` });
await sleep(3000);
const before = await cdp.ev(`(() => {
  const srcs=[...document.querySelectorAll('.wr-frow-shahid .wr-babsh-s')];
  return { boxes: srcs.length, srcVisible: srcs.filter(e=>e.offsetHeight>0).length,
    lazy: document.querySelectorAll('.wr-fdet-sh[data-bayt]').length,
    lazyOpen: [...document.querySelectorAll('.wr-fdet-sh[data-bayt]')].filter(d=>d.open).length,
    emptyBaytDivs: [...document.querySelectorAll('.wr-frow-shahid .wr-babsh-b')].filter(e=>!e.textContent.trim()).length,
    groupsRequests: performance.getEntriesByType('resource').filter(r=>/wafi_groups/.test(r.name)).length,
    pageHeight: document.documentElement.scrollHeight, sw: !!(navigator.serviceWorker) };
})()`);
console.log('FARSH2', JSON.stringify(before));

// صوّر أول كارت قبل الضغط
const card = await cdp.ev(`(() => { const c=document.querySelector('.wr-frow-shahid'); if(!c) return null; const r=c.getBoundingClientRect(); return {x:Math.max(0,r.x-6),y:Math.max(0,r.y+window.scrollY-6),w:Math.min(430,r.width+12),h:Math.min(700,r.height+12)}; })()`);
if (card) {
  const shot = await cdp.send('Page.captureScreenshot', { format: 'png', clip: { x: card.x, y: card.y, width: card.w, height: card.h, scale: 2 }, captureBeyondViewport: true });
  fs.writeFileSync('/downloads/v508_card_before.png', Buffer.from(shot.data, 'base64'));
}
const click = await cdp.ev(`(async () => {
  const d=document.querySelector('.wr-fdet-sh[data-bayt]'); if(!d) return 'none';
  d.open=true;
  for(let i=0;i<40;i++){ await new Promise(r=>setTimeout(r,200)); const b=d.querySelector('.wr-sh-body'); if(b&&b.textContent.trim().length>40) break; }
  const b=d.querySelector('.wr-sh-body');
  return { bayt:d.dataset.bayt, summary:d.querySelector('summary').textContent, len:b?b.textContent.trim().length:0,
    groupsRequests: performance.getEntriesByType('resource').filter(r=>/wafi_groups/.test(r.name)).length };
})()`);
console.log('CLICK', JSON.stringify(click));
const card2 = await cdp.ev(`(() => { const c=document.querySelector('.wr-frow-shahid'); if(!c) return null; const r=c.getBoundingClientRect(); return {x:Math.max(0,r.x-6),y:Math.max(0,r.y+window.scrollY-6),w:Math.min(430,r.width+12),h:Math.min(900,r.height+12)}; })()`);
if (card2) {
  const shot = await cdp.send('Page.captureScreenshot', { format: 'png', clip: { x: card2.x, y: card2.y, width: card2.w, height: card2.h, scale: 2 }, captureBeyondViewport: true });
  fs.writeFileSync('/downloads/v508_card_after.png', Buffer.from(shot.data, 'base64'));
}

// صفحة أصول (شاهد بصندوق shahidBox)
await cdp.send('Page.navigate', { url: `http://127.0.0.1:${SPORT}/#/usul/haa` });
await sleep(2500);
const usul = await cdp.ev(`(async () => {
  const boxes=[...document.querySelectorAll('.wr-babsh.wr-fdet-sh')];
  const lazy=boxes.filter(d=>d.dataset.bayt);
  const open0=lazy.filter(d=>d.open).length;
  let filled='none';
  if(lazy[0]){ lazy[0].open=true; for(let i=0;i<40;i++){ await new Promise(r=>setTimeout(r,200)); const b=lazy[0].querySelector('.wr-babsh-sh'); if(b&&b.textContent.trim().length>60){filled=b.textContent.trim().slice(0,70);break;} } }
  const srcVis=[...document.querySelectorAll('.wr-babsh-s')].filter(e=>e.offsetHeight>0).length;
  return { boxes: boxes.length, lazy: lazy.length, openAtLoad: open0, srcVisible: srcVis, filled,
    groupsRequests: performance.getEntriesByType('resource').filter(r=>/wafi_groups/.test(r.name)).length };
})()`);
console.log('USUL', JSON.stringify(usul));

// نور النافع (صفوف بدون s2) في سورة ٢٨
await cdp.send('Page.navigate', { url: `http://127.0.0.1:${SPORT}/#/farsh/28` });
await sleep(2200);
const nn = await cdp.ev(`(() => { const cards=[...document.querySelectorAll('.wr-frow-shahid')];
  return { cards: cards.length, withEmptyBaytDiv: cards.filter(c=>[...c.querySelectorAll('.wr-babsh-b')].some(e=>!e.textContent.trim())).length }; })()`);
console.log('SURAH28', JSON.stringify(nn));

chrome.kill(); server.kill(); process.exit(0);
