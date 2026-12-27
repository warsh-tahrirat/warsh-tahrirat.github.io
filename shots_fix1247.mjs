import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT=9371, profile='/tmp/shot-fix1247';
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
await cdp.send('Page.navigate',{url:'https://warsh-preview.surge.sh/index.html'});
await sleep(7000);
const clean=`(()=>{document.querySelectorAll('[class*=install],[class*=banner],[class*=toast],[class*=snack]').forEach(e=>e.style.display='none');return 1})()`;
await cdp.ev(clean);
const job=[['92','92_p334_16.webp','/downloads/fix_92_18'],['92','92_20.webp','/downloads/fix_92_20'],['93','93_4.webp','/downloads/fix_93_4'],['104','104_8.webp','/downloads/fix_104_8']];
let cur=null;
for(const [s,needle,out] of job){
  if(cur!==s){ await cdp.ev(`location.hash="#/farsh/${s}"`); await sleep(6000); await cdp.ev(clean); cur=s; }
  const idx=await cdp.ev(`(()=>{const rows=[...document.querySelectorAll('[class*=wr-frow]')]; console.log(rows.length); for(let i=0;i<rows.length;i++){ const im=rows[i].querySelector('img'); if(im && (im.getAttribute('src')||'').includes(${JSON.stringify(needle)})) return i;} return -1;})()`);
  console.log('rows',await cdp.ev(`document.querySelectorAll('[class*=wr-frow]').length`),'imgs',await cdp.ev(`document.querySelectorAll('[class*=wr-frow] img').length`));
  if(idx<0){ console.log(out,'NOT FOUND'); continue; }
  await cdp.ev(`(()=>{const c=[...document.querySelectorAll('.wr-frow')][${idx}]; const top=c.getBoundingClientRect().top+window.scrollY; window.scrollTo(0,Math.max(0,top-90)); return 1})()`);
  await sleep(900);
  const r=await cdp.ev(`(()=>{const c=[...document.querySelectorAll('.wr-frow')][${idx}]; const b=c.getBoundingClientRect(); return JSON.stringify({idx:${idx},x:Math.round(b.x),y:Math.round(b.y),w:Math.round(b.width),h:Math.round(b.height),txt:(c.textContent||'').slice(0,90)});})()`);
  const shot=await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  fs.writeFileSync(out+'.png',Buffer.from(shot.data,'base64'));
  console.log(out,r);
}
process.exit(0);
