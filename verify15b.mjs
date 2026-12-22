import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 9346, profile = '/tmp/shot-cdp15';
fs.rmSync(profile, { recursive: true, force: true });
const server = spawn('python3', ['-m','http.server','8779','--bind','127.0.0.1'], { cwd: '/downloads/pwa', stdio: 'ignore' });
const chrome = spawn('google-chrome', ['--headless=new','--disable-gpu','--no-sandbox','--disable-dev-shm-usage',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=430,1400', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function target(){ for(let i=0;i<40;i++){ try{ const l=await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p=l.find(t=>t.type==='page'); if(p) return p; }catch{} await sleep(250);} throw new Error('no target'); }
class CDP{ constructor(ws){this.ws=ws;this.id=0;this.waiting=new Map();}
 static async connect(u){const ws=new WebSocket(u);await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});const c=new CDP(ws);
 ws.onmessage=(ev)=>{const m=JSON.parse(ev.data);if(m.id&&c.waiting.has(m.id)){const{resolve,reject}=c.waiting.get(m.id);c.waiting.delete(m.id);m.error?reject(new Error(JSON.stringify(m.error))):resolve(m.result);}};return c;}
 send(method,params={}){const id=++this.id;this.ws.send(JSON.stringify({id,method,params}));return new Promise((resolve,reject)=>this.waiting.set(id,{resolve,reject}));}
 async ev(expression){const r=await this.send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value;}}
const t=await target(); const cdp=await CDP.connect(t.webSocketDebuggerUrl);
await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
await cdp.send('Page.navigate',{url:'http://127.0.0.1:8779/index.html'}); await sleep(3000);
await cdp.ev('location.hash="#/farsh/15"'); await sleep(4500);
const txt = await cdp.ev(`JSON.stringify([...document.querySelectorAll('.wr-frow')].slice(0,6).map(c=>c.innerText.replace(/\\n+/g,' | ').slice(0,420)))`);
console.log(txt);
await cdp.ev(`(()=>{const d=[...document.querySelectorAll('.wr-frow')][4].querySelector('details'); if(d) d.open=true; return 1;})()`);
await sleep(600);
const sh = await cdp.ev(`(()=>{const d=[...document.querySelectorAll('.wr-frow')][4].querySelector('details'); return d? d.innerText.slice(0,600):'NO DETAILS';})()`);
console.log('SHARH:', sh);
await cdp.ev(`(()=>{const c=[...document.querySelectorAll('.wr-frow')][4]; c.scrollIntoView(); return 1;})()`);
await sleep(500);
const shot = await cdp.send('Page.captureScreenshot',{format:'png'});
fs.writeFileSync('/downloads/hajr_8.png', Buffer.from(shot.data,'base64'));
server.kill(); chrome.kill(); process.exit(0);
