// usage: node run.js SITE_DIR PORT TRACK SEED LAPS  -> prints JSON result line
const {spawn}=require('child_process'),http=require('http'),fs=require('fs'),path=require('path');
const [,, dir, port, track, seed, laps]=process.argv;
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'};
const srv=http.createServer((q,s)=>{let p=path.join(dir,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){s.writeHead(404);s.end();return}s.writeHead(200,{'content-type':mime[path.extname(p)]||'application/octet-stream'});s.end(d)})}).listen(+port);
const dbg=+port+1000;
const ch=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--remote-debugging-port='+dbg,'--user-data-dir=/tmp/ud'+port,'--window-size=844,390','about:blank'],{stdio:'ignore'});
const IGN=process.env.BOT?'':'c===G.player||';const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 let ws;for(let i=0;i<50;i++){try{const l=await (await fetch(`http://127.0.0.1:${dbg}/json`)).json();const t=l.find(x=>x.type==='page');if(t){ws=new WebSocket(t.webSocketDebuggerUrl);break}}catch(e){}await sleep(300)}
 await new Promise(r=>ws.onopen=r);let id=0;const pend={};ws.onmessage=m=>{const j=JSON.parse(m.data);if(j.id&&pend[j.id]){pend[j.id](j);delete pend[j.id]}};
 const send=(method,params)=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
 const ev=async(expr)=>{const r=await send('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,600));return r.result.result.value};
 await send('Page.enable');await send('Page.navigate',{url:`http://127.0.0.1:${port}/index.html?t=${Date.now()}`});for(let i=0;i<120;i++){await sleep(1000);try{if(await ev('!!(window.F1D&&window.F1D.Game&&window.F1D.trackById)'))break}catch(e){}}await sleep(1500);

 const shot=async(f)=>{const r=await send('Page.captureScreenshot',{format:'png'});require('fs').writeFileSync(f,Buffer.from(r.result.data,'base64'))};
 await send('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:2,mobile:true});
 console.error(await ev(`(()=>{const C=window.Career;C.create('rookie');const set=(i,v)=>{const e=document.querySelector(i);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))};set('#cfName','Moshe');set('#cfCode','MOS');set('#cfNum','69');const n=document.querySelector('#cfNat');return document.querySelector('#cfMsg').innerText.slice(0,80)})()`));
 await ev(`(()=>{window.F1D.pickCountry=(a,cb)=>cb('US');const n=document.querySelector('#cfNat');if(n)n.click();document.querySelector('#cfGo').click()})()`);await sleep(1500);
 console.error(await ev(`(()=>{const k=JSON.parse(localStorage.getItem('career_season')||'null');return JSON.stringify({has:!!k,msg:(document.querySelector('#cfMsg')||{}).innerText})})()`));
 console.error(JSON.stringify(await ev(`JSON.stringify(window.Career._feudTest({NOR:[1,0,25]},1,[{key:'NOR',pos:3},{key:'ME',pos:5}]))`)).slice(0,200));
 await ev(`window.Career._feudTest({NOR:[2,1,10]},2,[{key:'NOR',pos:7},{key:'ME',pos:4}])`);
 await ev(`window.Career.hub()`);await sleep(800);await shot('/downloads/hub.png');
 await ev(`document.querySelector('#caInbox').click()`);await sleep(800);await shot('/downloads/inbox.png');
 ws.close();ch.kill();srv.close();process.exit(0);
})().catch(e=>{console.error('ERR',e.message);ch.kill();process.exit(1)});
