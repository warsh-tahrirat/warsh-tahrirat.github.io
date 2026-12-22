import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT=9355, profile='/tmp/err-cdp';
fs.rmSync(profile,{recursive:true,force:true});
const server=spawn('python3',['-m','http.server','8778','--bind','127.0.0.1'],{cwd:'/downloads/pwa',stdio:'ignore'});
const chrome=spawn('google-chrome',['--headless=new','--disable-gpu','--no-sandbox','--disable-dev-shm-usage',`--remote-debugging-port=${PORT}`,`--user-data-dir=${profile}`,'--window-size=430,900','about:blank'],{stdio:'ignore'});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
async function target(){for(let i=0;i<40;i++){try{const l=await(await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();const p=l.find(t=>t.type==='page');if(p)return p;}catch{}await sleep(250);}throw new Error('no target');}
const t=await target();
const ws=new WebSocket(t.webSocketDebuggerUrl);
await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
let id=0;const wait=new Map();
ws.onmessage=(ev)=>{const m=JSON.parse(ev.data);
  if(m.method==='Log.entryAdded') console.log('LOG:', m.params.entry.level, (m.params.entry.text||'').slice(0,300));
  if(m.method==='Runtime.exceptionThrown'){const d=m.params.exceptionDetails;console.log('EXC:', ((d.exception||{}).description||d.text||'').slice(0,400));}
  if(m.id&&wait.has(m.id)){const {resolve}=wait.get(m.id);wait.delete(m.id);resolve(m.result);}};
const send=(method,params={})=>{const i=++id;ws.send(JSON.stringify({id:i,method,params}));return new Promise(r=>wait.set(i,{resolve:r}));};
await send('Log.enable'); await send('Runtime.enable'); await send('Page.enable');
await send('Page.navigate',{url:'http://127.0.0.1:8778/index.html'});
await sleep(4000);
server.kill();chrome.kill();process.exit(0);
