// فحص v508: سطر المصدر ظاهر، الشرح مقفول ومش بيتحمّل غير بالضغط، ومفيش div فاضي.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 9355, profile = '/tmp/shot-v508b';
fs.rmSync(profile, { recursive: true, force: true });
const server = spawn('python3', ['-m', 'http.server', '8791', '--bind', '127.0.0.1'], { cwd: '/downloads/pwa', stdio: 'ignore' });
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=430,1400', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function target() {
  for (let i = 0; i < 60; i++) {
    try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = l.find(t => t.type === 'page'); if (p) return p; } catch {}
    await sleep(250);
  }
  throw new Error('no target');
}
class CDP {
  constructor(ws) { this.ws = ws; this.id = 0; this.waiting = new Map(); }
  static async connect(u) {
    const ws = new WebSocket(u);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    const c = new CDP(ws);
    ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && c.waiting.has(m.id)) { const { resolve, reject } = c.waiting.get(m.id); c.waiting.delete(m.id); m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result); } };
    return c;
  }
  send(method, params = {}) { const id = ++this.id; this.ws.send(JSON.stringify({ id, method, params })); return new Promise((resolve, reject) => this.waiting.set(id, { resolve, reject })); }
  async ev(expression) { const r = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; }
}
const t = await target();
const cdp = await CDP.connect(t.webSocketDebuggerUrl);
await cdp.send('Page.enable');
await cdp.send('Runtime.enable');
await cdp.send('Page.navigate', { url: 'http://127.0.0.1:8791/#/farsh/2' });
await sleep(3500);

const before = await cdp.ev(`(() => {
  const srcs = [...document.querySelectorAll('.wr-frow-shahid .wr-babsh-s')];
  const vis = srcs.filter(e => e.offsetHeight > 0).length;
  const lazies = [...document.querySelectorAll('.wr-fdet-sh[data-bayt]')];
  const opened = lazies.filter(d => d.open).length;
  const emptyB = [...document.querySelectorAll('.wr-frow-shahid .wr-babsh-b')].filter(e => !e.textContent.trim()).length;
  const reqs = performance.getEntriesByType('resource').map(r => r.name).filter(n => /wafi_groups/.test(n));
  return { shahidBoxes: srcs.length, srcVisible: vis, lazyBoxes: lazies.length, lazyOpen: opened, emptyBaytDivs: emptyB, groupsRequests: reqs.length, pageHeight: document.documentElement.scrollHeight };
})()`);
console.log('BEFORE', JSON.stringify(before));

// افتح أول صندوق شرح
const opened = await cdp.ev(`(async () => {
  const d = document.querySelector('.wr-fdet-sh[data-bayt]');
  if (!d) return 'no lazy box';
  d.open = true;
  for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 200)); const b = d.querySelector('.wr-sh-body'); if (b && b.textContent.trim().length > 40) break; }
  const b = d.querySelector('.wr-sh-body');
  const reqs = performance.getEntriesByType('resource').map(r => r.name).filter(n => /wafi_groups/.test(n));
  return { bayt: d.dataset.bayt, summary: d.querySelector('summary').textContent, bodyLen: b ? b.textContent.trim().length : 0, groupsRequests: reqs.length, sample: b ? b.textContent.trim().slice(0, 90) : '' };
})()`);
console.log('AFTER-CLICK', JSON.stringify(opened));

const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync('/downloads/v508_farsh2.png', Buffer.from(shot.data, 'base64'));

// كارت من صفوف نور النافع (بدون s2) — نتأكد مفيش div فاضي
await cdp.send('Page.navigate', { url: 'http://127.0.0.1:8791/#/farsh/28' });
await sleep(2500);
const nn = await cdp.ev(`(() => {
  const cards = [...document.querySelectorAll('.wr-frow-shahid')];
  const emptyB = cards.filter(c => [...c.querySelectorAll('.wr-babsh-b')].some(e => !e.textContent.trim())).length;
  const firstSrc = (cards[0] && cards[0].querySelector('.wr-babsh-s')) ? { text: cards[0].querySelector('.wr-babsh-s').textContent.slice(0, 80), h: cards[0].querySelector('.wr-babsh-s').offsetHeight } : null;
  return { cards: cards.length, withEmptyBaytDiv: emptyB, firstSrc };
})()`);
console.log('SURAH28', JSON.stringify(nn));

chrome.kill(); server.kill();
process.exit(0);
