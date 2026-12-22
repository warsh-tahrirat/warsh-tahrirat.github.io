// فحص v508 على اللايف نفسه
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 9363, profile = '/tmp/live-v508';
fs.rmSync(profile, { recursive: true, force: true });
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=390,900', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function target() {
  for (let i = 0; i < 60; i++) { try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = l.find(t => t.type === 'page'); if (p) return p; } catch {} await sleep(250); }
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
await cdp.send('Network.enable');
await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 900, deviceScaleFactor: 2, mobile: true });
const BASE = 'https://warsh-preview.surge.sh';
await cdp.send('Page.navigate', { url: `${BASE}/#/farsh/2` });
await sleep(5000);
const before = await cdp.ev(`(() => {
  const srcs=[...document.querySelectorAll('.wr-frow-shahid .wr-babsh-s')];
  const doc=document.documentElement;
  return { boxes: srcs.length, srcVisible: srcs.filter(e=>e.offsetHeight>0).length,
    lazy: document.querySelectorAll('.wr-fdet-sh[data-bayt]').length,
    lazyOpen: [...document.querySelectorAll('.wr-fdet-sh[data-bayt]')].filter(d=>d.open).length,
    emptyBaytDivs: [...document.querySelectorAll('.wr-frow-shahid .wr-babsh-b')].filter(e=>!e.textContent.trim()).length,
    groupsRequests: performance.getEntriesByType('resource').filter(r=>/wafi_groups/.test(r.name)).length,
    pageHeight: doc.scrollHeight, docSW: doc.scrollWidth, docCW: doc.clientWidth };
})()`);
console.log('LIVE BEFORE', JSON.stringify(before));
const click = await cdp.ev(`(async () => {
  const d=document.querySelector('.wr-fdet-sh[data-bayt]'); if(!d) return 'none';
  d.open=true;
  for(let i=0;i<50;i++){ await new Promise(r=>setTimeout(r,200)); const b=d.querySelector('.wr-sh-body'); if(b&&b.textContent.trim().length>40) break; }
  const b=d.querySelector('.wr-sh-body'); const p=d.querySelector('.wr-sh-t');
  return { bayt:d.dataset.bayt, summary:d.querySelector('summary').textContent, len:b?b.textContent.trim().length:0,
    cw:p?p.clientWidth:0, sw:p?p.scrollWidth:0,
    groupsRequests: performance.getEntriesByType('resource').filter(r=>/wafi_groups/.test(r.name)).length };
})()`);
console.log('LIVE CLICK', JSON.stringify(click));
await cdp.ev(`(() => { const c=document.querySelector('.wr-frow-shahid'); window.scrollBy(0, c.getBoundingClientRect().top - 90); return 1; })()`);
await sleep(400);
const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync('/downloads/live_v508_card.png', Buffer.from(shot.data, 'base64'));
await cdp.send('Page.navigate', { url: `${BASE}/#/farsh/28` });
await sleep(3000);
const nn = await cdp.ev(`(() => { const cards=[...document.querySelectorAll('.wr-frow-shahid')];
  return { cards: cards.length, withEmptyBaytDiv: cards.filter(c=>[...c.querySelectorAll('.wr-babsh-b')].some(e=>!e.textContent.trim())).length,
    groupsRequests: performance.getEntriesByType('resource').filter(r=>/wafi_groups/.test(r.name)).length }; })()`);
console.log('LIVE SURAH28', JSON.stringify(nn));
chrome.kill(); process.exit(0);
