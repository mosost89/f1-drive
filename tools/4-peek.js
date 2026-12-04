(async()=>{const l=await (await fetch(`http://127.0.0.1:${process.argv[2]}/json`)).json();const ws=new WebSocket(l.find(x=>x.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
ws.onmessage=m=>{console.log(JSON.parse(m.data).result.result.value);process.exit(0)};
ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression:`(()=>{const G=window.F1D.Game;const s=G.standings();return JSON.stringify({ph:G.phase,t:Math.round(G.time),L:G.raceLaps(),lead:s[0]&&[s[0].code,s[0].lap],pl:[G.player.lap,!!G.player.dnf]})})()`,returnByValue:true}}))})();
