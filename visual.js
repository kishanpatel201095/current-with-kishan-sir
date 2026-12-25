/* વિઝ્યુઅલ રીઝનિંગ: every question is made here by a rule, so the answer is worked out, never typed in.
   TK.visual.topics = [[key, name]], TK.visual.make(key, level 1-3) = {t: question, f: picture, o: 4 options, ans, why, txt: options are text, key} */
TK.visual=(()=>{
const R=n=>Math.floor(Math.random()*n),pick=a=>a[R(a.length)],mix=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=R(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const r2=v=>Math.round(v*100)/100+0;
/* ---------- figures: a list of parts in a box from -1 to 1. Part = ["p",points,look] shape, ["l",a,b,look] line, ["c",x,y,r,look] circle.
   looks: l outline, k dark, b blue, t light tint, o orange */
const PT=(p,m)=>[p[0]*m[0]+p[1]*m[1],p[0]*m[2]+p[1]*m[3]];
const turn=(f,m)=>f.map(e=>e[0]==="p"?["p",e[1].map(p=>PT(p,m)),e[2]]:e[0]==="l"?["l",PT(e[1],m),PT(e[2],m),e[3]]:["c",...PT([e[1],e[2]],m),e[3],e[4]]);
const rot=d=>{const a=d*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return[c,-s,s,c]};   // clockwise on the screen
const FH=[-1,0,0,1],FV=[1,0,0,-1],MM=(a,b)=>[a[0]*b[0]+a[1]*b[2],a[0]*b[1]+a[1]*b[3],a[2]*b[0]+a[3]*b[2],a[2]*b[1]+a[3]*b[3]];
const D4=[0,90,180,270].flatMap(d=>[rot(d),MM(rot(d),FH)]);
const sg=f=>f.map(e=>{const q=p=>r2(p[0]*.9999)+","+r2(p[1]*.9999);return e[0]==="p"?"p"+e[2]+e[1].map(q).sort().join(";"):e[0]==="l"?"l"+(e[3]||"")+[q(e[1]),q(e[2])].sort().join(";"):"c"+e[4]+q([e[1],e[2]])+"/"+r2(e[3])}).sort().join("|");
const n1=v=>Math.round(v*500)/10;
const draw=(f,x=50,y=50,s=1)=>f.map(e=>{const X=v=>Math.round((x+v*50*s)*10)/10,Y=v=>Math.round((y+v*50*s)*10)/10;
  return e[0]==="p"?`<path class="v${e[2]}" d="M${e[1].map(p=>X(p[0])+" "+Y(p[1])).join("L")}z"/>`:e[0]==="l"?`<path class="v${e[3]||"n"}" d="M${X(e[1][0])} ${Y(e[1][1])}L${X(e[2][0])} ${Y(e[2][1])}"/>`:`<circle class="v${e[4]}" cx="${X(e[1])}" cy="${Y(e[2])}" r="${n1(e[3]*s)}"/>`}).join("");
const svg=(w,h,s,c="")=>`<svg viewBox="0 0 ${w} ${h}" class="${c}" aria-hidden="true">${s}</svg>`;
const one=f=>svg(116,116,draw(f,58,58));
const ng=(n,r,k,a=0,x=0,y=0)=>["p",[...Array(n)].map((_,i)=>{const t=(i*360/n+a)*Math.PI/180;return[x+r*Math.sin(t),y-r*Math.cos(t)]}),k];
const SH={circle:(r,k,x=0,y=0)=>["c",x,y,r*.92,k],tri:(r,k,x=0,y=0)=>ng(3,r*1.12,k,0,x,y+r*.16),square:(r,k,x=0,y=0)=>ng(4,r*1.18,k,45,x,y),diamond:(r,k,x=0,y=0)=>ng(4,r*1.12,k,0,x,y),penta:(r,k,x=0,y=0)=>ng(5,r*1.04,k,0,x,y),hexa:(r,k,x=0,y=0)=>ng(6,r*1.02,k,30,x,y),star:(r,k,x=0,y=0)=>["p",[...Array(10)].map((_,i)=>{const t=i*Math.PI/5,q=i%2?r*.5:r*1.12;return[x+q*Math.sin(t),y-q*Math.cos(t)]}),k]};
const SN={circle:"વર્તુળ",tri:"ત્રિકોણ",square:"ચોરસ",diamond:"હીરા આકાર",penta:"પંચકોણ",hexa:"ષટ્કોણ",star:"તારો"},SK=Object.keys(SH);
const sq=(x,y,w,h,k)=>["p",[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],k];
/* figures with no symmetry at all: turning or flipping one always gives a new picture */
const POLY=[[[0,0],[0,1],[0,2],[1,2]],[[1,0],[2,0],[0,1],[1,1],[1,2]],[[0,0],[0,1],[0,2],[0,3],[1,3]],[[0,0],[1,0],[0,1],[1,1],[0,2]],[[0,0],[0,1],[0,2],[0,3],[1,1]],[[1,0],[1,1],[0,2],[1,2],[0,3]],[[0,0],[1,0],[2,0],[0,1],[0,2],[1,2]],[[0,0],[0,1],[1,1],[2,1],[2,2],[1,2]]];
const asym=()=>{const k=R(8);
  if(k<3){const c=pick(POLY),w=Math.max(...c.map(p=>p[0]))+1,h=Math.max(...c.map(p=>p[1]))+1,u=1.8/Math.max(w,h,3),m=R(c.length);return c.map((p,i)=>sq((p[0]-w/2)*u,(p[1]-h/2)*u,u,u,i===m?"b":"t"))}
  if(k===3)return[["p",[[-.85,-.85],[.85,-.85],[.85,.85],[-.85,.85]],"l"],["p",[[-.85,-.85],[.85,-.85],[0,0]],"b"],["l",[-.85,-.85],[.85,.85]],["l",[.85,-.85],[-.85,.85]],["c",.52,0,.15,"k"]];
  if(k===4)return[["l",[-.25,.95],[-.25,-.95]],["p",[[-.25,-.95],[.75,-.58],[-.25,-.2]],"b"],["l",[-.7,.95],[-.25,.95]],["c",.35,.5,.18,"k"]];
  if(k===5)return[["l",[0,.95],[0,-.5]],["p",[[0,-1],[-.36,-.42],[.36,-.42]],"k"],["c",.5,.25,.2,"o"],["l",[-.4,.95],[0,.95]]];
  if(k===6)return[["c",0,0,.9,"l"],["p",[[0,0],[0,-.9],[.24,-.87],[.45,-.78],[.64,-.64],[.78,-.45],[.87,-.24],[.9,0]],"b"],["l",[-.9,0],[.9,0]],["l",[0,-.9],[0,.9]],["c",-.38,-.38,.15,"k"]];
  return[["p",[[-.7,-.95],[-.7,.95],[.6,.95]],"t"],["c",-.42,.62,.14,"k"],["l",[-.7,0],[-.05,0]]]};
const asymOK=()=>{for(;;){const f=asym();if(new Set(D4.map(m=>sg(turn(f,m)))).size===8)return f}};
/* 4 different pictures, the right one among them */
const opts=(right,wrong)=>{const seen=new Set([sg(right)]),w=[];for(const f of mix(wrong)){const k=sg(f);if(!seen.has(k)){seen.add(k);w.push(f)}if(w.length===3)break}
  if(w.length<3)return null;const o=mix([right,...w]);return{o:o.map(one),ans:o.indexOf(right),k:sg(right)}};
const nums=(n,near)=>{const s=new Set([n]);for(const v of mix(near))if(s.size<4&&v>0)s.add(v);for(let d=1;s.size<4;d++){if(n-d>0)s.add(n-d);if(s.size<4)s.add(n+d)}const o=[...s].sort((a,b)=>a-b);return{o:o.map(String),ans:o.indexOf(n),txt:true}};
const strip=(figs,q=true)=>{const n=figs.length+(q?1:0),w=n*74+6;return svg(w,80,figs.map((f,i)=>`<rect class="vbox" x="${i*74+5}" y="5" width="70" height="70" rx="10"/>`+draw(f,i*74+40,40,.54)).join("")+(q?`<rect class="vask" x="${(n-1)*74+5}" y="5" width="70" height="70" rx="10"/><text class="vq" x="${(n-1)*74+40}" y="52">?</text>`:""),"vw")};
const mod=(a,n)=>((a%n)+n)%n,CW=s=>s>0?"ઘડિયાળના કાંટાની દિશામાં":"ઘડિયાળના કાંટાની ઊંધી દિશામાં";

/* ---------- 1. series ---------- */
const O8=[0,45,90,135,180,225,270,315],at=(i,r)=>{const t=mod(i,8)*Math.PI/4;return[r*Math.sin(t),-r*Math.cos(t)]};
const RING=[[0,0],[1,0],[2,0],[2,1],[2,2],[1,2],[0,2],[0,1]];
const hand=(a)=>turn([["l",[0,.4],[0,-.2]],["p",[[0,-.55],[-.2,-.14],[.2,-.14]],"k"]],rot(mod(a,8)*45));
function series(lv){
  const kind=pick(lv===1?["clock","grid","poly","pie"]:lv===2?["clock2","grid2","poly2","pie","shape"]:["clock3","grid3","pie3","shape3","grid3"]);
  let F,st,why;const seq=(s,d)=>i=>s+d*i,grow=(s,d)=>i=>s+d*i*(i+1)/2;   // steady step, or steps 1, 2, 3, 4
  if(kind.startsWith("clock")){
    const a=R(8),b=R(8),da=pick([1,2,-1,-2,3,-3]),db=pick([1,-1,2,-2]);
    F=s=>[["c",0,0,.66,"l"],...hand(s[0]),["c",...at(s[1],.86),.13,"o"]];
    const A=lv===3?grow(a,Math.sign(da)):seq(a,da),B=lv===1?()=>b:seq(b,db);st=i=>[A(i),B(i)];
    why=(lv===3?"તીર "+CW(da)+" દર વખતે વધતું ફરે છે: 45°, 90°, 135°, 180°.":"તીર દર વખતે "+Math.abs(da)*45+"° "+CW(da)+" ફરે છે.")+(lv===1?" ટપકું એ જ જગ્યાએ રહે છે.":" ટપકું દર વખતે "+Math.abs(db)*45+"° "+CW(db)+" ખસે છે.");
  }else if(kind.startsWith("grid")){
    const a=R(8),b=R(8),da=pick([1,2,-1,-2]),db=lv===3?-Math.sign(da)*pick([1,2,3]):pick([1,-1,2]);
    F=s=>{const p=RING[mod(s[0],8)],q=RING[mod(s[1],8)],u=.62;return[sq(-.93,-.93,1.86,1.86,"l"),...[-.31,.31].flatMap(v=>[["l",[v,-.93],[v,.93],"h"],["l",[-.93,v],[.93,v],"h"]]),sq(-.93+p[0]*u,-.93+p[1]*u,u,u,"b"),...(lv>1?[["c",-.62+q[0]*u,-.62+q[1]*u,.18,"o"]]:[])]};
    const A=lv===3?grow(a,Math.sign(da)):seq(a,da);st=i=>[A(i),lv>1?seq(b,db)(i):0];
    for(let i=0;i<5;i++)if(lv>1&&mod(st(i)[0]-st(i)[1],8)===0)return null;
    why=(lv===3?"ભૂરું ખાનું "+CW(da)+" 1, 2, 3, 4 એમ વધતાં ખાનાં ખસે છે.":"ભૂરું ખાનું દર વખતે "+Math.abs(da)+" ખાનું "+CW(da)+" ખસે છે.")+(lv>1?" ટપકું દર વખતે "+Math.abs(db)+" ખાનું "+CW(db)+" ખસે છે.":"");
  }else if(kind.startsWith("poly")){
    const up=R(2),d=up?1:-1,s0=up?3:7,dd=lv===1?0:pick([1,-1]),c0=dd===1?1:dd===-1?5:R(3)+1;
    F=s=>[ng(s[0],.95,"l",s[0]===4?45:0),...[...Array(s[1])].map((_,i)=>["c",s[1]===1?0:(s[0]===3?.29:.36)*Math.sin(i*2*Math.PI/s[1]),s[1]===1?(s[0]===3?.12:0):(s[0]===3?.12:0)-(s[0]===3?.29:.36)*Math.cos(i*2*Math.PI/s[1]),.11,"o"])];
    st=i=>[s0+d*i,c0+dd*i];why="દર વખતે આકૃતિની એક બાજુ "+(up?"વધે":"ઘટે")+" છે"+(dd?" અને અંદરનું એક ટપકું "+(dd>0?"વધે":"ઘટે")+" છે.":". ટપકાંની સંખ્યા બદલાતી નથી.");
    const c=st(4),W=[[c[0]-d,c[1]],[c[0]-d,c[1]+1],[c[0],c[1]+1],[c[0]-d,Math.max(1,c[1]-1)],[c[0],Math.max(1,c[1]-1)],[c[0]-2*d,c[1]]].filter(x=>x[0]>=3&&x[0]<=7);
    const o=opts(F(c),W.map(F));return o&&{t:"શ્રેણીમાં હવે કઈ આકૃતિ આવશે?",f:strip([0,1,2,3].map(i=>F(st(i)))),...o,why,key:kind+st(0)+st(1)};
  }else if(kind.startsWith("pie")){
    const a=R(8),grows=lv===3||R(2),d=lv===1?(grows?0:pick([1,2,-1])):pick([1,-1,2,-2]);
    F=s=>[["c",0,0,.93,"l"],...[...Array(s[1])].map((_,i)=>{const t=mod(s[0]+i,8)*45,p=[[0,0]];for(let j=0;j<=6;j++){const q=(t+j*7.5)*Math.PI/180;p.push([.93*Math.sin(q),-.93*Math.cos(q)])}return["p",p,"b"]}),...[0,1,2,3].map(i=>["l",at(i,.93),at(i+4,.93)])];
    const n=grows?1:R(2)+1;st=i=>[a+d*i,grows?i+1:n];
    why=grows?"દર વખતે રંગેલો એક ભાગ વધે છે"+(d?" અને શરૂઆતનો ભાગ "+Math.abs(d)+" ખાનું "+CW(d)+" ખસે છે.":"."):"રંગેલો ભાગ દર વખતે "+Math.abs(d)+" ખાનું "+CW(d)+" ખસે છે.";
  }else{
    const g=asymOK(),d=pick(lv===3?[135,-135,45,-45]:[45,-45,90,-90]),alt=lv===3,b0=[["c",0,0,1.08,"r"]];
    F=s=>[...(alt&&mod(s[1],2)?b0:[]),...turn(s[2]?turn(g,FH):g,rot(s[0]*45)).map(e=>e.map(v=>typeof v==="number"?v*.82:Array.isArray(v)?(Array.isArray(v[0])?v.map(p=>p.map(z=>z*.82)):v.map(z=>z*.82)):v))];
    const D=d/45;st=i=>[D*i,i,0];const c=st(4),W=[];for(let k=0;k<8;k++)for(const z of[0,1])for(const m of alt?[0,1]:[0])W.push([k,m,z]);
    const o=opts(F(c),W.map(F));return o&&{t:"શ્રેણીમાં હવે કઈ આકૃતિ આવશે?",f:strip([0,1,2,3].map(i=>F(st(i)))),...o,why:"આકૃતિ દર વખતે "+Math.abs(d)+"° "+CW(d)+" ફરે છે."+(alt?" બહારનું વર્તુળ એકાંતરે આવે છે.":""),key:kind+d+sg(g)};
  }
  const c=st(4),W=[];for(let i=1;i<8;i++){W.push([c[0]+i,c[1]]);if(lv>1&&kind!=="pie"&&kind!=="pie3")W.push([c[0],c[1]+i],[c[0]+i,c[1]+i])}
  if(kind.startsWith("pie"))for(const n of[c[1]-1,c[1]+1])if(n>0&&n<8)W.push([c[0],n],[c[0]+1,n]);
  const clean=kind.startsWith("grid")&&lv>1?W.filter(x=>mod(x[0]-x[1],8)):W,o=opts(F(c),clean.map(F));
  return o&&{t:"શ્રેણીમાં હવે કઈ આકૃતિ આવશે?",f:strip([0,1,2,3].map(i=>F(st(i)))),...o,why,key:kind+[0,1,2].map(i=>st(i).map(v=>mod(v,8))).join()};
}
/* ---------- 2. odd one out ---------- */
function odd(lv){
  const kind=pick(lv===1?["same","point","dots"]:lv===2?["dots","cells","mirror","point"]:["mirror","mirror","cells"]),k=R(4);let F,why;
  const dotsIn=(n,r=.34)=>[...Array(n)].map((_,i)=>["c",n===1?0:r*Math.sin(i*2*Math.PI/n),n===1?0:-r*Math.cos(i*2*Math.PI/n),.1,"o"]);
  if(kind==="same"){const s=mix(["circle","tri","square","diamond","penta","star"]);F=[0,1,2,3].map(i=>[SH[s[i]](.86,"l"),SH[i===k?s[4]:s[i]](.36,"b")]);why="બાકીની ત્રણમાં અંદર અને બહાર એક જ આકાર છે. અહીં બહાર "+SN[s[k]]+" અને અંદર "+SN[s[4]]+" છે."}
  if(kind==="point"){const p=mix(O8.map((_,i)=>i));F=[0,1,2,3].map(i=>[["c",0,0,.66,"l"],...hand(p[i]),["c",...at(p[i]+(i===k?pick([2,3,4,5,6]):0),.86),.13,"o"]]);why="બાકીની ત્રણમાં તીર ટપકા તરફ છે. અહીં તીર બીજી દિશામાં છે."}
  if(kind==="dots"){const s=mix([3,4,5,6]);F=s.map((n,i)=>[ng(n,.95,"l",n===4?45:0),...dotsIn(i===k?n+(n===3?1:pick([1,-1])):n,.4)]);why="બાકીની ત્રણમાં જેટલી બાજુ એટલાં ટપકાં છે. અહીં બાજુ અને ટપકાંની સંખ્યા સરખી નથી."}
  if(kind==="cells"){const n=pick(lv===3?[4,5]:[3,4]),seen=new Set();F=[0,1,2,3].map(i=>{let c;do c=mix([...Array(9).keys()]).slice(0,i===k?n+pick([1,-1]):n);while(seen.has([...c].sort()+""));seen.add([...c].sort()+"");return[sq(-.93,-.93,1.86,1.86,"l"),...c.map(v=>sq(-.93+(v%3)*.62,-.93+Math.floor(v/3)*.62,.62,.62,"b")),...[-.31,.31].flatMap(v=>[["l",[v,-.93],[v,.93],"h"],["l",[-.93,v],[.93,v],"h"]])]});why="બાકીની ત્રણમાં "+n+" ખાનાં રંગેલાં છે. અહીં રંગેલાં ખાનાંની સંખ્યા અલગ છે."}
  if(kind==="mirror"){const g=asymOK(),a=mix(lv===3?O8:[0,90,180,270]);F=[0,1,2,3].map(i=>turn(turn(g,i===k?FH:[1,0,0,1]),rot(a[i])).map(e=>e));why="બાકીની ત્રણ એક જ આકૃતિ છે, ફક્ત ફેરવેલી. આ આકૃતિ ફેરવવાથી એમના જેવી નથી થતી, એ અરીસામાં દેખાય એવી ઊલટી છે.";
    if(lv===3)F=F.map(f=>f.map(e=>e.map(v=>typeof v==="number"?v*.8:Array.isArray(v)?(Array.isArray(v[0])?v.map(p=>p.map(z=>z*.8)):v.map(z=>z*.8)):v)))}
  if(new Set(F.map(sg)).size<4)return null;
  return{t:"કઈ આકૃતિ બાકીની ત્રણથી અલગ છે?",f:"",o:F.map(one),ans:k,why,key:kind+F.map(sg).join()};
}
/* ---------- 3. A : B :: C : ? ---------- */
function relate(lv){
  const kind=pick(lv===1?["side","flip","swap"]:lv===2?["swap","turn","flip"]:["turn","turnflip","swap3"]);let A,B,C,D,W,why;
  if(kind==="side"){const s=mix([3,4,5,6]).slice(0,2),d=pick([1,-1]);if(s.some(n=>n+d<3||n+d>7))return null;const G=n=>[ng(n,.95,"t",n===4?45:0)];A=G(s[0]);B=G(s[0]+d);C=G(s[1]);D=G(s[1]+d);W=[3,4,5,6,7].map(G);why="બીજી આકૃતિમાં એક બાજુ "+(d>0?"વધે":"ઘટે")+" છે: "+s[1]+" બાજુમાંથી "+(s[1]+d)+" બાજુ."}
  else if(kind.startsWith("swap")){const s=mix(SK).slice(0,4),k=lv===3?["b","k"]:["b","b"],G=(o,i,q)=>[SH[o](.86,"l"),SH[i](.36,q)];A=G(s[0],s[1],k[0]);B=G(s[1],s[0],k[1]);C=G(s[2],s[3],k[0]);D=G(s[3],s[2],k[1]);W=[G(s[2],s[3],k[1]),G(s[3],s[3],k[1]),G(s[3],s[2],lv===3?"b":"l"),G(s[2],s[2],k[1]),G(s[3],s[1],k[1])];why="બહારનો અને અંદરનો આકાર અદલાબદલી થાય છે"+(lv===3?", અને અંદરના આકારનો રંગ ભૂરામાંથી ઘેરો થાય છે.":".")}
  else{const g=asymOK(),h=asymOK();if(sg(g)===sg(h)||g.length===h.length&&g[0][0]===h[0][0]&&g.length!==5&&R(2))return null;const d=pick([90,-90,180]),fl=kind==="flip"?pick([FH,FV]):null,M=kind==="flip"?fl:kind==="turn"?rot(d):MM(FH,rot(180));
    A=g;B=turn(g,M);C=h;D=turn(h,M);W=D4.map(m=>turn(h,m));
    why=kind==="turn"?"પહેલી આકૃતિ "+(d===180?"180° (અડધું ચક્કર)":"90° "+CW(d))+" ફેરવવાથી બીજી મળે છે.":(M===FH?"બીજી આકૃતિ પહેલીની અરીસામાં દેખાતી છબી છે: ડાબું-જમણું બદલાય છે.":"બીજી આકૃતિ પહેલીની પાણીમાં દેખાતી છબી છે: ઉપર-નીચે બદલાય છે.")}
  const o=opts(D,W);if(!o)return null;
  const bx=(f,x)=>`<rect class="vbox" x="${x}" y="5" width="70" height="70" rx="10"/>`+draw(f,x+35,40,.54),T=(s,x)=>`<text class="vt" x="${x}" y="49">${s}</text>`;
  return{t:"પહેલી જોડીમાં જે સંબંધ છે, એવો જ સંબંધ બીજી જોડીમાં કઈ આકૃતિથી બને?",f:svg(376,80,bx(A,3)+T(":",85)+bx(B,97)+T("::",185)+bx(C,205)+T(":",287)+`<rect class="vask" x="299" y="5" width="70" height="70" rx="10"/><text class="vq" x="334" y="52">?</text>`,"vw"),...o,why,key:kind+sg(A)+sg(C)};
}
/* ---------- 4. the missing picture in a 3 x 3 table ---------- */
function table(lv){
  let G,right,W,why,key;
  if(lv===3&&R(2)){
    const E=[[[-.8,-.8],[.8,-.8]],[[.8,-.8],[.8,.8]],[[-.8,.8],[.8,.8]],[[-.8,-.8],[-.8,.8]],[[-.8,-.8],[.8,.8]],[[.8,-.8],[-.8,.8]],[[0,-.8],[0,.8]],[[-.8,0],[.8,0]]],F=s=>[...s].sort().map(i=>["l",...E[i]]);
    const rows=[0,1,2].map(()=>{const p=mix([...E.keys()]),a=pick([1,2,2]),b=pick([1,2]);return[p.slice(0,a),p.slice(a,a+b),p.slice(0,a+b)]});G=rows.flat().map(F);const c=rows[2][2];right=G[8];W=[...E.keys()].map(i=>F(c.includes(i)?c.filter(x=>x!==i):[...c,i])).filter(f=>f.length);W.push(...[...E.keys()].filter(i=>!c.includes(i)).map(i=>F([...c.slice(1),i])));
    why="દરેક હરોળમાં પહેલી અને બીજી આકૃતિની લીટીઓ ભેગી કરવાથી ત્રીજી આકૃતિ બને છે.";key="u"+rows.map(r=>r.map(x=>x.join("")).join("-")).join();
  }else{
    const s=mix(["circle","tri","square","diamond","star"]).slice(0,3),k=mix(["l","b","k"]),F=([a,b,n])=>n===1?[SH[s[a]](.62,k[b])]:[...Array(n)].map((_,i)=>SH[s[a]](.3,k[b],(i-(n-1)/2)*.68,n===3&&i===1?-.0:0));
    const L=(i,j)=>(i+j)%3,L2=(i,j)=>(i+2*j)%3,fx=R(3),V=lv===1?(i,j)=>[j,fx,i+1]:lv===2?(R(2)?(i,j)=>[L(i,j),i,1]:(i,j)=>[L(i,j),fx,j+1]):(i,j)=>[L(i,j),L2(i,j),i+1];
    const cs=[0,1,2].flatMap(i=>[0,1,2].map(j=>V(i,j)));G=cs.map(F);right=G[8];W=[];for(let a=0;a<3;a++)for(let b=0;b<3;b++)for(let n=1;n<4;n++){const d=(a!==cs[8][0])+(b!==cs[8][1])+(n!==cs[8][2]);if(d===1||d===2&&lv===3||lv===1&&d<3&&b===fx||lv===2&&d===2&&(cs.every(c=>c[2]===1)?n===1:b===fx))W.push(F([a,b,n]))}
    why=lv===1?"દરેક ઊભી હરોળમાં એક જ આકાર છે, અને દરેક આડી હરોળમાં સંખ્યા સરખી છે. એટલે અહીં 3 "+SN[s[2]]+" આવે."
      :lv===2?(cs.every(c=>c[2]===1)?"દરેક આડી હરોળમાં ત્રણેય આકાર એક-એક વાર આવે છે અને રંગ સરખો રહે છે.":"દરેક આડી હરોળમાં ત્રણેય આકાર એક-એક વાર આવે છે, અને ઊભી હરોળમાં સંખ્યા સરખી રહે છે.")
      :"દરેક આડી હરોળમાં ત્રણેય આકાર અને ત્રણેય રંગ એક-એક વાર આવે છે, અને સંખ્યા સરખી રહે છે.";key=lv+s.join()+k.join()+fx+cs.join("");
  }
  const o=opts(right,W);if(!o)return null;
  return{t:"? ની જગ્યાએ કઈ આકૃતિ આવશે?",f:svg(226,226,G.map((f,i)=>{const x=(i%3)*74+4,y=Math.floor(i/3)*74+4;return i===8?`<rect class="vask" x="${x}" y="${y}" width="70" height="70" rx="10"/><text class="vq" x="${x+35}" y="${y+47}">?</text>`:`<rect class="vbox" x="${x}" y="${y}" width="70" height="70" rx="10"/>`+draw(f,x+35,y+35,.56)}).join(""),"vm"),...o,why,key};
}
/* ---------- 5 and 6. mirror and water ----------
   A letter can stand 4 ways: 0 as it is, 1 left-right, 2 upside down, 3 both. HS, VS and RS: letters that look the same after 1, 2 or 3. */
const HS="AHITUVXY0O8",VS="BCDEHIKX0O38",RS="HINOSXZ08",CH="BCDGJLNPQRSTVYZ1234578";
const way=(c,w)=>Math.min(...[0,...(HS.includes(c)?[1]:[]),...(VS.includes(c)?[2]:[]),...(RS.includes(c)?[3]:[])].map(s=>w^s));
const word=(a,cx,cy,z=34)=>{const n=a.length,st=z*.78;return a.map(([c,w],i)=>`<text class="vch" font-size="${z}" transform="translate(${r2(cx+(i-(n-1)/2)*st)} ${cy}) scale(${w&1?-1:1} ${w&2?-1:1})" y="${r2(z*.36)}">${c}</text>`).join("")};
function flip(water,lv){
  const mir=water?FV:FH,t=water?"પાણીમાં આનું પ્રતિબિંબ કેવું દેખાશે?":"અરીસામાં આ કેવું દેખાશે?";
  const frame=(inner)=>water?svg(170,196,`${inner(85,48)}<path class="vwater" d="M12 98q9-7 18 0t18 0 18 0 18 0 18 0 18 0 18 0 18 0"/><rect class="vask" x="40" y="116" width="90" height="70" rx="10"/><text class="vq" x="85" y="163">?</text>`,"vm2")
    :svg(300,110,`${inner(72,55)}<path class="vmir" d="M150 6v98"/><rect class="vask" x="183" y="15" width="90" height="80" rx="10"/><text class="vq" x="228" y="67">?</text>`,"vw");
  if(!water&&R(lv===1?6:3)===0){
    const m=60+(R(lv===1?20:120)*(lv===1?30:5)),real=720-m;if(m>=655||m%60===0&&lv===3)return null;const T=v=>Math.floor(v/60)+":"+String(v%60).padStart(2,"0"),A=(d,r)=>[r*Math.sin(d*Math.PI/180),-r*Math.cos(d*Math.PI/180)];
    const c=[["c",0,0,.96,"l"],...[...Array(12)].map((_,i)=>["l",A(i*30,i%3?.84:.74),A(i*30,.92),i%3?"h":"n"]),["l",[0,0],A(m*.5,.46),"q"],["l",[0,0],A((m%60)*6,.72)],["c",0,0,.07,"k"]];
    const w=[...new Set([real+60,real-60,m,real+30,real-30,real+10,real-10].filter(v=>v>=60&&v<720&&v!==real).map(T))],o=mix([T(real),...mix(w).slice(0,3)]);
    return{t:"અરીસામાં ઘડિયાળ આવી દેખાય છે. સાચો સમય કયો?",f:svg(130,130,draw(c,65,65,1.18),"vm2"),o,ans:o.indexOf(T(real)),txt:true,why:"અરીસામાં "+T(m)+" દેખાય છે. 11:60 માંથી બાદ કરો: 11:60 − "+T(m)+" = "+T(real)+".",key:"ck"+m};
  }
  if(lv===1?R(2):R(5)<2){const g=asymOK(),o=opts(turn(g,mir),D4.map(m=>turn(g,m)));return o&&{t,f:frame((x,y)=>draw(g,x,y,.82)),...o,why:water?"પાણીમાં ઉપરનું નીચે અને નીચેનું ઉપર દેખાય છે. ડાબું-જમણું બદલાતું નથી.":"અરીસામાં ડાબું જમણું અને જમણું ડાબું દેખાય છે. ઉપર-નીચે બદલાતું નથી.",key:(water?"w":"m")+sg(g)}}
  const n=lv===1?3:lv===2?4:5,s=mix([...CH]).slice(0,n),M=water?2:1,id=s.map(c=>[c,0]),rv=a=>[...a].reverse(),set=(a,w)=>a.map(([c])=>[c,w]);
  const right=water?set(id,2):rv(set(id,1)),W=water?[rv(set(id,3)),rv(set(id,1)),rv(id),rv(set(id,2)),set(id,1)]:[rv(id),set(id,1),set(id,2),rv(set(id,2)),rv(set(id,3))];
  right.forEach((_,i)=>{W.push(right.map((v,j)=>j===i?[v[0],0]:v),right.map((v,j)=>j===i?[v[0],M===1?3:3]:v))});for(let i=0;i<n-1;i++){const a=[...right];[a[i],a[i+1]]=[a[i+1],a[i]];W.push(a)}
  const K=a=>a.map(([c,w])=>c+way(c,w)).join(""),seen=new Set([K(right)]),w=[];if(K(right)===K(id))return null;for(const a of mix(W)){const k=K(a);if(!seen.has(k)){seen.add(k);w.push(a)}if(w.length===3)break}if(w.length<3)return null;
  const o=mix([right,...w]);return{t,f:frame((x,y)=>word(id,x,y,n>4?30:34)),o:o.map(a=>svg(150,60,word(a,75,30,n>4?33:36),"vwd")),ans:o.indexOf(right),wide:true,sig:o.map(K),why:water?"પાણીમાં અક્ષરોનો ક્રમ એ જ રહે છે, પણ દરેક અક્ષર ઉપર-નીચે ઊલટો દેખાય છે.":"અરીસામાં છેલ્લો અક્ષર પહેલો આવે છે, અને દરેક અક્ષર ડાબે-જમણે ઊલટો દેખાય છે.",key:(water?"w":"m")+s.join("")};
}
/* ---------- 7. dice ---------- faces: 0 up, 1 front, 2 right, 3 down, 4 back, 5 left (opposite = +3) */
const ry=f=>[f[0],f[2],f[4],f[3],f[5],f[1]],rx=f=>[f[1],f[3],f[2],f[4],f[0],f[5]];
const all24=f=>{const m=new Map();let q=[f];while(q.length){const c=q.pop(),k=c.join();if(m.has(k))continue;m.set(k,c);q.push(ry(c),rx(c))}return[...m.values()]};
const views=f=>new Set(all24(f).map(c=>c.slice(0,3).join()));
const PERM=(()=>{const o=[],go=(a,r)=>r.length?r.forEach((v,i)=>go([...a,v],r.filter((_,j)=>j!==i))):o.push(a);go([],[1,2,3,4,5,6]);return o.filter(p=>p[0]===1)})();   // the 1 on top: every die, some more than once
const PIP={1:[[.5,.5]],2:[[.27,.27],[.73,.73]],3:[[.25,.25],[.5,.5],[.75,.75]],4:[[.27,.27],[.73,.27],[.27,.73],[.73,.73]],5:[[.25,.25],[.75,.25],[.5,.5],[.25,.75],[.75,.75]],6:[[.28,.23],[.28,.5],[.28,.77],[.72,.23],[.72,.5],[.72,.77]]};
const SY=[`<circle class="vk" cx=".5" cy=".5" r=".22"/>`,`<circle class="vr3" cx=".5" cy=".5" r=".22"/>`,`<path class="vo" d="M.25 .25h.5v.5h-.5z"/>`,`<path class="vs3" d="M.5 .2v.6M.2 .5h.6"/>`,[.3,.7].flatMap(x=>[.3,.7].map(y=>`<circle class="vk" cx="${x}" cy="${y}" r=".12"/>`)).join(""),`<path class="vr3" d="M.27 .27h.46v.46h-.46z"/>`];
const mark=(v,sym)=>sym?SY[v-1]:PIP[v].map(p=>`<circle class="vk" cx="${p[0]}" cy="${p[1]}" r=".095"/>`).join("");
const cube=(v,x,y,s,sym)=>{const w=r2(.866*s),h=r2(.5*s);return`<g class="vdi"><g transform="matrix(${w} ${h} ${-w} ${h} ${x} ${r2(y-s)})"><path class="vf0" d="M0 0h1v1h-1z"/>${mark(v[0],sym)}</g><g transform="matrix(${w} ${h} 0 ${s} ${r2(x-w)} ${r2(y-h)})"><path class="vf1" d="M0 0h1v1h-1z"/>${mark(v[1],sym)}</g><g transform="matrix(${w} ${-h} 0 ${s} ${x} ${y})"><path class="vf2" d="M0 0h1v1h-1z"/>${mark(v[2],sym)}</g></g>`};
/* the paper lies printed side up and folds down round the cube */
const right_=f=>[f[2],f[1],f[3],f[5],f[4],f[0]],left_=f=>[f[5],f[1],f[0],f[2],f[4],f[3]],down_=f=>[f[1],f[3],f[2],f[4],f[0],f[5]],up_=f=>[f[4],f[0],f[2],f[1],f[3],f[5]];
const net=()=>{for(;;){const c=[[0,0]];while(c.length<6){const p=pick(c),d=pick([[1,0],[-1,0],[0,1],[0,-1]]),q=[p[0]+d[0],p[1]+d[1]];if(!c.some(z=>z[0]===q[0]&&z[1]===q[1]))c.push(q)}
  const M=new Map([["0,0",[0,1,2,3,4,5]]]),q=[[0,0]];while(q.length){const p=q.pop(),f=M.get(p+"");for(const[d,g]of[[[1,0],right_],[[-1,0],left_],[[0,1],down_],[[0,-1],up_]]){const n=[p[0]+d[0],p[1]+d[1]];if(c.some(z=>z+""===n+"")&&!M.has(n+"")){M.set(n+"",g(f));q.push(n)}}}
  const face=c.map(p=>M.get(p+"")[0]);if(new Set(face).size<6)continue;const x0=Math.min(...c.map(p=>p[0])),y0=Math.min(...c.map(p=>p[1])),w=Math.max(...c.map(p=>p[0]))-x0+1,h=Math.max(...c.map(p=>p[1]))-y0+1;
  if(h>w)continue;return{c:c.map(p=>[p[0]-x0,p[1]-y0]),face,w,h}}};
function dice(lv){
  const kind=pick(lv===1?["seven","netopp"]:lv===2?["two","netopp"]:["two","fold","fold"]);
  if(kind==="seven"){const f=pick(all24([1,2,3,6,5,4])),s=f[0]+f[1]+f[2],hid=R(2),n=hid?21-s:7-f[0],p=svg(130,124,cube(f,65,62,54),"vm2");
    return hid?{t:"પાસાની જે 3 બાજુ દેખાતી નથી, તેનાં કુલ ટપકાં કેટલાં?",f:p,...nums(n,[n-1,n+1,n+2,n-2,s,n+3]),why:"પાસાનાં કુલ ટપકાં 1 + 2 + 3 + 4 + 5 + 6 = 21. દેખાતાં ટપકાં "+f.slice(0,3).join(" + ")+" = "+s+". એટલે 21 − "+s+" = "+n+".",key:"h"+f.slice(0,3)}
      :{t:"આ પાસામાં સામસામેની બાજુનો સરવાળો 7 થાય છે. નીચેની બાજુ પર કેટલાં ટપકાં હશે?",f:p,...nums(n,[1,2,3,4,5,6]),why:"ઉપર "+f[0]+" ટપકાં છે. 7 − "+f[0]+" = "+n+".",key:"7"+f.slice(0,3)}}
  if(kind==="two"){const f=pick(PERM),V=all24(f),a=pick(V).slice(0,3),b=pick(V).slice(0,3),same=a.filter(v=>b.includes(v)).length;if(a+""===b+""||same>2||same<1)return null;
    const fit=PERM.filter(p=>{const s=views(p);return s.has(a+"")&&s.has(b+"")}),x=1+R(6),op=new Set(fit.map(p=>p[mod(p.indexOf(x)+3,6)]));if(op.size!==1)return null;const n=[...op][0];
    const nx=[...new Set([...a.includes(x)?a:[],...b.includes(x)?b:[]])].filter(v=>v!==x);
    return{t:"એક જ પાસાની બે સ્થિતિ આપી છે. "+x+" ની સામેની બાજુ પર કયો અંક હશે?",f:svg(290,124,cube(a,74,62,54)+cube(b,216,62,54),"vw"),...nums(n,[1,2,3,4,5,6].filter(v=>v!==x)),why:nx.length===4?x+" ની આજુબાજુ "+nx.sort().join(", ")+" દેખાય છે. બાકી રહેલો "+n+" એની સામે હોય.":"બંને સ્થિતિમાં સરખો અંક "+a.filter(v=>b.includes(v)).join(", ")+" છે. એને એક જ જગ્યાએ રાખીને પાસો ફેરવો તો "+x+" ની સામે "+n+" આવે.",key:"2"+a+b+x}}
  const N=net(),lab=mix([1,2,3,4,5,6]),die=[];N.face.forEach((p,i)=>die[p]=lab[i]);const u=44,sym=kind==="fold",pic=svg(N.w*u+6,N.h*u+6,N.c.map((p,i)=>{const x=p[0]*u+3,y=p[1]*u+3;return`<rect class="vnet" x="${x}" y="${y}" width="${u}" height="${u}"/>`+(sym?`<g transform="translate(${x} ${y}) scale(${u})">${SY[lab[i]-1]}</g>`:`<text class="vnum" x="${x+u/2}" y="${y+u/2+8}">${lab[i]}</text>`)}).join(""),"vnetb");
  if(!sym){const x=1+R(6),n=die[mod(die.indexOf(x)+3,6)],p=N.c[lab.indexOf(x)],q=N.c[lab.indexOf(n)],line=Math.abs(p[0]-q[0])+Math.abs(p[1]-q[1])===2&&(p[0]===q[0]||p[1]===q[1])&&N.c.some(c=>c[0]*2===p[0]+q[0]&&c[1]*2===p[1]+q[1]);return{t:"આ કાગળ વાળીને પાસો બનાવીએ તો "+x+" ની સામેની બાજુ પર કયો અંક આવે?",f:pic,...nums(n,[1,2,3,4,5,6].filter(v=>v!==x)),why:line?"સીધી લાઇનમાં વચ્ચે એક ખાનું છોડીને જે ખાનું આવે તે સામેની બાજુ બને છે. "+x+" ની સામે "+n+" આવે છે.":"કાગળ વાળતાં "+x+" ની આજુબાજુ "+[1,2,3,4,5,6].filter(k=>k!==x&&k!==n).join(", ")+" આવે છે. બાકી રહેલો "+n+" એની સામે આવે.",key:"n"+N.c.join("/")+lab+x}}
  const ok=views(die),v=[...ok].map(s=>s.split(",").map(Number)),R1=pick(v),bad=[];for(let a=1;a<7;a++)for(let b=1;b<7;b++)for(let c=1;c<7;c++)if(a!==b&&b!==c&&a!==c&&!ok.has([a,b,c]+""))bad.push([a,b,c]);
  const cyc=a=>{const i=a.indexOf(Math.min(...a));return[a[i],a[(i+1)%3],a[(i+2)%3]]+""},seen=new Set([cyc(R1)]),w=[],swap=bad.filter(a=>ok.has([a[1],a[0],a[2]]+""));for(const a of[...mix(swap).slice(0,1+R(2)),...mix(bad)]){if(!seen.has(cyc(a))){seen.add(cyc(a));w.push(a)}if(w.length===3)break}
  const o=mix([R1,...w]);return{t:"આ કાગળ વાળવાથી કયો પાસો બની શકે?",f:pic,o:o.map(a=>svg(116,112,cube(a,58,56,50,true))),ans:o.indexOf(R1),sig:o.map(String),chk:{die,o},why:"બાકીના ત્રણમાં સામસામેની બાજુ સાથે દેખાય છે અથવા બાજુઓનો ક્રમ ઊલટો છે, જે આ કાગળથી શક્ય નથી.",key:"f"+N.c.join("/")+lab};
}
/* ---------- 8. cubes ---------- */
const stack=(H,s,cl)=>{const n=H.length,m=H[0].length,w=.866*s,h=.5*s,mx=Math.max(...H.flat()),W=(n+m)*w+8,T=(n+m)*h+mx*s+8,ox=m*w+4,oy=mx*s+4;let g="";
  for(let i=0;i<n;i++)for(let j=0;j<m;j++)for(let k=0;k<H[i][j];k++){const x=ox+(i-j)*w,y=oy+(i+j)*h-k*s,P=(...a)=>"M"+a.map(p=>r2(p[0])+" "+r2(p[1])).join("L")+"z";
    g+=`<path class="vf0" d="${P([x,y-s],[x+w,y+h-s],[x,y+2*h-s],[x-w,y+h-s])}"/><path class="vf1" d="${P([x-w,y+h-s],[x,y+2*h-s],[x,y+2*h],[x-w,y+h])}"/><path class="vf2" d="${P([x+w,y+h-s],[x,y+2*h-s],[x,y+2*h],[x+w,y+h])}"/>`}
  return svg(Math.ceil(W),Math.ceil(T),g,cl)};
function cubes(lv){
  if(lv===3&&R(5)<2){const n=pick([3,4,5]),k=R(4),m=n-2,v=[m**3,6*m*m,12*m,8][k];return{t:n+"×"+n+"×"+n+" ના મોટા ક્યુબને બહારથી રંગીને નાના ક્યુબમાં કાપ્યો. "+["એક પણ બાજુ રંગાયેલી ન હોય","ફક્ત 1 બાજુ રંગાયેલી હોય","બરાબર 2 બાજુ રંગાયેલી હોય","3 બાજુ રંગાયેલી હોય"][k]+" એવા નાના ક્યુબ કેટલા?",f:stack([...Array(n)].map(()=>Array(n).fill(n)),n>4?20:n>3?24:28,"vst"),...nums(v,[m**3,6*m*m,12*m,8,n**3,v+4,v-2]),why:["અંદરનો ભાગ જ રંગ વગરનો રહે છે: "+m+"×"+m+"×"+m+" = "+v+".","દરેક બાજુની વચ્ચેના ક્યુબ: 6 × "+m+" × "+m+" = "+v+".","દરેક ધાર પરના, ખૂણા સિવાયના ક્યુબ: 12 × "+m+" = "+v+".","ફક્ત ખૂણાના ક્યુબની 3 બાજુ રંગાય છે: 8 ખૂણા = 8."][k],key:"pc"+n+k}}
  const n=lv===1?2:3,m=lv===3?3:pick(lv===1?[2,3]:[2,3]),mx=lv===1?2:lv===2?3:4,H=[...Array(n)].map(()=>Array(m).fill(0));
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){const c=Math.min(i?H[i-1][j]:mx,j?H[i][j-1]:mx);H[i][j]=i+j===0?mx:Math.max(i+j<2?1:0,c-R(3))}
  const t=H.flat().reduce((a,b)=>a+b,0),ly=[...Array(mx)].map((_,k)=>H.flat().filter(v=>v>k).length);if(t<4||new Set(H.flat()).size<2)return null;
  return{t:"આ ઢગલામાં કુલ કેટલા ક્યુબ છે? (ઉપરના ક્યુબની નીચે ખાલી જગ્યા નથી)",f:stack(H,lv===3?27:32,"vst"),...nums(t,[t-1,t+1,t-2,t+2,t+3,t-3]),why:"નીચેથી ઉપર દરેક સ્તર ગણો: "+ly.join(" + ")+" = "+t+".",chk:{H},key:"st"+H.join("/")};
}
/* ---------- 9. count the triangles, squares, rectangles ---------- */
const cross=(a,b)=>{const[p,q]=a,[r,s]=b,d=(q[0]-p[0])*(s[1]-r[1])-(q[1]-p[1])*(s[0]-r[0]);if(Math.abs(d)<1e-9)return null;const t=((r[0]-p[0])*(s[1]-r[1])-(r[1]-p[1])*(s[0]-r[0]))/d,u=((r[0]-p[0])*(q[1]-p[1])-(r[1]-p[1])*(q[0]-p[0]))/d,e=1e-6;return t<-e||t>1+e||u<-e||u>1+e?null:[p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])]};
const tris=L=>{const A=[];for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=cross(L[i],L[j]);if(a)for(let k=j+1;k<L.length;k++){const b=cross(L[j],L[k]),c=cross(L[i],L[k]);if(b&&c){const s=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2;if(s>1e-4)A.push(s)}}}return A};
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
function count(lv){
  const pic=(L,w=1,h=1)=>svg(200,150,L.map(([a,b])=>`<path class="vn" d="M${r2(100+a[0]*88)} ${r2(75+a[1]*66)}L${r2(100+b[0]*88)} ${r2(75+b[1]*66)}"/>`).join(""),"vm");
  if(R(3)===0){const sqr=R(2),n=lv===1?2:lv===2?3:pick([3,4]),m=lv===1?pick([2,3]):lv===2?pick([2,3]):pick([3,4]);let v,L=[],why,cx,cy;
    if(sqr){cx=[...Array(m+1).keys()];cy=[...Array(n+1).keys()];const p=[];for(let k=1;k<=Math.min(n,m);k++)p.push((n-k+1)*(m-k+1));v=p.reduce((a,b)=>a+b);why="નાનાથી મોટા ચોરસ ગણો: "+p.join(" + ")+" = "+v+"."}
    else{const cut=k=>{const a=[0];for(let i=0;i<k;i++)a.push(a[i]+1+((i*2+k)%3)*.35);return a};cx=cut(m).map(x=>x*1.45);cy=cut(n);v=m*(m+1)/2*n*(n+1)/2;why="આડી બાજુ "+m*(m+1)/2+" રીતે અને ઊભી બાજુ "+n*(n+1)/2+" રીતે પસંદ થાય: "+m*(m+1)/2+" × "+n*(n+1)/2+" = "+v+"."}
    const W=cx[m],H=cy[n],s=Math.min(180/W,130/H),X=x=>r2(100+(x-W/2)*s),Y=y=>r2(75+(y-H/2)*s);
    return{t:"આ આકૃતિમાં કુલ કેટલા "+(sqr?"ચોરસ":"લંબચોરસ")+" છે?",f:svg(200,150,cx.map(x=>`<path class="vn" d="M${X(x)} ${Y(0)}V${Y(H)}"/>`).join("")+cy.map(y=>`<path class="vn" d="M${X(0)} ${Y(y)}H${X(W)}"/>`).join(""),"vm"),...nums(v,[n*m,v+1,v-1,v+2,v-2,v+4,v-3]),why,chk:{sqr,cx,cy,v},key:"q"+sqr+n+m}}
  let L,fan=null,kind=pick(lv===1?["fan","diag"]:lv===2?["fan2","grid2","diag2","fan2"]:["fan3","grid3","star","boxes","fan3"]);const T=[0,-1],Bl=[-1,1],Br=[1,1];
  if(kind.startsWith("fan")){const k=lv===1?R(3)+1:R(3)+1,m=lv===1?0:lv===2?1:2,top=[pick([-.6,-.3,0,.3,.6]),-1];fan=[k+1,m+1];L=[[top,Bl],[top,Br],[Bl,Br],...[...Array(k)].map((_,i)=>[top,lerp(Bl,Br,(i+1)/(k+1))]),...[...Array(m)].map((_,i)=>{const t=(i+1)/(m+1);return[lerp(top,Bl,t),lerp(top,Br,t)]})]}
  if(kind.startsWith("grid")){const n=lv;L=[];for(let i=0;i<n;i++){const t=i/n;L.push([lerp(T,Bl,1-t),lerp(T,Br,1-t)],[lerp(Bl,Br,t),lerp(T,Br,t)],[lerp(Br,Bl,t),lerp(T,Bl,t)])}}
  const S=.85,Q=[[-S,-1],[S,-1],[S,1],[-S,1]],box=[[Q[0],Q[1]],[Q[1],Q[2]],[Q[2],Q[3]],[Q[3],Q[0]]];
  if(kind==="diag")L=[...box,[Q[0],Q[2]],...(R(3)?[[Q[1],Q[3]]]:[]),...(R(3)===0?[[[0,-1],[0,1]]]:[])];
  if(kind==="diag2")L=[...box,[Q[0],Q[2]],[Q[1],Q[3]],...(R(2)?[[[0,-1],[0,1]],[[-S,0],[S,0]]]:[[[-S,0],[S,0]]])];
  if(kind==="star"){const p=[0,1,2,3,4].map(i=>[Math.sin(i*1.2566)*.85,-Math.cos(i*1.2566)]);L=[[0,2],[2,4],[4,1],[1,3],[3,0]].map(([a,b])=>[p[a],p[b]]);if(R(2))L=null}
  if(!L)return null;
  if(kind==="boxes"){const n=pick([2,3]);L=[[[-1,-.6],[1,-.6]],[[-1,.6],[1,.6]]];for(let i=0;i<=n;i++)L.push([[-1+2*i/n,-.6],[-1+2*i/n,.6]]);for(let i=0;i<n;i++)L.push([[-1+2*i/n,-.6],[-1+2*(i+1)/n,.6]],[[-1+2*(i+1)/n,-.6],[-1+2*i/n,.6]])}
  if(R(2)&&kind!=="star")L=L.map(l=>l.map(p=>[p[0],-p[1]]));
  const A=tris(L).map(a=>Math.round(a*2000)).sort((a,b)=>a-b),v=A.length,g=[];A.forEach((a,i)=>{if(i&&a-A[i-1]<8)g[g.length-1]++;else g.push(1)});if(v<2)return null;
  return{t:"આ આકૃતિમાં કુલ કેટલા ત્રિકોણ છે?",f:pic(L),...nums(v,[v-1,v+1,v-2,v+2,v+3,v-3,v+4]),why:fan?"એક આડી લીટી પર "+[...Array(fan[0])].map((_,i)=>fan[0]-i).join(" + ")+" = "+v/fan[1]+" ત્રિકોણ બને."+(fan[1]>1?" આવી "+fan[1]+" આડી લીટી છે: "+v/fan[1]+" × "+fan[1]+" = "+v+".":""):g.length>1&&g.length<6?"નાનાથી મોટા, માપ પ્રમાણે ગણો: "+g.join(" + ")+" = "+v+".":"બધા મળીને "+v+" ત્રિકોણ છે.",chk:{L,v},key:"t"+JSON.stringify(L)};
}
/* ---------- 10. fold the paper, make a hole, open it ---------- */
function paper(lv){
  const f=lv===1?[pick(["R","L","U","D"])]:lv===2?[pick(["R","L"]),pick(["U","D"])]:pick([[pick(["R","L"]),pick(["U","D"])],["X"],["Y"]]),holes=lv===3?2:lv===1?pick([1,2]):1;if(lv===2&&R(2))f.reverse();
  const inside=([x,y])=>f.every(d=>d==="R"?x<2:d==="L"?x>1:d==="U"?y>1:d==="D"?y<2:d==="X"?x>y:x+y<3);   // R: the right half is folded over the left, U: the upper half over the lower
  const mir=(d,[x,y])=>d==="R"||d==="L"?[3-x,y]:d==="U"||d==="D"?[x,3-y]:d==="X"?[y,x]:[3-y,3-x],sh=(d,[x,y])=>d==="R"||d==="L"?[(x+2)%4,y]:d==="U"||d==="D"?[x,(y+2)%4]:[3-x,3-y];
  const cells=[...Array(16).keys()].map(i=>[i%4,i>>2]).filter(inside),h=mix(cells).slice(0,holes);if(h.length<holes)return null;
  const open=(a,g)=>{let s=[...a];for(const d of[...f].reverse())s=s.flatMap(p=>[p,g(d,p)]);return s},P=s=>{const u=new Set(s.map(p=>p[0]+p[1]*4));return[sq(-.95,-.95,1.9,1.9,"l"),...[...u].sort((a,b)=>a-b).map(i=>["c",-.95+(i%4+.5)*.475,-.95+((i>>2)+.5)*.475,.14,"k"])]};
  const right=open(h,mir),W=[open(h,sh),h,right.slice(0,Math.max(1,right.length/2)),right.map(([x,y])=>[y,x])];for(let i=0;i<8;i++)W.push(open(mix(cells).slice(0,holes),mir));
  const o=opts(P(right),W.map(P));if(!o)return null;
  /* the steps: whole paper with the fold line, (half paper with the second fold line), folded paper with the hole */
  const B=88,U=B/4,part=k=>{const c=[...f.slice(0,k)];if(c[0]==="X")return"M0 0H88V88z";if(c[0]==="Y")return"M0 0H88L0 88z";let x0=0,x1=4,y0=0,y1=4;for(const d of c){if(d==="R")x1=2;if(d==="L")x0=2;if(d==="U")y0=2;if(d==="D")y1=2}return`M${x0*U} ${y0*U}H${x1*U}V${y1*U}H${x0*U}z`};
  const line=k=>{const d=f[k],p=f.slice(0,k);let x0=0,x1=B,y0=0,y1=B;for(const q of p){if(q==="R")x1=B/2;if(q==="L")x0=B/2;if(q==="U")y0=B/2;if(q==="D")y1=B/2}const mx=(x0+x1)/2,my=(y0+y1)/2;
    const ar=(a,b)=>{const an=Math.atan2(b[1]-a[1],b[0]-a[0]),q=t=>r2(b[0]-9*Math.cos(an+t))+" "+r2(b[1]-9*Math.sin(an+t));return`<path class="var" d="M${r2(a[0])} ${r2(a[1])}L${r2(b[0])} ${r2(b[1])}M${q(.5)}L${r2(b[0])} ${r2(b[1])}L${q(-.5)}"/>`};
    return d==="R"||d==="L"?`<path class="vfold" d="M44 ${y0}V${y1}"/>`+(d==="R"?ar([70,my],[22,my]):ar([18,my],[66,my])):d==="U"||d==="D"?`<path class="vfold" d="M${x0} 44H${x1}"/>`+(d==="U"?ar([mx,18],[mx,66]):ar([mx,70],[mx,22])):d==="X"?`<path class="vfold" d="M0 0L88 88"/>`+ar([24,64],[62,26]):`<path class="vfold" d="M88 0L0 88"/>`+ar([64,64],[26,26])};
  const n=f.length+1,w=n*B+(n-1)*34+10,st=[...Array(n)].map((_,k)=>`<g transform="translate(${k*(B+34)+5} 5)"><path class="vgh" d="M0 0H88V88H0z"/><path class="vpap" d="${part(k)}"/>${k<f.length?line(k):h.map(p=>`<circle class="vk" cx="${(p[0]+.5)*U}" cy="${(p[1]+.5)*U}" r="6.2"/>`).join("")}</g>`+(k<n-1?`<path class="var2" d="M${k*(B+34)+B+14} 49h16m-6-6l6 6l-6 6"/>`:"")).join("");
  return{t:"કાગળ વાળીને "+(holes>1?"કાણાં પાડ્યાં":"કાણું પાડ્યું")+". ખોલ્યા પછી કાગળ કેવો દેખાશે?",f:svg(w,98,st,"vw"),...o,why:"જેટલી વાર કાગળ વળ્યો, એટલી વાર કાણાં બમણાં થાય, અને વાળેલી લીટીની સામે સરખા અંતરે દેખાય. કુલ કાણાં: "+new Set(right.map(String)).size+".",chk:{f,h},key:f.join("")+h.join("/")};
}
const G={s:series,o:odd,r:relate,t:table,m:l=>flip(false,l),w:l=>flip(true,l),d:dice,c:cubes,n:count,p:paper};
/* small pictures for the topic buttons */
const ic={s:draw([["c",0,0,.66,"l"],...hand(1),["c",...at(1,.86),.13,"o"]],50,50),o:[["circle",27,27],["circle",73,27],["circle",27,73]].map(a=>draw([SH.circle(.4,"t")],a[1],a[2])).join("")+draw([SH.square(.4,"o")],73,73),
  r:draw([SH.square(.86,"l"),SH.tri(.4,"b")]),t:[0,1,2,3].map(i=>`<rect class="${i<3?"vbox":"vask"}" x="${7+i%2*45}" y="${7+(i>>1)*45}" width="41" height="41" rx="8"/>`+(i<3?draw([[SH.circle,SH.tri,SH.square][i](.24,["b","k","l"][i])],27.5+i%2*45,27.5+(i>>1)*45):"")).join("")+`<text class="vq" x="72.500" y="85">?</text>`,
  m:word([["R",0]],25,50,46)+word([["R",1]],75,50,46)+`<path class="vmir" d="M50 8v84"/>`,w:word([["R",0]],50,25,42)+word([["R",2]],50,75,42)+`<path class="vwater" d="M10 50q10-8 20 0t20 0 20 0 20 0"/>`,
  d:cube([5,3,1],50,51,45),c:stack([[2,1],[1,1]],27,"").replace(/<\/?svg[^>]*>/g,""),n:draw([["l",[0,-.9],[-.95,.8]],["l",[0,-.9],[.95,.8]],["l",[-.95,.8],[.95,.8]],["l",[0,-.9],[0,.8]],["l",[-.5,0],[.5,0]]]),
  p:`<path class="vgh" d="M10 10H90V90H10z"/><path class="vpap" d="M10 10H50V90H10z"/><path class="vfold" d="M50 10V90"/><circle class="vk" cx="30" cy="34" r="8"/><circle class="vr2" cx="70" cy="34" r="8"/>`};
return{topics:[["x","મિશ્ર"],["s","આકૃતિ શ્રેણી"],["o","અલગ આકૃતિ"],["r","આકૃતિ સંબંધ"],["t","ખૂટતી આકૃતિ"],["m","અરીસો"],["w","પાણીમાં પ્રતિબિંબ"],["d","પાસો"],["c","ક્યુબ ગણો"],["n","આકૃતિ ગણો"],["p","કાગળ અને કાણાં"]],
  icon:k=>svg(k==="c"?102:100,k==="c"?116:100,ic[k]),make(k,lv){for(let i=0;i<400;i++){const q=G[k](lv);if(q){q.k=k;q.key=k+q.key;return q}}return null}};
})();
