import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 9373, profile = '/tmp/sw-test', SPORT = 8804;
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
  constructor(ws) { this.ws = ws; this.id = 0; this.waiting = new Map(); this.events = []; }
  static async connect(u) { const ws = new WebSocket(u); await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; }); const c = new CDP(ws);
    ws.onmessage = ev => { const m = JSON.parse(ev.data);
      if (m.id && c.waiting.has(m.id)) { const { resolve, reject } = c.waiting.get(m.id); c.waiting.delete(m.id); m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result); }
      else if (m.method) c.events.push(m); };
    return c; }
  send(method, params = {}) { const id = ++this.id; this.ws.send(JSON.stringify({ id, method, params })); return new Promise((resolve, reject) => this.waiting.set(id, { resolve, reject })); }
  async ev(expression) { const r = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; }
}
const t = await target();
const cdp = await CDP.connect(t.webSocketDebuggerUrl);
await cdp.send('Page.enable'); await cdp.send('Runtime.enable'); await cdp.send('Network.enable');
await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 900, deviceScaleFactor: 2, mobile: true });
await cdp.send('Page.navigate', { url: `http://127.0.0.1:${SPORT}/` });
await sleep(6000);
const reg = await cdp.ev(`(async () => {
  const r = await navigator.serviceWorker.getRegistration();
  const cachesNames = await caches.keys();
  let cached = 0;
  if (cachesNames.length) { const c = await caches.open(cachesNames[0]); cached = (await c.keys()).length; }
  return { reg: !!r, active: r && r.active ? r.active.state : null, waiting: r && r.waiting ? r.waiting.state : null,
    caches: cachesNames, cachedEntries: cached,
    cards: document.querySelectorAll('.wr-frow').length };
})()`);
console.log('SW', JSON.stringify(reg));
const bad = cdp.events.filter(e => e.method === 'Network.responseReceived' && e.params.response.status >= 400).map(e => e.params.response.status + ' ' + e.params.response.url);
console.log('HTTP>=400:', bad.length); [...new Set(bad)].slice(0, 10).forEach(b => console.log('  ' + b));
// فحص كارت
await cdp.send('Page.navigate', { url: `http://127.0.0.1:${SPORT}/#/farsh/7` });
await sleep(4500);
const card = await cdp.ev(`(() => { const r=[...document.querySelectorAll('.wr-frow')].find(x=>/الآية ١٣٣/.test(x.textContent));
  return r? {found:true, txt:r.textContent.replace(/\\s+/g,' ').slice(0,120)} : {found:false}; })()`);
console.log('CARD', JSON.stringify(card));
chrome.kill(); server.kill(); process.exit(0);
