// يفتح صفحة فرش سورة ٦، يتأكد من صندوق «لا بيت»، ويصوّر كارت واحد.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 9344, profile = '/tmp/shot-cdp';
fs.rmSync(profile, { recursive: true, force: true });
const server = spawn('python3', ['-m','http.server','8777','--bind','127.0.0.1'], { cwd: '/downloads/pwa', stdio: 'ignore' });
const chrome = spawn('google-chrome', ['--headless=new','--disable-gpu','--no-sandbox','--disable-dev-shm-usage',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=430,1400', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function target() {
  for (let i = 0; i < 40; i++) {
    try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = l.find(t => t.type === 'page'); if (p) return p; } catch {}
    await sleep(250);
  }
  throw new Error('no target');
}
class CDP {
  constructor(ws){ this.ws=ws; this.id=0; this.waiting=new Map(); }
  static async connect(u){ const ws=new WebSocket(u); await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;}); const c=new CDP(ws);
    ws.onmessage=(ev)=>{ const m=JSON.parse(ev.data); if(m.id&&c.waiting.has(m.id)){ const {resolve,reject}=c.waiting.get(m.id); c.waiting.delete(m.id); m.error?reject(new Error(JSON.stringify(m.error))):resolve(m.result);} }; return c; }
  send(method,params={}){ const id=++this.id; this.ws.send(JSON.stringify({id,method,params})); return new Promise((resolve,reject)=>this.waiting.set(id,{resolve,reject})); }
  async ev(expression){ const r=await this.send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true}); if(r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; }
}
const t = await target();
const cdp = await CDP.connect(t.webSocketDebuggerUrl);
await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
await cdp.send('Page.navigate', { url: 'http://127.0.0.1:8777/index.html' });
await sleep(3000);
console.log('HOME bodyLen:', await cdp.ev('document.body.innerText.length'));

const SURA=process.argv[2]||'7', VERSE=process.argv[3], OUT=process.argv[4];
await cdp.ev(`location.hash="#/farsh/${SURA}"`);
await sleep(4500);
const idx = await cdp.ev(`(()=>{const cs=[...document.querySelectorAll('.wr-frow')];const i=cs.findIndex(c=>((c.querySelector('.wr-frow-v')||{}).textContent||'').trim().endsWith('${VERSE}'));if(i<0)return -1;cs.forEach((c,k)=>{if(k!==i)c.style.display='none'});return i;})()`);
console.log('card index for verse',VERSE,'=',idx);
await sleep(600);
const s = await cdp.send('Page.captureScreenshot',{format:'png'});
fs.writeFileSync(OUT, Buffer.from(s.data,'base64'));
console.log('saved',OUT);
server.kill(); chrome.kill(); process.exit(0);
