import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 9367, profile = '/tmp/shot-dbg';
fs.rmSync(profile, { recursive: true, force: true });
const chrome = spawn('google-chrome', ['--headless=new','--disable-gpu','--no-sandbox','--disable-dev-shm-usage',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=430,1200'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function target(){ for(let i=0;i<80;i++){ try{ const l=await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p=l.find(t=>t.type==='page'); if(p) return p; }catch{} await sleep(250);} throw new Error('no target'); }
class CDP{ constructor(ws){this.ws=ws;this.id=0;this.waiting=new Map();}
 static async connect(u){const ws=new WebSocket(u);await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});const c=new CDP(ws);
 ws.onmessage=(ev)=>{const m=JSON.parse(ev.data);if(m.id&&c.waiting.has(m.id)){const{resolve,reject}=c.waiting.get(m.id);c.waiting.delete(m.id);m.error?reject(new Error(JSON.stringify(m.error))):resolve(m.result);}};return c;}
 send(method,params={}){const id=++this.id;this.ws.send(JSON.stringify({id,method,params}));return new Promise((resolve,reject)=>this.waiting.set(id,{resolve,reject}));}
 async ev(expression){const r=await this.send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value;}}
const t=await target(); const cdp=await CDP.connect(t.webSocketDebuggerUrl);
await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
await cdp.send('Page.navigate',{url:'http://127.0.0.1:8931/index.html'});
await sleep(7000);
const q = process.argv[2] || 'النار';
const out = await cdp.ev(`(async()=>{
  const r = await fetch('assets/farsh_index.json');
  const idx = await r.json();
  const norm = t => (t||'').replace(/[\\u064B-\\u0652\\u0670\\u06D6-\\u06ED\\u0640]/g,'').replace(/\\s+/g,' ').trim();
  const main = norm(${JSON.stringify(q)});
  const hits = idx.filter(([s,a,rl,w]) => norm(rl + ' ' + w).includes(main));
  return JSON.stringify({total: idx.length, matches: hits.length, sample: hits.slice(0,4)});
})()`);
console.log('index check:', out);
await cdp.ev(`location.hash="#/ask"`); await sleep(2500);
await cdp.ev(`(()=>{const i=document.getElementById('wr-q'); i.value=${JSON.stringify(q)}; i.dispatchEvent(new Event('input',{bubbles:true}));
  i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',keyCode:13,bubbles:true}));
  const b=document.getElementById('wr-go'); if(b) b.click(); return 1;})()`);
await sleep(9000);
const res = await cdp.ev(`(()=>{const r=document.getElementById('wr-results');
  const hits=[...r.querySelectorAll('.wr-ask-hit-link')].slice(0,8).map(a=>({href:a.getAttribute('href'), t:(a.innerText||'').replace(/\\s+/g,' ').slice(0,70)}));
  return JSON.stringify({n:hits.length, hits});})()`);
console.log('ui:', res);
const shot=await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
fs.writeFileSync('/downloads/search_dbg.png',Buffer.from(shot.data,'base64'));
process.exit(0);
