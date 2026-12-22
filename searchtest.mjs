import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 9366, profile = '/tmp/shot-srch';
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
const q = process.argv[2] || 'سورة ٣ آية ١٠';
const out = process.argv[3] || '/downloads/search_hit';
await cdp.ev(`location.hash="#/ask"`); await sleep(2500);
const typed = await cdp.ev(`(()=>{const i=document.getElementById('wr-q'); if(!i) return 'no input';
  i.value=${JSON.stringify(q)}; i.dispatchEvent(new Event('input',{bubbles:true}));
  const b=document.getElementById('wr-go'); if(b) b.click(); return 'ok';})()`);
console.log('typed:', typed);
await sleep(3500);
const res = await cdp.ev(`(()=>{const r=document.getElementById('wr-results');
  if(!r) return 'no results container';
  const hits=[...r.querySelectorAll('.wr-ask-hit-link')].slice(0,6).map(a=>({href:a.getAttribute('href'), t:(a.innerText||'').replace(/\\s+/g,' ').slice(0,90)}));
  return JSON.stringify({n:r.querySelectorAll('.wr-ask-hit-link').length, hits});})()`);
console.log(res);
const shot=await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
fs.writeFileSync(out+'.png',Buffer.from(shot.data,'base64'));
console.log('saved', out+'.png');
process.exit(0);
