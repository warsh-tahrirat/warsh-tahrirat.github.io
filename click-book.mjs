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

await cdp.ev(`location.hash="#/farsh/6"`);
await sleep(4000);
const found = await cdp.ev(`(()=>{
  const cs=[...document.querySelectorAll('.wr-frow')];
  const c=cs.find(x=>((x.querySelector('.wr-frow-v')||{}).textContent||'').trim()==='الآية ١٠');
  if(!c) return 'NOT FOUND';
  const a=c.querySelector('a.wr-action');
  return JSON.stringify({card:(c.innerText||'').slice(0,60), href:a?a.getAttribute('href'):null, page:(c.querySelector('.wr-frow-p')||{}).textContent});
})()`);
console.log('CARD:', found);
await cdp.ev(`(()=>{const cs=[...document.querySelectorAll('.wr-frow')];const c=cs.find(x=>((x.querySelector('.wr-frow-v')||{}).textContent||'').trim()==='الآية ١٠');c.querySelector('a.wr-action').click();return 1;})()`);
await sleep(9000);
console.log('hash:', await cdp.ev('location.hash'));
console.log('note:', await cdp.ev('(document.getElementById("wr-pdfnote")||{}).textContent'));
console.log('pageInput:', await cdp.ev('(document.getElementById("wr-pdf-page")||{}).value'));
console.log('total:', await cdp.ev('(document.getElementById("wr-pdf-total")||{}).textContent'));
console.log('canvas:', await cdp.ev('(()=>{const c=document.getElementById("wr-pdfcanvas");return c?c.width+"x"+c.height:"NONE";})()'));
await cdp.send('Page.captureScreenshot',{format:'png'}).then(s=>fs.writeFileSync('/downloads/zoom/reader_p10.png',Buffer.from(s.data,'base64')));
await cdp.ev('document.getElementById("wr-pdf-next").click()');
await sleep(3500);
console.log('after next pageInput:', await cdp.ev('(document.getElementById("wr-pdf-page")||{}).value'));
await cdp.send('Page.captureScreenshot',{format:'png'}).then(s=>fs.writeFileSync('/downloads/zoom/reader_next.png',Buffer.from(s.data,'base64')));
await cdp.ev('document.getElementById("wr-pdf-prev").click()');
await sleep(3500);
console.log('after prev pageInput:', await cdp.ev('(document.getElementById("wr-pdf-page")||{}).value'));
server.kill(); chrome.kill(); process.exit(0);
