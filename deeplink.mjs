import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT=9375, profile='/tmp/shot-dl';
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
await cdp.send('Page.navigate',{url:'http://127.0.0.1:8931/index.html#/farsh/3?v=10'});
await sleep(9000);
console.log('hit cards:', await cdp.ev(`document.querySelectorAll('.wr-frow-hit').length`));
console.log('scrollY:', await cdp.ev('Math.round(window.scrollY)'));
console.log('hit top:', await cdp.ev(`(()=>{const h=document.querySelector('.wr-frow-hit'); return h?Math.round(h.getBoundingClientRect().top):-1;})()`));
const shot=await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
fs.writeFileSync('/downloads/deeplink.png',Buffer.from(shot.data,'base64'));
process.exit(0);
