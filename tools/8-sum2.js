const fs=require('fs');for(const arm of process.argv.slice(2)){const T={n:0,dnf:0,plDnf:0,pits:0,cont:0,hard:0,rivCont:0,rivCl:0,plFinT:0};
for(const f of fs.readdirSync('/tmp/ab2').filter(f=>f.startsWith(arm+'-')&&f.endsWith('.json'))){let j;try{j=JSON.parse(fs.readFileSync('/tmp/ab2/'+f))}catch(e){continue}
 T.n++;T.dnf+=j.cars.filter(x=>x.dnf).length;T.plDnf+=j.pl.dnf?1:0;T.pits+=j.cars.reduce((a,x)=>a+x.pits,0);
 for(const [k,v] of Object.entries(j.feud||{})){T.cont+=v.n;T.hard+=v.hard;if('HAM,ANT,NOR,RUS,LEC,PIA'.includes(k)){T.rivCont+=v.n;T.rivCl+=v.cl}}
 if(j.pl.fin)T.plFinT+=j.pl.fin}
T.rivCl=Math.round(T.rivCl);T.plFinT=Math.round(T.plFinT);console.log(arm,JSON.stringify(T))}
