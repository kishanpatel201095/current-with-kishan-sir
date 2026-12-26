// load.mjs <address> <event> live|result [marks]   works against the local and the real server
import fs from "node:fs";import {webcrypto as W} from "node:crypto";
const [,,BASE,ID,mode,num]=process.argv,NUM=+num||60000,H={origin:"https://current.teachingkishan.com"},C=+process.env.C||100,RES=+process.env.RES||20000,parts=[80,120],PASS=.4,N=200;
const req=async(m,p,b)=>{const r=await fetch(BASE+p,{method:m,body:b,headers:H});return[r.status,await r.text(),r.headers]};
const rnd=n=>Math.floor(Math.random()*n),hex=()=>Buffer.from(W.getRandomValues(new Uint8Array(12))).toString("hex");
const one=()=>{const p=parts.map(n=>{const c=rnd(n*.8|0),w=rnd(n-c+1);return[c,w]});const c=p[0][0]+p[1][0],w=p[0][1]+p[1][1];return{p,k:4*c-w+N,ok:p.every(([a,b],i)=>a-b/4>=PASS*parts[i])?1:0}};
if(mode==="live"){for(;;){const r=await req("GET","/result?id="+ID);const k=await req("POST","/score","{}");if(Date.now()>=+process.env.AT)break;await new Promise(z=>setTimeout(z,5000))}
  console.log("home",(await req("GET","/"))[1]);const pub=JSON.parse((await req("GET","/pub"))[1]).pub;console.log("pub",pub.length,"same twice",pub===JSON.parse((await req("GET","/pub"))[1]).pub);
  const P=await W.subtle.importKey("spki",Buffer.from(pub,"base64"),{name:"RSA-OAEP",hash:"SHA-256"},false,["encrypt"]),key=W.getRandomValues(new Uint8Array(32)),wrap=async id=>encodeURIComponent(Buffer.from(await W.subtle.encrypt("RSA-OAEP",P,Buffer.concat([Buffer.from(id+":"),key]))).toString("base64"));
  const k=await req("GET","/key?id="+ID+"&k="+await wrap(ID));console.log("key",k[0],"right",k[0]===200&&JSON.parse(k[1]).key===Buffer.from(key).toString("base64"),k[2].get("access-control-allow-origin"));
  console.log("LRD early",(await req("GET","/key?id=lrd-2026-12-27&k="+await wrap("lrd-2026-12-27")))[0],"LRD lock with this test's name",(await req("GET","/key?id="+ID+"&k="+await wrap("lrd-2026-12-27")))[0],"early result",(await req("GET","/result?id="+ID))[0],"early LRD mark",(await req("POST","/score",JSON.stringify({id:"lrd-2026-12-27",u:"a".repeat(24),p:[[1,1],[1,1]]})))[0]);
  for(const b of [{id:ID,u:"x",p:[[1,1],[1,1]]},{id:ID,u:"a".repeat(24),p:[[70,20],[1,1]]},{id:ID,u:"a".repeat(24),p:[[1,1]]},{id:ID,u:"a".repeat(24),p:[[-1,1],[1,1]]},{id:"nothing",u:"a".repeat(24),p:[[1,1],[1,1]]}])console.log("bad",(await req("POST","/score",JSON.stringify(b)))[0]);
  const exp=Array(5*N+1).fill(0),st={},lat=[],t0=Date.now();let i=0,pass=0;
  await Promise.all([...Array(C)].map(async()=>{while(i<NUM){i++;const u=hex(),x=one(),b=JSON.stringify({id:ID,u,p:x.p}),t=Date.now();let r;for(let z=0;z<4;z++){try{r=await req("POST","/score",b)}catch(e){r=["net"]}if(r[0]===200)break}
    lat.push(Date.now()-t);st[r[0]]=(st[r[0]]||0)+1;if(r[0]===200){exp[x.k]++;pass+=x.ok}if(i%50===0)await req("POST","/score",JSON.stringify({id:ID,u,p:[[80,0],[120,0]]})).catch(()=>{})}}));
  const s=(Date.now()-t0)/1000;lat.sort((a,b)=>a-b);console.log(NUM,"marks in",s.toFixed(1),"s =",Math.round(NUM/s),"a second",st,"middle",lat[lat.length>>1],"slowest 1%:",lat[Math.floor(lat.length*.99)],"ms");fs.writeFileSync("exp.json",JSON.stringify({exp,pass}));
}else{
  const {exp,pass}=JSON.parse(fs.readFileSync("exp.json"));let a;for(;;){a=await req("GET","/result?id="+ID);if(a[0]!==403)break;await new Promise(r=>setTimeout(r,3000))}
  const d=JSON.parse(a[1]);console.log("result",a[0],"students",d.h.reduce((x,y)=>x+y),"exact:",JSON.stringify(d.h)===JSON.stringify(exp),"pass",d.pass,"exact:",d.pass===pass);
  console.log("late mark",(await req("POST","/score",JSON.stringify({id:ID,u:"b".repeat(24),p:[[4,2],[1,1]]})))[0]);
  let i=0;const t=Date.now(),st={};await Promise.all([...Array(C)].map(async()=>{while(i<RES){i++;const r=await req("GET","/result?id="+ID).catch(()=>["net"]);st[r[0]]=(st[r[0]]||0)+1}}));console.log(RES,"results in",((Date.now()-t)/1000).toFixed(1),"s",st);
}
