import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT=9362, profile='/tmp/shot-bk';
fs.rmSync(profile,{recursive:true,force:true});
const server=spawn('python3',['-m','http.server','8791','--bind','127.0.0.1'],{cwd:'/downloads/pwa',stdio:'ignore'});
const chrome=spawn('google-chrome',['--headless=new','--disable-gpu','--no-sandbox','--disable-dev-shm-usage',`--remote-debugging-port=${PORT}`,`--user-data-dir=${profile}`,'--window-size=430,1000'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function target(){for(let i=0;i<60;i++){try{const l=await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();const p=l.find(t=>t.type==='page');if(p)return p;}catch{}await sleep(250);}throw new Error('no target');}
class CDP{constructor(ws){this.ws=ws;this.id=0;this.waiting=new Map();}
 static async connect(u){const ws=new WebSocket(u);await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});const c=new CDP(ws);
 ws.onmessage=(ev)=>{const m=JSON.parse(ev.data);if(m.id&&c.waiting.has(m.id)){const{resolve,reject}=c.waiting.get(m.id);c.waiting.delete(m.id);m.error?reject(new Error(JSON.stringify(m.error))):resolve(m.result);}};return c;}
 send(m,p={}){const id=++this.id;this.ws.send(JSON.stringify({id,method:m,params:p}));return new Promise((resolve,reject)=>this.waiting.set(id,{resolve,reject}));}
 async ev(e){const r=await this.send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value;}}
const t=await target();const cdp=await CDP.connect(t.webSocketDebuggerUrl);
await cdp.send('Page.enable');await cdp.send('Runtime.enable');
await cdp.send('Page.navigate',{url:'https://warsh-preview.surge.sh/index.html#/book/thamar?p=129'});
await sleep(5000);
console.log('img src:', await cdp.ev('(document.getElementById("wr-pdfcanvas")||{}).getAttribute ? document.getElementById("wr-pdfcanvas").getAttribute("src") : "none"'));
console.log('natural:', await cdp.ev('(()=>{const i=document.getElementById("wr-pdfcanvas"); return i? i.width+"x"+i.height : "none";})()'));
console.log('total:', await cdp.ev('(document.getElementById("wr-pdf-total")||{}).textContent'));
const shot=await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
fs.writeFileSync('/downloads/book_after.png',Buffer.from(shot.data,'base64'));
server.kill();chrome.kill();process.exit(0);
