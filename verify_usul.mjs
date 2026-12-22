import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 9359, profile = '/tmp/dbg-usul', SPORT = 8795;
fs.rmSync(profile, { recursive: true, force: true });
const server = spawn('python3', ['-m', 'http.server', String(SPORT), '--bind', '127.0.0.1'], { cwd: '/downloads/pwa', stdio: 'ignore' });
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=430,1000', 'about:blank'], { stdio: 'ignore' });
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
for (const route of ['#/usul/haa', '#/usul/amala2']) {
  await cdp.send('Page.navigate', { url: `http://127.0.0.1:${SPORT}/${route}` });
  await sleep(2500);
  const r = await cdp.ev(`(async () => {
    const boxes=[...document.querySelectorAll('details.wr-babsh')];
    const lazy=boxes.filter(d=>d.dataset.bayt);
    const open0=lazy.filter(d=>d.open).length;
    const req0=performance.getEntriesByType('resource').filter(r=>/wafi_groups/.test(r.name)).length;
    let filled='none';
    if(lazy[0]){ lazy[0].open=true; for(let i=0;i<40;i++){ await new Promise(r=>setTimeout(r,200)); const b=lazy[0].querySelector('.wr-babsh-sh'); if(b&&b.textContent.trim().length>60){filled=b.textContent.trim().slice(0,60);break;} } }
    const srcVis=[...document.querySelectorAll('.wr-babsh-s')].filter(e=>e.offsetHeight>0).length;
    const req1=performance.getEntriesByType('resource').filter(r=>/wafi_groups/.test(r.name)).length;
    return { boxes:boxes.length, lazy:lazy.length, openAtLoad:open0, reqBeforeClick:req0, reqAfterClick:req1, srcVisible:srcVis, filled };
  })()`);
  console.log(route, JSON.stringify(r));
}
chrome.kill(); server.kill(); process.exit(0);
