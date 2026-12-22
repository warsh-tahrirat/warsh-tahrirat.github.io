import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 9369, profile = '/tmp/shot-anfal', SPORT = 8803;
fs.rmSync(profile, { recursive: true, force: true });
const server = spawn('python3', ['-m', 'http.server', String(SPORT), '--bind', '127.0.0.1'], { cwd: '/downloads/pwa', stdio: 'ignore' });
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=390,1000', 'about:blank'], { stdio: 'ignore' });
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
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 1000, deviceScaleFactor: 2, mobile: true });
await cdp.send('Page.navigate', { url: `http://127.0.0.1:${SPORT}/#/farsh/8` });
await sleep(4000);
const info = await cdp.ev(`(() => {
  const rows=[...document.querySelectorAll('.wr-frow')];
  const pick=(v,re)=>rows.find(x=>new RegExp('الآية '+v).test(x.textContent) && re.test(x.textContent));
  const txt=el=>el?el.textContent.replace(/\\s+/g,' ').slice(0,340):null;
  const a16=pick('١٦',/إبدال الهمزة ياءً/);
  const a48=pick('٤٨',/فتح الياء/);
  if(a16) a16.scrollIntoView({block:'center'});
  return {r16:txt(a16), r48:txt(a48), rows:rows.length};
})()`);
console.log(JSON.stringify(info, null, 1));
await sleep(600);
const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync('/downloads/v509_anfal_16.png', Buffer.from(shot.data, 'base64'));
chrome.kill(); server.kill(); process.exit(0);
