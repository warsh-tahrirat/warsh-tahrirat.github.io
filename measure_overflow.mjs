import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 9361, profile = '/tmp/meas-x', SPORT = 8797;
fs.rmSync(profile, { recursive: true, force: true });
const server = spawn('python3', ['-m', 'http.server', String(SPORT), '--bind', '127.0.0.1'], { cwd: '/downloads/pwa', stdio: 'ignore' });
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
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 320, height: 800, deviceScaleFactor: 2, mobile: true });
await cdp.send('Page.navigate', { url: `http://127.0.0.1:${SPORT}/#/farsh/2` });
await sleep(3000);
await cdp.ev(`(async () => { const d=document.querySelector('.wr-fdet-sh[data-bayt]'); if(d){ d.open=true; for(let i=0;i<40;i++){ await new Promise(r=>setTimeout(r,150)); const b=d.querySelector('.wr-sh-body'); if(b&&b.textContent.trim().length>40) break; } } return 1; })()`);
await sleep(500);
const m = await cdp.ev(`(() => {
  const box = document.querySelector('.wr-frow-shahid');
  const det = box.querySelector('.wr-fdet-sh');
  const p = box.querySelector('.wr-sh-t');
  const src = box.querySelector('.wr-babsh-s');
  const b = box.querySelector('.wr-babsh-b');
  const info = (el, name) => { if(!el) return { name, missing: true }; const cs=getComputedStyle(el); const r=el.getBoundingClientRect();
    return { name, cw: el.clientWidth, sw: el.scrollWidth, w: Math.round(r.width), left: Math.round(r.left), right: Math.round(r.right),
      ws: cs.whiteSpace, dir: cs.direction, minW: cs.minWidth, overflowX: cs.overflowX, flex: cs.flex, wordBreak: cs.wordBreak, ovWrap: cs.overflowWrap }; };
  return {
    viewport: { w: innerWidth, docSW: document.documentElement.scrollWidth, docCW: document.documentElement.clientWidth, bodySW: document.body.scrollWidth },
    dets: info(box.parentElement, 'wr-frow-dets'),
    box: info(box, 'wr-frow-shahid'),
    det: info(det, 'details'),
    p: info(p, 'wr-sh-t'),
    src: info(src, 'wr-babsh-s'),
    bayt: info(b, 'wr-babsh-b'),
  };
})()`);
console.log(JSON.stringify(m));
// صورة الكارت بعد الفتح
await cdp.ev(`(() => { const c=document.querySelector('.wr-frow-shahid'); window.scrollBy(0, c.getBoundingClientRect().top - 90); return 1; })()`);
await sleep(400);
const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync(process.argv[2] || '/downloads/measure_card.png', Buffer.from(shot.data, 'base64'));
chrome.kill(); server.kill(); process.exit(0);
