import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT=9377, profile='/tmp/shot-nav';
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
await cdp.send('Page.navigate',{url:'http://127.0.0.1:8931/index.html#/farsh/3'});
await sleep(9000);
// 1) expand test
const before = await cdp.ev(`(()=>{const d=document.querySelector('.wr-shahid2'); return d? JSON.stringify({open:d.open, h:Math.round(d.getBoundingClientRect().height)}) : 'none';})()`);
await cdp.ev(`(()=>{const s=document.querySelector('.wr-shahid2-sum'); if(s) s.click(); return 1;})()`);
await sleep(600);
const after = await cdp.ev(`(()=>{const d=document.querySelector('.wr-shahid2'); return d? JSON.stringify({open:d.open, h:Math.round(d.getBoundingClientRect().height), txt:(d.innerText||'').replace(/\\s+/g,' ').slice(0,80)}) : 'none';})()`);
console.log('expand before:', before, '| after:', after);
// 2) scroll then open a book page then go back
await cdp.ev(`window.scrollTo(0, 2600)`); await sleep(500);
const y1 = await cdp.ev('Math.round(window.scrollY)');
const link = await cdp.ev(`(()=>{const a=[...document.querySelectorAll('a.wr-action')].find(x=>/صفحة/.test(x.textContent||'')); if(!a) return ''; const h=a.getAttribute('href'); a.click(); return h;})()`);
await sleep(5000);
const y2 = await cdp.ev('Math.round(window.scrollY)');
const h2 = await cdp.ev('location.hash');
await cdp.ev('history.back()'); await sleep(6000);
const y3 = await cdp.ev('Math.round(window.scrollY)');
const h3 = await cdp.ev('location.hash');
console.log('nav: startY',y1,'| opened',link,'hash2',h2,'y2',y2,'| back hash',h3,'y3',y3);
process.exit(0);
