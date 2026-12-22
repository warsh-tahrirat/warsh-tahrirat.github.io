import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT=9369, profile='/tmp/shot-d2';
fs.rmSync(profile,{recursive:true,force:true});
const chrome=spawn('google-chrome',['--headless=new','--disable-gpu','--no-sandbox','--disable-dev-shm-usage',`--remote-debugging-port=${PORT}`,`--user-data-dir=${profile}`,'--window-size=430,1200'],{stdio:'ignore'});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
async function target(){for(let i=0;i<80;i++){try{const l=await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();const p=l.find(t=>t.type==='page');if(p)return p;}catch{}await sleep(250);}throw new Error('no target');}
class CDP{constructor(ws){this.ws=ws;this.id=0;this.w=new Map();}
static async connect(u){const ws=new WebSocket(u);await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});const c=new CDP(ws);ws.onmessage=(ev)=>{const m=JSON.parse(ev.data);if(m.id&&c.w.has(m.id)){const{resolve,reject}=c.w.get(m.id);c.w.delete(m.id);m.error?reject(new Error(JSON.stringify(m.error))):resolve(m.result);}};return c;}
send(method,params={}){const id=++this.id;this.ws.send(JSON.stringify({id,method,params}));return new Promise((resolve,reject)=>this.w.set(id,{resolve,reject}));}
async ev(e){const r=await this.send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value;}}
const t=await target();const cdp=await CDP.connect(t.webSocketDebuggerUrl);
await cdp.send('Page.enable');await cdp.send('Runtime.enable');
await cdp.send('Page.navigate',{url:'http://127.0.0.1:8931/index.html'});await sleep(6000);
for (const q of ['النار','الحمار','الدار']) {
  await cdp.ev(`location.hash='#/q/'+encodeURIComponent(${JSON.stringify(q)})`); await sleep(6000);
  const n = await cdp.ev(`(()=>{const r=document.getElementById('wr-results'); return r? r.querySelectorAll('.wr-ask-hit-link').length : -1;})()`);
  const hrefs = await cdp.ev(`(()=>{const r=document.getElementById('wr-results'); return r? [...r.querySelectorAll('.wr-ask-hit-link')].slice(0,4).map(a=>a.getAttribute('href')).join(' , ') : '';})()`);
  const secs = await cdp.ev(`(()=>{const r=document.getElementById('wr-results'); return r? [...r.querySelectorAll('h3')].map(h=>h.textContent).join(' | ') : '';})()`);
  console.log(q, '| links:', n, '|', hrefs, '| secs:', secs);
}
process.exit(0);
