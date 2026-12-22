import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 9361, profile = '/tmp/shot-live9';
fs.rmSync(profile, { recursive: true, force: true });
const chrome = spawn('google-chrome', ['--headless=new','--disable-gpu','--no-sandbox','--disable-dev-shm-usage',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=430,1200'], { stdio: 'ignore' });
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
await sleep(7000);
const clean = `(()=>{document.querySelectorAll('[class*=install],[class*=banner],[class*=toast],[class*=snack]').forEach(e=>e.style.display='none');return 1})()`;
await cdp.ev(clean);
const surah = process.argv[2] || '10';
const needle = process.argv[3] || '10_30';
const out = process.argv[4] || '/downloads/livecheck';
await cdp.ev(`location.hash="#/farsh/${surah}"`); await sleep(6000); await cdp.ev(clean);
const info = await cdp.ev(`(()=>{
  const cards=[...document.querySelectorAll('.wr-frow')];
  const norm=t=>(t||'').replace(/[\u064B-\u0652\u0670\u06D6-\u06ED]/g,'');
  const i=cards.findIndex(c=>norm(c.innerText).includes(norm('${needle}')));
  if(i<0) return JSON.stringify({found:false,n:cards.length,txt:cards.slice(0,3).map(c=>c.innerText.slice(0,80))});
  const c=cards[i]; const top=c.getBoundingClientRect().top+window.scrollY; window.scrollTo(0, Math.max(0, top-90));
  const im=[...c.querySelectorAll('img')][0];
  const b=im.getBoundingClientRect();
  return JSON.stringify({found:true,i,n:cards.length,text:c.innerText.slice(0,120),
    img:{src:im.getAttribute('src'),w:Math.round(b.width),h:Math.round(b.height),nw:im.naturalWidth,nh:im.naturalHeight,cls:im.className},
    cardH:Math.round(c.getBoundingClientRect().height), cardW:Math.round(c.getBoundingClientRect().width)});
})()`);
console.log(info);
await sleep(900);
const shot=await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
fs.writeFileSync(out+'.png',Buffer.from(shot.data,'base64'));
console.log('saved',out+'.png','vp', await cdp.ev('innerWidth+"x"+innerHeight'));
process.exit(0);
