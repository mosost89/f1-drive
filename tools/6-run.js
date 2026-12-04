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
 const init=`(()=>{window.__autoGrid=true;let a=${seed}>>>0;Math.random=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
 const F=window.F1D;F.state.diff='pro';F.state.mode='race';F.state.laps=${laps};window.__log=[];
 const G=F.Game;${process.env.BOT?`window.__testInput=()=>{const P=G.player;if(!P.prof){P.prof=F.aiProfile(G.T,P.p);P.lane=0}return F.aiInput2(P,G.T,G,0.97)};`:''}${process.env.RIV?`window.Career.feudActive=()=>{const o={};'${process.env.RIV}'.split(',').forEach(c=>o[c]=1);return o};`:''}${process.env.RIV?`window.__rl=[];window.Radio.say=(t,o)=>{window.__rl.push(t);return true};`:''}G.start(F.trackById('${track}'),{session:'race'});return G.phase})()`;
 console.error('init',await ev(init));
 let ph;for(let i=0;i<4000;i++){ph=await ev(`(()=>{const G=window.F1D.Game;if(G.phase!=='go'&&G.phase!=='done'){for(let k=0;k<300;k++)G.update(1/30);}return G.phase})()`);if(ph==='go'||ph==='done')break}
 console.error('phase',ph);
 const t0=Date.now();let res=null;
 for(let i=0;i<20000;i++){const r=await ev(`(()=>{const G=window.F1D.Game;window.__skipping=true;try{for(let k=0;k<600&&G.phase==='go'&&G.running;k++){G.update(1/30);if(G.cars.every(c=>${IGN}c.dnf||c.finished||c.gone))break}}finally{window.__skipping=false}return G.cars.every(c=>c===G.player&&!0||c.dnf||c.finished||c.gone)?'end':G.phase})()`);if(r!=='go')break;if(Date.now()-t0>600000)break}
 if(process.env.RIV)await sleep(8500);
 res=await ev(`(()=>{const G=window.F1D.Game;const L=G.raceLaps();return JSON.stringify({rl:window.__rl||null,feud:G.feud,phase:G.phase,L,st:G.stS?{cover:G.stS.cover,offset:G.stS.offset,planB:G.stS.planB,extend:G.stS.extend,traffic:G.stS.traffic,sc:G.stS.sc}:null,pl:{lap:G.player.lap,dnf:!!G.player.dnf,grid:G.player.gridPos,fin:G.player.finishTime||null,pits:G.player.pitN||0},cars:G.cars.filter(c=>c!==G.player).map(c=>({code:c.code,grid:c.gridPos,dnf:!!c.dnf,lap:c.lap,fin:c.finishTime||null,pits:c.pitN||0,dmg:c.dmgStops||0,why:c.dnfWhy||null}))})})()`);
 console.log(res);ws.close();ch.kill();srv.close();process.exit(0);
})().catch(e=>{console.error('ERR',e.message);ch.kill();process.exit(1)});
