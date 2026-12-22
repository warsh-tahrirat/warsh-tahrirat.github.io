import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 9356, profile = '/tmp/shot-live4';
fs.rmSync(profile, { recursive: true, force: true });
const chrome = spawn('google-chrome', ['--headless=new','--disable-gpu','--no-sandbox','--disable-dev-shm-usage',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=480,1400'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function target(){ for(let i=0;i<60;i++){ try{ const l=await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p=l.find(t=>t.type==='page'); if(p) return p; }catch{} await sleep(250);} throw new Error('no target'); }
class CDP{ constructor(ws){this.ws=ws;this.id=0;this.waiting=new Map();}
 static async connect(u){const ws=new WebSocket(u);await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});const c=new CDP(ws);
 ws.onmessage=(ev)=>{const m=JSON.parse(ev.data);if(m.id&&c.waiting.has(m.id)){const{resolve,reject}=c.waiting.get(m.id);c.waiting.delete(m.id);m.error?reject(new Error(JSON.stringify(m.error))):resolve(m.result);}};return c;}
 send(method,params={}){const id=++this.id;this.ws.send(JSON.stringify({id,method,params}));return new Promise((resolve,reject)=>this.waiting.set(id,{resolve,reject}));}
 async ev(expression){const r=await this.send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value;}}
const t=await target(); const cdp=await CDP.connect(t.webSocketDebuggerUrl);
await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
await cdp.send('Emulation.setDeviceMetricsOverride',{width:430,height:1400,deviceScaleFactor:2,mobile:true});
await cdp.send('Page.navigate',{url:'https://warsh-preview.surge.sh/index.html'});
await sleep(6500);
const clean = `(()=>{document.querySelectorAll('[class*=install],[class*=banner],[class*=toast],[class*=snack]').forEach(e=>e.style.display='none');return 1})()`;
await cdp.ev(clean);
console.log('inner:', await cdp.ev('innerWidth+"x"+innerHeight+" dpr"+devicePixelRatio'));
await cdp.ev('location.hash="#/farsh/6"'); await sleep(5500); await cdp.ev(clean);
async function shotIdx(idx,out){
  const rect = await cdp.ev(`(()=>{const c=[...document.querySelectorAll('.wr-frow')][${idx}]; if(!c) return null; c.scrollIntoView({block:'center'}); const r=c.getBoundingClientRect(); return JSON.stringify({x:r.x-6,y:r.y-6,w:r.width+12,h:r.height+12});})()`);
  if(!rect){console.log('no row',idx);return;}
  await sleep(600);
  const rr=JSON.parse(rect);
  const shot=await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,clip:{x:Math.max(0,rr.x),y:Math.max(0,rr.y),width:rr.w,height:rr.h,scale:2}});
  fs.writeFileSync(out,Buffer.from(shot.data,'base64'));
  console.log('saved',out,rr);
}
await shotIdx(2,'/downloads/live_1_shahid.png');
await shotIdx(4,'/downloads/live_2_nobayt.png');
const clicked=await cdp.ev(`(()=>{const cards=[...document.querySelectorAll('.wr-frow')]; for(const c of cards){const a=[...c.querySelectorAll('a,button')].find(x=>/افتح صفحة/.test(x.textContent||'')); if(a){a.click(); return a.textContent.trim();} } return null;})()`);
console.log('clicked:',clicked);
await sleep(5500); await cdp.ev(clean);
const shot3=await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,clip:{x:0,y:0,width:430,height:1000,scale:2}});
fs.writeFileSync('/downloads/live_3_reader.png',Buffer.from(shot3.data,'base64'));
console.log('reader saved', await cdp.ev('location.hash'));
process.exit(0);
