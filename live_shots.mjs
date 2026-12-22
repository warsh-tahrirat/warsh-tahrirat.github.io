import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 9350, profile = '/tmp/shot-live';
fs.rmSync(profile, { recursive: true, force: true });
const chrome = spawn('google-chrome', ['--headless=new','--disable-gpu','--no-sandbox','--disable-dev-shm-usage',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=430,1500', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function target(){ for(let i=0;i<60;i++){ try{ const l=await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p=l.find(t=>t.type==='page'); if(p) return p; }catch{} await sleep(250);} throw new Error('no target'); }
class CDP{ constructor(ws){this.ws=ws;this.id=0;this.waiting=new Map();}
 static async connect(u){const ws=new WebSocket(u);await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});const c=new CDP(ws);
 ws.onmessage=(ev)=>{const m=JSON.parse(ev.data);if(m.id&&c.waiting.has(m.id)){const{resolve,reject}=c.waiting.get(m.id);c.waiting.delete(m.id);m.error?reject(new Error(JSON.stringify(m.error))):resolve(m.result);}};return c;}
 send(method,params={}){const id=++this.id;this.ws.send(JSON.stringify({id,method,params}));return new Promise((resolve,reject)=>this.waiting.set(id,{resolve,reject}));}
 async ev(expression){const r=await this.send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value;}}
const t=await target(); const cdp=await CDP.connect(t.webSocketDebuggerUrl);
await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
await cdp.send('Page.navigate',{url:'https://warsh-preview.surge.sh/index.html'});
await sleep(6000);
console.log('title:', await cdp.ev('document.title'));
console.log('sw:', await cdp.ev('navigator.serviceWorker.controller ? "controlled" : "none"'));
// dismiss any install/banner
await cdp.ev(`(()=>{document.querySelectorAll('[class*=install],[class*=banner],[class*=toast]').forEach(e=>{e.style.display='none'});return 1})()`);
await cdp.ev('location.hash="#/farsh/2"'); await sleep(5000);
const info = await cdp.ev(`JSON.stringify([...document.querySelectorAll('.wr-frow')].slice(0,12).map((c,i)=>({i, t:c.innerText.replace(/\\n+/g,' | ').slice(0,140)})))`);
console.log('ROWS2:', info);
server_kill: ;
process.exit(0);
