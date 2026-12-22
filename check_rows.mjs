import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 9363, profile = '/tmp/shot-chk';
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
const targets = JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
for (const [sura, verse] of targets) {
  await cdp.ev(`location.hash="#/farsh/${sura}"`); await sleep(3000);
  const txt = await cdp.ev(`(()=>{
    const norm=t=>(t||'').replace(/\\s+/g,' ').trim();
    const ar=n=>String(n).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
    const cards=[...document.querySelectorAll('.wr-frow')];
    const hit=cards.find(c=>{const m=norm(c.innerText).match(/^الآية\\s+(\\S+)/); return m && m[1]===ar(${verse});});
    if(!hit) return 'NOT FOUND';
    const sh=[...hit.querySelectorAll('.wr-frow-shahid')].map(x=>norm(x.innerText).slice(0,240));
    const chip=norm((hit.querySelector('.wr-rule-badge')||{}).innerText||'');
    return JSON.stringify({chip, sh});
  })()`);
  console.log(sura+'/'+verse, txt);
}
process.exit(0);
