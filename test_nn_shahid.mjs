import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 9369, profile = '/tmp/nntest', SPORT = 8803;
const DIR = '/tmp/pwa_nntest';
fs.rmSync(DIR, { recursive: true, force: true });
fs.cpSync('/downloads/pwa', DIR, { recursive: true });
// نختار صف «لا بيت» في البقرة ونحط له شاهد نور النافع تجريبيًا
let targetFile = null, nb0 = null;
for (const f of fs.readdirSync(DIR + '/assets/farsh').filter(x => /^s\d+\.json$/.test(x))) {
  const arr = JSON.parse(fs.readFileSync(DIR + '/assets/farsh/' + f, 'utf8'));
  const hit = arr.find(r => r.nobayt === true);
  if (hit) { targetFile = f; nb0 = hit; break; }
}
if (!nb0) { console.log('no nobayt row anywhere'); process.exit(1); }
const p = DIR + '/assets/farsh/' + targetFile;
const d = JSON.parse(fs.readFileSync(p, 'utf8'));
const nb = d.find(r => r.nobayt === true);
nb.sh = { s1: 'كسر الهاء بدون صلة', s2: '', src: 'نور النافع، ص٤١٨ — جدول فرش (بدون رقم بيت)' };
fs.writeFileSync(p, JSON.stringify(d, null, 1), 'utf8');
console.log('test row: ' + targetFile + ' v' + nb.v + ' | rule: ' + nb.r + ' | had nobayt: true');

const server = spawn('python3', ['-m', 'http.server', String(SPORT), '--bind', '127.0.0.1'], { cwd: DIR, stdio: 'ignore' });
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=390,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function target() {
  for (let i = 0; i < 60; i++) { try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const pg = l.find(t => t.type === 'page'); if (pg) return pg; } catch {} await sleep(250); }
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
const surahNo = +targetFile.match(/\d+/)[0];
await cdp.send('Page.navigate', { url: `http://127.0.0.1:${SPORT}/#/farsh/${surahNo}` });
await sleep(3000);
const out = await cdp.ev(`(() => {
  const rows=[...document.querySelectorAll('.wr-frow')];
  const hit=rows.find(r=>/نور النافع، ص٤١٨/.test(r.textContent));
  if(!hit) return {found:false};
  const box=hit.querySelector('.wr-frow-shahid');
  const src=box?box.querySelector('.wr-babsh-s'):null;
  hit.scrollIntoView({block:'center'});
  return {found:true, hasBox:!!box, text:box?box.textContent.replace(/\\s+/g,' ').slice(0,140):'', srcVisible: src? src.offsetHeight>0 : false,
    nobaytBoxInRow: !!hit.querySelector('.wr-nosh')};
})()`);
console.log(JSON.stringify(out));
await sleep(400);
const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync('/downloads/nn_shahid_test.png', Buffer.from(shot.data, 'base64'));
chrome.kill(); server.kill();
fs.rmSync(DIR, { recursive: true, force: true });
process.exit(0);
