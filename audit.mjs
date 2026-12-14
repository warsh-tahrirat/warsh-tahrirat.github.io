// Installability + service worker audit over the Chrome DevTools Protocol.
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const PORT = 9333;
const profile = '/tmp/pwa-cdp-profile';
fs.rmSync(profile, { recursive: true, force: true });

const server = spawn('python3', ['-m', 'http.server', '8765', '--bind', '127.0.0.1'], { cwd: '/downloads/pwa', stdio: 'ignore' });
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
    `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=390,900', 'about:blank'], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function listTargets() {
    for (let i = 0; i < 40; i++) {
        try {
            const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
            const list = await res.json();
            const page = list.find((t) => t.type === 'page');
            if (page) return page;
        } catch {}
        await sleep(250);
    }
    throw new Error('no devtools target');
}

class CDP {
    constructor(ws) { this.ws = ws; this.id = 0; this.waiting = new Map(); }
    static async connect(url) {
        const ws = new WebSocket(url);
        await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
        const cdp = new CDP(ws);
        ws.onmessage = (ev) => {
            const msg = JSON.parse(ev.data);
            if (msg.id && cdp.waiting.has(msg.id)) {
                const { resolve, reject } = cdp.waiting.get(msg.id);
                cdp.waiting.delete(msg.id);
                msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
            }
        };
        return cdp;
    }
    send(method, params = {}) {
        const id = ++this.id;
        this.ws.send(JSON.stringify({ id, method, params }));
        return new Promise((resolve, reject) => this.waiting.set(id, { resolve, reject }));
    }
    async evaluate(expression) {
        const r = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
        return r.result.value;
    }
}

const target = await listTargets();
const cdp = await CDP.connect(target.webSocketDebuggerUrl);
await cdp.send('Page.enable');
await cdp.send('Runtime.enable');

async function load(url) {
    await cdp.send('Page.navigate', { url });
    await sleep(2500);
}

console.log('--- first visit ---');
await load('http://127.0.0.1:8765/');
console.log('title:', await cdp.evaluate('document.title'));
console.log('sw registered:', await cdp.evaluate('navigator.serviceWorker.getRegistrations().then(r => r.length)'));
await cdp.evaluate('navigator.serviceWorker.ready.then(() => true)');

console.log('--- manifest ---');
const man = await cdp.send('Page.getAppManifest');
console.log('manifest url:', man.url);
console.log('manifest errors:', JSON.stringify(man.errors));
const parsed = JSON.parse(man.data);
console.log('name/short_name/dir/lang:', parsed.name, '|', parsed.short_name, '|', parsed.dir, '|', parsed.lang);
console.log('start_url/scope/display:', parsed.start_url, '|', parsed.scope, '|', parsed.display);
console.log('icons:', parsed.icons.map((i) => `${i.sizes} ${i.purpose || 'any'}`).join(', '));

console.log('--- icons actually load ---');
console.log(await cdp.evaluate(`Promise.all(${JSON.stringify(parsed.icons.map((i) => i.src))}.map(async (src) => {
  const r = await fetch(src); const b = await r.blob();
  return src + ' -> ' + r.status + ' ' + b.type + ' ' + b.size + 'b';
})).then(x => x.join('\\n'))`));

console.log('--- reload with server still up (SW should control) ---');
await load('http://127.0.0.1:8765/');
console.log('controller:', await cdp.evaluate('navigator.serviceWorker.controller && navigator.serviceWorker.controller.state'));
console.log('caches:', await cdp.evaluate(`caches.keys().then(async (keys) => {
  const out = [];
  for (const k of keys) { const c = await caches.open(k); const reqs = await c.keys(); out.push(k + ': ' + reqs.length + ' entries'); }
  return out.join(', ');
})`));

console.log('--- offline: stop server, reload ---');
server.kill();
await sleep(800);
await cdp.send('Network.enable').catch(() => {});
await cdp.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }).catch(() => {});
await load('http://127.0.0.1:8765/');
console.log('offline render, has search box:', await cdp.evaluate(`!!document.querySelector('input, .wr-ask-input, form')`));
console.log('offline body length:', await cdp.evaluate('document.body.innerText.length'));
const q = encodeURIComponent('التوسط مع الفتح');
await load('http://127.0.0.1:8765/#/q/' + q);
console.log('offline search hits:', await cdp.evaluate(`document.querySelectorAll('.wr-ask-hit-link').length`));
console.log('offline search summary:', await cdp.evaluate(`(document.body.innerText.match(/أقرب[^\\n]*/) || [''])[0]`));
await load('http://127.0.0.1:8765/#/t/t-laam');
console.log('offline topic route text length:', await cdp.evaluate('document.body.innerText.length'));

// fonts served from cache?
console.log('--- font + shell served offline ---');
console.log(await cdp.evaluate(`Promise.all(['./app.js','./style.css','./naskh.woff','./manifest.webmanifest'].map(async (u) => {
  const r = await fetch(u); return u + ' -> ' + r.status + ' ' + (await r.blob()).size + 'b';
})).then(x => x.join('\\n'))`));

console.log('--- install criteria summary ---');
console.log(await cdp.evaluate(`(async () => {
  const regs = await navigator.serviceWorker.getRegistrations();
  const hasFetchHandler = regs.length > 0;
  return JSON.stringify({ controlled: !!navigator.serviceWorker.controller, registrations: regs.length, swActive: regs.map(r => !!(r.active || r.installing || r.waiting)) });
})()`));

chrome.kill();
process.exit(0);
