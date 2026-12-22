import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 9360, profile = '/tmp/shot-fin';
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
await sleep(6500);
const clean = `(()=>{document.querySelectorAll('[class*=install],[class*=banner],[class*=toast],[class*=snack]').forEach(e=>e.style.display='none');return 1})()`;
async function goto(hash){ await cdp.ev(`location.hash=${JSON.stringify(hash)}`); await sleep(5200); await cdp.ev(clean); }
async function cardByPredicate(js, out){
  const rect = await cdp.ev(`(()=>{const c=[...document.querySelectorAll('.wr-frow')].find(${js}); if(!c) return null;
     const top=c.getBoundingClientRect().top+window.scrollY; window.scrollTo(0, Math.max(0, top-70)); return 1;})()`);
  if(!rect){ console.log('NOT FOUND', out); return; }
  await sleep(800);
  const r = await cdp.ev(`(()=>{const c=[...document.querySelectorAll('.wr-frow')].find(${js}); const b=c.getBoundingClientRect(); return JSON.stringify({x:b.x,y:b.y,w:b.width,h:b.height});})()`);
  const shot=await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  fs.writeFileSync(out+'.full.png',Buffer.from(shot.data,'base64'));
  fs.writeFileSync(out+'.json', r);
  console.log('OK',out,r);
}
await goto('#/farsh/6');
await cardByPredicate(`c=>c.querySelector('.wr-frow-shahid') && /الآية ٤/.test(c.innerText)`, '/downloads/s_shahid');
await cardByPredicate(`c=>!!c.querySelector('.wr-nosh-s')`, '/downloads/s_nobayt');
// reader
const clicked=await cdp.ev(`(()=>{const cards=[...document.querySelectorAll('.wr-frow')]; for(const c of cards){const a=[...c.querySelectorAll('a,button')].find(x=>/افتح صفحة/.test(x.textContent||'')); if(a){a.click(); return a.textContent.trim();} } return null;})()`);
console.log('clicked',clicked);
await sleep(5500); await cdp.ev(clean);
const shot3=await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
fs.writeFileSync('/downloads/s_reader.full.png',Buffer.from(shot3.data,'base64'));
console.log('reader', await cdp.ev('location.hash'));
// 423 card
await goto('#/farsh/18');
const opened = await cdp.ev(`(()=>{const c=[...document.querySelectorAll('.wr-frow')].find(x=>{const s=x.querySelector('.wr-babsh-s'); return s && /٤٢٣/.test(s.textContent);}); if(!c) return null; const d=c.querySelector('details.wr-fdet-sh'); if(d) d.open=true; return 1;})()`);
console.log('opened423', opened);
await sleep(700);
await cardByPredicate(`c=>{const s=c.querySelector('.wr-babsh-s'); return s && /٤٢٣/.test(s.textContent);}`, '/downloads/s_423');
process.exit(0);
