const fs=require('fs');const arm=process.argv[2];let T={n:0,dnf:0,dmg:0,top8bad:0,top8:0,rp:0};
for(const f of fs.readdirSync('/tmp/ab').filter(f=>f.startsWith(arm+'-'))){let j;try{j=JSON.parse(fs.readFileSync('/tmp/ab/'+f))}catch(e){continue}
 T.n++;const c=j.cars;T.dnf+=c.filter(x=>x.dnf).length;T.dmg+=c.reduce((a,x)=>a+x.pits,0);
 const fin=c.filter(x=>!x.dnf&&x.fin).sort((a,b)=>(b.lap-a.lap)||(a.fin-b.fin));
 const pos=new Map();fin.forEach((x,i)=>pos.set(x.code,i+1));
 c.filter(x=>x.grid<=8).forEach(x=>{T.top8++;if(x.dnf||!pos.has(x.code)||pos.get(x.code)>10)T.top8bad++})}
console.log(arm,JSON.stringify(T))
