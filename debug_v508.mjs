import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 9353, profile = '/tmp/dbg-v508';
fs.rmSync(profile, { recursive: true, force: true });
const server = spawn('python3', ['-m', 'http.server', '8783', '--bind', '127.0.0.1'], { cwd: '/downloads/pwa', stdio: 'ignore' });
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=430,1400', 'about:blank'], { stdio: 'ignore' });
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
await cdp.send('Page.navigate', { url: 'http://127.0.0.1:8783/#/farsh/2' });
await sleep(3000);
const out = await cdp.ev(`(() => {
  const s = document.querySelector('.wr-frow-shahid .wr-babsh-s');
  if (!s) return { err: 'no src element' };
  const cs = getComputedStyle(s);
  const parent = s.parentElement;
  const rules = [...document.styleSheets].flatMap(sh => { try { return [...sh.cssRules]; } catch { return []; } })
     .filter(r => r.selectorText && /wr-babsh-s/.test(r.selectorText)).map(r => r.selectorText + ' { ' + r.style.cssText + ' }');
  const reqs = performance.getEntriesByType('resource').map(r => r.name).filter(n => /wafi_groups/.test(n));
  return { display: cs.display, height: s.offsetHeight, textLen: s.textContent.trim().length,
    parentClass: parent.className, html: s.outerHTML.slice(0, 200), rules, reqs,
    lazyOpenCount: [...document.querySelectorAll('.wr-fdet-sh[data-bayt]')].filter(d => d.open).length,
    firstLazyOpenText: (document.querySelector('.wr-fdet-sh[data-bayt][open]') || {}).outerHTML?.slice(0, 160) || null };
})()`);
console.log(JSON.stringify(out, null, 1));
chrome.kill(); server.kill(); process.exit(0);
