import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 9372, profile = '/tmp/live-img';
fs.rmSync(profile, { recursive: true, force: true });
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
const BASE = 'https://warsh-preview.surge.sh';
const t = await target();
const cdp = await CDP.connect(t.webSocketDebuggerUrl);
await cdp.send('Page.enable'); await cdp.send('Runtime.enable'); await cdp.send('Network.enable');
await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 900, deviceScaleFactor: 2, mobile: true });

await cdp.send('Page.navigate', { url: `${BASE}/#/farsh/7` });
await sleep(5000);
// صور الآيات ١٣٢–١٣٤ قبل الاستنى
const probe = `(() => {
  const rows=[...document.querySelectorAll('.wr-frow')];
  const sel=[rows.find(r=>/الآية ١٣٢/.test(r.textContent)),rows.find(r=>/الآية ١٣٣/.test(r.textContent)),rows.find(r=>/الآية ١٣٤/.test(r.textContent))].filter(Boolean);
  sel[0] && sel[0].scrollIntoView({block:'center'});
  return sel.map(r=>{ const imgs=[...r.querySelectorAll('img')];
    return { verse:(r.textContent.match(/الآية [٠-٩]+/)||[''])[0], imgs:imgs.length,
      ok:imgs.filter(i=>i.complete&&i.naturalWidth>0).length,
      srcs:imgs.map(i=>i.getAttribute('src')) }; });
})()`;
console.log('BEFORE WAIT', JSON.stringify(await cdp.ev(probe)));
await sleep(3500);
console.log('AFTER WAIT ', JSON.stringify(await cdp.ev(probe)));
await sleep(300);
const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync('/downloads/live_araf_132_134.png', Buffer.from(shot.data, 'base64'));

// طلبات فاشلة
const fails = cdp.events.filter(e => e.method === 'Network.responseReceived' && e.params.response.status >= 400)
  .map(e => e.params.response.status + ' ' + e.params.response.url);
console.log('HTTP >=400:', fails.length);
fails.slice(0, 20).forEach(f => console.log('  ' + f));

// البقرة
await cdp.send('Page.navigate', { url: `${BASE}/#/farsh/2` });
await sleep(4500);
const baq = await cdp.ev(`(() => {
  const rows=[...document.querySelectorAll('.wr-frow')];
  rows[0] && rows[0].scrollIntoView({block:'start'});
  return { rows:rows.length, imgs:document.querySelectorAll('.wr-frow img').length,
    broken:[...document.querySelectorAll('.wr-frow img')].filter(i=>i.complete&&i.naturalWidth===0).length,
    pending:[...document.querySelectorAll('.wr-frow img')].filter(i=>!i.complete).length };
})()`);
console.log('BAQARA', JSON.stringify(baq));
await sleep(2500);
const baq2 = await cdp.ev(`(() => ({ broken:[...document.querySelectorAll('.wr-frow img')].filter(i=>i.complete&&i.naturalWidth===0).length,
  pending:[...document.querySelectorAll('.wr-frow img')].filter(i=>!i.complete).length }))()`);
console.log('BAQARA+2.5s', JSON.stringify(baq2));
const fails2 = cdp.events.filter(e => e.method === 'Network.responseReceived' && e.params.response.status >= 400)
  .map(e => e.params.response.status + ' ' + e.params.response.url);
console.log('HTTP >=400 total:', fails2.length);
[...new Set(fails2)].slice(0, 20).forEach(f => console.log('  ' + f));
chrome.kill(); process.exit(0);
