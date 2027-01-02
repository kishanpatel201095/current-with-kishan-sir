{
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const dkey=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const today=()=>dkey(new Date());
const addDays=n=>{const d=new Date();d.setDate(d.getDate()+n);return dkey(d)};
const isISO=k=>/^\d{4}-\d{2}-\d{2}$/.test(k||"");
const pDate=k=>{const[y,m,d]=k.split("-").map(Number);return new Date(y,m-1,d)};
const gDate=k=>isISO(k)?pDate(k).toLocaleDateString("gu-IN",{day:"numeric",month:"long",year:"numeric"}):"";
const dLabel=d=>d===today()?"આજ":d===addDays(-1)?"ગઈકાલ":pDate(d).toLocaleDateString("gu-IN",{day:"numeric",month:"short"});
const daysTo=k=>Math.round((pDate(k)-pDate(today()))/864e5);
const KEY="tk_ca_quiz_v1",L="ABCDE",NEG=0.25,NA=4;
const VIEWS=["home","ca","bharti","updates","mcq","pdf","test","planner","games","social","settings","din","exams","maha","daud","papers","syllabus"];
const SCOPES=[["world","વિશ્વ"],["india","ભારત"],["gujarat","ગુજરાત"]];
const SNAME={world:"વિશ્વ",india:"ભારત",gujarat:"ગુજરાત"};
const fmt=n=>String(Math.round(n*100)/100);

let S={papers:{},pdfs:[],history:[],wrong:{},okq:{},saved:{},days:[],plan:{},game:{},seen:"",updAsk:""};
try{const raw=localStorage.getItem(KEY);if(raw)Object.assign(S,JSON.parse(raw))}catch(e){}
// the subject "સાંસ્કૃતિક વારસો" is now called "ભારતનો વારસો": keep the old scores
for(const h of Array.isArray(S.history)?S.history:[])if(h&&typeof h.set==="string")h.set=h.set.replace("subtest-સાંસ્કૃતિક વારસો|","subtest-ભારતનો વારસો|");
function defaults(){
  S.plan=Object.assign({date:"",hours:4,exam:"",subs:[],week:{},done:{},log:{}},S.plan);
  const P=S.plan;if(P.v!==2){P.done={};P.log={};P.v=2}
  if(!Array.isArray(P.subs))P.subs=[];
  for(const k of["week","done","log"])if(!P[k]||typeof P[k]!=="object"||Array.isArray(P[k]))P[k]={};
  for(let d=0;d<7;d++)P.week[d]=(Array.isArray(P.week[d])?P.week[d]:[]).filter(x=>x&&typeof x.sub==="string"&&x.min>0);
  const cut=addDays(-60);for(const k of["done","log"])for(const d of Object.keys(P[k]))if(d<cut)delete P[k][d];
  S.game=Object.assign({tl:0,rf:0,mm:0,tp:0,sm:0,ch:0,wh:0,mp:0,in:0,od:0,so:0},S.game);
  for(const k of["papers","wrong","okq","saved"])S[k]=S[k]||{};
  if(!S.set||typeof S.set!=="object"||Array.isArray(S.set))S.set={};
  for(const k of["pdfs","history","days"])if(!Array.isArray(S[k]))S[k]=[];
}
defaults();
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const cache=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(KEY+k));localStorage.setItem(KEY+k,JSON.stringify(v))}catch(e){return null}};

let Q=null,timer=null,left=0;
/* the answers of the last attempt of every test, for "જવાબો જુઓ" beside "ફરી આપો": {test id: {a: one sign per question in the order of the file ("-" = no answer), g: negative mark, t: time}} */
let ANS=cache("_ans");if(!ANS||typeof ANS!=="object"||Array.isArray(ANS))ANS={};
// on a slow connection the saved page of before can meet this newer file: its missing parts are added unseen, so nothing stops
for(const id of["ctLook","rBar","rKeys"])if(!$(id)){const b=document.createElement("button");b.id=id;b.style.display="none";document.body.append(b)}
const withK=qs=>qs.map((q,k)=>({...q,k})); // k: the place in the file, because a test is shown shuffled
function ansPut(id,qs,ans,g){
  const a=Array(qs.length).fill("-");qs.forEach((q,i)=>{if(ans[i]!=null)a[q.k==null?i:q.k]=ans[i]});
  delete ANS[id];ANS[id]={a:a.join(""),g,t:Date.now()};for(const k of Object.keys(ANS).slice(0,-1500))delete ANS[k];cache("_ans",ANS);
}
/* c: a test that was taken before. had: its answers when they are kept elsewhere. Without kept answers (taken before this was built) only the known mistakes are marked */
function look(c,had){
  const x=ANS[c.id],h=S.history.filter(x=>x.set===c.id).pop()||{},k=x&&typeof x.a==="string"&&x.a.length===c.qs.length?{ans:[...x.a].map(v=>v==="-"?null:+v),neg:+x.g||0,at:x.t}:had;
  if(!c.qs.length)return;Q=Object.assign({i:0,ans:[],mode:"test",neg:0,look:true,at:h.at},c,k||{old:true,last:h});finish();
}
const lookBtn=(d,on)=>on?`<button class="ghost" data-look="1" ${d}>જવાબો જુઓ</button>`:"";
const qid=q=>q.q.slice(0,80);
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function streak(){const set=new Set(S.days);let n=0;const d=new Date();if(!set.has(dkey(d)))d.setDate(d.getDate()-1);while(set.has(dkey(d))){n++;d.setDate(d.getDate()-1)}return n}

function norm(d){
  if(Array.isArray(d))d={questions:d};
  if(!d||!Array.isArray(d.questions))return null;
  const qs=d.questions.filter(q=>q&&q.q&&Array.isArray(q.options)&&q.options.length>=2&&Number.isInteger(+q.answer)&&+q.answer>=0&&+q.answer<Math.min(4,q.options.length))
    .map(q=>({q:String(q.q),options:q.options.slice(0,4).map(String),answer:+q.answer,exp:String(q.exp||""),gk:String(q.gk||""),sub:String(q.sub||"")}));
  if(!qs.length)return null;
  return{title:String(d.title||""),exam:String(d.exam||""),year:String(d.year||""),questions:qs};
}

/* ---------- online content: current affairs, jobs, PDFs ---------- */
const BASE=()=>TK.CONTENT_URL?TK.CONTENT_URL.replace(/\/$/,"")+"/":"";
const str=x=>String(x==null?"":x).trim();
async function getJSON(path){try{const r=await fetch(BASE()+path,{cache:"no-store"});if(!r.ok)return null;return await r.json()}catch(e){return null}}
const UPD_KIND={call:["કોલ લેટર","world"],result:["રિઝલ્ટ","gujarat"],key:["આન્સર કી","india"]};
let UPD=cache("_upd")||{updated:"",items:[]};
/* Qualification levels for "મારી લાયકાત". Each level lists the job levels a student who has it can apply for. "svc" = only for people already in government service. */
const EDU={"10":["10 પાસ",["10"]],"12":["12 પાસ",["10","12"]],iti:["ITI",["10","iti"]],dip:["ડિપ્લોમા",["10","dip"]],grad:["સ્નાતક",["10","12","grad"]],pg:["અનુસ્નાતક",["10","12","grad","pg"]]};
function guessEdu(j){ // for a recruitment without the "edu" list
  const t=str(j.qual)+" ",a=[];if(!t.trim())return a;
  if(/પ્રતિનિયુક્તિ/.test(str(j.title)+str(j.posts)))return["svc"];
  if(/10 પાસ|ધોરણ 10|SSC પાસ|મેટ્રિક/.test(t))a.push("10");
  if(/12 પાસ|ધોરણ 12|HSC/.test(t))a.push("12");
  if(/ITI|આઈ\.?ટી\.?આઈ/.test(t))a.push("iti");
  if(/ડિપ્લોમા/.test(t))a.push("dip");
  if(/(^|[^ુ])સ્નાતક|B\.?E\b|B\.?\s?Tech|B\.?Sc|B\.?A\b|B\.?Com|BBA|BCA|MBBS|LLB|ડિગ્રી/.test(t.replace(/અનુસ્નાતક/g,"")))a.push("grad");
  if(/અનુસ્નાતક|M\.?Sc|M\.?A\b|M\.?Com|MBA|MCA|M\.?\s?Tech|PhD|માસ્ટર/.test(t))a.push("pg");
  return a;
}
let CA=cache("_ca")||{},JOBS=normJobs(cache("_jobs"))||{updated:"",jobs:[]},PDFX=cache("_pdf")||{daily:[],monthly:[]};
let caDate="",caScope="world",caSavedOnly=false,ready=false,caShown=[];
let PLAN=null,caWeek=null; // PLAN: n/plan.json, the day's notifications (made by tools/notify.py). caWeek: the 5 stories of a Sunday notification, while they are shown
const CA_DAYS=5; // days of current affairs kept in the app; older ones are in the PDFs
function normCA(d){
  if(!d||!Array.isArray(d.items))return null;
  const arr=x=>Array.isArray(x)?x.map(str).filter(Boolean).slice(0,6):[];
  const items=d.items.filter(i=>i&&i.title&&i.news).slice(0,25).map(i=>({scope:SNAME[i.scope]?i.scope:"india",cat:str(i.cat),title:str(i.title),news:str(i.news),points:arr(i.points),gk:arr(i.gk),top:i.top===true,hl:(Array.isArray(i.hl)?i.hl:[]).map(str).filter(h=>h.length>1).slice(0,14),
    qa:(Array.isArray(i.qa)?i.qa:[]).filter(q=>Array.isArray(q)&&q[0]&&q[1]).slice(0,3).map(q=>[str(q[0]),str(q[1])])}));
  // "test": the day's questions, the same ones as in the YouTube video. [q, four options, index of the answer, explanation]
  const test=(Array.isArray(d.test)?d.test:[]).filter(q=>q&&str(q.q)&&Array.isArray(q.o)&&q.o.length===4&&q.o.every(str)&&Number.isInteger(q.a)&&q.a>=0&&q.a<4).slice(0,20).map(q=>({q:str(q.q),o:q.o.map(str),a:q.a,e:str(q.e)}));
  return items.length?{items,test}:null;
}
function normJobs(d){
  if(!d||!Array.isArray(d.jobs))return null;
  const jobs=d.jobs.filter(j=>j&&j.title&&j.org).map(j=>({scope:j.scope==="gujarat"?"gujarat":"central",org:str(j.org),title:str(j.title),vac:str(j.vac),posts:str(j.posts),qual:str(j.qual),age:str(j.age),mode:str(j.mode),
    start:isISO(j.start)?j.start:"",last:isISO(j.last)?j.last:"",lastTxt:str(j.lastTxt),fee:str(j.fee),edu:Array.isArray(j.edu)?j.edu.map(str).filter(k=>k==="svc"||EDU[k]):guessEdu(j),posted:isISO(j.posted)?j.posted:"",official:/^https:\/\//.test(j.official||"")?j.official:""}));
  return{updated:isISO(d.updated)?d.updated:"",jobs};
}
/* Results, call letters and answer keys (updates.json), filled by the daily update. */
function normUpd(d){
  if(!d||!Array.isArray(d.items))return null;
  return{updated:isISO(d.updated)?d.updated:"",items:d.items.filter(u=>u&&u.title&&u.org&&UPD_KIND[u.kind]).map(u=>({kind:u.kind,org:str(u.org),title:str(u.title),tag:str(u.tag),adv:str(u.adv),exam:str(u.exam),info:str(u.info),
    date:isISO(u.date)?u.date:"",dateLbl:str(u.dateLbl),posted:isISO(u.posted)?u.posted:"",official:/^https:\/\//.test(u.official||"")?u.official:""})).sort((a,b)=>b.posted.localeCompare(a.posted))};
}
/* Exam calendar (exams.json). Dates come from the boards' own notices; "checked" is the day the notice was last read. */
const XG={gpsc:["GPSC","#4338ca"],gsssb:["GSSSB","#0f766e"],gpssb:["GPSSB","#b45309"],police:["પોલીસ","#1d4ed8"],teacher:["TET / TAT","#be185d"]};
function normExams(d){
  if(!d||!Array.isArray(d.exams))return null;
  return{updated:isISO(d.updated)?d.updated:"",exams:d.exams.filter(e=>e&&str(e.id)&&str(e.title)&&XG[e.g]&&(isISO(e.from)||str(e.txt))).map(e=>({id:str(e.id),g:e.g,org:str(e.org),title:str(e.title),short:(str(e.short)||str(e.title)).slice(0,40),adv:str(e.adv),from:isISO(e.from)?e.from:"",to:isISO(e.to)?e.to:"",
    approx:e.approx===true,txt:str(e.txt),note:str(e.note),sort:isISO(e.sort)?e.sort:isISO(e.from)?e.from:"9999-12-31",checked:isISO(e.checked)?e.checked:"",official:/^https:\/\//.test(e.official||"")?e.official:""})).sort((a,b)=>a.sort.localeCompare(b.sort))};
}
let EX=normExams(cache("_ex"))||{updated:"",exams:[]};
function normPdf(d){
  if(!d)return null;
  const ok=f=>/^pdf\/[\w.-]+\.pdf$/.test(f||"");
  return{daily:(Array.isArray(d.daily)?d.daily:[]).filter(x=>x&&isISO(x.date)&&ok(x.file)).map(x=>({date:x.date,file:x.file,n:+x.n||0})).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,50),
    monthly:(Array.isArray(d.monthly)?d.monthly:[]).filter(x=>x&&/^\d{4}-\d{2}$/.test(x.month||"")&&ok(x.file)).map(x=>({month:x.month,part:+x.part||0,file:x.file,n:+x.n||0,note:str(x.note).slice(0,60)})).sort((a,b)=>b.month.localeCompare(a.month)||a.part-b.part).filter((x,i,a)=>new Set(a.slice(0,i+1).map(y=>y.month)).size<=12)};
}
const caDates=()=>Object.keys(CA).filter(isISO).sort().reverse();
const inScope=(it,s)=>s==="world"||it.scope===s||(s==="india"&&it.scope==="gujarat");
async function loadOnline(){
  const got={};
  const[jobs,pdf,upd,exs]=await Promise.all([getJSON("jobs.json"),getJSON("pdf/index.json"),getJSON("updates.json"),getJSON("exams.json"),
    ...[...Array(CA_DAYS)].map(async(_,i)=>{const d=addDays(-i),n=normCA(await getJSON("ca/"+d+".json"));if(n)got[d]=n})]);
  Object.assign(CA,got);
  const min=addDays(1-CA_DAYS);for(const k of Object.keys(CA))if(k<min)delete CA[k];
  cache("_ca",CA);
  const j=normJobs(jobs);if(j){JOBS=j;cache("_jobs",j)}
  const u=normUpd(upd);if(u){UPD=u;cache("_upd",u)}
  const x=normExams(exs);if(x){EX=x;cache("_ex",exs);examMoved()}
  await dinLoad(today().slice(5,7));
  const p=normPdf(pdf);if(p){PDFX=p;cache("_pdf",p)}
  ready=true;
  if(!Q&&view()!=="games"&&RENDER[view()])RENDER[view()]();
}

/* ---------- the day's test ---------- */
const dayTest=d=>(CA[d]&&CA[d].test)||[],dayId=d=>"daily-"+d,DAY_SEC=45;
const dayDone=d=>S.history.filter(x=>x.set===dayId(d));
const dayName=d=>(d===today()?"આજની":pDate(d).toLocaleDateString("gu-IN",{day:"numeric",month:"long"})+"ની")+" Current Affairs Test";
const dayInfo=d=>dayTest(d).length+" પ્રશ્ન · "+Math.ceil(dayTest(d).length*DAY_SEC/60)+" મિનિટ";
const dayQs=d=>withK(dayTest(d).map(q=>({q:q.q,options:q.o,answer:q.a,exp:q.e,gk:"",sub:""})));
const lookDay=(d,back)=>look({id:dayId(d),title:dayName(d),qs:dayQs(d),total:dayTest(d).length*DAY_SEC,back});
function startDay(d,back){
  const t=dayTest(d);if(!t.length)return;
  const first=PLAN&&PLAN.date===d&&t[PLAN.testq]?t[PLAN.testq].q:"",qs=shuffle(dayQs(d));
  if(first)qs.sort((a,b)=>(b.q===first)-(a.q===first)); // the question of the evening notification comes first
  start({id:dayId(d),title:dayName(d),qs,mode:"test",total:t.length*DAY_SEC,back});
}
/* ---------- navigation ---------- */
const view=()=>{const h=location.hash.slice(1).split("/")[0];return VIEWS.includes(h)?h:"home"};
/* one exam on a page of its own: #papers/gpsc, #test/bus. subIn: the student came from the list of exams, so "back" is the phone's back */
const sub=()=>location.hash.slice(1).split("/")[1]||"";
let subIn=false;
const subGo=k=>{subIn=true;location.hash=view()+"/"+k},subBack=()=>{if(subIn)return history.back();location.replace("#"+view())};
let subV=view();
addEventListener("hashchange",()=>{if(!sub()||view()!==subV)subIn=false;subV=view()});
const subBtn=`<button class="mbk" data-a="all"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5l-7 7 7 7M4.500 12H20"/></svg>બધી પરીક્ષા</button>`;
/* the coloured heading of such a page: name, line, cartoon and colours of the exam; without x the heading of the list */
function subHead(id,x){
  const m=$(id),b=m.querySelector(".band"),h=b.querySelector("h1"),p=b.querySelector("p");let c=b.querySelector(".bpic");
  if(b.h0==null){b.h0=h.textContent;b.p0=p.textContent}
  h.textContent=x?x.h:b.h0;p.textContent=x?x.p:b.p0;b.classList.toggle("bsub",!!x);
  if(x&&x.col&&x.col.length>1){m.style.setProperty("--g1",x.col[1]);m.style.setProperty("--g2",x.col[0])}else{m.style.removeProperty("--g1");m.style.removeProperty("--g2")}
  if(c)c.remove();if(x&&x.pic){c=document.createElement("span");c.className="bpic";c.innerHTML=`<img src="${esc(BASE()+x.pic)}" alt="" width="104" height="118">`;b.appendChild(c)}
}
let shownV="";
function show(v){
  if(shownV==="result"&&v!=="result")abLeave();shownV=v;
  for(const m of document.querySelectorAll("main"))m.hidden=m.id!==v;
  $("nav").hidden=v==="run";
  for(const a of document.querySelectorAll("nav a"))a.toggleAttribute("aria-current",a.getAttribute("href")==="#"+v);
  $("setBtn").toggleAttribute("aria-current",v==="settings");$("setBtn").hidden=v==="run";$("repBtn").hidden=v==="run"||!document.body.classList.contains("rep");
  clearInterval(rfT);
  window.scrollTo(0,0);
  if(RENDER[v])RENDER[v]();
}
function go(v){clearInterval(timer);Q=null;snap();if(view()===v)show(v);else location.hash=v}
addEventListener("hashchange",()=>{clearInterval(timer);Q=null;snap();show(view())});
function snap(){const h=(window.claude||{}).hot;if(h&&h.snapshot)h.snapshot(()=>({Q}))}

/* ---------- opened from a notification ----------
   #puzzle: the day's puzzle · #daytest: today's test · #quiz: the night's 10 questions · #week: Sunday's 5 stories · #update: the question to update the app, also when it was already asked today. App version 1.0 passes on only links made of letters.
   When the thing is not there (no network, an old notification), the nearest screen opens instead. */
const okPuzzle=p=>!!p&&["map","who","odd","sort"].includes(p.type)&&!!str(p.q)&&Array.isArray(p.o)&&p.o.length>1&&p.o.every(x=>typeof x==="string")&&Number.isInteger(p.a)&&p.a>=0&&p.a<p.o.length;
async function loadPlan(){const p=await getJSON("n/plan.json");if(p&&isISO(p.date))PLAN=p;return PLAN}
const until=async f=>{for(let i=0;i<48&&!f();i++)await new Promise(r=>setTimeout(r,250));return f()};
const DEEP={
  update:["home",async()=>{updLink=true;await checkNotice();if(updLink){updLink=false;if(APPV)afterSplash(()=>toast("તમારી એપ અપડેટ થયેલી છે"))}}],
  puzzle:["games",async()=>{await loadPlan();if(PLAN&&okPuzzle(PLAN.puzzle)&&view()==="games")gOpen("nq")}],
  daytest:["ca",async()=>{await Promise.all([loadPlan(),until(()=>ready)]);const d=caDates()[0];if(view()!=="ca"||Q)return;if(d&&dayTest(d).length)afterSplash(()=>startDay(d,"ca"))}],
  quiz:["mcq",async()=>{await loadPlan();const z=PLAN&&PLAN.quiz,qs=z&&isISO(z.date)&&Array.isArray(z.qs)?normPack({tests:[{q:z.qs}]},str(z.sub)):[];if(qs.length&&view()==="mcq"&&!Q)afterSplash(()=>{if(!Q)start({id:"quiz-"+z.date,title:"રાત્રિ ક્વિઝ: "+str(z.sub),qs,mode:"test",total:qs.length*48,back:"mcq"})})}],
  week:["ca",async()=>{await loadPlan();const w=PLAN&&Array.isArray(PLAN.week)?PLAN.week.filter(x=>x&&isISO(x.d)).flatMap(x=>{const n=normCA({items:[x.it]});return n?[{d:x.d,it:n.items[0]}]:[]}):[];if(w.length&&view()==="ca"){caWeek=w;caSavedOnly=false;caScope="world";await until(()=>ready);renderCA()}}]
};
function deepLink(){const h=location.hash.slice(1),d=DEEP[h];if(!d)return;history.replaceState(null,"","#"+d[0]);show(d[0]);d[1]()}
addEventListener("hashchange",()=>{if(view()!=="ca")caWeek=null;deepLink()});

/* ---------- home ---------- */
/* The newest 100 Gujarat and 60 central recruitments are kept; the daily update trims the file the same way.
   A recruitment whose last date has passed stays in the list, shown in grey below the open ones. */
const EDU_ORDER=["","10","12","iti","dip","grad","pg"];
const JOB_CAP={gujarat:100,central:60},JOB_PAGE=20;
/* the app's own order: newest day first; two or more of one day change places by 1 or 2 (b a, or b c a). A day with a single item keeps its place, so one new item stays on top. */
function ownOrder(list){const out=[];for(let i=0;i<list.length;){let j=i;while(j<list.length&&list[j].posted===list[i].posted)j++;
  for(let k=i;k<j;k+=3){const g=list.slice(k,Math.min(k+3,j));if(g.length>1)g.push(g.shift());out.push(...g)}i=j}return out}
const jobsOf=s=>ownOrder(JOBS.jobs.filter(j=>j.scope===s).sort((a,b)=>(b.posted||"").localeCompare(a.posted||""))).slice(0,JOB_CAP[s]||60);
const jobOver=j=>!!(j.last&&daysTo(j.last)<0);
const liveJobs=s=>jobsOf(s).filter(j=>!jobOver(j));
/* When the new edition comes. The daily update starts at 5:43 and is online at about 6:00 to 6:25; between midnight and then the latest edition is yesterday's. */
const NEW_AT="6:30",dShort=k=>pDate(k).toLocaleDateString("gu-IN",{day:"numeric",month:"long"});
function whenNew(id,always){
  const d=caDates()[0],late=ready&&d&&d<today()&&navigator.onLine!==false,n=new Date(),before=n.getHours()*60+n.getMinutes()<390,el=$(id);
  el.hidden=!d||!(late||always);el.classList.toggle("ok",!late);
  el.querySelector("span").textContent=late?dShort(today())+"નું નવું Current Affairs "+(before?"સવારે "+NEW_AT+" સુધીમાં આવશે":"થોડી વારમાં આવશે"):"નવું Current Affairs રોજ સવારે "+NEW_AT+" સુધીમાં આવે છે";
}
/* Light / dark button in the header. Without a choice the app follows the phone; a choice that equals the phone's own setting is not stored.
   index.html reads tk_theme before the first paint. */
const sysDark=matchMedia("(prefers-color-scheme: dark)"),rootEl=document.documentElement;
const isDark=()=>rootEl.dataset.theme?rootEl.dataset.theme==="dark":sysDark.matches;
function themeShow(){const d=isDark();rootEl.classList.toggle("dk",d);$("thmBtn").setAttribute("aria-label",d?"Light mode ચાલુ કરો":"Dark mode ચાલુ કરો");$("thmBtn").title=d?"Light mode":"Dark mode"}
$("thmBtn").onclick=()=>{
  const d=!isDark(),own=d!==sysDark.matches;
  if(own)rootEl.dataset.theme=d?"dark":"light";else delete rootEl.dataset.theme;
  try{own?localStorage.setItem("tk_theme",d?"dark":"light"):localStorage.removeItem("tk_theme")}catch(e){}
  themeShow();if(view()==="settings")renderSettings();
};
sysDark.addEventListener("change",themeShow);themeShow();
/* the student's exam (shared with the study planner) on the home page */
const examLeft=()=>isISO(S.plan.date)?daysTo(S.plan.date):null;
function examCard(){
  const n=examLeft(),on=n!==null&&n>=0;$("hExam").hidden=!on;if(!on)return;
  $("hExamN").textContent=n||"આજે";$("hExamT").textContent=(n?"દિવસ બાકી · ":"")+(S.plan.exam||"મારી પરીક્ષા");$("hExamD").textContent=n?gDate(S.plan.date):"All the best! શાંતિથી પેપર આપજો.";
}
function renderHome(){
  $("streakN").textContent=streak();
  const d=caDates()[0],has=!!d;
  $("today").textContent=(has?pDate(d):new Date()).toLocaleDateString("gu-IN",{day:"numeric",month:"long",year:"numeric"}).replace(",","");
  $("hDate").textContent=has&&d===today()?"આજનું કરંટ અફેર્સ":"કરંટ અફેર્સ";
  $("hSub").textContent=has?CA[d].items.length+" મહત્વના સમાચાર, પરીક્ષાલક્ષી મુદ્દા અને GK સાથે":ready?"આજની આવૃત્તિ હજુ આવી નથી. રોજ સવારે 6:30 સુધીમાં નવા કરંટ અફેર્સ આવી જાય છે.":"લોડ થઈ રહ્યું છે…";
  $("hScopes").hidden=!has;
  if(has)$("hScopes").innerHTML=SCOPES.map(([k,n])=>`<div><b>${CA[d].items.filter(i=>inScope(i,k)).length}</b>${n}</div>`).join("");
  $("startBtn").disabled=!has;$("startBtn").textContent=has&&d!==today()?dShort(d)+"નું Current Affairs વાંચો":"આજનું Current Affairs વાંચો";whenNew("hNew");
  const h=S.history;
  $("sQuiz").textContent=h.length;
  $("sAvg").textContent=h.length?Math.round(h.reduce((a,x)=>a+Math.max(0,x.score)/x.total,0)/h.length*100)+"%":"0%";
  $("sRead").textContent=S.days.length;
  examCard();dinCard();mhHome();

}

/* ---------- current affairs reading ---------- */
const SH='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.4-4.2A8 8 0 1 1 8.3 18.7z"/><path d="M9 10.5c.5 1.6 1.9 3 3.5 3.5"/></svg>';
const shareUrl=()=>/^https:\/\//.test(TK.SHARE_URL||"")?TK.SHARE_URL:"";
function waShare(t){const u=shareUrl();window.open("https://wa.me/?text="+encodeURIComponent(t+(u?"\n"+u:"")),"_blank","noopener")}
/* "ભૂલ જણાવો" under a question, a news item, a recruitment or a result: what, where it is (ref), its text, what the app says */
const FLAG='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4M5 4h12l-2.500 4L17 12H5"/></svg>';
const errBtn=(w,r,i,m)=>`<button class="err" data-w="${esc(w)}" data-r="${esc(String(r||"").slice(0,120))}" data-i="${esc(i.slice(0,240))}" data-m="${esc((m||"").slice(0,240))}">${FLAG}ભૂલ જણાવો</button>`;
/* Topic picture for each news item, chosen from its category. [gradient from, gradient to, drawing] */
const ART={
  person:["#1d4ed8","#6366f1",'<circle cx="24" cy="15" r="8" fill="#fde68a"/><path d="M7 43c0-9.500 7.500-16 17-16s17 6.500 17 16z" fill="#fff"/><path d="M24 27l-4 6 4 10 4-10z" fill="#f43f5e"/>'],
  policy:["#0f766e","#14b8a6",'<rect x="10" y="5" width="28" height="38" rx="4" fill="#fff"/><path d="M16 14h16M16 21h16M16 28h8" stroke="#94a3b8" stroke-width="2.600" stroke-linecap="round"/><circle cx="31" cy="34" r="6.500" fill="#f59e0b"/><path d="M28 34l2.200 2.200 3.800-4.400" stroke="#fff" stroke-width="2.200" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'],
  sports:["#c2410c","#f59e0b",'<path d="M15 6h18v11a9 9 0 0 1-18 0z" fill="#fde047"/><path d="M15 9H8a7 7 0 0 0 8 8.500M33 9h7a7 7 0 0 1-8 8.500" fill="none" stroke="#fde047" stroke-width="3"/><rect x="21" y="25" width="6" height="8" fill="#fbbf24"/><rect x="13" y="33" width="22" height="7" rx="2.500" fill="#fff"/>'],
  defence:["#334155","#64748b",'<path d="M24 4l16 6v12c0 10-7 18-16 22C15 40 8 32 8 22V10z" fill="#fff"/><path d="M24 9l11 4.200V22c0 7-5 13.500-11 16.500z" fill="#cbd5e1"/><path d="M24 14l2.600 5.300 5.800.800-4.200 4.100 1 5.800L24 27.300 18.800 30l1-5.800-4.200-4.100 5.800-.800z" fill="#f59e0b"/>'],
  science:["#6d28d9","#a855f7",'<g fill="none" stroke="#fff" stroke-width="2.600"><ellipse cx="24" cy="24" rx="19" ry="7.500"/><ellipse cx="24" cy="24" rx="19" ry="7.500" transform="rotate(60 24 24)"/><ellipse cx="24" cy="24" rx="19" ry="7.500" transform="rotate(120 24 24)"/></g><circle cx="24" cy="24" r="5" fill="#fde047"/>'],
  economy:["#15803d","#22c55e",'<rect x="7" y="27" width="8" height="15" rx="2" fill="#fff"/><rect x="20" y="20" width="8" height="22" rx="2" fill="#fff"/><rect x="33" y="12" width="8" height="30" rx="2" fill="#fff"/><path d="M7 19l10-7 8 4 14-10" stroke="#fde047" stroke-width="3.200" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'],
  award:["#a16207","#eab308",'<path d="M15 4h8l3 12h-7zM33 4h-8l-3 12h7z" fill="#f43f5e"/><circle cx="24" cy="29" r="14" fill="#fff"/><circle cx="24" cy="29" r="10" fill="#fde68a"/><path d="M24 22l2 4.200 4.600.700-3.300 3.200.800 4.600L24 32.500l-4.100 2.200.800-4.600-3.300-3.200 4.600-.700z" fill="#f59e0b"/>'],
  day:["#be123c","#fb7185",'<rect x="6" y="9" width="36" height="34" rx="6" fill="#fff"/><path d="M6 15a6 6 0 0 1 6-6h24a6 6 0 0 1 6 6v5.500H6z" fill="#881337"/><path d="M15 4.500v8M33 4.500v8" stroke="#fde047" stroke-width="3.200" stroke-linecap="round"/><path d="M24 25l1.900 3.900 4.300.600-3.100 3 .700 4.300L24 34.800l-3.800 2 .700-4.300-3.100-3 4.300-.600z" fill="#f59e0b"/>'],
  world:["#0369a1","#38bdf8",'<circle cx="24" cy="24" r="18" fill="#fff"/><g fill="none" stroke="#0ea5e9" stroke-width="2.400"><circle cx="24" cy="24" r="18"/><path d="M6 24h36M24 6c7.500 6 7.500 30 0 36M24 6c-7.500 6-7.500 30 0 36M9.500 14h29M9.500 34h29"/></g>'],
  gi:["#9d174d","#ec4899",'<path d="M6 8h17l19 19-15 15L8 23z" fill="#fff"/><circle cx="15" cy="16" r="3.800" fill="#f59e0b"/><path d="M21 25l8 8M26 20l9 9" stroke="#f9a8d4" stroke-width="2.800" stroke-linecap="round"/>'],
  infra:["#1e40af","#0ea5e9",'<path d="M12 40V9M36 40V9" stroke="#fff" stroke-width="4.200" stroke-linecap="round"/><path d="M3 22c5.500 0 9-5 9-13 0 15 24 15 24 0 0 8 3.500 13 9 13" stroke="#fde047" stroke-width="2.600" fill="none" stroke-linecap="round"/><path d="M3 30h42" stroke="#fff" stroke-width="4.600" stroke-linecap="round"/>'],
  env:["#166534","#4ade80",'<path d="M41 6C19 6 8 16 8 30c0 3.200.800 6 2 8.200C14 23 24 16.500 35 14 25 20 17.500 28.500 14.500 40.500 16.500 41.500 19 42 22 42 37 42 41 27 41 6z" fill="#fff"/>'],
  news:["#3730a3","#6366f1",'<rect x="6" y="9" width="36" height="31" rx="4" fill="#fff"/><rect x="11" y="14" width="12" height="10" rx="1.800" fill="#f59e0b"/><path d="M27 15.500h10M27 21h10M11 29.500h26M11 35h17" stroke="#94a3b8" stroke-width="2.600" stroke-linecap="round"/>']};
const ART_KEYS=[["person",/નિમણૂક|નેતા|રાજીનામ|અવસાન|શ્રદ્ધાંજલિ/],["sports",/રમત|ખેલ/],["defence",/સંરક્ષણ|સેના|નૌકા|વાયુ/],["science",/વિજ્ઞાન|ટેકનોલોજી|અવકાશ|આરોગ્ય/],["economy",/અર્થ|બેંક|નાણ|વેપાર|ઉદ્યોગ/],["award",/પુરસ્કાર|સન્માન|એવોર્ડ/],["day",/દિવસ/],["gi",/GI/i],["infra",/માળખા|પરિવહન|રેલ|માર્ગ/],["env",/પર્યાવરણ|વન|જળવાયુ|UNESCO|ખેતી|કૃષિ/i],["world",/આંતરરાષ્ટ્રીય|સંસ્થા|વિશ્વ|સમિટ|કરાર/],["policy",/યોજના|નીતિ|કાયદ|બંધારણ|રાજ્ય|સરકાર/]];
const artOf=cat=>ART[(ART_KEYS.find(([,re])=>re.test(cat||""))||["news"])[0]];
/* The picture at the top of every news card: a drawing for the topic. No photos and no logos are used. */
const artHead=(it,label,save)=>{const a=artOf(it.cat);return`<header class="nart" style="--g1:${a[0]};--g2:${a[1]}">
    <div class="nh"><span class="pill">${esc(it.cat||"સમાચાર")}</span>${label}${save}</div>
    <div class="ntt"><h3>${esc(it.title)}</h3><svg viewBox="0 0 48 48" aria-hidden="true">${a[2]}</svg></div></header>`};
/* Main news as separate sentences. A full stop after an abbreviation (ડૉ. / જી. / ડી.સી.) does not end a sentence, nor does one
   inside a quoted name or theme ('Scale Indigenous. Soar Global.' છે). A quote that is never closed is ignored. */
const QUOTE_END={"'":"'",'"':'"',"‘":"’","“":"”"},AFTER_QUOTE=/^(છે|હતી|હતો|હતું|હતા|હશે|રહેશે|રખાઈ|રખાયું|રખાયો|રાખવામાં|નક્કી|નામ|થીમ|અને|એવી|એવું|એવો|જેવી|ની|નો|નું|ના)(?![\u0A80-\u0AFF])/;
const SHORT_END=/^(છે|છો|થઈ|ગઈ|લે|દે)$/,ABBR=/^(પ્રો|ડબ્લ્યુ|ડબલ્યુ|શ્રી|કિમી)$/;
function sentences(t,noQuote){
  const out=[],W=str(t).split(/\s+/);let cur="",q="";
  for(let i=0;i<W.length;i++){
    const w=W[i];let shut=false;cur+=(cur?" ":"")+w;
    if(!noQuote){
      if(q){if(w.includes(q)){q="";shut=true}}
      else{const o=w.replace(/^\(+/,""),e=QUOTE_END[o[0]];if(e&&!o.slice(1).includes(e))q=e}
      if(q||shut&&AFTER_QUOTE.test(W[i+1]||""))continue;
    }
    const m=w.match(/^(.*?)[.?!]["'’”)]*$/);if(!m)continue;
    const b=m[1].replace(/^["'‘“(]+|["'’”)]+$/g,"");
    if(b.includes(".")&&!/\d$/.test(b)||ABBR.test(b)||/^[A-Za-z]{1,3}$/.test(b)||/^[\u0A80-\u0AFF]{1,2}$/.test(b)&&!SHORT_END.test(b))continue;
    out.push(cur);cur="";
  }
  if(q)return sentences(t,true);
  if(cur)out.push(cur);
  return out;
}
/* Icon for each recruitment, chosen from the organisation and post name in the advertisement. [gradient from, gradient to, drawing] */
const JART={
  fire:["#b91c1c","#f97316",'<path d="M25 3c1 8 12 12 12 25a13 13 0 0 1-26 0c0-6 3-9 5.500-12 .500 3 2 5 4 5.500C19 15 21 8 25 3z" fill="#fff"/><path d="M24 27c1.500 3 5 4.500 5 8.500a5 5 0 0 1-10 0c0-3.500 3-5 5-8.500z" fill="#f59e0b"/>'],
  police:["#1e3a8a","#3b82f6",'<path d="M24 4l5 3.500h9V21c0 10-6 17-14 22C16 38 10 31 10 21V7.500h9z" fill="#fff"/><path d="M24 13l2.600 5.300 5.800.800-4.200 4.100 1 5.800L24 26.300 18.800 29l1-5.800-4.200-4.100 5.800-.800z" fill="#f59e0b"/>'],
  defence:["#365314","#65a30d",'<path d="M10 24l14-9 14 9M10 33l14-9 14 9M10 42l14-9 14 9" stroke="#fff" stroke-width="4.200" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 1l1.900 3.900 4.300.600-3.100 3 .700 4.300L24 10.800l-3.800 2 .700-4.300-3.100-3 4.300-.600z" fill="#fde047"/>'],
  court:["#581c87","#9333ea",'<path d="M24 9v30M15 41h18M9 13h30" stroke="#fff" stroke-width="3.400" stroke-linecap="round"/><path d="M12 13L6.500 26M12 13l5.500 13M36 13l-5.500 13M36 13l5.500 13" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M4.500 26h15a7.500 7.500 0 0 1-15 0zM28.500 26h15a7.500 7.500 0 0 1-15 0z" fill="#fde047"/><circle cx="24" cy="8" r="3.400" fill="#fde047"/>'],
  bank:["#166534","#22c55e",'<path d="M24 4l20 12H4z" fill="#fff"/><rect x="5" y="37" width="38" height="6.500" rx="1.800" fill="#fff"/><path d="M11 21v12M19.700 21v12M28.300 21v12M37 21v12" stroke="#fff" stroke-width="4.400" stroke-linecap="round"/><circle cx="24" cy="11.500" r="2.800" fill="#f59e0b"/>'],
  rail:["#0e7490","#22d3ee",'<rect x="11" y="4" width="26" height="31" rx="7" fill="#fff"/><rect x="15" y="9" width="18" height="11" rx="2.500" fill="#0ea5e9"/><circle cx="17.500" cy="27.500" r="2.700" fill="#f59e0b"/><circle cx="30.500" cy="27.500" r="2.700" fill="#f59e0b"/><path d="M16 36l-5 8M32 36l5 8M13 41h22" stroke="#fff" stroke-width="3" stroke-linecap="round"/>'],
  post:["#b91c1c","#f87171",'<rect x="4" y="10" width="40" height="29" rx="5" fill="#fff"/><path d="M8 15l16 12.500L40 15" stroke="#ef4444" stroke-width="3.200" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="37" cy="33" r="3" fill="#f59e0b"/>'],
  health:["#0f766e","#2dd4bf",'<rect x="6" y="6" width="36" height="36" rx="10" fill="#fff"/><path d="M24 14v20M14 24h20" stroke="#ef4444" stroke-width="7.500" stroke-linecap="round"/>'],
  air:["#4f46e5","#38bdf8",'<path d="M24 3c2 0 3.500 2 3.500 5v9L44 27v4.500l-16.500-5v9L33 40v3.500l-9-2.500-9 2.500V40l5.500-4.500v-9L4 31.500V27l16.500-10V8c0-3 1.500-5 3.500-5z" fill="#fff"/><circle cx="24" cy="9" r="1.800" fill="#f59e0b"/>'],
  port:["#1e3a8a","#0ea5e9",'<circle cx="24" cy="8.500" r="4.200" fill="none" stroke="#fff" stroke-width="3.200"/><path d="M24 13v29M16 20h16" stroke="#fff" stroke-width="3.600" stroke-linecap="round"/><path d="M8 28c0 8 7 14 16 14s16-6 16-14" stroke="#fff" stroke-width="3.600" fill="none" stroke-linecap="round"/><path d="M4.500 32L8 26l4.500 4.500M43.500 32L40 26l-4.500 4.500" stroke="#fde047" stroke-width="2.800" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'],
  power:["#3730a3","#818cf8",'<path d="M28 3L9 27h12l-3 18 21-26H26z" fill="#fde047" stroke="#fff" stroke-width="2.400" stroke-linejoin="round"/>'],
  bus:["#c2410c","#fb923c",'<rect x="12" y="37" width="7" height="7" rx="2.200" fill="#fde047"/><rect x="29" y="37" width="7" height="7" rx="2.200" fill="#fde047"/><rect x="8" y="5" width="32" height="34" rx="6" fill="#fff"/><rect x="12" y="10" width="24" height="13" rx="2.500" fill="#0ea5e9"/><circle cx="15.500" cy="31" r="2.500" fill="#f59e0b"/><circle cx="32.500" cy="31" r="2.500" fill="#f59e0b"/>'],
  teach:["#9d174d","#ec4899",'<path d="M24 12C19 8 12 7 5 8v29c7-1 14 0 19 4 5-4 12-5 19-4V8c-7-1-14 0-19 4z" fill="#fff"/><path d="M24 12v29" stroke="#ec4899" stroke-width="2.400"/><path d="M10 15.500c4-.300 7 .300 10 1.800M10 22.500c4-.300 7 .300 10 1.800M10 29.500c4-.300 7 .300 10 1.800M28 17.300c3-1.500 6-2.100 10-1.800M28 24.300c3-1.500 6-2.100 10-1.800M28 31.300c3-1.500 6-2.100 10-1.800" stroke="#94a3b8" stroke-width="2" fill="none" stroke-linecap="round"/>'],
  univ:["#6d28d9","#a855f7",'<path d="M12 25v9c0 3.300 5.500 6 12 6s12-2.700 12-6v-9l-12 6.300z" fill="#e9d5ff"/><path d="M24 7L2 19l22 12 22-12z" fill="#fff"/><path d="M41 22v11" stroke="#fde047" stroke-width="2.800" stroke-linecap="round"/><circle cx="41" cy="36" r="3" fill="#fde047"/>'],
  env:["#166534","#4ade80",ART.env[2]],
  eng:["#334155","#64748b",'<g fill="#fff">'+[0,45,90,135,180,225,270,315].map(a=>`<rect x="20" y="3" width="8" height="10" rx="2.200" transform="rotate(${a} 24 24)"/>`).join("")+'<circle cx="24" cy="24" r="14"/></g><circle cx="24" cy="24" r="6" fill="#f59e0b"/>'],
  civic:["#0369a1","#38bdf8",'<rect x="5" y="18" width="16" height="26" rx="2.500" fill="#fff"/><rect x="24" y="5" width="19" height="39" rx="2.500" fill="#fff"/><path d="M10 24.500h6M10 31h6M10 37.500h6M29.500 12h8M29.500 19h8M29.500 26h8M29.500 33h8" stroke="#0ea5e9" stroke-width="3.200" stroke-linecap="round"/>'],
  office:["#3730a3","#6366f1",'<path d="M17 14v-4.500a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3V14" fill="none" stroke="#fff" stroke-width="3.400"/><rect x="5" y="13" width="38" height="28" rx="5.500" fill="#fff"/><path d="M5 25h38" stroke="#a5b4fc" stroke-width="2.800"/><rect x="19.500" y="21" width="9" height="8" rx="2.200" fill="#f59e0b"/>']};
/* First match wins, so the more specific kinds come first. Anything else gets the briefcase. */
const JART_KEYS=[
  ["fire",/ફાયર|અગ્નિશમન|Fire/i],
  ["police",/પોલીસ|Police|કોન્સ્ટેબલ|લોકરક્ષક|\b(PSI|LRD|SRPF)\b|હોમગાર્ડ|જેલ/i],
  ["defence",/આર્મી|સેના|નેવી|નૌકાદળ|એરફોર્સ|અગ્નિવીર|કોસ્ટ ગાર્ડ|સંરક્ષણ|\b(BSF|CRPF|CISF|ITBP|SSB|DRDO|NDA|CDS|Army|Navy)\b/],
  ["court",/કોર્ટ|ન્યાય|Court|લીગલ|કાયદા/i],
  ["bank",/બેંક|બેન્ક|Bank|વીમા|\b(RBI|SBI|IBPS|NABARD|LIC|SEBI)\b|નાબાર્ડ/i],
  ["rail",/રેલવે|રેલ્વે|Railway|મેટ્રો|\bRR[BC]\b/i],
  ["post",/ઇન્ડિયા પોસ્ટ|India Post|પોસ્ટ ઓફિસ|ટપાલ|ડાક|\bGDS\b/i],
  ["health",/મેડિકલ|હોસ્પિટલ|આરોગ્ય|હેલ્થ|નર્સ|તબીબ|ડોક્ટર|ફાર્માસિસ્ટ|ફાર્મસી|લેબ ટેક|આયુષ|એઇમ્સ|\b(ICMR|AIIMS|NHM)\b/],
  ["air",/એરપોર્ટ|એવિએશન|એર ઇન્ડિયા|વિમાન|\bAAI\b/],
  ["port",/પોર્ટ ઓથોરિટી|પોર્ટ ટ્રસ્ટ|બંદર|શિપ|મેરીટાઇમ|ડોકયાર્ડ/],
  ["power",/વીજ|પાવર|ઊર્જા|ગ્રીડ|ઓઇલ|પેટ્રોલિયમ|GRID|\b(GETCO|GSECL|UGVCL|PGVCL|MGVCL|DGVCL|NTPC|ONGC|IOCL|BPCL|HPCL|GAIL)\b/],
  ["bus",/GSRTC|કંડક્ટર|ડ્રાઇવર|પરિવહન નિગમ/],
  ["teach",/શિક્ષક|વિદ્યાસહાયક|શિક્ષણ સહાયક|પ્રોફેસર|અધ્યાપક|લેક્ચરર|આચાર્ય|ટીચર|\b(TET|TAT|HTAT|KVS|NVS)\b/],
  ["univ",/યુનિવર્સિટી|વિદ્યાપીઠ|કોલેજ|રિસર્ચ|સંશોધન|ફેલો|ઇન્સ્ટિટ્યૂટ|\b(UGC|JRF|SRF|NIT|IISER)\b|\bII[TM]/],
  ["env",/વનરક્ષક|વન રક્ષક|વન વિભાગ|ફોરેસ્ટ|કૃષિ|ખેતી|પશુ|ડેરી|બાગાયત/],
  ["eng",/એન્જિનિયર|ઇજનેર|ટેકનિકલ|ટેકનિશિયન|એપ્રેન્ટિસ|મિકેનિક|ઇસરો|\b(ISRO|ITI)\b/],
  ["civic",/નગરપાલિકા|પંચાયત|કોર્પોરેશન|તલાટી|\b(AMC|SMC|VMC|RMC)\b/]];
const jobKind=j=>(JART_KEYS.find(([,re])=>re.test((j.org||"")+" "+(j.title||"")))||["office"])[0];
const jobIcon=j=>{const a=JART[jobKind(j)];return`<span class="jic" style="--g1:${a[0]};--g2:${a[1]}"><svg viewBox="0 0 48 48" aria-hidden="true">${a[2]}</svg></span>`};
const BM='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>';
/* Key names, dates and numbers ("hl" of an item) in colour. A phrase is not marked when it ends in the middle of a Gujarati letter. */
function markKeys(t,hl){
  const p=(hl||[]).slice().sort((a,b)=>b.length-a.length).map(h=>esc(h).replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));
  return p.length?esc(t).replace(new RegExp("("+p.join("|")+")(?![\\u0A81-\\u0A83\\u0ABC-\\u0ACD])","g"),'<span class="hl">$1</span>'):esc(t);
}
const STAR='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.600l2.900 6 6.500.900-4.800 4.500 1.200 6.500-5.800-3.200-5.800 3.200 1.200-6.500L2.600 9.500l6.500-.900z"/></svg>';
let caOpen=new Set();
const caKey=x=>x.d+"|"+x.it.title;
function renderCA(){
  const dates=caDates();if(!dates.includes(caDate))caDate=dates[0]||"";
  $("caEmpty").hidden=!!caDate;$("caBody").hidden=!caDate;
  $("caTitle").textContent=caWeek?"આ અઠવાડિયાના 5 મહત્વના સમાચાર":caDate?gDate(caDate).replace(",",""):"";
  whenNew("caNew",true);
  if(!caDate){$("caEmptyTxt").textContent=ready?"હજુ કોઈ આવૃત્તિ આવી નથી. રોજ સવારે 6:30 સુધીમાં નવા કરંટ અફેર્સ આપમેળે આવી જાય છે.":"લોડ થઈ રહ્યું છે…";return}
  $("caDates").innerHTML=(caWeek?`<button class="chip" data-d="week" aria-pressed="true">અઠવાડિયાના 5</button>`:"")+dates.map(d=>`<button class="chip" data-d="${esc(d)}" aria-pressed="${!caWeek&&!caSavedOnly&&d===caDate}">${esc(dLabel(d))}</button>`).join("")+`<button class="chip" data-d="saved" aria-pressed="${caSavedOnly}">સેવ કરેલા (${Object.keys(S.saved).length})</button>`;
  const all=CA[caDate].items;
  $("caScope").innerHTML=SCOPES.map(([k,n])=>`<button data-s="${k}" aria-pressed="${k===caScope}">${n}<b>${(caWeek?caWeek.map(x=>x.it):caSavedOnly?Object.values(S.saved).map(x=>x.it):all).filter(i=>inScope(i,k)).length}</b></button>`).join("");
  caShown=(caWeek||(caSavedOnly?Object.values(S.saved):all.map(it=>({d:caDate,it})))).filter(x=>inScope(x.it,caScope));
  $("caList").innerHTML=caShown.map((x,n)=>{const it=x.it,k=caKey(x),qa=it.qa||[],m=t=>markKeys(t,it.hl),cnt=[it.points.length?"માહિતી "+it.points.length:"",it.gk.length?"GK "+it.gk.length:"",qa.length?"One Liner "+qa.length:""].filter(Boolean);return`<article class="news" id="n${n}">
    ${artHead(it,`<span class="pill">${SNAME[it.scope]}</span>${it.top?`<span class="pill imp">${STAR}અતિ મહત્વનું</span>`:""}${caSavedOnly||caWeek?`<span class="pill">${esc(dLabel(x.d))}</span>`:""}`,`<button class="bm" data-n="${n}" aria-pressed="${!!S.saved[k]}" aria-label="સેવ કરો">${BM}</button>`)}
    <ul class="lead">${sentences(it.news).map(p=>`<li>${m(p)}</li>`).join("")}</ul>
    ${cnt.length?`<details class="more" data-k="${esc(k)}"${caOpen.has(k)?" open":""}><summary><b></b><span>${cnt.join(" · ")}</span></summary>
    ${it.points.length?`<h4>મહત્વની માહિતી</h4><ul class="pts">${it.points.map(p=>`<li>${m(p)}</li>`).join("")}</ul>`:""}
    ${it.gk.length?`<div class="gkbox"><h4>સંબંધિત GK</h4><ul>${it.gk.map(p=>`<li>${m(p)}</li>`).join("")}</ul></div>`:""}
    ${qa.length?`<div class="olbox"><h4>One Liner</h4><ol>${qa.map(q=>`<li><span>${esc(q[0])}</span><b>${esc(q[1])}</b></li>`).join("")}</ol></div>`:""}</details>`:""}
    <div class="nf"><button class="wa sm" data-n="${n}">${SH}મિત્રોને Share કરો</button>${errBtn("કરંટ અફેર્સ",x.d,it.title)}</div></article>`}).join("")
    ||`<p class="box">${caSavedOnly?"હજુ કોઈ સમાચાર સેવ કર્યા નથી. સમાચારના ખૂણામાં આપેલા નિશાનથી સેવ કરો.":"આ વિભાગમાં આ દિવસે કોઈ સમાચાર નથી."}</p>`;
  const dt=!caSavedOnly&&!caWeek&&dayTest(caDate).length>0,dn=dt?dayDone(caDate):[];$("caTest").hidden=!dt;
  $("caTop").hidden=!dt;
  if(dt){$("caTop").textContent=dayName(caDate)+" આપો";$("ctName").textContent=dayName(caDate);$("ctInfo").textContent=dn.length?"તમારા શ્રેષ્ઠ ગુણ "+fmt(Math.max(...dn.map(x=>x.score)))+"/"+dayTest(caDate).length:"ઉપર વાંચેલા સમાચારમાંથી પ્રશ્નો";$("ctBtn").textContent=dn.length?"ફરી આપો":"ટેસ્ટ શરૂ કરો";$("ctLook").hidden=!dn.length}
  const pdf=PDFX.daily.find(p=>p.date===caDate);
  const yt=/^https:\/\/(www\.)?youtube\.com\//.test(TK.YT_URL||"");$("caYt").hidden=caSavedOnly||!!caWeek||!yt||caDate!==dates[0];if(yt)$("caYt").href=TK.YT_URL;
  $("caPdf").hidden=caSavedOnly||!!caWeek||!pdf;if(pdf){const a=$("caPdfA");a.href=BASE()+pdf.file;a.dataset.t=gDate(pdf.date)+" · કરંટ અફેર્સ";if(PD)a.textContent="PDF વાંચો";pdfMark()}
  if(!caSavedOnly&&!caWeek&&caDate===today()&&S.read!==caDate){S.read=caDate;save()}
  if(!caSavedOnly&&!caWeek&&caDate===today()&&!S.days.includes(caDate)){S.days.push(caDate);save()}
}

/* ---------- new recruitment ---------- */
let jScope="gujarat",jShown=[],jMore=JOB_PAGE;
const fits=j=>!EDU[S.edu]||j.edu.some(k=>EDU[S.edu][1].includes(k));
function renderBharti(){
  $("jScope").innerHTML=[["gujarat","ગુજરાત ભરતી"],["central","Central ભરતી"]].map(([k,n])=>`<button data-s="${k}" aria-pressed="${k===jScope}">${n}<b>${liveJobs(k).length}</b></button>`).join("");
  $("jEdu").innerHTML=[["","બધી"],...Object.entries(EDU).map(([k,v])=>[k,v[0]])].sort((a,b)=>EDU_ORDER.indexOf(a[0])-EDU_ORDER.indexOf(b[0])).map(([k,n])=>`<button class="chip" data-e="${k}" aria-pressed="${(EDU[S.edu]?S.edu:"")===k}">${n}</button>`).join("");
  const on=!!EDU[S.edu],every=jobsOf(jScope),all=on?every.filter(fits):every;
  const unk=on?every.filter(j=>!j.edu.length&&!jobOver(j)).length:0,svc=on?every.filter(j=>j.edu.includes("svc")&&!jobOver(j)).length:0;
  $("jEduNote").hidden=!on;$("jEduNote").innerHTML=on?`<b>${EDU[S.edu][0]}</b> માટે ${all.filter(j=>!jobOver(j)).length} ખુલ્લી ભરતી. વિષય, ઉંમર અને અનુભવની શરત જાહેરાતમાં ચકાસો.${unk||svc?" આ યાદીમાં નથી: "+[unk?"લાયકાત સ્પષ્ટ ન હોય તેવી "+unk:"",svc?"સરકારી કર્મચારી માટેની "+svc:""].filter(Boolean).join(" અને ")+" ભરતી.":""}`:"";
  const open=all.filter(j=>!jobOver(j)),over=all.filter(jobOver).sort((a,b)=>b.last.localeCompare(a.last));
  const list=open.concat(over),left=list.length-jMore;
  const row=(k,v)=>v?`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`:"";
  jShown=[];
  $("jList").innerHTML=list.slice(0,jMore).map((j,i)=>{
    const done=jobOver(j),isNew=!done&&j.posted&&daysTo(j.posted)>=-3,dl=j.last?daysTo(j.last):null;
    const last=j.lastTxt||(j.last?gDate(j.last):""),walk=j.mode.includes("વોક-ઇન");
    return`${done&&i===open.length?'<h2 class="jover">છેલ્લી તારીખ પૂરી થયેલી ભરતી</h2>':""}<article class="job${done?" over":""}">
      <div class="jtop">${jobIcon(j)}<div><div class="nh"><span class="pill s-${j.scope==="gujarat"?"gujarat":"world"}">${esc(j.org)}</span>${isNew?'<span class="pill new">નવી</span>':""}${j.vac?`<span class="vac"><b>${esc(j.vac)}</b> જગ્યા</span>`:""}${j.edu.includes("svc")?'<span class="pill">સરકારી કર્મચારી માટે</span>':""}</div>
      <h3>${esc(j.title)}</h3></div></div>
      <dl>${row("જગ્યાઓ",j.posts)}${row("લાયકાત",j.qual)}${row("વય મર્યાદા",j.age)}${row("અરજી",j.mode)}${row("શરૂઆત",j.start?gDate(j.start):"")}${row("ફી",j.fee)}</dl>
      ${last?`<div class="last ${dl!==null&&dl<=3?"hot":""}"><span>${walk?"ઇન્ટરવ્યૂ":"છેલ્લી તારીખ"}</span><b>${esc(last)}</b>${dl!==null?`<em>${done?"તારીખ પૂરી":dl===0?"આજે":dl+" દિવસ બાકી"}</em>`:""}</div>`:""}
      ${!j.posts&&!j.qual&&!last?'<p class="small">પૂરી વિગત માટે જાહેરાત જુઓ.</p>':""}
      <div class="jf">${j.posted?`<span class="small">જાહેર થઈ: ${esc(gDate(j.posted))}</span>`:"<span></span>"}<span class="jb">${j.official?`<a class="btn sm" href="${esc(j.official)}" target="_blank" rel="noopener">${done?"વિગત જુઓ":"વિગત અને અરજી"}</a>`:""}${done?"":`<button class="wa ic" data-n="${jShown.push(j)-1}" aria-label="આ ભરતી WhatsApp પર મોકલો">${SH}</button>`}</span></div>${done?"":errBtn("ભરતી",j.id||j.official,j.org+" · "+j.title,last?"છેલ્લી તારીખ: "+last:"")}</article>`}).join("")+(left>0?`<button class="btn jmore" data-more="1">વધુ ભરતી બતાવો (${left} બાકી)</button>`:"")
    ||`<p class="box">${ready||JOBS.jobs.length?(on?"આ લાયકાત માટે હાલ આ વિભાગમાં કોઈ ભરતી નથી. બીજો વિભાગ અથવા \"બધી\" જુઓ.":"આ વિભાગમાં હાલ કોઈ ભરતી નથી."):"લોડ થઈ રહ્યું છે…"}</p>`;
  $("jUpd").textContent=JOBS.updated?"છેલ્લે અપડેટ: "+gDate(JOBS.updated)+" · ":"";
}

/* ---------- results, call letters, answer keys ---------- */
let uKind="call",uShown=[],uMore=JOB_PAGE;
const updOver=u=>u.kind==="call"&&!!u.date&&daysTo(u.date)<0;
function renderUpd(){
  const nX=EX.exams.filter(e=>!xOver(e)).length,nK=k=>UPD.items.filter(u=>u.kind===k).length;$("xN").textContent=nX?nX+" પરીક્ષાની તારીખો":"";
  $("uKind").innerHTML=[["call","કોલ લેટર","world",nK("call")],["result","રિઝલ્ટ","gujarat",nK("result")],["key","આન્સર કી","india",nK("key")]].map(([k,n,c,z])=>`<button data-s="${c}" data-k="${k}" aria-pressed="${k===uKind}">${n}<b>${z}</b></button>`).join("");
  const all=ownOrder(UPD.items.filter(u=>u.kind===uKind)).slice(0,40),open=all.filter(u=>!updOver(u)),list=open.concat(all.filter(updOver)),left=list.length-uMore,c=UPD_KIND[uKind][1];
  const row=(k,v)=>v?`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`:"";
  uShown=[];
  $("uList").innerHTML=list.slice(0,uMore).map((u,i)=>{
    const done=updOver(u),dl=u.date?daysTo(u.date):null;
    return`${done&&i===open.length?'<h2 class="jover">પરીક્ષા થઈ ગઈ છે</h2>':""}<article class="job${done?" over":""}">
      <div class="jtop">${jobIcon(u)}<div><div class="nh"><span class="pill s-${c}">${esc(u.tag||UPD_KIND[uKind][0])}</span>${!done&&u.posted&&daysTo(u.posted)>=-3?'<span class="pill new">નવું</span>':""}</div>
      <h3>${esc(u.title)}</h3><div class="uorg">${esc(u.org)}</div></div></div>
      <dl>${row("પરીક્ષા",u.exam)}${row("જાહેરાત નં.",u.adv)}${row("વિગત",u.info)}</dl>
      ${u.date?`<div class="last ${dl>=0&&dl<=3?"hot":""}"><span>${esc(u.dateLbl||"તારીખ")}</span><b>${esc(gDate(u.date))}</b><em>${dl<0?"પૂરી":dl===0?"આજે":dl===1?"આવતીકાલે":dl+" દિવસ બાકી"}</em></div>`:""}
      <div class="jf">${u.posted?`<span class="small">જાહેર થયું: ${esc(gDate(u.posted))}</span>`:"<span></span>"}<span class="jb">${u.official?`<a class="btn sm" href="${esc(u.official)}" target="_blank" rel="noopener">સત્તાવાર વેબસાઇટ</a>`:""}<button class="wa ic" data-n="${uShown.push(u)-1}" aria-label="WhatsApp પર મોકલો">${SH}</button></span></div>${done?"":errBtn(UPD_KIND[u.kind][0],u.id||u.official,u.org+" · "+u.title,u.date?(u.dateLbl||"તારીખ")+": "+gDate(u.date):"")}</article>`}).join("")+(left>0?`<button class="btn jmore" data-more="1">વધુ બતાવો (${left} બાકી)</button>`:"")
    ||`<p class="box">${ready?"હાલ અહીં કંઈ નથી. રોજ સવારે આપમેળે અપડેટ થાય છે.":"લોડ થઈ રહ્યું છે…"}</p>`;
  $("uUpd").textContent=UPD.updated?"છેલ્લે અપડેટ: "+gDate(UPD.updated)+" · ":"";
}

/* ---------- exam calendar ---------- */
let xG="";
const xOver=e=>(e.to||e.from)&&daysTo(e.to||e.from)<0;
const xDate=e=>!e.from?e.txt:e.to?(e.from.slice(0,7)===e.to.slice(0,7)?+e.from.slice(8)+" થી "+gDate(e.to):gDate(e.from)+" થી "+gDate(e.to)):gDate(e.from);
const xLeft=k=>{const n=daysTo(k);return n>1?n+" દિવસ બાકી":n===1?"આવતીકાલે":n===0?"આજે":"ચાલુ છે"};
const xMine=e=>S.plan.xid===e.id&&S.plan.date===e.from;
function examSet(e,quiet){S.plan.exam=e.short;S.plan.date=e.from;S.plan.xid=e.id;S.plan.xd=e.from;save();if(!quiet)toast("થઈ ગયું! હોમ પર \""+e.short+"\" ના બાકી દિવસ દેખાશે.")}
/* The board moved the exam the student is counting down to: follow it, unless they have typed a date of their own since. */
function examMoved(){const P=S.plan,e=P.xid&&EX.exams.find(x=>x.id===P.xid);if(!e||!e.from||P.date!==P.xd||e.from===P.date)return;examSet(e,true);toast(e.short+" ની તારીખ બદલાઈ: "+gDate(e.from))}
function renderExams(){
  const live=EX.exams.filter(e=>!xOver(e)),has=new Set(live.map(e=>e.g)),list=live.filter(e=>!xG||e.g===xG);let mo="";
  $("xTabs").innerHTML=[["","બધી"],...Object.entries(XG).filter(([k])=>has.has(k)).map(([k,v])=>[k,v[0]])].map(([k,n])=>`<button class="chip" data-g="${k}" aria-pressed="${k===xG}">${n}</button>`).join("");
  $("xList").innerHTML=list.map(e=>{const m=e.sort.slice(0,7),h=m!==mo&&m!=="9999-12"?`<h2 class="xmo">${esc(mName(m))}</h2>`:"";mo=m;const d=e.from&&pDate(e.from);
    return`${h}<article class="xc" style="--c:${XG[e.g][1]}"><div class="xd">${d?`<b>${d.getDate()}</b><span>${d.toLocaleDateString("gu-IN",{month:"short"})}</span><small>${d.toLocaleDateString("gu-IN",{weekday:"short"})}</small>`:"<b>?</b><span>તારીખ</span><small>બાકી</small>"}</div>
      <div class="xb"><div class="nh"><span class="pill xg">${XG[e.g][0]}</span>${e.approx?'<span class="pill s-india">સંભવિત</span>':""}${e.from?`<span class="xl${daysTo(e.from)<=7?" hot":""}">${xLeft(e.from)}</span>`:""}</div><h3>${esc(e.title)}</h3>
      <p>${esc(xDate(e))}${e.adv?` <span class="small">જા.ક્ર. ${esc(e.adv)}</span>`:""}</p>${e.note?`<p class="small">${esc(e.note)}</p>`:""}</div>
      <div class="xa">${e.from?`<button class="${xMine(e)?"on":""}" data-a="mine" data-id="${esc(e.id)}">${xMine(e)?"✓ હોમ પર છે":"હોમ પર દિવસ ગણો"}</button>`:""}${e.official?`<a href="${esc(e.official)}" target="_blank" rel="noopener" aria-label="સત્તાવાર વેબસાઇટ">સત્તાવાર વેબસાઇટ</a>`:""}</div></article>`}).join("")
    ||`<p class="box">${ready?"હાલ અહીં કોઈ પરીક્ષાની તારીખ નથી.":"લોડ થઈ રહ્યું છે…"}</p>`;
  $("xUpd").textContent=EX.updated?"તારીખો બોર્ડની સત્તાવાર સૂચના પરથી, છેલ્લે ચકાસણી: "+gDate(EX.updated)+". ":"";
}
/* ---------- PDFs ---------- */
let fTab="daily";
const okUrl=u=>/^https?:\/\//i.test(u||"");
/* Android app 1.3 on: PDFs open inside the app (TKPdf); a tick = it is on the phone and opens without internet */
const PD=typeof TKPdf==="object"&&TKPdf&&TKPdf.open?TKPdf:null;
function pdfMark(){
  if(!PD)return;let l=[];try{l=JSON.parse(PD.list())}catch(e){}
  for(const a of document.querySelectorAll("#pdf a[download],#papers a[download],#caPdfA"))a.classList.toggle("sv",l.some(f=>a.pathname.endsWith("/"+f)));
}
if(PD){
  document.addEventListener("click",e=>{const a=e.target.closest&&e.target.closest("a[download]");if(!a||!/\.pdf$/i.test(a.pathname))return;e.preventDefault();PD.open(a.href,a.dataset.t||"")});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)pdfMark()});window.addEventListener("focus",pdfMark);
}
const allPdfs=()=>S.pdfs.concat(TK.pdfs);
const mName=m=>{const[y,mo]=m.split("-").map(Number);return new Date(y,mo-1,1).toLocaleDateString("gu-IN",{month:"long",year:"numeric"})};
function renderPdf(){
  $("fTabs").innerHTML=[["daily","દૈનિક PDF",PDFX.daily.length],["monthly","માસિક PDF",new Set(PDFX.monthly.map(x=>x.month)).size]].map(([k,n,c])=>`<button data-s="${k==="daily"?"world":"india"}" data-t="${k}" aria-pressed="${k===fTab}">${n}<b>${c}</b></button>`).join("");
  const list=fTab==="daily"?PDFX.daily.map(p=>[gDate(p.date)+" · કરંટ અફેર્સ",p]):PDFX.monthly.map(p=>[mName(p.month)+" · માસિક કરંટ અફેર્સ"+(p.part?" · ભાગ "+p.part:""),p]);
  $("fList").innerHTML=list.map(([t,p])=>`<div class="rowc"><span class="pdfi">PDF</span><div style="flex:1"><b>${esc(t)}</b>${p.note||p.n?`<div class="small">${p.note?esc(p.note):p.n+" સમાચાર"}</div>`:""}</div><a class="btn sm" href="${esc(BASE()+p.file)}" target="_blank" rel="noopener" data-t="${esc(t)}" download>${PD?"વાંચો":"Download"}</a></div>`).join("")
    ||`<p class="box">${fTab==="daily"?"રોજ સવારે તે દિવસના કરંટ અફેર્સની PDF અહીં આપમેળે આવી જશે.":"મહિનો પૂરો થાય એટલે આખા મહિનાની PDF અહીં આપમેળે આવી જશે."}</p>`;
  pdfMark();
  const o=allPdfs();
  $("fOtherH").hidden=$("fOther").hidden=!o.length;
  $("fOther").innerHTML=o.map(p=>`<div class="rowc"><span class="pdfi">PDF</span><div style="flex:1"><b>${esc(p.t)}</b><div class="small">${esc(p.cat||"")}</div></div>${okUrl(p.url)?`<a class="btn sm" href="${esc(p.url)}" target="_blank" rel="noopener">ખોલો</a>`:""}</div>`).join("");
}

/* ---------- old exam papers: papers/index.json = {"exams":[{"id","name","pic" (cartoon),"col" [light,dark,pale],"papers":[{"title","date" (or "year"+"when" if the paper gives no exam date),"n","note","g" (group, as in GPSC),"file","key"}]}]} ---------- */
let OP=null,opBusy=false;
const opFile=f=>/^papers\/[\w.-]+\.pdf$/.test(f||"")?f:"";
function normOld(d){
  if(!d||!Array.isArray(d.exams))return null;
  return d.exams.map(e=>({id:str(e.id),name:str(e.name),pic:/^(maha|papers\/c)\/[\w-]+\.svg$/.test(e.pic||"")?e.pic:"",col:(Array.isArray(e.col)?e.col:[]).filter(c=>/^#[0-9a-f]{6}$/i.test(c)),pen:!!e.pen,gs:(Array.isArray(e.gs)?e.gs:(Array.isArray(e.papers)?e.papers:[]).map(p=>p&&p.g)).map(str).filter((g,i,a)=>g&&a.indexOf(g)===i),papers:(Array.isArray(e.papers)?e.papers:[]).filter(p=>p&&str(p.title)&&(isISO(p.date)||/^\d{4}$/.test(p.year))&&opFile(p.file)).map(p=>({title:str(p.title),date:isISO(p.date)?p.date:"",year:str(p.year)||String(p.date).slice(0,4),when:str(p.when),n:+p.n||0,note:str(p.note),g:str(p.g),file:p.file,key:opFile(p.key)})).sort((a,b)=>b.year.localeCompare(a.year)||b.date.localeCompare(a.date))})).filter(e=>e.id&&e.name&&e.papers.length)}
async function loadOld(){
  if(opBusy)return;opBusy=true;const d=normOld(await getJSON("papers/index.json"));opBusy=false;
  if(d){OP=d;cache("_old",{exams:d})}else if(!OP)OP=[];
  if(view()==="papers")paintOld()}
function renderOld(){if(!OP)OP=normOld(cache("_old"));paintOld();loadOld()}
/* the syllabus of the exam on top of its papers: [page in the syllabus, small line under the name]; an exam that is not named here has its own page of the same id */
const OSY={talati:[["talati","તલાટી કમ મંત્રી"],["revtalati","મહેસૂલ તલાટી"]],srclerk:[["cce","GSSSB ની CCE પરીક્ષા પ્રમાણે"]],headclerk:[["cce","GSSSB ની CCE પરીક્ષા પ્રમાણે"]],binsach:[["cce","GSSSB ની CCE પરીક્ષા પ્રમાણે"]],chitnis:[]};
const oSyl=id=>(OSY[id]||[[id,"કયા વિષયના કેટલા ગુણ, શું વાંચવું"]]).map(x=>`<a class="osy" href="#syllabus/${esc(x[0])}"><em>${yIcon("book")}</em><span><b>સિલેબસ અને પરીક્ષા પદ્ધતિ</b><small>${x[1]}</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></a>`).join("");
function paintOld(){
  const k=sub(),e=OP&&OP.find(x=>x.id===k),gs=e?e.gs:[],gr=gs.includes(S.opg)?S.opg:gs[0],wait=k&&!OP;
  subHead("papers",e&&{h:e.name,p:"જૂનાં પેપર · "+e.papers.length+" PDF",pic:e.pic,col:e.col});
  $("oAll").hidden=!!(e||wait);$("oOne").hidden=!(e||wait);
  if(!e)$("oTabs").innerHTML=(OP||[]).map(x=>`<button class="ext" data-x="${esc(x.id)}"${x.col.length===3?` style="--a:${x.col[0]};--b:${x.col[1]};--l:${x.col[2]}"`:""}>${x.pic?`<span class="exf"><img src="${BASE()+x.pic}" alt="" width="58" height="66"></span>`:""}<b>${esc(x.name)}<small>${x.papers.length} પેપર</small></b></button>`).join("")
    ||`<p class="box">${OP?"પેપર ખૂલ્યાં નહીં. ઇન્ટરનેટ ચાલુ કરીને ફરી ખોલો.":"લોડ થઈ રહ્યું છે…"}</p>`;
  $("oOne").innerHTML=e?subBtn+oSyl(e.id)+(gs.length>1?`<div class="ogs">${gs.map(g=>`<button data-g="${esc(g)}" aria-pressed="${g===gr}">${esc(g)}</button>`).join("")}</div>`:"")
    +e.papers.filter(p=>!gr||p.g===gr).map(p=>{const d=p.date?pDate(p.date):null,t=[d?gDate(p.date):p.when,p.n?p.n+" પ્રશ્ન":"",p.note].filter(Boolean).join(" · ");
    return`<article class="op"><div class="oy"><b>${esc(p.year)}</b>${d?`<small>${d.toLocaleDateString("gu-IN",{month:"short"})}</small>`:""}</div><div><h3>${esc(p.title)}</h3><p>${esc(t)}</p></div>
      <div class="oa"><a href="${esc(BASE()+p.file)}" target="_blank" rel="noopener" data-t="${esc(p.title)}" download>${PD?"પેપર ખોલો":"પેપર ડાઉનલોડ"}</a>${p.key?`<a class="k" href="${esc(BASE()+p.key)}" target="_blank" rel="noopener" data-t="${esc("આન્સર કી · "+p.title)}" download>આન્સર કી</a>`:""}</div></article>`}).join("")
    +(e.pen?`<p class="opn">પેપરમાં પેનની નિશાની કોઈ ઉમેદવારની છે. સાચા જવાબ આન્સર કીમાં જુઓ.</p>`:"")
    :wait?`<p class="box">લોડ થઈ રહ્યું છે…</p>`:"";
  pdfMark();
}

/* ---------- syllabus and exam pattern: syllabus/index.json = {"exams":[{id, name, line, org, base (which notice it follows), note, pic, col, facts:[[label, value]], steps:[], stages:[{h, sub, rows:[[subject, marks or text]], notes:[]}], topics:[{h, m, l:[]}], official (site of the board), papers (id in papers/index.json), mock (name of the tab in the mock tests)}]} ---------- */
let SY=null,syBusy=false,syTab="s";
const pairs4=a=>(Array.isArray(a)?a:[]).filter(Array.isArray).map(r=>[0,1,2,3].map(i=>str(r[i]))).filter(r=>r[2]),strs=a=>(Array.isArray(a)?a:[]).map(str).filter(Boolean),pairs=a=>(Array.isArray(a)?a:[]).filter(Array.isArray).map(r=>[str(r[0]),typeof r[1]==="number"?r[1]:str(r[1])]).filter(r=>r[0]);
const normSyl=d=>!d||!Array.isArray(d.exams)?null:d.exams.map(e=>({id:str(e.id),name:str(e.name),line:str(e.line),org:str(e.org),base:str(e.base),note:str(e.note),pic:/^(maha|papers\/c)\/[\w-]+\.svg$/.test(e.pic||"")?e.pic:"",col:(Array.isArray(e.col)?e.col:[]).filter(c=>/^#[0-9a-f]{6}$/i.test(c)),facts:pairs(e.facts),steps:strs(e.steps),stages:(Array.isArray(e.stages)?e.stages:[]).map(s=>({h:str(s.h),sub:str(s.sub),rows:pairs(s.rows),notes:strs(s.notes),body:pairs4(s.body)})),topics:(Array.isArray(e.topics)?e.topics:[]).map(t=>({h:str(t.h),m:+t.m||0,l:strs(t.l)})),official:/^https:\/\/[\w.-]+$/.test(e.official||"")?e.official:"",papers:/^\w+$/.test(e.papers||"")?e.papers:"",mock:str(e.mock)})).filter(e=>e.id&&e.name&&e.stages.length);
async function loadSyl(){
  if(syBusy)return;syBusy=true;const d=normSyl(await getJSON("syllabus/index.json"));syBusy=false;
  if(d){SY=d;cache("_syl",{exams:d})}else if(!SY)SY=[];
  if(view()==="syllabus")paintSyl()}
function renderSyl(){if(!SY)SY=normSyl(cache("_syl"));syTab="s";paintSyl();loadSyl()}
const YI={"book": "<path d='M24 12C19 8 12 7 5 8v30c7-1 14 0 19 4 5-4 12-5 19-4V8c-7-1-14 0-19 4z' fill='#fff' stroke='#3730a3' stroke-width='2.200' stroke-linejoin='round'/><path d='M24 12v30' stroke='#3730a3' stroke-width='2'/><path d='M10 16c3-.2 6 .3 9 1.600M10 23c3-.2 6 .3 9 1.600M10 30c3-.2 6 .3 9 1.600' stroke='#f97316' stroke-width='2.600' stroke-linecap='round' fill='none'/><path d='M38 16c-3-.2-6 .3-9 1.600M38 23c-3-.2-6 .3-9 1.600M38 30c-3-.2-6 .3-9 1.600' stroke='#10b981' stroke-width='2.600' stroke-linecap='round' fill='none'/>", "puzzle": "<path d='M7 17h9c-2-6 1-9 4.5-9s6.5 3 4.5 9h9v9c6-2 9 1 9 4.500S40 37 34 35v7H7v-8c5 2 8-.5 8-4s-3-6-8-4z' fill='#8b5cf6' stroke='#5b21b6' stroke-width='2' stroke-linejoin='round'/><path d='M11 21h6' stroke='#ddd6fe' stroke-width='2.6' stroke-linecap='round'/>", "calc": "<rect x='9' y='4' width='30' height='40' rx='6' fill='#0ea5e9' stroke='#075985' stroke-width='2'/><rect x='14' y='9' width='20' height='9' rx='2.5' fill='#e0f2fe'/><g fill='#fff'><rect x='14' y='23' width='5' height='5' rx='1.5'/><rect x='21.5' y='23' width='5' height='5' rx='1.5'/><rect x='14' y='32' width='5' height='5' rx='1.5'/><rect x='21.5' y='32' width='5' height='5' rx='1.5'/></g><rect x='29' y='23' width='5' height='14' rx='2' fill='#fbbf24'/>", "guj": "<path d='M6 8h36v32H6z' fill='#fff' stroke='#c2410c' stroke-width='2' stroke-linejoin='round'/><path d='M6 8h36v7H6z' fill='#f97316'/><text x='24' y='35' text-anchor='middle' font-size='20' font-weight='700' fill='#9a3412'>ક</text>", "eng": "<rect x='5' y='8' width='38' height='32' rx='6' fill='#fff' stroke='#1d4ed8' stroke-width='2'/><path d='M5 15a7 7 0 0 1 7-7h24a7 7 0 0 1 7 7z' fill='#3b82f6'/><text x='24' y='34.5' text-anchor='middle' font-size='17' font-weight='700' fill='#1e3a8a'>Aa</text>", "law": "<path d='M24 9v30M15 41h18M10 14h28' stroke='#92400e' stroke-width='3' stroke-linecap='round'/><circle cx='24' cy='8' r='3.5' fill='#f59e0b'/><path d='M4 28l6-13 6 13a6 6 0 0 1-12 0zM32 28l6-13 6 13a6 6 0 0 1-12 0z' fill='#fbbf24' stroke='#92400e' stroke-width='2' stroke-linejoin='round'/>", "news": "<path d='M6 9h29v30a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4z' fill='#fff' stroke='#334155' stroke-width='2'/><path d='M35 18h7v20a5 5 0 0 1-9 3' fill='#cbd5e1' stroke='#334155' stroke-width='2'/><rect x='10.5' y='14' width='20' height='6' rx='1.5' fill='#ef4444'/><rect x='10.5' y='24' width='9' height='9' rx='1.5' fill='#60a5fa'/><path d='M23 26h7M23 31h7M11 37.500h19' stroke='#94a3b8' stroke-width='2.4' stroke-linecap='round'/>", "fort": "<path d='M5 42V17h5v4h4v-4h5v7h10v-7h5v4h4v-4h5v25z' fill='#f0a35c' stroke='#7c2d12' stroke-width='2' stroke-linejoin='round'/><path d='M19 42V33a5 5 0 0 1 10 0v9z' fill='#7c2d12'/><path d='M24 24V7' stroke='#7c2d12' stroke-width='2'/><path d='M24 7l10 3.500L24 14z' fill='#22c55e'/><path d='M10 28v5M38 28v5' stroke='#7c2d12' stroke-width='2.6' stroke-linecap='round'/>", "globe": "<circle cx='24' cy='21' r='15' fill='#38bdf8' stroke='#075985' stroke-width='2'/><path d='M14 12c5-3 9 0 8 4s-7 3-8 7-5 0-4.5-3S12 13 14 12zM29 15c4-2 8 1 9 5s-3 9-6 9-4-5-6-7 0-6 3-7z' fill='#22c55e'/><path d='M24 36v6M15 43h18' stroke='#92400e' stroke-width='3' stroke-linecap='round'/>", "flask": "<path d='M19 5h10M21 5v13L9 37a4 4 0 0 0 3.5 6h23a4 4 0 0 0 3.5-6L27 18V5' fill='#f0fdfa' stroke='#0f766e' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'/><path d='M15.5 29h17l5 9a2.5 2.5 0 0 1-2.2 3.500H12.700a2.5 2.5 0 0 1-2.2-3.500z' fill='#2dd4bf'/><circle cx='21' cy='35' r='2.5' fill='#fff'/><circle cx='28' cy='33' r='1.7' fill='#fff'/>", "bulb": "<path d='M24 5a14 14 0 0 0-8 25.500c1.5 1.2 2 2.5 2 4.500h12c0-2 .5-3.3 2-4.500A14 14 0 0 0 24 5z' fill='#fde047' stroke='#a16207' stroke-width='2'/><path d='M19 39h10M21 43h6' stroke='#64748b' stroke-width='3' stroke-linecap='round'/><path d='M20 22l4 4 4-4M24 26v8' stroke='#a16207' stroke-width='2' fill='none' stroke-linecap='round' stroke-linejoin='round'/>", "comp": "<rect x='5' y='7' width='38' height='26' rx='4' fill='#334155' stroke='#0f172a' stroke-width='2'/><rect x='9' y='11' width='30' height='18' rx='1.5' fill='#67e8f9'/><path d='M14 17l4 3-4 3M21 24h6' stroke='#155e75' stroke-width='2.4' fill='none' stroke-linecap='round' stroke-linejoin='round'/><path d='M24 33v6M15 41h18' stroke='#0f172a' stroke-width='3' stroke-linecap='round'/>", "road": "<rect x='14' y='3' width='20' height='35' rx='7' fill='#1f2937'/><circle cx='24' cy='10.5' r='4.2' fill='#ef4444'/><circle cx='24' cy='20.5' r='4.2' fill='#fbbf24'/><circle cx='24' cy='30.5' r='4.2' fill='#22c55e'/><path d='M24 38v7' stroke='#64748b' stroke-width='4' stroke-linecap='round'/>", "board": "<rect x='4' y='6' width='40' height='27' rx='3' fill='#166534' stroke='#92400e' stroke-width='3'/><path d='M11 14h12M11 20h17M11 26h9' stroke='#dcfce7' stroke-width='2.4' stroke-linecap='round'/><circle cx='36' cy='30' r='5' fill='#d99a6c'/><path d='M27 45c0-6 4-9 9-9s9 3 9 9z' fill='#ec4899'/>", "bus": "<rect x='5' y='10' width='38' height='25' rx='5' fill='#ef4444' stroke='#7f1d1d' stroke-width='2'/><path d='M9 15h8v8H9zM20 15h8v8h-8zM31 15h8v8h-8z' fill='#e0f2fe'/><path d='M5 27h38' stroke='#fde047' stroke-width='2.6'/><g fill='#1f2937' stroke='#fff' stroke-width='2'><circle cx='14' cy='36' r='5'/><circle cx='34' cy='36' r='5'/></g>", "gear": "<path d='M21 4h6l1 5 4 1.700L36.5 8 41 12.5 38.3 17l1.7 4 5 1v5l-5 1-1.7 4 2.7 4.500L36.5 41 32 38.3 28 40l-1 5h-6l-1-5-4-1.700L11.5 41 7 36.5 9.7 32 8 28l-5-1v-5l5-1 1.7-4L7 12.5 11.5 8 16 10.7 20 9z' fill='#94a3b8' stroke='#334155' stroke-width='2' stroke-linejoin='round'/><circle cx='24' cy='24.5' r='7' fill='#fbbf24' stroke='#334155' stroke-width='2'/>", "tree": "<path d='M24 26v17M15 44h18' stroke='#92400e' stroke-width='4' stroke-linecap='round'/><circle cx='15' cy='21' r='9' fill='#22c55e'/><circle cx='33' cy='21' r='9' fill='#16a34a'/><circle cx='24' cy='14' r='10.5' fill='#4ade80'/><circle cx='20' cy='13' r='1.8' fill='#fff' opacity='.7'/>", "money": "<path d='M7 41V31h7v10zM18 41V25h7v16z' fill='#34d399' stroke='#065f46' stroke-width='2' stroke-linejoin='round'/><circle cx='33' cy='17' r='12' fill='#fbbf24' stroke='#92400e' stroke-width='2'/><path d='M28.5 11.500h9M28.5 15.500h9M29 11.500c7 0 7 7.5 0 7.500l6 5.5' fill='none' stroke='#7c2d12' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/>", "pen": "<rect x='6' y='6' width='28' height='37' rx='4' fill='#fff' stroke='#475569' stroke-width='2'/><path d='M12 14h16M12 21h14M12 28h9' stroke='#94a3b8' stroke-width='2.6' stroke-linecap='round'/><path d='M22 37l2-7L38 14l6 5-14 16z' fill='#f59e0b' stroke='#78350f' stroke-width='2' stroke-linejoin='round'/>", "gov": "<path d='M5 18L24 6l19 12z' fill='#fb923c' stroke='#7c2d12' stroke-width='2' stroke-linejoin='round'/><path d='M9 19h6v16H9zM21 19h6v16h-6zM33 19h6v16h-6z' fill='#fef3c7' stroke='#7c2d12' stroke-width='2'/><path d='M5 36h38v6H5z' fill='#fdba74' stroke='#7c2d12' stroke-width='2' stroke-linejoin='round'/>", "med": "<rect x='5' y='13' width='38' height='28' rx='6' fill='#fff' stroke='#b91c1c' stroke-width='2.2'/><path d='M17 13V9a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4' fill='none' stroke='#b91c1c' stroke-width='2.6'/><path d='M24 20v14M17 27h14' stroke='#ef4444' stroke-width='5' stroke-linecap='round'/>", "farm": "<path d='M5 40c8-6 30-6 38 0v4H5z' fill='#92400e'/><path d='M24 38V17' stroke='#15803d' stroke-width='3.4' stroke-linecap='round'/><path d='M24 26C13 27 9 20 9 14c9 0 15 4 15 12zM24 20c0-9 6-13 15-13 0 8-5 14-15 13z' fill='#4ade80' stroke='#15803d' stroke-width='2' stroke-linejoin='round'/>", "talk": "<path d='M4 9h25a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H15l-7 6v-6H4z' fill='#818cf8' stroke='#3730a3' stroke-width='2' stroke-linejoin='round'/><path d='M36 19h5a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3v5l-6-5H23a3 3 0 0 1-3-3v-4h12a4 4 0 0 0 4-4z' fill='#fbbf24' stroke='#92400e' stroke-width='2' stroke-linejoin='round'/><path d='M11 16h15M11 21h9' stroke='#fff' stroke-width='2.4' stroke-linecap='round'/>", "chart": "<rect x='4' y='5' width='40' height='38' rx='6' fill='#fff' stroke='#475569' stroke-width='2'/><rect x='10' y='26' width='6.5' height='12' rx='1.5' fill='#f43f5e'/><rect x='20.5' y='18' width='6.5' height='20' rx='1.5' fill='#f59e0b'/><rect x='31' y='11' width='6.5' height='27' rx='1.5' fill='#22c55e'/>", "paper": "<rect x='8' y='4' width='32' height='40' rx='5' fill='#fff' stroke='#1d4ed8' stroke-width='2.2'/><path d='M22 14h12M22 24h12M22 34h12' stroke='#94a3b8' stroke-width='2.8' stroke-linecap='round'/><circle cx='15.5' cy='14' r='3.2' fill='#22c55e'/><circle cx='15.5' cy='24' r='3.2' fill='#3b82f6'/><circle cx='15.5' cy='34' r='3.2' fill='#cbd5e1'/>", "folder": "<path d='M4 12a4 4 0 0 1 4-4h10l5 5h17a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z' fill='#fbbf24' stroke='#92400e' stroke-width='2'/><circle cx='31' cy='30' r='9.5' fill='#22c55e' stroke='#fff' stroke-width='2'/><path d='M26.5 30l3.2 3.2 5.8-6' stroke='#fff' stroke-width='3' fill='none' stroke-linecap='round' stroke-linejoin='round'/>", "cup": "<path d='M13 11H5c0 9 4 13 10 13M35 11h8c0 9-4 13-10 13' fill='none' stroke='#b45309' stroke-width='3' stroke-linecap='round'/><path d='M12 6h24v13c0 8-5 13-12 13S12 27 12 19z' fill='#fbbf24' stroke='#92400e' stroke-width='2'/><path d='M24 32v6M15 42h18' stroke='#92400e' stroke-width='4' stroke-linecap='round'/><path d='M24 11l2 4 4.5.6-3.3 3.2.8 4.5-4-2.2-4 2.2.8-4.5-3.3-3.200L22 15z' fill='#fff'/>", "run": "<circle cx='31' cy='8' r='5' fill='#a65f30'/><path d='M27 16l-7 11 8 5-2 11M21 27l-5 7-9 1' fill='none' stroke='#1e3a8a' stroke-width='5.5' stroke-linecap='round' stroke-linejoin='round'/><path d='M27 15l-6.5 12' stroke='#f97316' stroke-width='8.5' stroke-linecap='round'/><path d='M27 17l6 6 7-2M25 16l-8 1-3 7' fill='none' stroke='#a65f30' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'/>", "wheel": "<circle cx='24' cy='24' r='19' fill='#fff' stroke='#1f2937' stroke-width='5'/><path d='M6 21h36M24 26v16' stroke='#1f2937' stroke-width='5'/><circle cx='24' cy='24' r='6.5' fill='#f59e0b' stroke='#1f2937' stroke-width='2'/>", "star": "<path d='M24 4l6 13 14 1.7-10.3 9.700L36.5 43 24 36 11.5 43l2.8-14.600L4 18.7 18 17z' fill='#fbbf24' stroke='#92400e' stroke-width='2' stroke-linejoin='round'/>", "ask": "<path d='M8 6h32a4 4 0 0 1 4 4v22a4 4 0 0 1-4 4H26l-9 8v-8H8a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z' fill='#60a5fa' stroke='#1e40af' stroke-width='2' stroke-linejoin='round'/><path d='M19 16c0-6 10-6 10 0 0 4-5 3.5-5 8' stroke='#fff' stroke-width='3.4' fill='none' stroke-linecap='round'/><circle cx='24' cy='29.5' r='2.2' fill='#fff'/>", "clock": "<circle cx='24' cy='25' r='17' fill='#fff' stroke='#7c3aed' stroke-width='4'/><path d='M24 15v10l7 5' stroke='#4c1d95' stroke-width='3.4' fill='none' stroke-linecap='round' stroke-linejoin='round'/><path d='M8 11l6-6M40 11l-6-6' stroke='#f59e0b' stroke-width='4' stroke-linecap='round'/>", "minus": "<circle cx='24' cy='24' r='19' fill='#ef4444' stroke='#7f1d1d' stroke-width='2'/><path d='M14 24h20' stroke='#fff' stroke-width='5' stroke-linecap='round'/>", "okk": "<circle cx='24' cy='24' r='19' fill='#22c55e' stroke='#14532d' stroke-width='2'/><path d='M15 24.500l6.5 6.500L33 18' stroke='#fff' stroke-width='5' fill='none' stroke-linecap='round' stroke-linejoin='round'/>", "info": "<circle cx='24' cy='24' r='19' fill='#3b82f6' stroke='#1e3a8a' stroke-width='2'/><path d='M24 22v12' stroke='#fff' stroke-width='5' stroke-linecap='round'/><circle cx='24' cy='14.5' r='3' fill='#fff'/>", "tape": "<path d='M10 5h12v38H10z' fill='#fde047' stroke='#854d0e' stroke-width='2' stroke-linejoin='round'/><path d='M22 11h-5M22 17h-7M22 23h-5M22 29h-7M22 35h-5' stroke='#854d0e' stroke-width='2'/><path d='M34 9v30M28.5 14.500L34 8l5.5 6.500M28.5 33.500L34 40l5.5-6.5' fill='none' stroke='#2563eb' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'/>", "chest": "<path d='M15 7l-9 6 3 10 4-1v20h22V22l4 1 3-10-9-6c-2 6-16 6-18 0z' fill='#f97316' stroke='#7c2d12' stroke-width='2' stroke-linejoin='round'/><path d='M13 26h22' stroke='#fde047' stroke-width='5'/><path d='M16 24v3M20 24v3M24 24v3M28 24v3M32 24v3' stroke='#854d0e' stroke-width='1.5'/>"};
const YR=[["run",/શારીરિક|દોડ|ચાલવાની/],["wheel",/ડ્રાઇવિંગ/],["talk",/ઇન્ટરવ્યૂ|વ્યક્તિત્વ/],["folder",/દસ્તાવેજ/],["law",/બંધારણ|રાજ્ય વ્યવસ્થા/],["road",/રોડ સેફ્ટી/],["bus",/નિગમ|MV એક્ટ/],["farm",/ખેતી/],["news",/કરંટ અફેર્સ$|^કરંટ/],["calc",/^ગણિત|સામાન્ય ગણિત/],["puzzle",/રીઝનિંગ|તાર્કિક|તર્ક/],["tree",/પર્યાવરણ/],["fort",/ઇતિહાસ|વારસો/],["globe",/સામાજિક/],["flask",/વિજ્ઞાન/],["globe",/ભૂગોળ/],["money",/અર્થતંત્ર/],["gov",/વહીવટ|યોજના|નીતિ/],["comp",/કમ્પ્યૂટર|ટાઇપિંગ|IT/],["board",/બાળ|શિક્ષક|શિક્ષણ|પદ્ધતિ/],["eng",/English|અંગ્રેજી/],["guj",/ગુજરાતી|ભાષા/],["pen",/નિબંધ|વર્ણનાત્મક|ગદ્ય|મુખ્ય લેખિત/],["gear",/ટ્રેડ/],["med",/લાયકાતને લગતો|મુખ્ય વિષય/],["bulb",/GK|સામાન્ય/],["cup",/પસંદગી|મેરિટ|પાસ/],["paper",/પરીક્ષા|ટેસ્ટ|પેપર|ભાગ|MCQ|ભરતી/]];
const YC=["#4f6bff","#f59e0b","#10b981","#ec4899","#8b5cf6","#06b6d4","#ef4444","#84cc16","#f97316","#64748b"];
const yIcon=k=>`<svg viewBox="0 0 48 48" aria-hidden="true">${YI[k]||YI.paper}</svg>`,yKey=t=>(YR.find(r=>r[1].test(t))||["paper"])[0],yCol=c=>`style="--c:${c};--t:${c}2b"`;
const yFact=l=>/નેગેટિવ/.test(l)?"minus":/સમય/.test(l)?"clock":/પ્રશ્ન/.test(l)?"ask":/પાસ/.test(l)?"okk":/ઇન્ટરવ્યૂ/.test(l)?"talk":/ડ્રાઇવિંગ/.test(l)?"wheel":/મેરિટ/.test(l)?"cup":/ભાગ|પેપર|તબક્કા|વિષય|મુખ્ય/.test(l)?"pen":/લાયકાત/.test(l)?"gear":"star";
const yNote=t=>/"E"/.test(t)?["ask","info"]:/કપાય/.test(t)?["minus","bad"]:/પાસ થવા|જરૂરી|40%/.test(t)?["okk","good"]:["info","info"];
/* the ring of marks: every subject has its colour, the total stands in the middle */
function yRing(rows){
  const sum=rows.reduce((a,r)=>a+r[1],0);let at=0;
  return`<div class="yo"><svg viewBox="0 0 42 42" aria-hidden="true"><circle class="yo0" cx="21" cy="21" r="15.915"/>${rows.map((r,i)=>{const p=r[1]*100/sum,x=`<circle cx="21" cy="21" r="15.915" stroke="${YC[i%YC.length]}" stroke-dasharray="${Math.max(.4,p-.9).toFixed(2)} ${(100-Math.max(.4,p-.9)).toFixed(2)}" stroke-dashoffset="${(25-at).toFixed(2)}"/>`;at+=p;return x}).join("")}</svg><p><b>${sum}</b>ગુણ</p></div>`}
const yRun=r=>/મહિલા/.test(r[0])?"f":/માજી/.test(r[0])?"x":/પુરુષ/.test(r[0])?"m":"";
function yStage(s,n){
  const run=s.rows.length&&s.rows.every(r=>typeof r[1]==="string"&&yRun(r)),num=s.rows.length>1&&s.rows.every(r=>typeof r[1]==="number")&&!s.rows.some(r=>/^અથવા/.test(r[0])),mx=Math.max(1,...s.rows.map(r=>+r[1]||0));
  const body=run?`<div class="yru">${s.rows.map(r=>{const p=r[0].split(": ");return`<div><i><img src="${BASE()}daud/${yRun(r)}.svg" alt=""></i><small>${esc(p[0])}</small>${p[1]?`<span>${esc(p[1].replace(" દોડ",""))}</span>`:""}<b>${esc(r[1])}</b></div>`}).join("")}</div>`
    :(num?yRing(s.rows):"")+s.rows.map((r,i)=>`<div class="yr" ${yCol(YC[i%YC.length])}><em>${yIcon(yKey(r[0]))}</em><div><p><span>${esc(r[0])}</span><b>${typeof r[1]==="number"?r[1]+" ગુણ":esc(r[1])}</b></p>${typeof r[1]==="number"?`<i style="--w:${Math.round(r[1]*100/mx)}%"></i>`:""}</div></div>`).join("");
  return`<article class="ys"><header><em>${yIcon(run?"run":yKey(s.h.replace("લેખિત","").replace(/^.*(મુખ્ય પરીક્ષા).*વર્ણ/,"વર્ણ")))}</em><div><h3>${esc(s.h)}</h3>${s.sub?`<p>${esc(s.sub)}</p>`:""}</div></header><div class="ysb">${body}`
    +(s.body.length?`<div class="ybo">${s.body.map(b=>`<div>${yIcon(b[0])}<small>${esc(b[1])}</small><b>${esc(b[2])}</b><span>${esc(b[3])}</span></div>`).join("")}</div>`:"")
    +s.notes.map(t=>{const k=yNote(t);return`<p class="ynt ${k[1]}">${yIcon(k[0])}<span>${esc(t)}</span></p>`}).join("")+`</div></article>`}
function paintSyl(){
  const k=sub(),e=SY&&SY.find(x=>x.id===k),wait=k&&!SY;
  subHead("syllabus",e&&{h:e.name,p:e.line,pic:e.pic,col:e.col});
  $("yAll").hidden=!!(e||wait);$("yOne").hidden=!(e||wait);
  if(!e){$("yTabs").innerHTML=(SY||[]).map(x=>`<button class="ext" data-x="${esc(x.id)}"${x.col.length===3?` style="--a:${x.col[0]};--b:${x.col[1]};--l:${x.col[2]}"`:""}>${x.pic?`<span class="exf"><img src="${BASE()+x.pic}" alt="" width="58" height="66"></span>`:""}<b>${esc(x.name)}<small>${esc(x.line)}</small></b></button>`).join("")
    ||`<p class="box">${SY?"સિલેબસ ખૂલ્યો નહીં. ઇન્ટરનેટ ચાલુ કરીને ફરી ખોલો.":"લોડ થઈ રહ્યું છે…"}</p>`;
    $("yOne").innerHTML=wait?`<p class="box">લોડ થઈ રહ્યું છે…</p>`:"";return}
  const g=e.mock&&mkAll().find(x=>x.name.includes(e.mock)),fc=["#4f6bff","#f59e0b","#8b5cf6","#ef4444"];
  $("yOne").innerHTML=subBtn+`<p class="yb"><b>${esc(e.org)}</b><br>${esc(e.base)}</p><div class="yf">${e.facts.map((f,i)=>`<div ${yCol(yFact(f[0])==="okk"?"#10b981":fc[i%4])}>${yIcon(yFact(f[0]))}<p><small>${esc(f[0])}</small><b>${esc(f[1])}</b></p></div>`).join("")}</div>`
    +(e.note?`<p class="yn">${esc(e.note)}</p>`:"")
    +`<div class="ysw" role="group" aria-label="શું જોવું છે"><button data-y="s" aria-pressed="${syTab==="s"}"><em>${yIcon("book")}</em>સિલેબસ</button><button data-y="p" aria-pressed="${syTab==="p"}"><em>${yIcon("paper")}</em>પરીક્ષા પદ્ધતિ</button></div>`
    +(syTab==="p"?`<ol class="yst" aria-label="પસંદગીના તબક્કા">${e.steps.map((s,i)=>`<li><i>${yIcon(yKey(s))}<u>${i+1}</u></i>${esc(s)}</li>`).join("")}</ol>`+e.stages.map(yStage).join("")
      :e.topics.map((t,i)=>`<details class="ytp" ${yCol(YC[i%YC.length])}${i?"":" open"}><summary><em>${yIcon(yKey(t.h))}</em><span>${esc(t.h)}</span>${t.m?`<small>${t.m} ગુણ</small>`:""}<svg class="ch" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary><ul>${t.l.map(x=>`<li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.500 4.500L19 7.500"/></svg><span>${esc(x)}</span></li>`).join("")}</ul></details>`).join(""))
    +`<div class="ya">${g?`<a href="#test/${mkKey(g)}">મોક ટેસ્ટ આપો</a>`:""}${e.papers?`<a href="#papers/${esc(e.papers)}">જૂના પેપરો જુઓ</a>`:""}${e.official?`<a class="k" href="${esc(e.official)}" target="_blank" rel="noopener">સત્તાવાર વેબસાઇટ ખોલો</a>`:""}</div>`;
}

/* ---------- subject MCQ ---------- */
let mSub=TK.subjects[0];
// Online tests: mcq/index.json lists the subjects, each with a file of 25-question tests. TK.bank is what shows without a connection.
const PACK={};let packBusy=false,packAt=0;
const subAll=s=>PACK[s]||TK.bank.filter(q=>q.sub===s);
const subQs=()=>subAll(mSub);
function normPack(d,name){
  const out=[];
  for(const t of d&&Array.isArray(d.tests)?d.tests:[])for(const x of Array.isArray(t.q)?t.q:[]){
    if(!Array.isArray(x)||!str(x[0])||!Array.isArray(x[1])||x[1].length!==4||!(x[2]>=0&&x[2]<4))continue;
    out.push({sub:name,set:str(t.name)||"ટેસ્ટ 1",q:str(x[0]),options:x[1].map(str),answer:+x[2],exp:str(x[3])})}
  return out;
}
async function loadPacks(){
  if(packBusy||Date.now()-packAt<36e5)return;
  packBusy=true;
  const ix=await getJSON("mcq/index.json");let miss=!ix;
  if(ix&&Array.isArray(ix.subjects))cache("_mn",Object.fromEntries(ix.subjects.map(s=>[str(s.name),(+s.mt||Math.ceil((+s.n||0)/25))+(+s.tn||0)])));if(ix&&Array.isArray(ix.subjects))cache("_mt",Object.fromEntries(ix.subjects.filter(s=>/^mcq\/[\w-]+\.json$/.test(s.topics||"")).map(s=>[str(s.name),{f:s.topics,n:+s.tn||0,q:+s.tq||0,...(/^mcq\/more\/[\w-]+$/.test(s.more||"")&&Array.isArray(s.mp)?{m:s.more,mt:+s.mt||0,mp:s.mp.map(Number)}:{})}])));if(ix&&!mOpen&&!Q&&view()==="mcq")renderMcq();
  await Promise.all((ix&&Array.isArray(ix.subjects)?ix.subjects:[]).map(async s=>{
    const name=str(s.name);if(!name||!/^mcq\/[\w-]+\.json$/.test(s.file||""))return;
    const q=normPack(await getJSON(s.file),name);
    if(q.length){PACK[name]=q;if(!TK.subjects.includes(name))TK.subjects.push(name);if(name===mSub&&!Q&&view()==="mcq")renderMcq()}else miss=true}));
  packBusy=false;packAt=Date.now()-(miss?357e4:0); // try again after 30 seconds if something did not arrive
  if(!Q&&view()==="mcq")renderMcq();
}
const setOf=q=>str(q.set)||"ટેસ્ટ 1";
const subTests=()=>{const m=new Map();for(const q of subQs()){const k=setOf(q);if(!m.has(k))m.set(k,[]);m.get(k).push(q)}return[...m].map(([name,qs])=>({name,qs,id:"subtest-"+mSub+"|"+name}))};
let mShown=[],mOpen=false;
/* topic-wise tests: "topics" in mcq/index.json names the file {groups:[{name,topics:[{name,q}]}]}; fetched when the subject is opened */
const TPACK={};let mPart="topic",mGrp=0,tpBusy="",tpFail=0;
/* more mix tests: "more" + part number, one file a group ("mp" = tests in each); fetched when the group is opened */
const MPACK={};let mxBusy="",mxFail=0;
async function loadMore(s,j){
  const t=tpInfo(s),k=s+"|"+j;if(!t||!t.m||MPACK[k]||mxBusy===k||Date.now()-mxFail<3e4)return;mxBusy=k;
  const q=normPack(await getJSON(t.m+j+".json"),s),m=new Map();for(const x of q){if(!m.has(x.set))m.set(x.set,[]);m.get(x.set).push(x)}
  if(mxBusy===k)mxBusy="";if(m.size)MPACK[k]=[...m].map(([name,qs])=>({name,qs,id:"subtest-"+s+"|"+name}));else mxFail=Date.now();
  if(mOpen&&mSub===s&&!Q&&view()==="mcq")renderMcq();
}
const tpInfo=s=>{const t=(cache("_mt")||{})[s];return t&&t.n?t:null};
async function loadTopics(s){
  const t=tpInfo(s);if(!t||TPACK[s]||tpBusy===s||Date.now()-tpFail<3e4)return;tpBusy=s;
  const d=await getJSON(t.f),g=(d&&Array.isArray(d.groups)?d.groups:[]).map(g=>({name:str(g.name),tests:(Array.isArray(g.topics)?g.topics:[]).map(x=>({name:str(x.name),id:"topic-"+s+"|"+str(x.name),qs:normPack({tests:[x]},s)})).filter(x=>x.name&&x.qs.length)})).filter(g=>g.tests.length);
  tpBusy="";if(g.length)TPACK[s]=g;else tpFail=Date.now(); // tried again after 30 seconds
  if(mOpen&&mSub===s&&!Q&&view()==="mcq")renderMcq();
}
const M_GRP=[["ઇતિહાસ અને બંધારણ",["બંધારણ","ભારતનો ઇતિહાસ","ગુજરાતનો ઇતિહાસ","ભારતનો વારસો"]],["ભૂગોળ અને પર્યાવરણ",["ભારત ભૂગોળ","ગુજરાત ભૂગોળ","ગુજરાતના જિલ્લા","પર્યાવરણ"]],["ગણિત, રીઝનિંગ અને ભાષા",["ગણિત","રીઝનિંગ","ગુજરાતી વ્યાકરણ","અંગ્રેજી વ્યાકરણ"]],["વિજ્ઞાન, અર્થતંત્ર અને વહીવટ",["વિજ્ઞાન અને ટેકનોલોજી","કમ્પ્યૂટર","અર્થતંત્ર","જાહેર વહીવટ અને પંચાયતી રાજ"]]];
const M_IC={"બંધારણ":"M12 4v16M8 20h8M5 7h14M5 7l-2.700 6.300a2.800 2.800 0 0 0 5.400 0zM19 7l-2.700 6.300a2.800 2.800 0 0 0 5.400 0z","ભારતનો ઇતિહાસ":"M3 20h18M5 20v-9M9.700 20v-9M14.300 20v-9M19 20v-9M3 11h18L12 4z","ગુજરાતનો ઇતિહાસ":"M4 20V8h3.200v2.500h3V8h3.600v2.500h3V8H20v12zM9.800 20v-3.500a2.200 2.200 0 0 1 4.400 0V20","ભારતનો વારસો":"M12 19.500c-4.500 0-8.500-2.500-9.500-7.500 3 0 5.200 1 6.500 2.700M12 19.500c4.500 0 8.500-2.500 9.500-7.500-3 0-5.200 1-6.500 2.700M12 19.500c-4.500-4.500-4.500-10 0-15 4.500 5 4.500 10.500 0 15z",
"ભારત ભૂગોળ":"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c-5 5.500-5 12.500 0 18M12 3c5 5.500 5 12.500 0 18","ગુજરાત ભૂગોળ":"M2.500 19.500l6.500-11 4 7 2.500-4 6 8zM17.500 4.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4z","ગુજરાતના જિલ્લા":"M12 21c4.500-5 7-8.500 7-11.500a7 7 0 0 0-14 0C5 12.500 7.500 16 12 21zM12 7a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z","પર્યાવરણ":"M5 20c0-9 4-15 15-16 .5 10-4 15.500-12 14.500M5 20c1.500-5 4.500-8 9-10",
"ગણિત":"M4 7.500h7M7.500 4v7M14 7.500h6.500M5 14.500l5 5M10 14.500l-5 5M14 15.300h6.500M14 19h6.500","રીઝનિંગ":"M9 18h6M10 21h4M8.700 15.500C6.800 14 5.700 12 5.700 9.700a6.300 6.300 0 0 1 12.600 0c0 2.300-1.100 4.300-3 5.800zM9.800 10l2.200 2 2.200-2",
"વિજ્ઞાન અને ટેકનોલોજી":"M9.500 3h5M10.500 3v6L5 18.500A1.700 1.700 0 0 0 6.500 21h11a1.700 1.700 0 0 0 1.500-2.500L13.500 9V3M7.800 14.500h8.400","કમ્પ્યૂટર":"M4 4.500h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1zM9 20.500h6M12 16.500v4","જાહેર વહીવટ અને પંચાયતી રાજ":"M4 20.500V12h16v8.500zM2.500 20.500h19M7 12a5 5 0 0 1 10 0M12 7V3h4v2h-4M8.500 20.500V16M12 20.500V16M15.500 20.500V16"};
const M_TX={"ગુજરાતી વ્યાકરણ":"ક","અંગ્રેજી વ્યાકરણ":"A","અર્થતંત્ર":"₹"};
const mIcon=s=>`<span class="mi">${M_IC[s]?`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${M_IC[s]}"/></svg>`:`<b>${esc(M_TX[s]||s.slice(0,1))}</b>`}</span>`;
const mCls=s=>"g"+((M_GRP.findIndex(g=>g[1].includes(s))+1)||4);
const mBest=()=>{const m={};for(const x of S.history)if(x.mode==="test"&&/^(subtest|topic)-/.test(x.set||""))m[x.set]=Math.max(x.set in m?m[x.set]:-99,x.score);return m};
function renderMcq(){
  loadPacks();$("mHome").hidden=mOpen;$("mOne").hidden=!mOpen;const best=mBest();if(mOpen)return renderSub(best);
  const dd=caDates().filter(d=>dayTest(d).length).slice(0,1);$("mDayBox").hidden=!dd.length;
  $("mDay").innerHTML=dd.map(d=>{const h=dayDone(d),best=h.length?Math.max(...h.map(x=>x.score)):null,p=pDate(d);
    return`<div class="tst day${h.length?" two":""}"><i>${p.getDate()}<small>${esc(p.toLocaleDateString("gu-IN",{month:"short"}))}</small></i><div><b>${esc(dayName(d))}</b><span class="small">${dayInfo(d)}${best!==null?` · <span class="best">શ્રેષ્ઠ ${fmt(best)}/${dayTest(d).length}</span>`:""}</span></div><div class="tb">${lookBtn(`data-d="${d}"`,h.length)}<button class="go" data-d="${d}">${h.length?"ફરી આપો":"ટેસ્ટ આપો"}</button></div></div>`}).join("");
  const known=M_GRP.flatMap(g=>g[1]),more=TK.subjects.filter(s=>!known.includes(s)),tile=s=>`<button class="ms" data-s="${esc(s)}">${mIcon(s)}<b>${esc(s)}</b></button>`;
  $("mGrid").innerHTML=[...M_GRP.map(g=>[g[0],g[1].filter(s=>TK.subjects.includes(s))]),["બીજા વિષય",more]].filter(g=>g[1].length).map((g,i)=>`<section class="g${i%4+1}"><h2 class="mg">${g[0]}</h2><div class="mgr">${g[1].map(tile).join("")}</div></section>`).join("");
  const hs=S.history.filter(x=>x.mode==="test"&&/^(subtest-|topic-|daily-|maha-|mock$)/.test(x.set||"")).slice(-6).reverse();
  $("mHist").innerHTML=hs.length?hs.map(x=>`<div class="sb th"><span>${esc(x.set==="mock"?"મિશ્ર વિષય":x.set.startsWith("maha-")?x.name||"મહા ટેસ્ટ":x.set.startsWith("daily-")?gDate(x.set.slice(6)).replace(",","")+" · Current Affairs":x.set.replace(/^(subtest|topic)-/,"").replace("|"," · "))}<small>${esc(new Date(x.at).toLocaleDateString("gu-IN",{day:"numeric",month:"short"}))}</small></span><div class="bar"><i style="width:${Math.max(0,x.score/x.total*100)}%"></i></div><b>${fmt(x.score)}/${x.total}</b></div>`).join(""):'<p class="small">હજુ કોઈ ટેસ્ટ આપ્યો નથી. ઉપર વિષય પસંદ કરીને પહેલો ટેસ્ટ આપો.</p>';
}
/* one subject: all its tests, one row each. A subject with topic tests has two parts: topic-wise and mix */
function renderSub(best){
  const tp=tpInfo(mSub),byT=tp&&mPart==="topic",mix=tp&&!byT&&tp.m;if(tp)loadTopics(mSub);
  // groups of rows: topics by section, or mix tests 25 at a time; a subject with few tests has none
  let G=null;
  if(byT)G=(TPACK[mSub]||[]).map(g=>({name:g.name,sub:g.tests.length+" ટોપિક",n:g.tests.length,tests:g.tests}));
  else if(mix){let a=0;const base=subTests();G=[base.length,...tp.mp].map((n,j)=>{const g={name:`ટેસ્ટ ${a+1} થી ${a+n}`,sub:`${n} ટેસ્ટ · ${mhNum(n*25)} પ્રશ્ન`,n,from:a,tests:j?MPACK[mSub+"|"+j]||null:base};a+=n;return g});if(mGrp>0&&G[mGrp]&&!G[mGrp].tests)loadMore(mSub,mGrp)}
  mShown=G?G.flatMap(g=>g.tests||[]):subTests();
  const pre=byT?"topic-":"subtest-",n=byT?(mShown.length||tp.n):mix?tp.mt:mShown.length,done=Math.min(n,Object.keys(best).filter(k=>k.startsWith(pre+mSub+"|")).length);
  const all=byT?(mShown.length?mShown.reduce((a,t)=>a+t.qs.length,0):tp.q):mix?n*25:subQs().length;
  const ok=mix?0:mShown.reduce((a,t)=>a+t.qs.filter(q=>S.okq[qid(q)]).length,0);
  const row=(t,i,k)=>{const sc=best[t.id];return`<div class="tst${sc!=null?" two":""}"><i>${k+1}</i><div><b>${esc(t.name)}</b><span class="small">${t.qs.length} પ્રશ્ન · ${Math.ceil(t.qs.length*45/60)} મિનિટ${sc!=null?`<br><span class="best">શ્રેષ્ઠ ${fmt(sc)}/${t.qs.length}</span>`:""}</span></div><div class="tb">${lookBtn(`data-i="${i}"`,sc!=null)}<button class="go" data-i="${i}">${sc!=null?"ફરી આપો":"ટેસ્ટ આપો"}</button></div></div>`};
  const none=b=>`<p class="box" style="margin-top:12px">${b?"ટેસ્ટ લોડ થાય છે…":"આ વિષયની ટેસ્ટ લાવવા ઇન્ટરનેટ ચાલુ કરીને ફરી ખોલો."}</p>`;
  let i=0;
  $("mOne").innerHTML=`<div class="${mCls(mSub)}"><button class="mbk" data-a="back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5l-7 7 7 7M4.500 12H20"/></svg>બધા વિષય</button>
  <div class="mh">${mIcon(mSub)}<div><h2>${esc(mSub)}</h2><p>${n} ${byT?"ટોપિક":"ટેસ્ટ"} · ${mhNum(all)} પ્રશ્ન${ok?`<br>${mhNum(ok)} પ્રશ્ન સાચા કર્યા`:""}</p></div><div class="mr"><svg viewBox="0 0 66 66" aria-hidden="true"><circle cx="33" cy="33" r="29"/>${done?`<circle cx="33" cy="33" r="29" stroke-dasharray="${182.2*done/Math.max(1,n)} 200"/>`:""}</svg><span>${done}/${n}<small>આપી</small></span></div></div>
  ${tp?`<div class="seg msg" role="group" aria-label="ટેસ્ટનો પ્રકાર">${[["topic","ટોપિક વાઇઝ"],["mix","મિક્સ ટેસ્ટ"]].map(([k,v])=>`<button data-p="${k}" aria-pressed="${mPart===k}">${v}</button>`).join("")}</div>
  <p class="small mnt">${byT?"એક ટેસ્ટમાં એક જ ટોપિકના 30 સુધી મહત્વના પ્રશ્નો.":"દરેક ટેસ્ટમાં બધા ટોપિકના મિક્સ 25 પ્રશ્નો."}</p>`:""}
  ${(G?G.map((g,j)=>{const T=g.tests||[],on=j===mGrp,d=g.from!=null?Object.keys(best).filter(k=>{const m=k.startsWith("subtest-"+mSub+"|")&&k.match(/ (\d+)$/);return m&&+m[1]>g.from&&+m[1]<=g.from+g.n}).length:T.filter(t=>best[t.id]!=null).length,h=T.map((t,k)=>row(t,i+k,(g.from||0)+k)).join("");i+=T.length;
    return`<section class="mgs${on?" on":""}"><button class="mgh" data-g="${j}" aria-expanded="${on}"><span><b>${esc(g.name)}</b><small>${g.sub}${d?` · ${d} આપી`:""}</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.500l6 6 6-6"/></svg></button>${on?h||none(mxBusy||packBusy):""}</section>`}):mShown.map((t,k)=>row(t,k,k))).join("")||none(packBusy||tpBusy)}
  <p class="small" style="margin-top:14px">${byT?"":"દરેક ટેસ્ટમાં 25 પ્રશ્ન છે. "}જવાબ અને સમજૂતી ટેસ્ટ પૂરી થયા પછી મળે છે.</p></div>`;
}
const mShut=()=>{mOpen=false;if(!Q&&view()==="mcq")renderMcq()};
// the phone's back button: from a test to its subject, from a subject to all subjects
addEventListener("popstate",()=>{if(!mOpen||view()!=="mcq")return;if(Q){try{history.pushState({ms:1},"")}catch(e){}return go("mcq")}mShut();window.scrollTo(0,mTop)});
addEventListener("hashchange",()=>{if(view()!=="mcq"){mOpen=false}});
document.addEventListener("click",e=>{const a=e.target.closest('a[href="#mcq"]');if(a&&mOpen&&!Q&&view()==="mcq"){e.preventDefault();history.back()}});
let mTop=0;

/* ---------- mock tests: "mocks" in maha/config.json = [{name: the tab, tests: ids of events, papers: [{id, title, n, min}] = tests for practice at any time (maha/<id>.json, not locked), live: the heading of the live test, subs: [[subject, questions]]}].
   A tab with papers shows its next live test on top and every test as one row.
   A test that all of Gujarat took together stays here afterwards, for whoever missed it; before its result this page shows its countdown card ---------- */
let mkBusy=false;
/* the exam whose live test comes next stands first, until 8:00 on the morning after its result (as on the home page); exams without a coming test follow in the order of the config */
const mkSoon=g=>Math.min(...g.tests.map(id=>{const e=mhEv(id);return mhNow()<mhEnd(e)?e.s:Infinity}),Infinity),mkTabs=()=>mkAll().map((g,i)=>({g,i,s:mkSoon(g)})).sort((a,b)=>a.s===b.s?a.i-b.i:a.s<b.s?-1:1).map(x=>x.g);
const mkAll=()=>mhOn()?(Array.isArray(MC.mocks)?MC.mocks:[]).map(g=>({name:str(g.name),tests:(Array.isArray(g.tests)?g.tests:[]).filter(id=>MC.events.some(e=>e.id===id)),papers:MC.papers.filter(e=>(g.papers||[]).includes(e)),subs:g.subs||[],live:str(g.live)||"LIVE મોક ટેસ્ટ"})).filter(g=>g.name&&(g.tests.length||g.papers.length)):[];
const mkHalf=id=>{const m=(S.mock||{})[id];return m&&Array.isArray(m.ans)&&m.ans.some(v=>v!=null)?m:null};
const mkKeep=()=>{S.mock=S.mock||{};S.mock[Q.mk]={ans:Q.ans.map(v=>v==null?null:v),left:Q.free?0:Math.max(60,left)};save()};
function mkCard(id){
  const e=mhEv(id);if(mhPhase(id)!=="done")return id===mhId()?`<a class="mhc ${mhSkin(id)}" href="#maha">${mhMap}${mhCard(id,true)}</a>`:"";
  const h=S.history.filter(x=>x.mode==="test"&&x.set==="maha-"+id),half=mkHalf(id),t=mhMine(id),n=half?half.ans.filter(v=>v!=null).length:0;
  return`<section class="mhc ${mhSkin(id)}">${mhMap}${mhFace(e,`<span class="mhk"><span>${e.n} પ્રશ્ન · ${e.min} મિનિટ<br>ગમે ત્યારે આપો</span></span><h2 class="h2">${esc(e.title)}</h2>${e.sub?`<p class="mhu">${esc(e.sub)}</p>`:""}`)}
  <p>${half?`તમારી ટેસ્ટ અધૂરી છે: ${n} પ્રશ્નના જવાબ આપ્યા છે.`:h.length?`તમારો શ્રેષ્ઠ સ્કોર: <b>${fmt(Math.max(...h.map(x=>x.score)))} / ${e.n}</b>${t&&t.r?` · Live ટેસ્ટમાં રેન્ક: <b>${mhNum(t.r.rank)}</b>`:""}`:"Live ટેસ્ટ રહી ગઈ હોય તો અહીં આપો."}</p>
  <div class="tb">${lookBtn(`data-t="${id}"`,h.length)}<button class="go" data-t="${id}">${half?"ટેસ્ટ ચાલુ રાખો":h.length?"ફરી આપો":"ટેસ્ટ આપો"}</button></div>${half?`<button class="ghost" data-t="${id}" data-new="1">નવેસરથી શરૂ કરો</button>`:""}</section>
  <div class="mhg"><div><b>${e.n}</b><span>પ્રશ્ન</span></div><div><b>${e.min}</b><span>મિનિટ</span></div><div><b>+1</b><span>સાચો જવાબ</span></div>${mhNegBox(e)}</div>
  <div class="box" style="margin-top:14px">${e.parts.map(q=>`<div class="mhq"><div><b>${esc(q.name)} · ${q.n} ગુણ</b>${(q.subs||[]).map(([n,k])=>`<span>${esc(n)}: ${k} પ્રશ્ન</span>`).join("")}</div></div>`).join("")}</div>
  <p class="small" style="margin-top:12px">સબમિટ કરતાં જ ગુણ, સાચા જવાબ અને સમજૂતી દેખાશે. ગુજરાતનો રેન્ક ફક્ત live ટેસ્ટમાં આવે છે.</p>`;
}
/* the next live test when another one still counts on the home page: the same card with its own clock */
const mkNext=e=>`<section class="mhc ${mhSkin(e.id)}">${mhMap}${mhFace(e,`<span class="mhk"><span>${mhDate(e)}, ${mhWeek(e)}<br>${mhAt(e,0)} થી ${mhTill(e)}</span></span><h2 class="h2">${esc(e.title)}</h2>${e.sub?`<p class="mhu">${esc(e.sub)}</p>`:""}`)}<p><span class="mhl1">આખું ગુજરાત એકસાથે આપશે. </span>જાણો ગુજરાતમાં તમારો રેન્ક.</p>${mhBoxes(e.id)}<div class="mhm"><span>${e.n} પ્રશ્ન · ${e.min} મિનિટ · Free</span></div></section>`;
function mkRow(id,i,name){
  const e=mhEv(id),h=S.history.filter(x=>x.mode==="test"&&x.set==="maha-"+id),half=mkHalf(id),t=mhMine(id);
  return`<div class="tst${h.length?" two":""}"><i>${i}</i><div><b>${esc(name)}</b><span class="small">${e.n} પ્રશ્ન · ${e.min} મિનિટ${half?`<br><span class="best">અધૂરી: ${half.ans.filter(v=>v!=null).length} જવાબ આપ્યા</span>`:h.length?`<br><span class="best">શ્રેષ્ઠ ${fmt(Math.max(...h.map(x=>x.score)))}/${e.n}</span>`:""}${t&&t.r?`<br><span class="best">Live રેન્ક ${mhNum(t.r.rank)}</span>`:""}</span></div><div class="tb">${lookBtn(`data-t="${id}"`,h.length)}<button class="go" data-t="${id}">${half?"ચાલુ રાખો":h.length?"ફરી આપો":"ટેસ્ટ આપો"}</button></div></div>`;
}
const mkBack=id=>mhNo(id)?`<button class="ghost mkb" data-back="${id}">હોમ સ્ક્રીન પર પાછી લાવો</button>`:"";
function mkGroup(g){
  const up=g.tests.filter(id=>mhPhase(id)!=="done"),old=g.tests.filter(id=>mhPhase(id)==="done"),n=g.papers.length;
  return(up.length?`<h2>${esc(g.live)}</h2>`+up.slice(0,1).map(id=>(mkCard(id)||mkNext(mhEv(id)))+mkBack(id)).join(""):"")
  +(n||old.length?`<h2>ગમે ત્યારે આપો</h2>`:"")+g.papers.map((e,i)=>mkRow(e.id,i+1,e.title)).join("")+old.map((id,i)=>mkRow(id,n+i+1,mhEv(id).title)).join("")
  +mkRun(g)+(g.subs.length?`<h2>શું પૂછાશે?</h2><div class="box"><div class="mhq"><div>${g.subs.map(([s,k])=>`<span>${esc(s)}: ${k} પ્રશ્ન</span>`).join("")}</div></div></div>`:"")
  +`<p class="small" style="margin-top:12px">${mhNeg(mhEv(g.tests[0]||(g.papers[0]||{}).id))?"સાચો જવાબ +1, ખોટો −0.25.":"સાચો જવાબ +1. નેગેટિવ માર્કિંગ નથી."} સબમિટ કરતાં જ ગુણ, સાચા જવાબ અને સમજૂતી દેખાશે. ગુજરાતનો રેન્ક ફક્ત LIVE ટેસ્ટમાં આવે છે.</p>`;
}
/* the police tab leads to the running page as well; not while its live test runs */
const mkRun=g=>g.tests.some(id=>mhEv(id).theme==="police")&&!g.tests.some(id=>["live","wait"].includes(mhPhase(id)))?`<a class="drun" href="#daud"><img src="${BASE()}daud/m.svg" alt="" width="52" height="59"><span><b>દોડની તૈયારી કરો</b><small>ટાઇમર, સ્ટ્રેચિંગ અને પ્લાન</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></a>`:"";
/* the name of an exam in the address: the theme of its events, or its own name */
const mkEv=g=>MC.events.find(e=>g.tests.includes(e.id)&&mhPic[e.theme]),mkKey=g=>{const t=mkEv(g);return t?t.theme:encodeURIComponent(g.name)};
const mkCol={police:["#4a68ff","#1b2a6b"],bus:["#12a08c","#0b5c52"],tet:["#8b5cd6","#4c1d80"],helper:["#e07b1f","#7a3606"]};
function renderTest(){
  const all=mkTabs();$("tSoon").hidden=!!all.length;$("tMock").hidden=!all.length;if(!all.length){subHead("test");return}
  const k=sub(),g=all.find(x=>mkKey(x)===k),t=g&&mkEv(g);
  subHead("test",g&&{h:g.name,p:"મોક ટેસ્ટ",pic:t?"maha/"+mhPic[t.theme][1]:"",col:t&&mkCol[t.theme]});
  $("tHead").hidden=$("tTabs").hidden=!!g;
  $("tTabs").innerHTML=g?"":all.map(x=>{ // every exam: its cartoon, its name, and its next live test
    const t=mkEv(x),n=x.papers.length+x.tests.filter(id=>mhPhase(id)==="done").length,up=x.tests.filter(id=>mhNow()<mhEnd(mhEv(id))).sort((a,b)=>mhEv(a).s-mhEv(b).s)[0],on=up&&mhPhase(up)==="live";
    return`<button class="ext ${t?t.theme:""}" data-x="${mkKey(x)}">${t?`<span class="exf"><img src="${BASE()}maha/${mhPic[t.theme][1]}" alt="" width="58" height="66"></span>`:""}<b>${esc(x.name)}<small${on?' class="on"':""}>${on?"અત્યારે LIVE":up?"LIVE "+new Date(mhEv(up).s).toLocaleDateString("gu-IN",{day:"numeric",month:"short",timeZone:"Asia/Kolkata"}):n+" ટેસ્ટ"}</small></b></button>`}).join("");
  $("tList").innerHTML=g?subBtn+(g.papers.length||g.subs.length?mkGroup(g):g.tests.map(mkCard).reverse().join("")):(MC.demo?`<div class="mhd"><b>ખાનગી preview: કયો સમય જોવો છે?</b><div>${[["","અત્યારે"],["sat","હોમ: ટેસ્ટના દિવસે સવારે"],["on","હોમ: ટેસ્ટ ચાલુ"],["done","પરિણામ પછી"],["n1","પહેલી ટેસ્ટ પતે પછી"],["n2","બીજી ટેસ્ટ પતે પછી"]].map(([k,n])=>`<button data-demo="${k}" aria-pressed="${(MC.dk||"")===k}">${n}</button>`).join("")}</div></div>`:"");
  mhTickSoon();
}
async function mkLook(id){
  if(mkBusy)return;mkBusy=true;const v=view(),w=setTimeout(()=>toast("જવાબો ખૂલી રહ્યા છે…"),700),qs=await mhLoad(id),e=mhEv(id),t=mhMine(id);clearTimeout(w);mkBusy=false;
  if(Q||view()!==v)return;if(!qs)return toast("જવાબો ખૂલ્યા નહીં. ઇન્ટરનેટ ચાલુ કરીને ફરી દબાવો.");
  look({id:"maha-"+id,mk:id,name:e.title,title:e.title,qs,total:e.min*60,parts:e.parts,pass:e.pass,cut:e.cut,no:!mhNeg(e),back:v},t&&t.done&&t.ans?{ans:t.ans,neg:mhNeg(e)}:null);
}
async function mkStart(id,fresh){
  if(mkBusy)return;mkBusy=true;const v=view(),w=setTimeout(()=>toast("પ્રશ્નો ખૂલી રહ્યા છે…"),700),qs=await mhLoad(id),e=mhEv(id);clearTimeout(w);mkBusy=false;
  if(Q||view()!==v)return;if(!qs)return toast("પ્રશ્નો ખૂલ્યા નહીં. ઇન્ટરનેટ ચાલુ કરીને ફરી દબાવો.");
  if(fresh&&S.mock){delete S.mock[id];save()}
  const m=mkHalf(id),next=m?qs.findIndex((_,i)=>m.ans[i]==null):0;
  start({id:"maha-"+id,mk:id,name:e.title,title:e.title,qs,mode:"test",total:e.min*60,parts:e.parts,pass:e.pass,cut:e.cut,no:!mhNeg(e),back:v,...(m?{ans:[...m.ans],left:m.left||0,i:Math.max(0,next)}:{})});
}

/* ---------- planner: the student picks an exam, their own subjects and a weekly timetable ---------- */
const P_DAY=["રવિ","સોમ","મંગળ","બુધ","ગુરુ","શુક્ર","શનિ"],P_FULL=["રવિવાર","સોમવાર","મંગળવાર","બુધવાર","ગુરુવાર","શુક્રવાર","શનિવાર"],P_ORDER=[1,2,3,4,5,6,0];
const P_PRESET=["બંધારણ","ઇતિહાસ","ભૂગોળ","વિજ્ઞાન","ગુજરાત","ગણિત","રીઝનિંગ","ગુજરાતી વ્યાકરણ","અંગ્રેજી વ્યાકરણ","કમ્પ્યુટર","સાંસ્કૃતિક વારસો","અર્થશાસ્ત્ર","પર્યાવરણ","કરંટ અફેર્સ"];
const P_COL=["#4a68ff","#f97316","#16a34a","#d946ef","#0ea5e9","#e11d48","#ca8a04","#7c3aed"],P_MIN=[30,60,90,120,150,180,240],P_MAXSUB=20,P_MAXTASK=10;
const pMin=m=>m<60?m+" મિનિટ":fmt(m/60)+" કલાક";
const pCol=s=>P_COL[Math.max(0,S.plan.subs.indexOf(s))%P_COL.length];
const pSum=l=>l.reduce((a,x)=>a+x.min,0);
const pId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
let pDay=new Date().getDay();
function renderPlanner(){
  const P=S.plan,wd=new Date().getDay(),t=today(),left=isISO(P.date)?daysTo(P.date):null;
  $("plExam").value=P.exam;$("plDate").value=P.date;$("plHours").value=P.hours;
  const big=$("plDays");big.classList.toggle("txt",left===null||left<=0);
  big.textContent=left===null?"સ્ટડી પ્લાનર":left<0?"તારીખ પૂરી":left===0?"આજે પરીક્ષા":left;
  $("plSub").textContent=left===null?"પરીક્ષાની તારીખ, તમારા વિષયો અને રોજનો સમય જાતે ગોઠવો.":left<0?"પરીક્ષાની તારીખ નીકળી ગઈ છે. નીચે નવી તારીખ પસંદ કરો.":(left?"દિવસ બાકી · ":"")+(P.exam||"પરીક્ષા")+" · "+gDate(P.date);
  /* today */
  const tl=P.week[wd],ids=new Set(P.done[t]||[]),dn=tl.filter(x=>ids.has(x.id)),read=S.read===t;
  P.log[t]={d:dn.length,n:tl.length};
  $("plToday").textContent=P_FULL[wd];
  $("plTasks").innerHTML=`<a class="ptask auto${read?" ok":""}" href="#ca" style="--c:#ff8a00"><span><b>આજના કરંટ અફેર્સ</b><small>${read?"આજે વાંચી લીધા":"રોજ સવારે નવા આવે છે"}</small></span><em>${read?"✓ થઈ ગયું":"વાંચો ›"}</em></a>`
    +(tl.length?tl.map(x=>`<label class="ptask${ids.has(x.id)?" ok":""}" style="--c:${pCol(x.sub)}"><input type="checkbox" class="pcheck" data-id="${esc(x.id)}" ${ids.has(x.id)?"checked":""}><span><b>${esc(x.sub)}</b>${x.note?`<small>${esc(x.note)}</small>`:""}</span><em>${pMin(x.min)}</em></label>`).join("")
      +`<div class="sb pp"><span>${dn.length}/${tl.length} પૂર્ણ</span><div class="bar"><i style="width:${dn.length/tl.length*100}%"></i></div><b>${pMin(pSum(dn))} / ${pMin(pSum(tl))}</b></div>`
    :`<div class="pguide">${P_ORDER.some(d=>P.week[d].length)?`<b>${P_FULL[wd]} માટે કોઈ કામ ગોઠવ્યું નથી.</b> નીચે ટાઇમટેબલમાં ${P_FULL[wd]} પસંદ કરીને વિષય ઉમેરો.`:`<b>તમારું ટાઇમટેબલ હજુ ખાલી છે.</b><ol><li>નીચે "મારા વિષયો"માં તમારા વિષયો પસંદ કરો.</li><li>ટાઇમટેબલમાં દરેક વાર માટે વિષય અને સમય ઉમેરો.</li><li>રોજ અહીં આવીને પૂરું થયેલું કામ ટિક કરો.</li></ol>`}</div>`);
  /* my subjects */
  $("plSubs").innerHTML=P.subs.map(s=>`<button class="chip" aria-pressed="true" data-sub="${esc(s)}" aria-label="${esc(s)} કાઢો">${esc(s)} ✕</button>`).join("")
    +P_PRESET.filter(s=>!P.subs.includes(s)).map(s=>`<button class="chip" aria-pressed="false" data-sub="${esc(s)}">+ ${esc(s)}</button>`).join("");
  /* weekly timetable */
  $("plTabs").innerHTML=P_ORDER.map(d=>`<button data-d="${d}" aria-pressed="${d===pDay}"${d===wd?' class="now"':""}>${P_DAY[d]}<small>${P.week[d].length?fmt(pSum(P.week[d])/60)+" ક.":"—"}</small></button>`).join("");
  const dl=P.week[pDay];
  $("plDay").innerHTML=`<div class="pdh">${P_FULL[pDay]}${pDay===wd?" (આજ)":""}<span>${dl.length?"કુલ "+pMin(pSum(dl)):"કંઈ ગોઠવ્યું નથી"}</span></div>`
    +dl.map(x=>`<div class="ptask" style="--c:${pCol(x.sub)}"><span><b>${esc(x.sub)}</b>${x.note?`<small>${esc(x.note)}</small>`:""}</span><em>${pMin(x.min)}</em><button class="pdel" data-del="${esc(x.id)}" aria-label="${esc(x.sub)} કાઢો">✕</button></div>`).join("");
  const sel=$("plSel"),keep=sel.value;
  sel.innerHTML=P.subs.length?P.subs.map(s=>`<option>${esc(s)}</option>`).join(""):"<option value=\"\">પહેલા વિષય પસંદ કરો</option>";
  if(P.subs.includes(keep))sel.value=keep;
  if(!$("plMin").options.length){$("plMin").innerHTML=P_MIN.map(m=>`<option value="${m}">${pMin(m)}</option>`).join("");$("plMin").value="60"}
  $("plAddT").textContent=P_FULL[pDay]+"માં ઉમેરો";
  $("plAddBtn").disabled=sel.disabled=!P.subs.length;
  /* last 7 days */
  $("plWeek").innerHTML=[6,5,4,3,2,1,0].map(n=>{const k=addDays(-n),l=P.log[k];return`<div class="sb"><span>${esc(pDate(k).toLocaleDateString("gu-IN",{weekday:"short"}))}</span><div class="bar"><i style="width:${l&&l.n?l.d/l.n*100:0}%"></i></div><b>${l&&l.n?l.d+"/"+l.n:"—"}</b></div>`}).join("");
}
function planAddSub(name){
  const P=S.plan,s=name.replace(/\s+/g," ").trim().slice(0,30);
  if(!s)return false;
  if(P.subs.includes(s)){toast("આ વિષય પહેલેથી છે.");return false}
  if(P.subs.length>=P_MAXSUB){toast("વધુમાં વધુ "+P_MAXSUB+" વિષય રાખી શકાય.");return false}
  P.subs.push(s);return true;
}
function planAct(act){
  const P=S.plan,empty=P_ORDER.filter(d=>!P.week[d].length);
  if(act==="copy"){
    const src=P.week[pDay];
    if(!src.length)return toast("પહેલા "+P_FULL[pDay]+"માં કામ ઉમેરો.");
    if(!empty.length)return toast("કોઈ વાર ખાલી નથી.");
    for(const d of empty)P.week[d]=src.map(x=>({id:pId(),sub:x.sub,note:x.note,min:x.min}));
    toast(empty.length+" વારમાં કૉપી થયું.");
  }else{
    if(!P.subs.length)return toast("પહેલા તમારા વિષયો પસંદ કરો.");
    if(!empty.length)return toast("કોઈ વાર ખાલી નથી.");
    const k=Math.min(P.subs.length,P.hours>=6?3:2),min=Math.max(30,Math.round(P.hours*60/k/30)*30);let n=0;
    for(const d of empty)P.week[d]=Array.from({length:k},()=>({id:pId(),sub:P.subs[n++%P.subs.length],note:"",min}));
    toast(empty.length+" વાર ભરાઈ ગયા. જરૂર મુજબ બદલી શકો છો.");
  }
  save();renderPlanner();
}

/* ---------- games ---------- */
let tl=[],tlDone=false,rf=null,rfT=null;
const rnd=a=>a[Math.floor(Math.random()*a.length)];
function gPanel(p){for(const id of["gMenu","gTlBox","gRfBox","gMmBox","gTpBox","gSmBox","g6Box"])$(id).hidden=id!==p;const m=p==="gMenu",n={gTlBox:"કાલક્રમ ગેમ",gRfBox:"રેપિડ ફાયર: સાચું કે ખોટું",gMmBox:"જોડી મેળવો",gTpBox:"ટોપર ચેલેન્જ",gSmBox:"સ્પીડ મેથ"}[p];
  $("games").classList.toggle("ing",!m);$("gBack").hidden=m;$("gName").hidden=!n;$("gName").textContent=n||"";gtNow=m?"all":{gTlBox:"tl",gRfBox:"rf",gMmBox:"mm",gTpBox:"tp",gSmBox:"sm",g6Box:g6&&g6.k}[p]||"";gtDraw();gtLoad();window.scrollTo(0,0)}
/* 3 stars per game, from the best score saved so far */
const G_ST={g_vr:["vr",[4,7,10]],g_wh:["wh",[80,150,210]],g_mp:["mp",[4,7,10]],g_in:["in",[4,7,10]],g_od:["od",[4,7,10]],gTp:["tp",[3,6,10]],gSm:["sm",[8,15,25]],gTl:["tl",[1,5,15]],gRf:["rf",[8,15,25]],g_so:["so",[4,7,10]],g_ch:["ch",[1,5,15]]};
const gStar=id=>{if(id==="gMm"){const m=S.game.mm;return!m?0:m<=9?3:m<=13?2:1}const[k,t]=G_ST[id];return t.filter(x=>(S.game[k]||0)>=x).length};
const G_RANK=[[0,"નવો ખેલાડી"],[4,"ઉત્સાહી ખેલાડી"],[10,"પાક્કો ખેલાડી"],[18,"ચેમ્પિયન"],[26,"માસ્ટર"],[36,"ગ્રાન્ડ માસ્ટર"]];
function renderGames(){
  clearInterval(rfT);
  const g=S.game,no="રમો",put=(id,v,t)=>{const e=$(id);e.textContent=v?t:no;e.className=v?"":"pl"};
  put("gTlBest",g.tl,g.tl+" રાઉન્ડ સાચા");put("gRfBest",g.rf,"શ્રેષ્ઠ "+g.rf);put("gMmBest",g.mm,"રેકોર્ડ "+g.mm+" ચાલ");put("gTpBest",g.tp,"લેવલ "+g.tp+" / 10");put("gSmBest",g.sm,"શ્રેષ્ઠ "+g.sm);
  put("gChBest",g.ch,g.ch+" ચેલેન્જ રમ્યા");put("gKpBest",g.kp,g.kp+" મેચ રમ્યા");put("gWhBest",g.wh,"શ્રેષ્ઠ "+g.wh+" / 250");
  for(const[id,k]of[["gMpBest","mp"],["gInBest","in"],["gOdBest","od"],["gSoBest","so"],["gVrBest","vr"]])put(id,g[k],"શ્રેષ્ઠ "+g[k]+" / 10");
  let tot=0;for(const e of document.querySelectorAll(".gst")){const n=gStar(e.dataset.g);tot+=n;e.innerHTML=[0,1,2].map(i=>`<svg viewBox="0 0 24 24" aria-hidden="true" class="${i<n?"on":""}"><path d="M12 2.800l2.800 5.900 6.400.800-4.700 4.400 1.200 6.400L12 17.200l-5.700 3.100 1.200-6.400-4.700-4.400 6.400-.800z"/></svg>`).join("")}
  const r=G_RANK.filter(x=>x[0]<=tot).length-1,nx=G_RANK[r+1];$("gRank").textContent=G_RANK[r][1];$("gStars").textContent="★ "+tot+" / 36";$("gXp").style.width=Math.round(tot/36*100)+"%";
  $("gNext").textContent=nx?`વધુ ${nx[0]-tot} સ્ટાર મેળવો અને "${nx[1]}" બનો.`:"બધા સ્ટાર મળી ગયા. જોરદાર!";
  for(const e of document.querySelectorAll(".gnew"))e.hidden=today()>e.dataset.until;
  g6=null;loadPacks();gPanel("gMenu");
}
function tlNew(){const yr=new Set();tl=shuffle(TK.events).filter(e=>!yr.has(e[0])&&yr.add(e[0])).slice(0,5);tlDone=false;$("tlMsg").textContent="";tlDraw()}
function tlDraw(){
  const right=tl.slice().sort((a,b)=>a[0]-b[0]);
  $("tlList").innerHTML=tl.map((e,i)=>`<li class="${tlDone?(right[i]===e?"ok":"bad"):""}"><span>${esc(e[1])}${tlDone?` <b>${e[0]}</b>`:""}</span><span class="ud"><button data-i="${i}" data-d="-1" aria-label="ઉપર ખસેડો" ${tlDone||i===0?"disabled":""}>▲</button><button data-i="${i}" data-d="1" aria-label="નીચે ખસેડો" ${tlDone||i===tl.length-1?"disabled":""}>▼</button></span></li>`).join("");
  $("tlCheck").hidden=tlDone;$("tlNext").hidden=!tlDone;
}
function tlCheck(){
  const right=tl.slice().sort((a,b)=>a[0]-b[0]),n=tl.filter((e,i)=>right[i]===e).length;
  tlDone=true;tlDraw();gtAdd("tl",n*10);
  if(n===tl.length){S.game.tl++;save();$("tlMsg").textContent="શાબાશ! આખો ક્રમ સાચો."}
  else $("tlMsg").textContent=n+"/"+tl.length+" ઘટના સાચી જગ્યાએ. સાચો ક્રમ: "+right.map(e=>e[0]).join(" → ");
}
function rfMake(){const q=rnd(gpool()),t=Math.random()<.5,w=q.options.filter((_,i)=>i!==q.answer);return{q:q.q,a:t?q.options[q.answer]:rnd(w),t,fix:q.options[q.answer]}}
function rfDraw(){$("rfTime").textContent=rf.left;$("rfScore").textContent=rf.score;$("rfQ").textContent=rf.cur.q;$("rfA").textContent=rf.cur.a}
function rfStart(){
  clearInterval(rfT);rf={left:60,score:0,n:0,cur:rfMake()};
  $("rfMsg").textContent="";$("rfMsg").className="note";$("rfTrue").disabled=$("rfFalse").disabled=false;$("rfAgain").hidden=true;rfDraw();
  rfT=setInterval(()=>{rf.left--;$("rfTime").textContent=rf.left;if(rf.left<=0)rfEnd()},1000);
}
function rfAns(v){
  if(!rf||rf.left<=0)return;
  const ok=v===rf.cur.t;rf.n++;if(ok)rf.score++;
  $("rfMsg").textContent=ok?"સાચું!":"ખોટું — સાચો જવાબ: "+rf.cur.fix;$("rfMsg").className="note "+(ok?"ok-t":"bad-t");
  rf.cur=rfMake();rfDraw();
}
function rfEnd(){
  clearInterval(rfT);$("rfTrue").disabled=$("rfFalse").disabled=true;$("rfAgain").hidden=false;
  const best=rf.score>S.game.rf;if(best){S.game.rf=rf.score;save()}
  $("rfMsg").className="note";$("rfMsg").textContent="સમય પૂરો! "+rf.n+" માંથી "+rf.score+" સાચા."+(best?" નવો શ્રેષ્ઠ સ્કોર!":"");gtAdd("rf",(2*rf.score-rf.n)*10);
}

/* જોડી મેળવો (memory match) */
let mm=null;
function mmNew(){
  const seen=new Set(),ps=shuffle(TK.pairs).filter(p=>!seen.has(p[1])&&seen.add(p[1])).slice(0,6);
  mm={cards:shuffle(ps.flatMap((p,i)=>[{k:i,t:p[0]},{k:i,t:p[1]}])),open:[],done:[],moves:0,lock:false};
  $("mmMsg").textContent="";mmDraw();
}
function mmDraw(){
  $("mmGrid").innerHTML=mm.cards.map((c,i)=>{const ok=mm.done.includes(i),up=ok||mm.open.includes(i);return`<button data-i="${i}" class="${ok?"ok":up?"up":""}" ${up?"disabled":""}>${up?esc(c.t):"?"}</button>`}).join("");
  $("mmMoves").textContent=mm.moves;$("mmLeft").textContent=(mm.cards.length-mm.done.length)/2;
}
function mmPick(i){
  if(mm.lock||mm.open.includes(i)||mm.done.includes(i))return;
  mm.open.push(i);
  if(mm.open.length===2){
    mm.moves++;const[a,b]=mm.open;
    if(mm.cards[a].k===mm.cards[b].k){
      mm.done.push(a,b);mm.open=[];
      if(mm.done.length===mm.cards.length){const best=!S.game.mm||mm.moves<S.game.mm;if(best){S.game.mm=mm.moves;save()}$("mmMsg").textContent="બધી જોડી મળી ગઈ! "+mm.moves+" ચાલમાં."+(best?" નવો રેકોર્ડ!":"");gtAdd("mm",Math.max(20,100-(mm.moves-6)*6))}
    }else{mm.lock=true;const cur=mm;setTimeout(()=>{cur.open=[];cur.lock=false;if(mm===cur&&!$("gMmBox").hidden)mmDraw()},900)}
  }
  mmDraw();
}

/* ---------- five more games (content: games.js) ----------
   All five draw into #g6. Each has draw() (returns HTML) and tap(action, element). */
const GM=()=>TK.games||{},GLINK="https://current.teachingkishan.com/";
let g6=null;
const gpool=()=>{const p=Object.values(PACK).flat().filter(q=>q.sub!=="ગણિત"&&q.sub!=="રીઝનિંગ"); // sums need paper, not a quick game
  const day=Object.keys(CA).flatMap(d=>dayTest(d).map(q=>({sub:"કરંટ અફેર્સ",q:q.q,options:q.o,answer:q.a,exp:q.e})));return(p.length?p.concat(TK.bank.filter(q=>!PACK[q.sub])):TK.bank).concat(day)};
/* Items not played yet come first; when nearly all are used, the round starts over. */
const gPick=(k,arr,n)=>{const R=S.game.r=S.game.r||{},all=arr.map((_,i)=>i);let u=R[k]||[],a=all.filter(i=>!u.includes(i));if(a.length<n){u=[];a=all}const p=shuffle(a).slice(0,n);R[k]=[...u,...p];save();return p.map(i=>arr[i])};
const rngOf=n=>()=>{n=(n+0x6D2B79F5)|0;let t=Math.imul(n^n>>>15,1|n);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const mix=(a,r)=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const gBest=(k,v)=>{const old=S.game[k]||0,b=v>old;if(b){S.game[k]=v;save()}return b&&old>0};
const gDots=(n,i,res)=>`<div class="gdots" style="grid-template-columns:repeat(${n},minmax(0,1fr))" role="img" aria-label="${Math.min(i+1,n)} / ${n}">${[...Array(n)].map((_,k)=>`<i class="${res[k]===true?"on":res[k]===false?"no":k===i?"cur":""}"></i>`).join("")}</div>`;
const gBtns=(again,share)=>`<div class="row">${again?`<button data-a="again">${again}</button>`:""}${share?`<button class="wa" data-a="share">${SH}WhatsApp પર મોકલો</button>`:""}</div>`;
const gEnd=(big,line,best,again="ફરી રમો")=>`<div class="gend"><b>${big}</b><p>${line}</p>${best?"<em>નવો રેકોર્ડ!</em>":""}</div>${gBtns(again,true)}`;
const gHead=(t,s)=>`<h2 class="gh">${t}</h2>${s?`<p class="small">${s}</p>`:""}`;
const gOpts=(o,ans,pick)=>`<div class="opts gopts">${o.map((v,k)=>`<button data-a="o" data-k="${k}" class="${pick==null?"":k===ans?"ok":k===pick?"bad":""}" ${pick==null?"":"disabled"}><span>${L[k]}</span>${esc(v)}</button>`).join("")}</div>`;
const gWord=(n,t)=>n>=t*.8?"જોરદાર! ખૂબ સરસ તૈયારી.":n>=t*.5?"સારું! થોડી વધુ પ્રેક્ટિસ કરો.":"હિંમત રાખો, ફરી રમશો તો યાદ રહી જશે.";
const gShareScore=(name,sc)=>waShare("🎮 "+name+" ગેમમાં મારો સ્કોર: *"+sc+"*\nતમે પણ રમો. ગેમ ઝોન, Current With Kishan Sir app માં:");
function gOpen(k){g6={k};const g=GAMES[k];if(k==="vr"?!TK.visual:k==="in"?!TK.india:!Object.keys(GM()).length)return toast("ગેમ લોડ થઈ નથી. ઇન્ટરનેટ ચાલુ કરીને app ફરી ખોલો.");gPanel("g6Box");g.start();gDraw()}
function gDraw(top){const G=GAMES[g6.k];$("g6").innerHTML=G.draw();if(G.after)G.after();if(top)return window.scrollTo(0,0);const n=$("g6").querySelector(".go[data-a=next]");if(n)n.scrollIntoView({block:"nearest"})}

/* મિત્રને ચેલેન્જ: a 5-letter code. The first 4 letters pick the same 10 questions on every phone, the 5th carries the sender's score. */
const CH_A="23456789ABCDEFGHJKMNPQRSTUVWXYZ",CH_S=["બંધારણ","ભારતનો ઇતિહાસ","ભારતનો વારસો","વિજ્ઞાન અને ટેકનોલોજી"],CH_N=250;
const chSum=c=>[...c.slice(0,4)].reduce((a,x,i)=>a+CH_A.indexOf(x)*(i+3),0);
const chCode=(seed,score)=>seed+CH_A[(chSum(seed)+score)%31];
function chRead(c){c=String(c||"").toUpperCase().replace(/[^A-Z0-9]/g,"");if(c.length!==5||[...c].some(x=>!CH_A.includes(x)))return null;const s=((CH_A.indexOf(c[4])-chSum(c))%31+31)%31;return s>10?null:{seed:c.slice(0,4),score:s}}
function chQs(seed){
  if(CH_S.some(s=>!PACK[s]||PACK[s].length<CH_N))return null;
  const r=rngOf([...seed].reduce((a,x)=>a*31+CH_A.indexOf(x),7)),set=new Set();
  while(set.size<10)set.add(Math.floor(r()*CH_S.length*CH_N));
  return[...set].map(n=>PACK[CH_S[Math.floor(n/CH_N)]][n%CH_N]);
}
async function chPlay(seed,friend){
  if(!chQs(seed)){g6={k:"ch",st:"wait"};gDraw();packAt=0;await loadPacks();for(let i=0;i<40&&packBusy;i++)await new Promise(r=>setTimeout(r,250))}
  if(!g6||g6.k!=="ch")return;
  const qs=chQs(seed);
  if(!qs){g6={k:"ch",st:"menu",msg:"પ્રશ્નો લોડ ન થયા. ઇન્ટરનેટ ચાલુ કરીને ફરી પ્રયાસ કરો."};return gDraw()}
  g6={k:"ch",st:"play",seed,friend,qs,i:0,res:[],pick:null};gDraw(1);
}

const GAMES={
/* વિઝ્યુઅલ રીઝનિંગ (questions are made by visual.js). A round is 10 questions: 3 easy, 4 medium, 3 hard. */
vr:{
  start(){Object.assign(g6,{st:"menu"})},
  best(k){return(S.game.vt||{})[k]||0},
  tiles(){const T=TK.visual.topics;return`<div class="vtp vz">${T.slice(1).map(([k,n])=>`<button data-a="top" data-k="${k}">${TK.visual.icon(k)}<span><b>${n}</b>${this.best(k)?`<small>શ્રેષ્ઠ ${this.best(k)} / 10</small>`:""}</span></button>`).join("")}<button class="vx" data-a="top" data-k="x"><span><b>મિશ્ર ટેસ્ટ</b><small>${this.best("x")?"શ્રેષ્ઠ "+this.best("x")+" / 10":"દરેક ટોપિકમાંથી 1 પ્રશ્ન"}</small></span></button></div>`},
  play(k){const V=TK.visual,ks=k==="x"?shuffle(V.topics.slice(1).map(t=>t[0])):Array(10).fill(k),old=S.game.vk=Array.isArray(S.game.vk)?S.game.vk:[],h=s=>{let x=7;for(const c of s)x=(x*31+c.charCodeAt(0))|0;return x},list=[];
    ks.forEach((t,i)=>{const lv=i<3?1:i<7?2:3;let q,n=0;do q=V.make(t,lv);while(q&&++n<60&&(list.some(z=>z.key===q.key)||n<30&&old.includes(h(q.key))));if(q){q.lv=lv;list.push(q);old.push(h(q.key))}});
    S.game.vk=old.slice(-300);save();Object.assign(g6,{st:"play",top:k,list,i:0,res:[],pick:null,best:false})},
  draw(){const g=g6,N="વિઝ્યુઅલ રીઝનિંગ";if(g.st==="menu")return gHead(N,"ટોપિક પસંદ કરો. દરેક વખતે નવા પ્રશ્નો આવશે.")+this.tiles();
    const n=g.res.filter(Boolean).length;
    const chips=`<div class="gcats">${TK.visual.topics.map(([k,t])=>`<button data-a="top" data-k="${k}" aria-pressed="${k===g.top}">${t}</button>`).join("")}</div>`;
    if(g.i>=g.list.length)return gHead(N)+chips+gEnd(n+" / "+g.list.length,gWord(n,10),g.best)+gHead("બીજો ટોપિક પસંદ કરો")+this.tiles();
    const q=g.list[g.i],p=g.pick;
    return gHead(N)+chips+gDots(g.list.length,g.i,g.res)+`<div class="vqn"><span>પ્રશ્ન ${g.i+1} / ${g.list.length}</span><span>${["સહેલો","મધ્યમ","અઘરો"][q.lv-1]}</span></div><p class="vqt">${esc(q.t)}</p>${q.f?`<div class="vfg vz">${q.f}</div>`:""}
    <div class="vop vz ${q.txt||q.wide?"":"v4"}">${q.o.map((o,k)=>`<button data-a="o" data-k="${k}" aria-label="વિકલ્પ ${L[k]}${q.txt?": "+o:""}" class="${p==null?"":k===q.ans?"ok":k===p?"bad":""}" ${p==null?"":"disabled"}><i>${L[k]}</i>${o}</button>`).join("")}</div>
    ${p==null?"":`<p class="note ${p===q.ans?"ok-t":"bad-t"}" role="status"><b>${p===q.ans?"સાચું!":"ખોટું. સાચો જવાબ "+L[q.ans]+"."}</b> ${esc(q.why)}</p><button class="go" data-a="next">${g.i<g.list.length-1?"આગળ":"પરિણામ જુઓ"}</button>`}`},
  after(){const c=$("g6").querySelector(".gcats"),b=c&&c.querySelector("[aria-pressed=true]");if(b)c.scrollLeft=b.offsetLeft-c.offsetLeft-(c.clientWidth-b.offsetWidth)/2},
  tap(a,b){const g=g6;
    if(a==="top"){this.play(b.dataset.k);return gDraw(1)}
    if(a==="o"){g.pick=+b.dataset.k;g.res[g.i]=g.pick===g.list[g.i].ans}
    if(a==="next"){g.i++;g.pick=null;if(g.i>=g.list.length){const n=g.res.filter(Boolean).length,T=S.game.vt=S.game.vt||{};g.best=!!T[g.top]&&n>T[g.top];T[g.top]=Math.max(n,T[g.top]||0);S.game.vr=Math.max(n,S.game.vr||0);save();gtAdd("vr",n*10)}return gDraw(1)}
    if(a==="again"){this.play(g.top);return gDraw(1)}
    if(a==="share")return gShareScore("વિઝ્યુઅલ રીઝનિંગ ("+TK.visual.topics.find(t=>t[0]===g.top)[1]+")",g.res.filter(Boolean).length+"/"+g.list.length);
    gDraw()}
},
/* કોણ પહેલું?: two students on one phone. #kp covers the screen: player 0 has the lower half, player 1 the upper half, turned round when they sit face to face.
   One clock (kpTick) moves the round on: count 3-2-1, read (options still hidden, so both start level), open (first right tap wins, a wrong tap passes the turn), shown. */
kp:{
  start(){Object.assign(g6,{st:"menu",sub:"મિશ્ર",n:10,face:true,nm:Array.isArray(S.game.kn)?S.game.kn.slice(0,2):["",""]});loadPacks()},
  subs(){return["મિશ્ર","કરંટ અફેર્સ",...TK.subjects.filter(s=>s!=="ગણિત"&&s!=="રીઝનિંગ")]},
  keep(){const i=$("kpA");if(i){g6.nm=[i.value.trim().slice(0,14),$("kpB").value.trim().slice(0,14)];S.game.kn=g6.nm;save()}},
  draw(){const g=g6;
    if(g.st==="menu")return gHead("કોણ પહેલું?","બે મિત્રો, એક જ ફોન. જે પહેલાં સાચો જવાબ આપે તેને પોઇન્ટ.")
      +`<ul class="khow"><li>ફોન વચ્ચે મૂકો અને સામસામે બેસો.</li><li>પહેલાં પ્રશ્ન દેખાશે, પછી બંનેને એકસાથે 4 વિકલ્પ.</li><li>ખોટો જવાબ આપો તો સામેવાળાને તક મળે.</li></ul>
      <div class="kset"><label>ખેલાડી 1 (નીચે)<input id="kpA" maxlength="14" autocomplete="off" placeholder="નામ લખો" value="${esc(g.nm[0]||"")}"></label><label>ખેલાડી 2 (ઉપર)<input id="kpB" maxlength="14" autocomplete="off" placeholder="નામ લખો" value="${esc(g.nm[1]||"")}"></label></div>
      <p class="klb"><b>વિષય</b></p><div class="gcats">${this.subs().map(s=>`<button data-a="sub" data-k="${esc(s)}" aria-pressed="${s===g.sub}">${esc(s)}</button>`).join("")}</div>
      <p class="klb"><b>કેટલા પ્રશ્ન?</b></p><div class="seg kseg">${[5,10,15].map(n=>`<button data-a="n" data-k="${n}" data-s="world" aria-pressed="${n===g.n}">${n}</button>`).join("")}</div>
      <p class="klb"><b>કેવી રીતે બેઠા છો?</b></p><div class="seg kseg">${[["1","સામસામે"],["","એક જ બાજુ"]].map(([k,t])=>`<button data-a="face" data-k="${k}" data-s="world" aria-pressed="${!!k===g.face}">${t}</button>`).join("")}</div>
      <button class="go" data-a="play" style="margin-top:18px">રમત શરૂ કરો</button>`;
    const[a,b]=g.sc,N=g.names;
    return gHead("કોણ પહેલું?")+`<div class="gvs"><div><b>${a}</b>${esc(N[0])}</div><i>VS</i><div><b>${b}</b>${esc(N[1])}</div></div><div class="gend"><p>${a===b?"બરાબરી! ફરી એક મેચ થઈ જાય.":`<b style="font-size:26px">${esc(N[a>b?0:1])} જીત્યા! 🏆</b>`}</p></div>`+gBtns("ફરી રમો",true)
      +`<h2 class="gh">પ્રશ્નો અને જવાબ</h2><div class="review"><ol>${g.log.map(x=>`<li class="${x.w==null?"rsk":"rok"}"><div class="rq">${esc(x.q.q)}</div><div class="a"><div class="ok-t">સાચો જવાબ: <b>${esc(x.q.options[x.q.answer])}</b></div><div class="small">${x.w==null?"કોઈને ન આવડ્યો":"પોઇન્ટ: "+esc(N[x.w])}</div>${x.q.exp?`<div class="rx">${esc(x.q.exp)}</div>`:""}</div></li>`).join("")}</ol></div>`},
  tap(a,b){const g=g6;this.keep();
    if(a==="sub"){const x=$("g6").querySelector(".gcats").scrollLeft;g.sub=b.dataset.k;gDraw();$("g6").querySelector(".gcats").scrollLeft=x}
    if(a==="n"){g.n=+b.dataset.k;gDraw()}
    if(a==="face"){g.face=!!b.dataset.k;gDraw()}
    if(a==="play")return kpPlay();
    if(a==="again"){g.st="menu";gDraw(1)}
    if(a==="share")waShare("🎮 *કોણ પહેલું?* ગેમ\n"+g.names[0]+" *"+g.sc[0]+"* – *"+g.sc[1]+"* "+g.names[1]+"\nતમે પણ મિત્ર સાથે એક જ ફોન પર રમો. ગેમ ઝોન, Current With Kishan Sir app માં:")}
},
/* The puzzle of the afternoon notification: the same question, then the way into the whole game. */
nq:{
  start(){Object.assign(g6,PLAN.puzzle,{pick:null,k:"nq"})},
  draw(){const g=g6,p=g.pick,M=g.type==="map"&&(g.g==="in"?TK.india&&TK.india.map:GM().map),H=M&&(g.g==="in"?TK.india.h:GM().mapH);
    return gHead(esc(g.q),esc(g.sub||""))+(M?`<div class="gmap one"><svg viewBox="-3 -3 606 ${H+6}" role="img" aria-label="નકશો">${M.map((d,i)=>`<path d="${d[3]}" class="${i===g.hot?p==null?"no":"ok":""}"/>`).join("")}</svg></div>`:"")
      +(g.list?`<ol class="gcl">${g.list.map(c=>`<li>${esc(c)}</li>`).join("")}</ol>`:"")+gOpts(g.o,g.a,p)
      +(p==null?"":`<p class="note ${p===g.a?"ok-t":"bad-t"}" role="status"><b>${p===g.a?"સાચું! ":"ખોટું. સાચો જવાબ: "}${esc(g.o[g.a])}.</b> ${esc(g.e)}</p><button class="go" data-a="next">આખી ગેમ રમો</button>`)},
  tap(a,b){const g=g6;if(a==="o"){g.pick=+b.dataset.k;gDraw()}if(a==="next"&&GAMES[g.g]&&g.g!=="nq")gOpen(g.g)}
},
ch:{
  start(){g6.st="menu";loadPacks()},
  draw(){const g=g6;
    if(g.st==="wait")return gHead("મિત્રને ચેલેન્જ")+`<p class="note">પ્રશ્નો લોડ થઈ રહ્યા છે…</p>`;
    if(g.st==="menu")return gHead("મિત્રને ચેલેન્જ","10 પ્રશ્નો રમો અને WhatsApp પર મોકલો. તમારા મિત્રને એ જ 10 પ્રશ્નો અને તમારો સ્કોર દેખાશે.")
      +`<button class="go" data-a="new" style="margin-top:16px">નવી ચેલેન્જ શરૂ કરો</button>
      <div class="box" style="margin-top:18px"><label for="chIn" style="font-weight:600">મિત્રએ કોડ મોકલ્યો છે?</label><div class="chrow"><input id="chIn" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="જેમ કે 7KQ2M"><button data-a="code">રમો</button></div></div>
      <p class="note bad-t" role="status">${esc(g.msg||"")}</p>`+gBtns();
    if(g.st==="play"){const q=g.qs[g.i],p=g.pick;
      return`<p class="small" style="margin:14px 0 0">${g.friend==null?"તમારી નવી ચેલેન્જ":"મિત્રનો સ્કોર: <b>"+g.friend+" / 10</b>. હવે તમારો વારો!"}</p>${gDots(10,g.i,g.res)}<p class="small" style="margin:8px 0 0">પ્રશ્ન ${g.i+1} / 10 · ${esc(q.sub)}</p><div class="q">${esc(q.q)}</div>${gOpts(q.options,q.answer,p)}
      ${p==null?gBtns():`<p class="note ${p===q.answer?"ok-t":"bad-t"}" role="status"><b>${p===q.answer?"સાચું!":"ખોટું."}</b> ${esc(q.exp)}</p><button class="go" data-a="next">${g.i<9?"આગળનો પ્રશ્ન":"પરિણામ જુઓ"}</button>`}`}
    const n=g.res.filter(Boolean).length,f=g.friend;
    return gHead("મિત્રને ચેલેન્જ")+(f==null?"":`<div class="gvs"><div><b>${n}</b>તમે</div><i>VS</i><div><b>${f}</b>તમારો મિત્ર</div></div>`)
      +`<div class="gend">${f==null?`<b>${n} / 10</b>`:""}<p>${f==null?"હવે આ ચેલેન્જ મિત્રને મોકલો અને જુઓ કોણ જીતે છે.":n>f?"તમે જીત્યા! 🏆":n===f?"બંને સરખા! ફરી એક ચેલેન્જ થઈ જાય.":"આ વખતે મિત્ર જીત્યો. નવી ચેલેન્જ મોકલો!"}</p></div>
      <button class="go wa" data-a="share">${SH}${f==null?"મિત્રને ચેલેન્જ મોકલો":"મારો સ્કોર મોકલો"}</button><p class="small" style="text-align:center;margin-top:12px">ચેલેન્જ કોડ: <b class="gcode">${chCode(g.seed,n)}</b></p>`+gBtns("નવી ચેલેન્જ")},
  tap(a,b){const g=g6;
    if(a==="new"||a==="again")return chPlay([...Array(4)].map(()=>rnd([...CH_A])).join(""),null);
    if(a==="code"){const c=chRead($("chIn").value);if(!c){g.msg="કોડ ખોટો છે. મિત્રના મેસેજમાંથી 5 અક્ષરનો કોડ ફરી લખો.";return gDraw()}return chPlay(c.seed,c.score)}
    if(a==="o"){g.pick=+b.dataset.k;g.res[g.i]=g.pick===g.qs[g.i].answer;gDraw()}
    if(a==="next"){g.pick=null;g.i++;if(g.i>9){g.st="end";S.game.ch=(S.game.ch||0)+1;save();gtAdd("ch",g.res.filter(Boolean).length*10)}gDraw(1)}
    if(a==="share"){const n=g.res.filter(Boolean).length,c=chCode(g.seed,n);
      waShare("🎯 *મારી ચેલેન્જ સ્વીકારશો?*\n10 પ્રશ્નોમાં મારો સ્કોર: *"+n+"/10*\nતમે આનાથી વધુ લાવી શકશો?\n\nએ જ 10 પ્રશ્નો અહીં રમો:\n"+GLINK+"?g="+c+"#games\n\nઅથવા app માં ગેમ ઝોન > મિત્રને ચેલેન્જ ખોલીને કોડ લખો: *"+c+"*\n\nCurrent With Kishan Sir app:")}}
},
wh:{
  start(){Object.assign(g6,{list:gPick("wh",GM().who,5),i:0,pts:0,res:[]});this.next()},
  next(){const g=g6,w=g.list[g.i];g.n=1;g.pick=null;g.o=shuffle([w[1],...w[2]]);g.ans=g.o.indexOf(w[1])},
  draw(){const g=g6;
    if(g.i>4)return gHead("હું કોણ?")+gEnd(g.pts+" / 250",gWord(g.pts,250),g.best);
    const w=g.list[g.i],p=g.pick,v=60-g.n*10;
    return`<div class="gtop"><div><b>${g.pts}</b><span class="small">પોઇન્ટ</span></div><div><b>${p==null?v:g.res[g.i]?v:0}</b><span class="small">${p==null?"હમણાં સાચું તો મળે":"આ વખતે મળ્યા"}</span></div></div>${gDots(5,g.i,g.res)}
    <h2 class="gh">હું કોણ? <span class="pill">${esc(w[0])}</span></h2><ol class="gcl">${w[3].slice(0,p==null?g.n:5).map(c=>`<li>${esc(c)}</li>`).join("")}</ol>
    ${p==null&&g.n<5?`<button class="ghost gw" data-a="clue">બીજો સંકેત (${v-10} પોઇન્ટ રહેશે)</button>`:""}${gOpts(g.o,g.ans,p)}
    ${p==null?gBtns():`<p class="note ${g.res[g.i]?"ok-t":"bad-t"}" role="status"><b>${g.res[g.i]?"સાચું! +"+v+" પોઇન્ટ":"ખોટું. સાચો જવાબ: "+esc(w[1])}</b></p><button class="go" data-a="next">${g.i<4?"આગળ":"પરિણામ જુઓ"}</button>`}`},
  tap(a,b){const g=g6;
    if(a==="clue")g.n=Math.min(5,g.n+1);
    if(a==="o"){g.pick=+b.dataset.k;const ok=g.pick===g.ans;g.res[g.i]=ok;if(ok)g.pts+=60-g.n*10}
    if(a==="next"){g.i++;if(g.i>4){g.best=gBest("wh",g.pts);gtAdd("wh",g.pts)}else this.next();return gDraw(1)}
    if(a==="again"){this.start();return gDraw(1)}
    if(a==="share")return gShareScore("હું કોણ?",g.pts+"/250");
    gDraw()}
},
mp:{
  start(){g6.mode=g6.mode||"name";g6.big=!!g6.big;this.reset()},
  reset(){Object.assign(g6,{qs:shuffle(GM().map.map((_,i)=>i)).slice(0,10),pl:GM().map.map(m=>rnd(m[2])),i:0,res:[],bad:[],done:false,sel:null})},
  draw(){const g=g6,M=GM().map,end=g.i>9,t=g.qs[g.i],m=g.mode;let msg="",cls="";
    if(m==="learn"){const s=g.sel==null?null:M[g.sel];msg=s?`<b>${esc(s[0])}</b><br>મુખ્ય મથક: ${esc(s[1])}<br>જાણીતું: ${esc(s[2].join(", "))}`:"કોઈ પણ જિલ્લાને અડો, તેની માહિતી દેખાશે."}
    else if(!end){if(g.done){cls=g.res[g.i]?"ok-t":"bad-t";msg=(g.res[g.i]?"<b>સાચું!"+(m==="clue"?" "+esc(M[t][0])+".":"")+"</b> ":"<b>આ રહ્યો "+esc(M[t][0])+".</b> ")+`મુખ્ય મથક: ${esc(M[t][1])}. ${m==="clue"?"":"જાણીતું: "+esc(M[t][2].slice(0,2).join(", "))+"."}`}
      else if(g.bad.length){cls="bad-t";msg=`એ ${esc(M[g.bad[0]][0])} છે. હજુ એક તક છે.`}}
    const seg=`<div class="seg" role="group" aria-label="રમવાની રીત">${[["name","જિલ્લો શોધો"],["clue","સ્થળ શોધો"],["learn","શીખો"]].map(([k,n])=>`<button data-a="mode" data-k="${k}" aria-pressed="${m===k}">${n}</button>`).join("")}</div>`;
    if(m!=="learn"&&end)return seg+gHead("ગુજરાતનો નકશો")+gEnd(g.res.filter(Boolean).length+" / 10",gWord(g.res.filter(Boolean).length,10),g.best);
    const ask=m==="learn"?"":`${gDots(10,g.i,g.res)}<div class="gask"><span class="small">${m==="name"?"આ જિલ્લો નકશામાં ક્યાં છે?":"આ કયા જિલ્લામાં છે?"}</span><b>${esc(m==="name"?M[t][0]:g.pl[t])}</b></div>`;
    return seg+ask+`<div class="gmap${g.big?" big":""}"><svg viewBox="-3 -3 606 ${GM().mapH+6}" role="group" aria-label="ગુજરાતના જિલ્લાનો નકશો">${M.map((d,i)=>`<path data-a="d" data-k="${i}" d="${d[3]}" class="${m==="learn"?(g.sel===i?"sel":""):g.done&&i===t?"ok":g.bad.includes(i)?"no":""}" tabindex="0" role="button" aria-label="જિલ્લો ${i+1}"/>`).join("")}</svg></div>
    <p class="note ${cls}" role="status" style="min-height:3.2em">${msg}</p>${g.done&&m!=="learn"?`<button class="go" data-a="next">${g.i<9?"આગળ":"પરિણામ જુઓ"}</button>`:""}
    <div class="row"><button class="ghost" data-a="zoom">${g.big?"નકશો નાનો કરો":"નકશો મોટો કરો"}</button></div><p class="small" style="margin-top:12px">34 જિલ્લા. નકશો રમવા માટે સરળ બનાવેલો છે, માપસર નથી.</p>`},
  tap(a,b){const g=g6,box=document.querySelector(".gmap"),pos=box?[box.scrollLeft,box.scrollTop]:null;
    if(a==="mode"){g.mode=b.dataset.k;this.reset()}
    if(a==="zoom"){g.big=!g.big;gDraw();const x=document.querySelector(".gmap");if(g.big&&x)x.scrollLeft=(x.scrollWidth-x.clientWidth)*.8;return}
    if(a==="d"){const i=+b.dataset.k;
      if(g.mode==="learn")g.sel=i;
      else{if(g.done||g.bad.includes(i))return;
        if(i===g.qs[g.i]){g.done=true;g.res[g.i]=!g.bad.length}else{g.bad.push(i);if(g.bad.length>1){g.done=true;g.res[g.i]=false}}}}
    if(a==="next"){g.i++;g.bad=[];g.done=false;if(g.i>9){g.best=gBest("mp",g.res.filter(Boolean).length);gtAdd("mp",g.res.filter(Boolean).length*10)}}
    if(a==="again")this.reset();
    if(a==="share")return gShareScore("ગુજરાતનો નકશો",g.res.filter(Boolean).length+"/10");
    gDraw();const x=document.querySelector(".gmap");if(x&&pos)[x.scrollLeft,x.scrollTop]=pos}
},
/* ભારતનો નકશો (content: india.js). Modes: find the state, find the state of a clue, learn. */
in:{
  C:{P:["સ્થળ","આ સ્થળ ક્યાં આવેલું છે?"],N:["નૃત્ય","આ નૃત્ય ક્યાંનું છે?"],T:["તહેવાર-મેળા","આ તહેવાર કે મેળો ક્યાંનો છે?"],K:["કળા-હસ્તકળા","આ કળા ક્યાંની છે?"],J:["અભયારણ્ય","આ નેશનલ પાર્ક કે અભયારણ્ય ક્યાં છે?"],S:["પ્રકૃતિ અને ડેમ","આ ક્યાં આવેલું છે?"],F:["ખાણી-પીણી","આ વાનગી ક્યાંની છે?"],L:["લોકકળા-સંગીત","આ લોકકળા ક્યાંની છે?"]},
  all(){return this.a||(this.a=TK.india.map.flatMap((d,i)=>Object.keys(d[2]).flatMap(c=>d[2][c].filter(t=>t[0]!=="!").map(t=>[i,c,t]))))},
  start(){g6.mode=g6.mode||"name";g6.cat=g6.cat||"";g6.big=!!g6.big;this.reset()},
  reset(){const g=g6;Object.assign(g,{i:0,res:[],bad:[],done:false,sel:null});
    if(g.mode==="name")g.qs=shuffle(TK.india.map.map((_,i)=>[i])).slice(0,10);
    if(g.mode==="clue"){ // clues not seen yet come first, one per state in a round
      const A=this.all(),R=S.game.r=S.game.r||{},k="in"+g.cat,ids=A.map((_,i)=>i).filter(i=>!g.cat||A[i][1]===g.cat);let u=R[k]||[];
      const pick=()=>{const used=new Set(u),st=new Set(),o=[];for(const i of shuffle(ids.filter(i=>!used.has(i))))if(o.length<10&&!st.has(A[i][0])){st.add(A[i][0]);o.push(i)}return o};
      let p=pick();if(p.length<10){u=[];p=pick()}
      R[k]=[...u,...p];save();g.qs=p.map(i=>A[i])}},
  draw(){const g=g6,M=TK.india.map,m=g.mode,end=m!=="learn"&&g.i>9,q=m==="learn"?null:g.qs[g.i],t=q&&q[0];let msg="",cls="",info="";
    const T=x=>esc(x.replace(/^!/,"")),seg=`<div class="seg" role="group" aria-label="રમવાની રીત">${[["name","રાજ્ય શોધો"],["clue","સ્થળ શોધો"],["learn","શીખો"]].map(([k,n])=>`<button data-a="mode" data-k="${k}" aria-pressed="${m===k}">${n}</button>`).join("")}</div>`
      +(m==="clue"?`<div class="gcats" role="group" aria-label="વિષય">${[["","બધું"],...Object.keys(this.C).map(k=>[k,this.C[k][0]])].map(([k,n])=>`<button data-a="cat" data-k="${k}" aria-pressed="${g.cat===k}">${n}</button>`).join("")}</div>`:"");
    if(end)return seg+gHead("ભારતનો નકશો")+gEnd(g.res.filter(Boolean).length+" / 10",gWord(g.res.filter(Boolean).length,10),g.best);
    if(m==="learn"){const s=g.sel==null?null:M[g.sel];
      if(s)info=`<div class="gin"><h2>${esc(s[0])}</h2><p>રાજધાની: <b>${esc(s[1])}</b></p>${Object.keys(this.C).filter(c=>s[2][c]).map(c=>`<h3>${this.C[c][0]}</h3><p>${s[2][c].map(T).join(", ")}</p>`).join("")}</div>`;
      else msg="કોઈ પણ રાજ્યને અડો, તેની બધી માહિતી દેખાશે."}
    else if(g.done){const s=M[t],ok=g.res[g.i];cls=ok?"ok-t":"bad-t";
      const more=q[1]?s[2][q[1]].filter(x=>x!==q[2]):s[2].P,pre=q[1]?"બીજું યાદ રાખો: ":"જાણીતું: ";
      msg=(ok?`<b>સાચું!${q[1]?" "+esc(s[0])+".":""}</b> `:`<b>સાચો જવાબ: ${esc(s[0])}.</b> `)+`રાજધાની: ${esc(s[1])}. ${more&&more.length?pre+(g.more=g.more||shuffle(more).slice(0,3)).map(T).join(", ")+".":""}`}
    const no=!g.done&&g.bad.length?`✗ એ ${esc(M[g.bad[0]][0])} છે. હજુ એક તક છે.`:"";
    const ask=q?`${gDots(10,g.i,g.res)}<div class="gask${no?" no":""}" aria-live="polite"><span class="small">${no||(q[1]?this.C[q[1]][1]:"આ નકશામાં ક્યાં છે?")}</span><b>${q[1]?T(q[2]):esc(M[t][0])}</b></div>`:"";
    const st=i=>m==="learn"?(g.sel===i?"sel":""):g.done&&i===t?"ok":g.bad.includes(i)?"no":"",
      hit=b=>TK.india.hit.filter(h=>h[2]===b).map(h=>`<path data-a="d" data-k="${h[0]}" d="${h[1]}" class="hit ${b?"isl ":""}${st(h[0])}" aria-hidden="true"/>`).join("");
    return seg+ask+`<div class="gmap${g.big?" big":""}"><svg viewBox="-3 -3 606 ${TK.india.h+6}" role="group" aria-label="ભારતના રાજ્યોનો નકશો">${hit(1)}${M.map((d,i)=>`<path data-a="d" data-k="${i}" d="${d[3]}" class="${i>29?i===31||i===32?"dot isd ":"dot ":""}${st(i)}" tabindex="0" role="button" aria-label="${m==="learn"?esc(d[0]):"રાજ્ય "+(i+1)}"/>`).join("")}${hit(0)}</svg></div>
    ${info||`<p class="note ${cls}" role="status" style="min-height:3.2em">${msg}</p>`}${g.done&&q?`<button class="go" data-a="next">${g.i<9?"આગળ":"પરિણામ જુઓ"}</button>`:""}
    <div class="row"><button class="ghost" data-a="zoom">${g.big?"નકશો નાનો કરો":"નકશો મોટો કરો"}</button></div><p class="small" style="margin-top:12px">28 રાજ્ય અને 8 કેન્દ્રશાસિત પ્રદેશ. નાના પ્રદેશ ટપકાંથી બતાવ્યા છે. નકશો રમવા માટે સરળ બનાવેલો છે, માપસર નથી. સરહદની માહિતી: DataMeet India (CC BY 4.0).</p>`},
  tap(a,b){const g=g6,box=document.querySelector(".gmap"),cb=document.querySelector(".gcats"),pos=box?[box.scrollLeft,box.scrollTop]:null,cx=cb?cb.scrollLeft:0;
    if(a==="mode"){if(g.mode===b.dataset.k)return;g.mode=b.dataset.k;this.reset()}
    if(a==="cat"){g.cat=b.dataset.k;this.reset()}
    if(a==="zoom"){g.big=!g.big;gDraw();const x=document.querySelector(".gmap");if(g.big&&x)x.scrollLeft=(x.scrollWidth-x.clientWidth)*.35;return}
    if(a==="d"){const i=+b.dataset.k;
      if(g.mode==="learn")g.sel=i;
      else{if(g.done||g.bad.includes(i))return;
        if(i===g.qs[g.i][0]){g.done=true;g.res[g.i]=!g.bad.length}else{g.bad.push(i);if(g.bad.length>1){g.done=true;g.res[g.i]=false}}}}
    if(a==="next"){g.i++;g.bad=[];g.more=null;g.done=false;if(g.i>9){g.best=gBest("in",g.res.filter(Boolean).length);gtAdd("in",g.res.filter(Boolean).length*10)}}
    if(a==="again")this.reset();
    if(a==="share")return gShareScore("ભારતનો નકશો",g.res.filter(Boolean).length+"/10");
    gDraw();const x=document.querySelector(".gmap");if(x&&pos)[x.scrollLeft,x.scrollTop]=pos;const c=document.querySelector(".gcats");if(c)c.scrollLeft=cx}
},
od:{
  start(){Object.assign(g6,{list:gPick("od",GM().odd,10).map(([o,k,r])=>{const s=shuffle(o);return{o:s,ans:s.indexOf(o[k]),r}}),i:0,res:[],pick:null})},
  draw(){const g=g6,n=g.res.filter(Boolean).length;
    if(g.i>9)return gHead("કયું અલગ છે?")+gEnd(n+" / 10",gWord(n,10),g.best);
    const q=g.list[g.i],p=g.pick;
    return gHead("કયું અલગ છે?","ત્રણમાં કંઈક સરખું છે. જે અલગ પડે તેને દબાવો.")+gDots(10,g.i,g.res)+`<div class="gfour">${q.o.map((v,k)=>`<button data-a="o" data-k="${k}" class="${p==null?"":k===q.ans?"ok":k===p?"bad":""}" ${p==null?"":"disabled"}>${esc(v)}</button>`).join("")}</div>
    ${p==null?gBtns():`<p class="note ${p===q.ans?"ok-t":"bad-t"}" role="status"><b>${p===q.ans?"સાચું!":"ખોટું."}</b> ${esc(q.r)}</p><button class="go" data-a="next">${g.i<9?"આગળ":"પરિણામ જુઓ"}</button>`}`},
  tap(a,b){const g=g6;
    if(a==="o"){g.pick=+b.dataset.k;g.res[g.i]=g.pick===g.list[g.i].ans}
    if(a==="next"){g.i++;g.pick=null;if(g.i>9){g.best=gBest("od",g.res.filter(Boolean).length);gtAdd("od",g.res.filter(Boolean).length*10)}}
    if(a==="again")this.start();
    if(a==="share")return gShareScore("કયું અલગ છે?",g.res.filter(Boolean).length+"/10");
    gDraw()}
},
so:{
  start(){const s=gPick("so",GM().sort,1)[0];
    Object.assign(g6,{s,list:shuffle([...shuffle(s[3]).slice(0,5).map(x=>[x,0]),...shuffle(s[4]).slice(0,5).map(x=>[x,1])]),i:0,res:[],msg:"",cls:""})},
  draw(){const g=g6,s=g.s,n=g.res.filter(Boolean).length,end=g.i>9;
    const bins=`<div class="gbins">${[0,1].map(k=>`<div><button data-a="b" data-k="${k}" ${end?"disabled":""}>${esc(s[1+k])}</button><ul>${g.list.slice(0,g.i).map((x,i)=>x[1]===k?`<li class="${g.res[i]?"ok-t":"bad-t"}">${g.res[i]?"✓":"✗"} ${esc(x[0])}</li>`:"").join("")}</ul></div>`).join("")}</div>`;
    return gHead(esc(s[0]),end?"":"ઉપર આવતા નામને નીચેના સાચા ખાનામાં મૂકો.")+gDots(10,g.i,g.res)
      +(end?gEnd(n+" / 10",gWord(n,10),g.best,"નવો વિષય")+bins:`<div class="gitem" aria-live="polite">${esc(g.list[g.i][0])}</div><p class="note ${g.cls}" role="status" style="text-align:center;min-height:1.6em">${g.msg}</p>${bins}`+gBtns())},
  tap(a,b){const g=g6;
    if(a==="b"){const x=g.list[g.i],ok=+b.dataset.k===x[1];g.res[g.i]=ok;g.cls=ok?"ok-t":"bad-t";g.msg=ok?"સાચું!":esc(x[0])+": "+esc(g.s[1+x[1]]);g.i++;if(g.i>9){g.best=gBest("so",g.res.filter(Boolean).length);gtAdd("so",g.res.filter(Boolean).length*10)}}
    if(a==="again")this.start();
    if(a==="share")return gShareScore("ખાનાં ભરો",g.res.filter(Boolean).length+"/10");
    gDraw()}
}};

/* ---------- the top 3 of the week above every game, and of the whole game zone on its first page ----------
   A finished game gives points; they are added up from Monday to Sunday (S.game.w = {w: week, p: {game: points, all: games finished}, d, q: the same of today}). At most GT_DAY points a day count in one game and GT_ALL games a day in all.
   The phone sends its sum only when it is enough for the first three (or its name already stands there), and never while a LIVE test is running, so the server stays free for the test.
   "all" counts games that brought 40 points or more, also "કોણ પહેલું?", which has no list of its own because two students share one phone.
   maha/config.json: "gtop": {"on": true, "hide": [id]}; "demo" in that file = sample names, nothing is sent. */
const GT_DAY=3000,GT_ALL=200,GT_K="vr wh mp in od tp mm sm tl rf so ch all".split(" "),GT_NAME=["હાર્ડકોર GK ગેમર","સુપર GK ગેમર","સ્ટાર GK ગેમર"];
let gtNow="",gtT=null,gtBusy=false,gtGot=0; // gtT = {w, g: {game: [[points, name, district, id], …]}}
const gtOn=()=>!!(MC&&MC.gtop&&MC.gtop.on),gtWeek=()=>Math.floor((mhNow()+198e5+3*DAY)/(7*DAY));
const gtQuiet=()=>MC.events.some(e=>mhNow()>e.s-15*MIN&&mhNow()<e.s+(e.res+10)*MIN);
const gtMe=()=>{const w=gtWeek(),d=mhDay(mhNow());let m=S.game.w;if(!m||typeof m!=="object"||m.w!==w||!m.p)m=S.game.w={w,p:{},d,q:{}};if(m.d!==d){m.d=d;m.q={}}if(!S.game.u)S.game.u=[...crypto.getRandomValues(new Uint8Array(12))].map(x=>x.toString(16).padStart(2,"0")).join("");return m};
const gtList=k=>gtT&&gtT.w===gtWeek()&&gtT.g[k]||null;
function gtAdd(k,pts){
  abGame();
  if(!MC||!(pts>0))return;const m=gtMe(),put=(k,n,max)=>{const q=m.q[k]||0,a=Math.min(n,max-q);if(a>0){m.q[k]=q+a;m.p[k]=(m.p[k]||0)+a}};
  if(k!=="kp")put(k,Math.round(pts),GT_DAY);if(pts>=40)put("all",1,GT_ALL);save();
  if(!gtOn())return;gtDraw();gtLoad().then(()=>{if(k!=="kp")gtSend(k);gtSend("all")});
}
async function gtLoad(force){
  if(!gtOn()||gtBusy)return;const c=gtT||cache("_gt");
  if(!gtT&&c&&c.g&&c.w===gtWeek()){gtT=c;gtGot=c.at||0;gtDraw()}
  if(MC.demo){if(!gtT||gtT.w!==gtWeek())gtDemo();return gtDraw()}
  if(gtQuiet()||!force&&gtT&&gtT.w===gtWeek()&&Math.abs(Date.now()-gtGot)<10*MIN)return;
  gtBusy=true;gtGot=Date.now();try{const r=await mhFetch("/games"),d=r.ok&&await r.json();if(d&&d.g&&typeof d.g==="object"){gtT={w:d.w,g:d.g,at:Date.now()};cache("_gt",gtT)}}catch(e){}gtBusy=false;gtDraw();
}
function gtDemo(){const N=["કિરણ","મીના","રાહુલ","અંજલિ","વિજય","પૂજા","હાર્દિક","નેહા"].map(x=>x+" (નમૂનો)");gtT={w:gtWeek(),g:{}};GT_K.forEach((k,i)=>gtT.g[k]=[0,1,2].map(j=>[k==="all"?[46,38,29][j]:[840,610,390][j]-i*20,N[(i+j*3)%8],[7,28,33,20,26,29,3,8][(i*2+j)%8],"x"+j]))}
async function gtSend(k){
  const m=gtMe(),p=m.p[k]||0,l=gtList(k);if(!p||!S.me||!l||!gtOn())return;
  const at=l.findIndex(x=>x[3]===S.game.i),had=at>=0;if(had?l[at][0]>=p:l.length>2&&p<=l[2][0])return;
  let a=null;
  if(MC.demo){S.game.i="me";const x=l.filter(x=>x[3]!=="me");x.push([p,S.me.n,S.me.d,"me"]);a={i:"me",l:x.sort((a,b)=>b[0]-a[0]).slice(0,3)}}
  else{if(gtQuiet())return;try{const r=await mhFetch("/games",{method:"POST",body:JSON.stringify({u:S.game.u,w:m.w,k,p,n:S.me.n,d:S.me.d})});if(r.ok)a=await r.json()}catch(e){}}
  if(!a||!Array.isArray(a.l))return;S.game.i=a.i;gtT.g[k]=a.l;save();cache("_gt",gtT);gtDraw();
  if(!had&&a.l.some(x=>x[3]===a.i))toast(k==="all"?"શાબાશ! તમે ગેમ ઝોનના ટોપ 3 માં આવ્યા. 🏆":"શાબાશ! તમે આ ગેમના ટોપ 3 માં આવ્યા. 🏆");
}
function gtDraw(){
  const all=gtNow==="all",e=$(all?"gtAll":"gtTop"),o=$(all?"gtTop":"gtAll");o.hidden=true;const l=gtOn()&&GT_K.includes(gtNow)&&view()==="games"&&(!all||!$("gMenu").hidden)?gtList(gtNow):null;
  if(!l)return void(e.hidden=true);
  const hide=Array.isArray(MC.gtop.hide)?MC.gtop.hide:[],m=gtMe(),p=m.p[gtNow]||0,un=all?"ગેમ":"પોઇન્ટ",in3=l.findIndex(x=>x[3]===S.game.i),need=l.length>2?l[2][0]+1-p:1;
  e.innerHTML=`<div class="gth"><b>${all?"ગેમ ઝોનના ટોપ 3":"આ ગેમના ટોપ 3"}</b><span>આ અઠવાડિયે</span></div><ol>${[0,1,2].map(i=>{const x=l[i],ok=x&&!hide.includes(str(x[3]));
    return`<li class="m${i+1}${x&&in3===i?" me":""}"><i>${i+1}</i>${all?`<em>${GT_NAME[i].replace(" GK ","<br>GK ")}</em>`:""}<b${ok&&str(x[1]).split(" ").some(w=>w.length>10)?' class="ln"':""}>${ok?esc(str(x[1])):x?"વિદ્યાર્થી":"તમારું નામ?"}</b>${ok&&DIST[x[2]]?`<small>${DIST[x[2]]}</small>`:""}${x?`<u>${mhNum(+x[0]||0)} ${un}</u>`:""}</li>`}).join("")}</ol>
    <p>${(in3===0?"તમે પહેલા નંબરે છો! ":in3>0?"તમે ટોપ 3 માં છો! ":"")+(p||l.length>2?all?`તમે <b>${mhNum(p)}</b> ગેમ રમ્યા.`:`તમારા <b>${mhNum(p)}</b> પોઇન્ટ.`:"")+(in3>=0?"":l.length>2?` ટોપ 3 માટે <b>${mhNum(Math.max(1,need))}</b> ${all?"ગેમ":"પોઇન્ટ"} વધુ જોઈએ.`:" ગેમ રમો અને ટોપ 3 માં આવો!")}</p>
    ${all?`<p class="gtn">ટોપ 3 માં આવો તો નામ અને જિલ્લો બધાને દેખાય છે.</p>`:""}`;
  e.hidden=false;
}

/* ટોપર ચેલેન્જ (10 levels, one wrong answer ends, two lifelines) */
let tp=null;
function tpNew(){tp={qs:shuffle(gpool()),i:0,lv:0,ff:true,sw:true,hide:[],over:false};$("tpMsg").textContent="";$("tpMsg").className="note";tpDraw()}
function tpDraw(){
  const q=tp.qs[tp.i];
  $("tpLv").innerHTML=[...Array(10)].map((_,k)=>`<i class="${k<tp.lv?"on":k===tp.lv&&!tp.over?"cur":""}"></i>`).join("");
  $("tpNo").textContent="લેવલ "+Math.min(tp.lv+1,10)+" / 10";
  $("tpQ").textContent=q.q;
  $("tpOpts").innerHTML=q.options.map((o,k)=>tp.hide.includes(k)?"":`<button data-k="${k}" class="${tp.over&&k===q.answer?"ok":""}" ${tp.over?"disabled":""}><span>${L[k]}</span>${esc(o)}</button>`).join("");
  $("tp50").disabled=!tp.ff||tp.over;$("tpSw").disabled=!tp.sw||tp.over;$("tpAgain").hidden=!tp.over;
}
function tpEnd(t){tp.over=true;gtAdd("tp",tp.lv*10);if(tp.lv>S.game.tp){S.game.tp=tp.lv;save()}$("tpMsg").textContent=t;$("tpMsg").className="note";tpDraw()}
function tpPick(k){
  if(tp.over)return;const q=tp.qs[tp.i];
  if(k!==q.answer)return tpEnd("ખોટો જવાબ. સાચો જવાબ: "+q.options[q.answer]+". તમે "+tp.lv+" લેવલ પાર કર્યા.");
  tp.lv++;
  if(tp.lv>=10)return tpEnd("શાબાશ, તમે ટોપર! દસે દસ લેવલ પાર.");
  tp.i++;tp.hide=[];$("tpMsg").textContent="સાચું! હવે લેવલ "+(tp.lv+1)+".";$("tpMsg").className="note ok-t";tpDraw();
}

/* સ્પીડ મેથ (60 seconds of mental maths) */
let sm=null;
function smMake(){
  const r=(a,b)=>a+Math.floor(Math.random()*(b-a+1)),t=r(0,4);let q,a;
  if(t===0){const x=r(12,99),y=r(12,99);q=x+" + "+y;a=x+y}
  else if(t===1){const x=r(40,150),y=r(11,x-5);q=x+" − "+y;a=x-y}
  else if(t===2){const x=r(3,19),y=r(3,12);q=x+" × "+y;a=x*y}
  else if(t===3){const p=rnd([10,20,25,50]),n=r(2,30)*20;q=n+" ના "+p+"%";a=n*p/100}
  else{const x=r(11,25);q=x+" નો વર્ગ";a=x*x}
  const set=new Set([a]);while(set.size<4){const v=a+rnd([-10,-5,-2,-1,1,2,5,10]);if(v>0)set.add(v)}
  return{q,a,o:shuffle([...set])};
}
function smDraw(){$("smTime").textContent=sm.left;$("smScore").textContent=sm.score;$("smQ").textContent=sm.cur.q+" = ?";$("smOpts").innerHTML=sm.cur.o.map(v=>`<button data-v="${v}" ${sm.left<=0?"disabled":""}>${v}</button>`).join("")}
function smStart(){
  clearInterval(rfT);sm={left:60,score:0,n:0,cur:smMake()};$("smMsg").textContent="";$("smMsg").className="note";$("smAgain").hidden=true;smDraw();
  rfT=setInterval(()=>{sm.left--;$("smTime").textContent=sm.left;if(sm.left<=0)smEnd()},1000);
}
function smAns(v){
  if(!sm||sm.left<=0)return;const ok=v===sm.cur.a;sm.n++;if(ok)sm.score++;
  $("smMsg").textContent=ok?"સાચું!":"ખોટું — "+sm.cur.q+" = "+sm.cur.a;$("smMsg").className="note "+(ok?"ok-t":"bad-t");
  sm.cur=smMake();smDraw();
}
function smEnd(){
  clearInterval(rfT);const best=sm.score>S.game.sm;if(best){S.game.sm=sm.score;save()}
  smDraw();$("smAgain").hidden=false;$("smMsg").className="note";$("smMsg").textContent="સમય પૂરો! "+sm.n+" માંથી "+sm.score+" સાચા."+(best?" નવો શ્રેષ્ઠ સ્કોર!":"");gtAdd("sm",sm.score*10-(sm.n-sm.score)*5);
}

/* ---------- MCQ engine: A–D plus E (Not Attempted); +1, −0.25, 0 ---------- */
function start(c){
  clearInterval(timer);
  if(!c.qs||!c.qs.length)return;
  Q=Object.assign({i:0,ans:[],mode:"practice",back:"home"},c);
  Q.neg=Q.no||S.set.neg===false?0:NEG;Q.free=S.set.timer===false;
  if(Q.maha){Q.neg=Q.no?0:NEG;Q.free=false} // one rule for everybody, whatever the settings say
  else if(Q.mode==="test"&&!Q.free)Q.end=Date.now()+(Q.left||Q.total)*1000;
  show("run");runTimer();renderQ();snap();
}
function runTimer(){
  clearInterval(timer);
  if(!Q||Q.mode!=="test"||Q.free)return;
  const t=()=>{left=Math.max(0,Math.ceil((Q.end-Date.now())/1000));$("tLeft").textContent=(left>=3600?Math.floor(left/3600)+":"+String(Math.floor(left/60)%60).padStart(2,"0"):Math.floor(left/60))+":"+String(left%60).padStart(2,"0");$("tLeft").classList.toggle("hm",left>=3600);$("ringC").style.strokeDashoffset=175.9*(1-left/Q.total);if(left<=0)finish()};
  t();if(Q&&!Q.done)timer=setInterval(t,1000);
}
const grpHtml=g=>`<p>${esc(g[0])}</p>${g[1]||""}`; // passage or table that belongs to several questions
const answered=i=>Q.ans[i]!==undefined&&Q.ans[i]!==null;
const state=(q,a)=>a===q.answer?1:(typeof a==="number"&&a>=0&&a<NA?-1:0); // a cleared answer is null: not attempted, no negative mark
function quitAsk(c){const b=$("quitBtn");b.dataset.c=c;b.lastElementChild.textContent=c?"ખાતરી છે? ફરી દબાવો":"બહાર નીકળો"} // the first press only asks
function renderQ(){
  const q=Q.qs[Q.i],n=Q.qs.length,test=Q.mode==="test";
  $("qn").textContent=Q.title+" · પ્રશ્ન "+(Q.i+1)+" / "+n;
  $("prog").style.width=(Q.i/n*100)+"%";
  $("qSub").textContent=q.sub||"";$("qSub").hidden=!q.sub;
  $("qText").textContent=q.q;
  const g=q.grp;$("qGrp").hidden=!g;if(g&&$("qGrp").dataset.k!==g[0]+g[1].length){$("qGrp").innerHTML=grpHtml(g);$("qGrp").dataset.k=g[0]+g[1].length}
  $("opts").innerHTML=q.options.concat(Q.no?[]:["Not Attempted (પ્રયત્ન કરવો નથી)"]).map((o,k)=>`<button data-k="${k}" class="${k===NA?"na ":""}${test&&Q.ans[Q.i]===k?"sel":""}"><span>${L[k]}</span>${esc(o)}</button>`).join("");
  $("exp").hidden=true;
  $("ring").hidden=!test||Q.free;
  const off=[Q.free?"ટાઇમર બંધ":"",Q.neg||Q.no?"":"નેગેટિવ માર્ક બંધ"].filter(Boolean).join(" · ");$("tNote").hidden=!test||!(off||Q.no);$("tNote").textContent=[Q.no?"નેગેટિવ માર્કિંગ નથી":"",off?off+" (Settings પ્રમાણે)":""].filter(Boolean).join(" · ");
  $("pal").hidden=$("subBtn").hidden=!test;$("palN").hidden=true;
  $("prevBtn").hidden=$("nextBtn").hidden=false;$("prevBtn").disabled=Q.i===0;$("nextBtn").disabled=test&&Q.i===n-1;$("nextBtn").textContent=!test&&Q.i===n-1?"પરિણામ જુઓ":"આગળ ›"; // both always in view, also before an answer
  $("subBtn").textContent="ટેસ્ટ સબમિટ કરો";$("subBtn").dataset.c="";quitAsk("");
  if(test){
    let k=0;const at={};for(const x of Q.parts||[]){at[k]=x.name;k+=x.n}
    $("pal").innerHTML=Q.qs.map((_,i)=>`${at[i]?`<b>${esc(at[i])}</b>`:""}<button data-i="${i}" class="${i===Q.i?"cur":""} ${answered(i)?(Q.ans[i]===NA?"skip":"done"):""}">${i+1}</button>`).join("");
    $("pal").classList.toggle("long",n>60);if(n>60){const c=$("pal").querySelector(".cur");$("pal").scrollTop=c.offsetTop-$("pal").clientHeight/2+22}
    $("palN").hidden=n<=60;$("palN").textContent="જવાબ આપ્યા "+Q.qs.filter((_,i)=>answered(i)).length+" · બાકી "+Q.qs.filter((_,i)=>!answered(i)).length;
    return;
  }
  if(answered(Q.i))reveal(Q.ans[Q.i],false);
}
function pick(k){
  if(Q.mode==="test"){Q.ans[Q.i]=Q.ans[Q.i]===k?null:k;if(Q.maha)mhKeep();if(Q.mk)mkKeep();renderQ();snap();return}
  if(answered(Q.i))return;
  Q.ans[Q.i]=k;reveal(k,true);snap();
}
function mark(q,st){if(st===1){delete S.wrong[qid(q)];S.okq[qid(q)]=1}else if(st===-1)S.wrong[qid(q)]=q}
function reveal(k,fresh){
  const q=Q.qs[Q.i],st=state(q,k);
  [...$("opts").children].forEach((b,j)=>{b.disabled=true;if(j===q.answer)b.classList.add("ok");else if(j===k)b.classList.add(k===NA?"sel":"bad")});
  if(fresh){mark(q,st);save()}
  $("exp").innerHTML=`<h3 class="${st===1?"ok-t":st===-1?"bad-t":""}">${st===1?"સાચો જવાબ! +1":st===-1?"ખોટો જવાબ −"+(Q.neg==null?NEG:Q.neg):"પ્રયત્ન નથી કર્યો · 0 ગુણ"}</h3><div>${esc(q.exp)}</div>${q.gk?`<div class="gk"><b>Static GK:</b> ${esc(q.gk)}</div>`:""}`;
  $("exp").hidden=false;if(fresh)$("exp").scrollIntoView({block:"nearest"}); // the explanation comes into view above the two buttons
}
function finish(){
  clearInterval(timer);
  if(Q.maha)return mhDone(Q.maha,Q.qs,Q.ans,true);
  const n=Q.qs.length,old=Q.old,st=Q.qs.map((q,i)=>old?(S.wrong[qid(q)]?-1:0):state(q,Q.ans[i]));if(Q.mk&&S.mock&&!Q.look)delete S.mock[Q.mk];
  const ok=st.filter(x=>x===1).length,bad=st.filter(x=>x===-1).length,skip=n-ok-bad,neg=Q.neg==null?NEG:Q.neg,score=old?Q.last.score||0:Math.round((ok-neg*bad)*100)/100;
  if(Q.mode==="test"&&!Q.look)Q.qs.forEach((q,i)=>mark(q,st[i]));
  if(!Q.look&&!Q.seen&&Q.mode==="test"&&/^(subtest-|topic-|daily-|maha-)/.test(Q.id))ansPut(Q.id,Q.qs,Q.ans,neg);
  if(Q.id!=="rev"&&!Q.seen&&!Q.look){S.history.push({set:Q.id,...(Q.name?{name:Q.name}:{}),mode:Q.mode,score,ok,total:n,at:Date.now()});if(!S.days.includes(today()))S.days.push(today())}
  save();
  $("rScore").textContent=fmt(score)+"/"+(old&&Q.last.total||n);
  const p=score/n;
  $("rMsg").textContent=Q.look?Q.title+(Q.at?" · "+new Date(Q.at).toLocaleDateString("gu-IN",{day:"numeric",month:"long"})+" ના રોજ આપેલી ટેસ્ટના જવાબ":" · તમે આપેલા જવાબ"):p>=.9?"શાનદાર પરિણામ!":p>=.7?"ખૂબ સરસ! આમ જ ચાલુ રાખો.":p>=.4?"સારું છે. બધા પ્રશ્નોની સમજૂતી નીચે વાંચો.":"મહેનત ચાલુ રાખો, રોજ એક ટેસ્ટ આપો.";
  $("rBar").hidden=$("rKeys").hidden=!!old;$("bOk").style.width=ok/n*100+"%";$("bBad").style.width=bad/n*100+"%";$("bSkip").style.width=skip/n*100+"%";
  $("kOk").textContent="સાચા "+ok+" (+"+ok+")";$("kBad").textContent="ખોટા "+bad+(neg?" (−"+fmt(bad*neg)+")":"");$("kSkip").textContent="પ્રયત્ન નથી કર્યા "+skip;
  $("rNeg").textContent=neg?"ગુણ: "+ok+" − ("+bad+" × "+neg+") = "+fmt(score):(Q.no?"નેગેટિવ માર્કિંગ નથી. ગુણ: ":"નેગેટિવ માર્ક બંધ હતા. ગુણ: ")+fmt(score);
  if(old)$("rNeg").textContent="આ ટેસ્ટ વખતે તમે પસંદ કરેલા વિકલ્પ એપમાં સચવાયા નહોતા. જે પ્રશ્નોમાં તમારી ભૂલ નોંધાયેલી છે ત્યાં ✗ બતાવ્યું છે. હવે પછી આપેલી દરેક ટેસ્ટમાં તમારા બધા જવાબ દેખાશે.";
  let pk=0;const pv=(Q.parts||[]).map(x=>{const a=st.slice(pk,pk+=x.n);return a.filter(v=>v===1).length-neg*a.filter(v=>v===-1).length});$("rParts").hidden=!!old||!(Q.pass&&pv.length||Q.cut);
  $("rParts").innerHTML=Q.pass?mhPart(Q,pv)+`<p class="small" style="margin:6px 0 8px">મુખ્ય પરીક્ષામાં બંને Part માં અલગ અલગ ${Q.pass}% જરૂરી છે.</p>`:mhCut(Q,score);
  const subs={};Q.qs.forEach((q,i)=>{if(!q.sub)return;const s=subs[q.sub]=subs[q.sub]||[0,0];s[1]++;if(st[i]===1)s[0]++});
  const keys=Object.keys(subs);
  $("rSubsH").hidden=$("rSubs").hidden=!!old||keys.length<2;
  $("rSubs").innerHTML=keys.map(k=>`<div class="sb"><span>${esc(k)}</span><div class="bar"><i style="width:${subs[k][0]/subs[k][1]*100}%"></i></div><b>${subs[k][0]}/${subs[k][1]}</b></div>`).join("");
  $("review").innerHTML=Q.qs.map((q,i)=>{const a=Q.ans[i],s=st[i],right=`<b>${esc(q.options[q.answer])}</b>`;return`<li class="${s===1?"rok":s===-1?"rno":"rsk"}">${q.grp&&(!i||(Q.qs[i-1].grp||[])[0]!==q.grp[0])?`<div class="grp">${grpHtml(q.grp)}</div>`:""}<div class="rq">${esc(q.q)}</div><div class="a">${s===1?`<div class="ok-t">✓ સાચું · તમારો જવાબ: ${right}</div>`:`${old&&s!==-1?"":`<div class="${s===-1?"bad-t":"small"}">${s===-1?old?"✗ તમારી ભૂલ":"✗ ખોટું · તમારો જવાબ: "+esc(q.options[a]):"પ્રયત્ન નથી કર્યો"}</div>`}<div class="ok-t">સાચો જવાબ: ${right}</div>`}${q.exp?`<div class="rx">${esc(q.exp)}</div>`:""}${q.gk?`<div class="rx"><b>Static GK:</b> ${esc(q.gk)}</div>`:""}</div>${errBtn("MCQ",(q.sub&&!Q.title.startsWith(q.sub)?q.sub+" · ":"")+Q.title,q.q,"એપમાં સાચો જવાબ: "+q.options[q.answer])}</li>`}).join("");
  $("shareMsg").textContent="";
  Q.done=true;Q.score=score;show("result");snap();if(Q.mode==="test"&&!Q.look){revDue=true;if(!Q.seen&&Q.ans.filter(x=>x!=null).length*2>=n)abTest()}
}

/* ---------- events ---------- */
const onBtn=(id,fn)=>$(id).addEventListener("click",e=>{const b=e.target.closest("button");if(b&&!b.disabled)fn(b)});
$("startBtn").addEventListener("click",()=>go("ca"));
onBtn("caDates",b=>{if(b.dataset.d==="week")return;caWeek=null;if(b.dataset.d==="saved")caSavedOnly=!caSavedOnly;else{caSavedOnly=false;caDate=b.dataset.d}renderCA()});
onBtn("caScope",b=>{caScope=b.dataset.s;renderCA()});
for(const b of ["ctBtn","caTop"])$(b).addEventListener("click",()=>startDay(caDate,"ca"));
$("ctLook").addEventListener("click",()=>lookDay(caDate,"ca"));
onBtn("mDay",b=>b.dataset.look?lookDay(b.dataset.d,"mcq"):startDay(b.dataset.d,"mcq"));
$("caList").addEventListener("toggle",e=>{const k=e.target.dataset&&e.target.dataset.k;if(k)e.target.open?caOpen.add(k):caOpen.delete(k)},true);
onBtn("caList",b=>{const x=caShown[+b.dataset.n];if(!x)return;
  if(b.classList.contains("wa"))return waShare("📰 *"+x.it.title+"*\n\n"+x.it.news+"\n\n📲 રોજના કરંટ અફેર્સ, PDF અને નવી ભરતી માટે Current With Kishan Sir એપ:");
  const k=x.d+"|"+x.it.title;if(S.saved[k])delete S.saved[k];else S.saved[k]={d:x.d,it:x.it};save();renderCA()});
onBtn("jScope",b=>{jScope=b.dataset.s;jMore=JOB_PAGE;renderBharti()});
onBtn("jEdu",b=>{S.edu=b.dataset.e;save();jMore=JOB_PAGE;const x=$("jEdu").scrollLeft;renderBharti();$("jEdu").scrollLeft=x});
onBtn("uKind",b=>{uKind=b.dataset.k;uMore=JOB_PAGE;renderUpd()});
onBtn("uList",b=>{if(b.dataset.more){uMore+=JOB_PAGE;renderUpd();return}
  const u=uShown[+b.dataset.n];if(!u)return;
  waShare(["📢 *"+u.title+"*",(u.tag||UPD_KIND[u.kind][0])+" જાહેર",u.org,u.exam?"પરીક્ષા: "+u.exam:"",u.date&&!(u.exam&&/પરીક્ષા/.test(u.dateLbl))?(u.dateLbl||"તારીખ")+": "+gDate(u.date):"",u.official?"સત્તાવાર વેબસાઇટ: "+u.official:"","","📲 પરીક્ષાની આવી માહિતી રોજ મેળવવા Current With Kishan Sir એપ:"].filter((l,i)=>l||i===6).join("\n"))});
onBtn("oTabs",b=>subGo(b.dataset.x));onBtn("oOne",b=>{if(b.dataset.a==="all")return subBack();if(b.dataset.g){S.opg=b.dataset.g;save();paintOld()}});
onBtn("yTabs",b=>subGo(b.dataset.x));onBtn("yOne",b=>{if(b.dataset.a==="all")return subBack();if(b.dataset.y){syTab=b.dataset.y;const y=scrollY;paintSyl();window.scrollTo(0,y)}});
onBtn("fTabs",b=>{fTab=b.dataset.t;renderPdf()});
onBtn("mGrid",b=>{mSub=b.dataset.s;mOpen=true;mPart="topic";mGrp=0;mTop=scrollY;try{history.pushState({ms:1},"")}catch(e){}renderMcq();window.scrollTo(0,0)});
onBtn("tTabs",b=>subGo(b.dataset.x));
onBtn("tList",b=>{if(b.dataset.a==="all")return subBack();if(b.dataset.demo!=null){mhState().w={};MC.dk=b.dataset.demo;mhDemo=0;const e=mhEv(mhId());if(/^n\d/.test(MC.dk)){const x=MC.events.filter(e=>Date.now()<mhEnd(e))[MC.dk[1]-1]||e;mhDemo=mhEnd(x)+MIN-Date.now()}else if(MC.dk)mhDemo=(MC.dk==="sat"?mhDay(e.s)+600*MIN:MC.dk==="on"?e.s+5*MIN:e.s+(e.res+1)*MIN)-Date.now();return/sat|on/.test(MC.dk)?go("home"):renderTest()}if(b.dataset.back){delete mhW()[b.dataset.back];save();toast("આ ટેસ્ટ હોમ સ્ક્રીન પર પાછી આવી ગઈ.");return renderTest()}if(b.dataset.look)return mkLook(b.dataset.t);if(b.dataset.t)mkStart(b.dataset.t,!!b.dataset.new)});
onBtn("mOne",b=>{if(b.dataset.a==="back")return history.back();
  if(b.dataset.p){mPart=b.dataset.p;mGrp=0;return renderMcq()}
  if(b.dataset.g){const g=+b.dataset.g;mGrp=mGrp===g?-1:g;renderMcq();const h=$("mOne").querySelector(`[data-g="${g}"]`);if(h&&h.getBoundingClientRect().top<70)h.scrollIntoView({block:"start"});return}
  const t=mShown[+b.dataset.i];if(!t)return;const c={id:t.id,title:mSub+" · "+t.name,qs:withK(t.qs),mode:"test",total:t.qs.length*45,back:"mcq"};b.dataset.look?look(c):start({...c,qs:shuffle(c.qs)})});
for(const id of["plExam","plDate","plHours"])$(id).addEventListener("change",()=>{const P=S.plan,d=$("plDate").value;P.exam=$("plExam").value.replace(/\s+/g," ").trim().slice(0,40);P.date=isISO(d)?d:"";P.hours=+$("plHours").value||4;save();renderPlanner()});
$("plTasks").addEventListener("change",e=>{const id=e.target.dataset.id;if(!id)return;const t=today(),d=new Set(S.plan.done[t]||[]);e.target.checked?d.add(id):d.delete(id);S.plan.done[t]=[...d];save();renderPlanner()});
onBtn("plSubs",b=>{const P=S.plan,s=b.dataset.sub,i=P.subs.indexOf(s);if(i>=0)P.subs.splice(i,1);else if(!planAddSub(s))return;save();renderPlanner()});
const planNew=()=>{if(planAddSub($("plNew").value)){$("plNew").value="";save();renderPlanner()}};
$("plNewBtn").addEventListener("click",planNew);$("plNew").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();planNew()}});
onBtn("plTabs",b=>{pDay=+b.dataset.d;renderPlanner()});
onBtn("plDay",b=>{const l=S.plan.week[pDay],i=l.findIndex(x=>x.id===b.dataset.del);if(i<0)return;l.splice(i,1);save();renderPlanner()});
$("plAddBtn").addEventListener("click",()=>{const P=S.plan,l=P.week[pDay],sub=$("plSel").value;
  if(!P.subs.includes(sub))return toast("પહેલા તમારા વિષયો પસંદ કરો.");
  if(l.length>=P_MAXTASK)return toast("એક વારમાં વધુમાં વધુ "+P_MAXTASK+" કામ રાખી શકાય.");
  l.push({id:pId(),sub,note:$("plNote").value.replace(/\s+/g," ").trim().slice(0,60),min:P_MIN.includes(+$("plMin").value)?+$("plMin").value:60});
  $("plNote").value="";save();renderPlanner()});
onBtn("plAct",b=>{if(b.dataset.act)planAct(b.dataset.act)});
$("gTl").addEventListener("click",()=>{gPanel("gTlBox");tlNew()});
$("gRf").addEventListener("click",()=>{gPanel("gRfBox");rfStart()});
$("gBack").addEventListener("click",()=>{renderGames();abMenu()});
onBtn("tlList",b=>{const i=+b.dataset.i,j=i+ +b.dataset.d;[tl[i],tl[j]]=[tl[j],tl[i]];tlDraw()});
$("tlCheck").addEventListener("click",tlCheck);
$("tlNext").addEventListener("click",tlNew);
$("rfTrue").addEventListener("click",()=>rfAns(true));
$("rfFalse").addEventListener("click",()=>rfAns(false));
$("rfAgain").addEventListener("click",rfStart);
$("gMm").addEventListener("click",()=>{gPanel("gMmBox");mmNew()});
$("gTp").addEventListener("click",()=>{gPanel("gTpBox");tpNew()});
$("gSm").addEventListener("click",()=>{gPanel("gSmBox");smStart()});
let kpT=null,kpH=false;
const kpHalf=p=>document.querySelector('.kh[data-p="'+p+'"]');
async function kpPlay(){
  const g=g6,ok=q=>q.q.length<=96&&q.options.every(o=>o.length<=30);
  let P=gpool().filter(q=>ok(q)&&(g.sub==="મિશ્ર"||q.sub===g.sub));
  if(P.length<g.n&&packBusy){toast("પ્રશ્નો લોડ થઈ રહ્યા છે…");for(let i=0;i<40&&packBusy;i++)await new Promise(r=>setTimeout(r,250));if(g6!==g)return;P=gpool().filter(q=>ok(q)&&(g.sub==="મિશ્ર"||q.sub===g.sub))}
  if(P.length<g.n)return toast(P.length<5?"આ વિષયના પ્રશ્નો હજુ લોડ થયા નથી. ઇન્ટરનેટ ચાલુ કરીને ફરી પ્રયાસ કરો.":"આ વિષયમાં અત્યારે "+P.length+" પ્રશ્ન છે. ઓછા પ્રશ્ન પસંદ કરો.");
  const k="kp_"+g.sub,qs=gPick(k,P,g.n);S.game.r[k]=S.game.r[k].slice(-500);save();
  Object.assign(g,{names:[g.nm[0]||"ખેલાડી 1",g.nm[1]||"ખેલાડી 2"],qs,i:0,sc:[0,0],log:[],ph:"count",left:3000,lock:[false,false],off:false});
  $("kp").classList.toggle("face",g.face);$("kp").hidden=false;$("kpP").hidden=true;document.body.style.overflow="hidden";
  try{history.pushState({kp:1},"");kpH=true}catch(e){kpH=false}
  kpCount();clearInterval(kpT);kpT=setInterval(kpTick,100);
}
function kpBig(f){for(const p of[0,1]){const e=kpHalf(p);e.className="kh";e.innerHTML='<div class="kn"><span>'+esc(g6.names[p])+"</span><i>"+g6.sc[p]+'</i></div><div class="kbig">'+f(p)+"</div>"}}
function kpCount(){const s=Math.ceil(g6.left/1000);kpBig(()=>"<p>તૈયાર રહો</p><strong>"+Math.max(1,s)+"</strong>");kpNo()}
function kpNo(){const g=g6;document.querySelector(".kc b").textContent=Math.min(g.i+1,g.n)+" / "+g.n;$("kpBar").style.width=g.ph==="open"?Math.max(0,g.left/150)+"%":"100%"}
const kpSay=(p,t)=>{kpHalf(p).querySelector(".km").textContent=t};
/* the largest text that fits in the half */
function kpFit(e){let f=23;const q=e.querySelector(".kq"),bs=[...e.querySelectorAll(".ko button")],big=()=>q.scrollHeight>q.clientHeight+1||e.scrollHeight>e.clientHeight+1||bs.some(b=>b.scrollWidth>b.clientWidth+1);
  for(e.style.setProperty("--f",f+"px");f>11&&big();)e.style.setProperty("--f",--f+"px")}
function kpAsk(){
  const g=g6,q=g.qs[g.i];g.lock=[false,false];g.ph="read";g.left=Math.min(4200,1300+q.q.length*30);
  for(const p of[0,1]){const e=kpHalf(p);e.className="kh wait";e.innerHTML=`<div class="kn"><span>${esc(g.names[p])}</span><i>${g.sc[p]}</i></div><div class="kq">${esc(q.q)}</div><div class="ko">${q.options.map((o,k)=>`<button data-k="${k}">${esc(o)}</button>`).join("")}</div><p class="km" role="status">પ્રશ્ન વાંચો…</p>`;kpFit(e)}
  kpNo();
}
function kpPick(p,k){
  const g=g6;if(!g||g.ph!=="open"||g.off||g.lock[p])return;const q=g.qs[g.i],o=1-p;
  if(k===q.answer){g.sc[p]++;return kpShow(p)}
  g.lock[p]=true;kpHalf(p).classList.add("lock");kpHalf(p).querySelector('[data-k="'+k+'"]').classList.add("bad");
  if(g.lock[o])return kpShow(null);
  g.left=Math.max(g.left,6000);kpSay(p,"ખોટું! હવે "+g.names[o]+" ને તક");kpSay(o,"હવે ફક્ત તમારી તક!");
}
function kpShow(w){
  const g=g6,q=g.qs[g.i];g.log.push({q,w});g.ph="shown";g.left=2800;
  for(const p of[0,1]){const e=kpHalf(p);e.classList.remove("wait");e.classList.add("lock");e.querySelector('[data-k="'+q.answer+'"]').classList.add("ok");e.querySelector(".kn i").textContent=g.sc[p];kpSay(p,w==null?"સાચો જવાબ લીલા રંગમાં છે":w===p?"સાચું! +1 પોઇન્ટ":g.names[w]+" પહેલાં!")}
}
function kpTick(){
  const g=g6;if(!g||g.k!=="kp"||$("kp").hidden)return kpEnd();if(g.off)return;
  g.left-=100;
  if(g.ph==="count"){if(g.left>0){if(g.left%1000===0)kpCount();return}return kpAsk()}
  if(g.ph==="read"&&g.left<=0){g.ph="open";g.left=15000;for(const p of[0,1]){kpHalf(p).classList.remove("wait");kpSay(p,"જવાબ આપો!")}}
  if(g.ph==="open"){kpNo();if(g.left<=0)kpShow(null);return}
  if(g.ph==="shown"&&g.left<=0){g.i++;if(g.i<g.n)return kpAsk();
    g.ph="end";g.left=3600;const[a,b]=g.sc;S.game.kp=(S.game.kp||0)+1;save();gtAdd("kp",a+b>=g.n/2?40:0);
    return kpBig(p=>a===b?"<b>બરાબરી!</b><p>"+a+" – "+b+"</p>":(p===0)===(a>b)?"<b>તમે જીત્યા! 🏆</b><p>"+g.sc[p]+" – "+g.sc[1-p]+"</p>":"<b>"+esc(g.names[1-p])+" જીત્યા</b><p>"+g.sc[p]+" – "+g.sc[1-p]+"</p><p>આગલી મેચ તમારી!</p>")}
  if(g.ph==="end"&&g.left<=0){g.st="end";kpEnd();gDraw(1)}
}
/* leaves the play screen; the step that was added to the browser's history goes too, so "back" works as usual */
function kpEnd(){clearInterval(kpT);kpT=null;if($("kp").hidden)return;$("kp").hidden=true;$("kpP").hidden=true;document.body.style.overflow="";if(kpH){kpH=false;try{history.back()}catch(e){}}}
function kpHold(v){const g=g6;if(!g||$("kp").hidden||g.ph==="end")return;g.off=v;$("kpP").hidden=!v}
$("kp").addEventListener("pointerdown",e=>{const b=e.target.closest(".ko button");if(b){e.preventDefault();kpPick(+b.closest(".kh").dataset.p,+b.dataset.k)}});
$("kpStop").addEventListener("click",()=>kpHold(true));$("kpOn").addEventListener("click",()=>kpHold(false));
$("kpOff").addEventListener("click",()=>{kpEnd();g6.st="menu";gDraw(1)});
window.addEventListener("popstate",()=>{if($("kp").hidden)return;kpH=false;kpEnd();if(g6&&g6.k==="kp"&&view()==="games"){g6.st="menu";gDraw(1)}});
document.addEventListener("visibilitychange",()=>{if(document.hidden)kpHold(true)});
window.addEventListener("hashchange",()=>{kpH=false;kpEnd()});
for(const k of["ch","wh","mp","in","od","so","kp","vr"])$("g_"+k).addEventListener("click",()=>gOpen(k));
$("g6").addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(!b||b.disabled||!g6)return;if(b.dataset.a==="menu"){renderGames();return abMenu()}GAMES[g6.k].tap(b.dataset.a,b)});
$("g6").addEventListener("keydown",e=>{if(e.target.id==="chIn"&&e.key==="Enter"){e.preventDefault();GAMES.ch.tap("code")}else if(e.target.tagName==="path"&&(e.key==="Enter"||e.key===" ")){e.preventDefault();GAMES.mp.tap("d",e.target)}});
onBtn("mmGrid",b=>mmPick(+b.dataset.i));
$("mmNew").addEventListener("click",mmNew);
onBtn("tpOpts",b=>tpPick(+b.dataset.k));
$("tp50").addEventListener("click",()=>{const q=tp.qs[tp.i];tp.hide=shuffle([0,1,2,3].filter(k=>k!==q.answer&&k<q.options.length)).slice(0,2);tp.ff=false;tpDraw()});
$("tpSw").addEventListener("click",()=>{tp.i++;tp.hide=[];tp.sw=false;tpDraw()});
$("tpAgain").addEventListener("click",tpNew);
onBtn("smOpts",b=>smAns(+b.dataset.v));
$("smAgain").addEventListener("click",smStart);

onBtn("opts",b=>pick(+b.dataset.k));
onBtn("pal",b=>{Q.i=+b.dataset.i;renderQ();snap();window.scrollTo(0,0)});
$("prevBtn").addEventListener("click",()=>{if(Q.i>0){Q.i--;renderQ();snap();window.scrollTo(0,0)}});
$("nextBtn").addEventListener("click",()=>{if(Q.i<Q.qs.length-1){Q.i++;renderQ();snap();window.scrollTo(0,0)}else finish()});
$("subBtn").addEventListener("click",()=>{const b=$("subBtn");if(b.dataset.c!=="1"){const r=Q.qs.filter((_,i)=>!answered(i)).length;b.dataset.c="1";b.textContent=(r?r+" પ્રશ્નમાં કોઈ વિકલ્પ પસંદ નથી. ":"")+"ખાતરી છે? ફરી દબાવો";return}finish()});
$("quitBtn").addEventListener("click",()=>{if($("quitBtn").dataset.c!=="1")return quitAsk("1");go(Q?Q.back:"home")});
$("homeBtn").addEventListener("click",()=>{go(Q?Q.back:"home");if(revDue)reviewSoon(900)});
$("againBtn").addEventListener("click",()=>{const c=Q;start({id:c.id,title:c.title,qs:c.id==="rev"?Object.values(S.wrong):c.qs,mode:c.mode,total:c.total,back:c.back,...(c.mk?{mk:c.mk,name:c.name,parts:c.parts,pass:c.pass,cut:c.cut,no:c.no}:{})});if(!Q||Q.done)go(c.back)});
$("shareBtn").addEventListener("click",async()=>{
  const txt="મેં Current With Kishan Sir એપમાં "+Q.title+" આપ્યો — "+fmt(Q.score)+"/"+Q.qs.length+" ગુણ. તમે પણ આ એપમાં રોજ કરંટ અફેર્સ વાંચો અને MCQ ટેસ્ટ આપો!"+(shareUrl()?"\n"+shareUrl():"");
  try{await navigator.clipboard.writeText(txt);$("shareMsg").textContent="કોપી થઈ ગયું — હવે WhatsApp માં paste કરો."}catch(e){$("shareMsg").textContent=txt}});

/* PDF download: inside Claude the file is saved through the downloads capability; on normal hosting the link itself downloads. */
let DL=null,toastT=null;
try{if(window.claude&&window.claude.use)window.claude.use("downloads").then(d=>{DL=d}).catch(()=>{})}catch(e){}
/* ---------- report a mistake: no name, number or mail. The report goes to the app's own server; every morning it is checked, and the answer comes back in replies.json {id:{s:"fixed"|"right",a}} ---------- */
const ERR_K={mcq:["સાચો જવાબ ખોટો છે","પ્રશ્ન કે વિકલ્પમાં ભૂલ","સમજૂતી ખોટી છે","જોડણીની ભૂલ","બીજી ભૂલ"],job:["તારીખ ખોટી છે","લાયકાત કે જગ્યા ખોટી","Link ખૂલતી નથી","જોડણીની ભૂલ","બીજી ભૂલ"],news:["માહિતી ખોટી છે","તારીખ કે આંકડો ખોટો","જોડણીની ભૂલ","બીજી ભૂલ"]};
const ERR_TY=/thank\s*(you|u)|thanks?|thanku|thnx|thx|tnx|tq|aabhar|abhar|dhany?avaa?d|very|good|nice|great|best|super|awesome|excellent|wonderful|helpful|useful|love|like|app|application|sir|kishan|teaching|bhai|so|much|for|this|the|your|you|it|is|its|a|an|and|of|to|my|me|all|really|ok(ay)?|hi|hello|jai|jay|hind|saras|khub|mast|work|job|keep|up|god|bless|આભાર|ધન્યવાદ|થેન્કયુ|થેન્ક્યુ|થેન્ક્સ|થેંક્યુ|થેંક્સ|થેન્ક|થેંક|ખૂબ|ખુબ|સરસ|મસ્ત|સુંદર|ઉત્તમ|શ્રેષ્ઠ|જોરદાર|ઉપયોગી|મદદરૂપ|આપનો|તમારો|આપની|તમારી|બદલ|માટે|એપ્લિકેશન|એપ|સાહેબ|કિશન|સર|ભાઈ|નમસ્તે|જય|હિંદ|હિન્દ|યુ|યૂ|વેરી|ગુડ|નાઈસ|બેસ્ટ|ખરેખર|બહુ|ઘણો|આ|છે/;
const ERR_W=new RegExp("^(?:"+ERR_TY.source+")+$"),ERR_S=/than|tha?n?x|tq|abhar|dhan|good|nice|great|best|super|awes|excel|wonder|help|usef|love|like|^ok|^hi$|hello|^ja[iy]$|saras|khub|mast|bless|આભાર|ધન્ય|થેન્|થેં|ખૂબ|ખુબ|સરસ|મસ્ત|સુંદર|ઉત્તમ|શ્રેષ્ઠ|જોરદાર|ઉપયોગી|મદદ|નમસ્તે|^જય$|ગુડ|નાઈસ|બેસ્ટ/;
const errThanks=t=>{const w=t.toLowerCase().split(/[^a-z0-9\u0a80-\u0aff]+/).filter(Boolean);return !w.length||w.every(x=>x.length<25&&ERR_W.test(x))&&w.some(x=>ERR_S.test(x))};
const REP_DAY=5,REP_KEEP=30;let eK="",eA=null,eBusy=false;
const reps=()=>S.rep=Array.isArray(S.rep)?S.rep.filter(r=>Date.now()-r.at<REP_KEEP*864e5):[];
const repClean=t=>t.replace(/[\w.+-]+@[\w.-]+/g,"…").replace(/(?:\+?\d[\s-]?){10,}/g,"…").replace(/\s+/g," ").trim().slice(0,400);
const repNew=()=>reps().filter(r=>r.ans&&!r.seen).length;
function errOpen(a){eA=a;eK="";const w=a.dataset.w;$("erI").textContent=w+": "+a.dataset.i+(a.dataset.m?"\n"+a.dataset.m:"");$("erT").value="";$("erM").textContent="";
  $("erK").innerHTML=(w==="MCQ"?ERR_K.mcq:w==="કરંટ અફેર્સ"?ERR_K.news:ERR_K.job).map(k=>`<button type="button" aria-pressed="false">${k}</button>`).join("");
  $("errF").hidden=false;$("erX").focus()}
function errClose(){if($("errF").hidden)return;$("errF").hidden=true;if(eA)try{eA.focus({preventScroll:true})}catch(e){}}
async function errGo(){if(eBusy)return;
  const t=repClean($("erT").value),d=today(),mine=reps().filter(r=>r.d===d).length;
  const m=!eK?"પહેલાં ઉપરથી શું ખોટું છે તે પસંદ કરો.":t.length<2?"સાચું શું હોવું જોઈએ તે ટૂંકમાં લખો.":errThanks(t)?"તમારા પ્રેમ બદલ આભાર! આ ફોર્મ ફક્ત ભૂલ સુધારવા માટે છે. ભૂલ દેખાઈ હોય તો તે અહીં લખો.":mine>=REP_DAY?"આજે તમે "+REP_DAY+" ભૂલ જણાવી દીધી છે. બાકીની કાલે જણાવજો.":"";
  $("erM").textContent=m;if(m)return;
  const x={id:[...crypto.getRandomValues(new Uint8Array(8))].map(b=>b.toString(16).padStart(2,"0")).join(""),w:eA.dataset.w,r:eA.dataset.r,i:eA.dataset.i,m:eA.dataset.m,k:eK,t};
  eBusy=true;$("erGo").textContent="મોકલાય છે…";let ok=!!MC.demo;
  if(!ok)try{ok=(await fetch(MC.api+"/report",{method:"POST",body:JSON.stringify(x),signal:AbortSignal.timeout(12000)})).ok}catch(e){}
  eBusy=false;$("erGo").textContent="મોકલો";
  if(!ok){$("erM").textContent="મોકલાયું નહીં. ઇન્ટરનેટ ચાલુ કરીને ફરી દબાવો.";return}
  reps().unshift({...x,d,at:Date.now()});S.rep=S.rep.slice(0,40);save();errClose();repShow();openPop({kind:"sent",title:"મળી ગયું!",lines:[],html:"<p>તમારો મેસેજ મળ્યો છે. તપાસીને જવાબ <b>આ એપમાં જ</b> મોકલીશું.</p>",btn:"OK",later:""})}
/* the student's own reports with the answers */
const repHead=(r,a)=>a.s==="fixed"?"ભૂલ હતી, સુધારી દીધી":r.w==="MCQ"?"એપનો જવાબ સાચો છે":"એપની માહિતી સાચી છે";
const RP_DEMO={fixed:"સાચો જવાબ: (અહીં નવો સાચો જવાબ આવશે). ચકાસીને એપમાં સુધારી દીધું છે. ધ્યાન દોરવા બદલ આભાર!",right:"કારણ: (અહીં ચકાસેલી ટૂંકી સમજૂતી આવશે, જેથી શંકા દૂર થાય)."};
function repShow(){
  const l=reps(),n=repNew();$("repBtn").hidden=!document.body.classList.contains("rep")||view()==="run";$("repN").hidden=!n;$("repN").textContent=n;
  $("repBtn").setAttribute("aria-label",n?"જણાવેલી ભૂલ, "+n+" નવા જવાબ":"જણાવેલી ભૂલ");
  if($("repF").hidden)return;
  $("rpD").innerHTML=MC&&MC.demo?`<div class="mhd"><b>ખાનગી preview: કયું pop-up જોવું છે?</b><div>${[["sent","ભૂલ મોકલી"],["fixed","ભૂલ સુધરી"],["right","આપણે સાચા"],["news","નવા Features"],["update","અપડેટ"],["review","Play Store Review"],["ads","Reward Ad"]].map(([k,n])=>`<button data-p="${k}">${n}</button>`).join("")}</div></div>`:"";
  $("rpL").innerHTML=l.map(r=>{const a=r.ans;return`<article class="rp ${a?a.s:"wait"}"><div class="rph"><span>${a?(a.s==="fixed"?"✓ ":"")+repHead(r,a):"તપાસ બાકી"}</span><small>${esc(gDate(r.d))}</small></div><b>${esc(r.i)}</b><p class="small">તમે લખ્યું: ${esc(r.k)}. ${esc(r.t)}</p>${a?`${a.s==="right"&&r.m?`<p class="rpm">${esc(r.m)}</p>`:""}<p>${esc(a.a)}</p>`:""}</article>`}).join("")||'<p class="box">તમે હજુ કોઈ ભૂલ જણાવી નથી. MCQ, કરંટ અફેર્સ, ભરતી કે રિઝલ્ટ નીચેનું "ભૂલ જણાવો" દબાવીને મોકલી શકો.</p>';
}
/* the answer comes up by itself when the app is opened, one report at a time, only on the phone that sent it */
let rpT=null;
function repPop(r,a,left,next){openPop({kind:a.s,title:repHead(r,a),lines:[],btn:left?"આગળનો જવાબ ("+left+" બાકી)":"સમજાઈ ગયું",later:left?"પછી":"",act:next,
  html:`<div class="pq"><small>${esc(r.w)}</small><b>${esc(r.i)}</b></div>${a.s==="right"&&r.m?`<p class="pm">${esc(r.m)}</p>`:""}<p>${esc(a.a)}</p>`})}
function repTry(){clearTimeout(rpT);const w=reps().filter(r=>r.ans&&!r.seen);if(!w.length)return;
  if(!$("pop").hidden||!$("errF").hidden||!$("repF").hidden||!$("nmF").hidden||!$("coach").hidden||Q&&!Q.done||document.hidden||Date.now()-popAt<700){rpT=setTimeout(repTry,1200);return}
  const r=w[0];r.seen=1;save();repShow();repPop(r,r.ans,w.length-1,w.length>1?()=>{popAt=0;repTry()}:null)}
const RP_POP={
  sent:()=>openPop({kind:"sent",title:"મળી ગયું!",lines:[],html:"<p>તમારો મેસેજ મળ્યો છે. તપાસીને જવાબ <b>આ એપમાં જ</b> મોકલીશું.</p>",btn:"OK",later:""}),
  news:()=>openPop({kind:"news",title:"એપમાં નવું ઉમેરાયું",lines:["બંધારણ, ઇતિહાસ અને અંગ્રેજીની ટોપિક વાઇઝ ટેસ્ટ","રોજના સમાચાર અને Current Affairs Test","કોઈ ભૂલ દેખાય તો \"ભૂલ જણાવો\" દબાવો"],btn:"જોઈએ"}),
  update:()=>openPop({kind:"update",title:"એપની નવી અપડેટ આવી છે",lines:["નવી સુવિધા અને સુધારા મેળવો","તમારો સ્કોર અને સેવ કરેલું બધું સચવાઈ રહેશે"],btn:"અપડેટ કરો"}),
  review:()=>openPop({kind:"review",title:"એપ ઉપયોગી લાગી?",lines:["Play Store પર તમારો અભિપ્રાય આપો","તમારા સૂચનથી એપ વધુ સારી બનશે"],btn:"Review આપો"}),
  ads:()=>openPop({kind:"ads",title:adH()+" Ads વગર શાંતિથી વાંચો",lines:["એક Ad પૂરી જુઓ","પછી "+adH()+" સુધી એપમાં એકેય Ad નહીં"],btn:"Ad જુઓ",later:"અત્યારે નહીં"})};
function rpDemo(k){repClose();if(RP_POP[k])return RP_POP[k]();const r=reps()[0]||{w:"MCQ",i:"ભારતના બંધારણના ઘડવૈયા કોણ કહેવાય છે?",m:"એપમાં સાચો જવાબ: ડૉ. બી. આર. આંબેડકર"};repPop(r,{s:k,a:RP_DEMO[k]},0)}
function repOpen(){$("repF").hidden=false;for(const r of reps())if(r.ans)r.seen=1;repShow();save();$("rpX").focus()}
function repClose(){if($("repF").hidden)return;$("repF").hidden=true;repShow()}
async function repAsk(){ // answers are looked up only by a phone that is waiting for one
  if(MC&&MC.demo)reps().forEach((r,i)=>{if(!r.ans)r.ans={s:i%2?"right":"fixed",a:RP_DEMO[i%2?"right":"fixed"]}}); // preview: opening the app again brings a sample answer
  if(!MC||MC.demo||!reps().some(r=>!r.ans)){repShow();return afterSplash(repTry)}
  const d=await getJSON("replies.json");if(d)for(const r of reps()){const a=d[r.id];if(!r.ans&&a&&/^(fixed|right)$/.test(a.s)&&str(a.a))r.ans={s:a.s,a:str(a.a)}}save();repShow();afterSplash(repTry)}
function repOn(){document.body.classList.toggle("rep",!!(MC&&(MC.demo||MC.report)));repAsk()}
document.addEventListener("click",e=>{const a=e.target.closest("button.err");if(a)errOpen(a)});
$("erK").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;eK=b.textContent;$("erM").textContent="";[...$("erK").children].forEach(x=>x.setAttribute("aria-pressed",x===b))});
$("erGo").addEventListener("click",errGo);$("erX").addEventListener("click",errClose);$("rpX").addEventListener("click",repClose);
$("errF").addEventListener("click",e=>{if(e.target===$("errF"))errClose()});$("repF").addEventListener("click",e=>{if(e.target===$("repF"))repClose()});
$("rpD").addEventListener("click",e=>{const b=e.target.closest("[data-p]");if(b)rpDemo(b.dataset.p)});
$("repBtn").addEventListener("click",repOpen);
document.addEventListener("keydown",e=>{if(e.key==="Escape"){errClose();repClose()}});addEventListener("hashchange",()=>{errClose();repClose()});
function toast(t){const el=$("toast");el.textContent=t;el.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>{el.hidden=true},3500)}
document.addEventListener("click",async e=>{
  const a=e.target.closest("a[download]");if(!a||!DL)return;
  e.preventDefault();
  try{const r=await fetch(a.href);if(!r.ok)throw 0;await DL.save({filename:a.getAttribute("href").split("/").pop(),data:await r.blob()});toast("PDF સેવ થઈ ગઈ.")}
  catch(err){if(!err||err.code!=="declined")toast("અહીં PDF ડાઉનલોડ થઈ શકી નથી.")}
});

/* ---------- pop-up on opening the app ----------
   notice.json (online, changed without an app update):
   {"news":{"id":"…","title":"…","lines":["…"],"btn":"…","go":"games","until":"YYYY-MM-DD"},
    "update":{"version":2,"title":"…","lines":["…"],"link":"https://play.google.com/store/apps/details?id=…","force":false},
    "review":{"link":"https://play.google.com/store/apps/details?id=…","title":"…","lines":["…"],"days":3,"gap":15,"max":3}}
   ads = see "a full-screen ad in the pause" below.
   news  = shown once per id, to everyone.
   update = shown only inside the Android app whose version is lower than "version" (the app adds CWKS/<n> to its user agent); once a day, or every time when force is true. */
const APPV=(()=>{const m=/\bCWKS\/(\d+)/.exec(navigator.userAgent||"");return m?+m[1]:0})();
/* every pop-up has its own picture, colours and layout (styles: #pop[data-kind]) */
const POP_IC={
  news:'<svg viewBox="0 0 150 120" aria-hidden="true"><rect x="18" y="20" width="70" height="86" rx="13" fill="#fff" opacity=".22" transform="rotate(-9 53 63)"/><rect x="36" y="12" width="76" height="96" rx="14" fill="#fff"/><rect x="46" y="24" width="56" height="20" rx="7" fill="#c4b5fd"/><rect x="46" y="51" width="25" height="24" rx="7" fill="#fcd34d"/><rect x="77" y="51" width="25" height="24" rx="7" fill="#86efac"/><rect x="46" y="82" width="25" height="16" rx="6" fill="#93c5fd"/><rect x="77" y="82" width="25" height="16" rx="6" fill="#fda4af"/><circle cx="117" cy="26" r="19" fill="#fb7185"/><path d="M117 17v18M108 26h18" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>',
  update:'<svg viewBox="0 0 150 120" aria-hidden="true"><circle cx="75" cy="60" r="56" fill="#7dd3fc" opacity=".35"/><circle cx="75" cy="60" r="56" fill="none" stroke="#0284c7" stroke-width="5" stroke-linecap="round" stroke-dasharray="250 110" transform="rotate(-90 75 60)"/><rect x="50" y="16" width="50" height="88" rx="11" fill="#0c4a6e"/><rect x="55" y="25" width="40" height="66" rx="4" fill="#e0f2fe"/><circle cx="75" cy="97.500" r="3" fill="#7dd3fc"/><path d="M75 36v30M62 54l13 13 13-13M62 78h26" fill="none" stroke="#0284c7" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  review:'<svg viewBox="0 0 190 104" aria-hidden="true"><path d="M26 8h112a16 16 0 0 1 16 16v38a16 16 0 0 1-16 16H72L48 98V78H26a16 16 0 0 1-16-16V24A16 16 0 0 1 26 8z" fill="#fff" stroke="#f0b429" stroke-width="3"/><path d="M42 25l5.500 11.500 12.500 1.700-9.200 8.700 2.300 12.400L42 53.200l-11.100 6.100 2.300-12.400-9.200-8.700 12.500-1.700z" fill="#f59e0b"/><path d="M74 34h62M74 46h48M74 58h30" stroke="#e7c98b" stroke-width="5" stroke-linecap="round"/><path d="M182 40l-38 42-13 5 3.500-13.500 38-42z" fill="#be185d"/><path d="M172.500 31.500l9.500 8.500 4-4.500a6.400 6.400 0 0 0-9.500-8.500z" fill="#f9a8d4"/><path d="M134.500 73.500l9.500 8.500-13 5z" fill="#fde7c4"/></svg>',
  ads:'<svg viewBox="0 0 320 130" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g fill="#fff"><circle cx="36" cy="30" r="1.800"/><circle cx="136" cy="16" r="1.300"/><circle cx="228" cy="42" r="1.600"/><circle cx="196" cy="18" r="1.500"/><circle cx="256" cy="24" r="1.200"/><circle cx="292" cy="78" r="1.500"/></g><path d="M92 18a25 25 0 1 0 20 38A21.500 21.500 0 0 1 92 18z" fill="#fde68a"/><path d="M0 104c50-26 96-22 150-6s112 14 170-10v42H0z" fill="#134e4a"/><path d="M0 118c70-16 120-8 170-4s100 2 150-8v24H0z" fill="#0f3d3a"/><path d="M160 72c-14-10-32-12-50-8v42c18-4 36-2 50 8 14-10 32-12 50-8V64c-18-4-36-2-50 8z" fill="#f0fdfa"/><path d="M160 72v42" stroke="#5eead4" stroke-width="3"/><path d="M120 76c10-1.500 20 0 30 5M120 88c10-1.500 20 0 30 5M200 76c-10-1.500-20 0-30 5M200 88c-10-1.500-20 0-30 5" fill="none" stroke="#99c9c4" stroke-width="3" stroke-linecap="round"/></svg>',
  fixed:'<svg viewBox="0 0 120 100" aria-hidden="true"><path d="M60 4l11 8 13.500-1.500 5.500 12.500 12.500 5.500L101 42l8 11-8 11 1.500 13.500L90 83l-5.500 12.500L71 94l-11 6-11-6-13.500 1.500L30 83l-12.500-5.500L19 64l-8-11 8-11-1.500-13.500L30 23l5.500-12.500L49 12z" fill="#fff" opacity=".96"/><path d="M39 53l14 14 28-29" fill="none" stroke="#15803d" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  right:'<svg viewBox="0 0 150 100" aria-hidden="true"><path d="M75 40C59 29 38 27 14 31v54c24-4 45-2 61 9 16-11 37-13 61-9V31c-24-4-45-2-61 9z" fill="#fff"/><path d="M75 40v54" stroke="#93b4ff" stroke-width="3.500"/><path d="M27 46c13-1.500 25 0 36 5M27 60c13-1.500 25 0 36 5M123 60c-13-1.500-25 0-36 5" fill="none" stroke="#b6c9f7" stroke-width="4" stroke-linecap="round"/><circle cx="106" cy="26" r="22" fill="#fde047"/><path d="M96 26l7.500 7.500L117 19" fill="none" stroke="#1e3a8a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  sent:'<svg viewBox="0 0 120 100" aria-hidden="true"><path d="M8 82c18 10 30-2 24-12s-16 2-6 10c12 9 26 2 34-10" fill="none" stroke="#94a3b8" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round"/><path d="M112 10L34 44l26 11z" fill="#60a5fa"/><path d="M112 10L60 55l7 27z" fill="#2563eb"/><path d="M60 55l7 27 9-17z" fill="#1e3a8a"/><path d="M112 10L76 65l18 11z" fill="#93c5fd"/></svg>'};
const POP_K={ads:"તમારી પસંદગી",news:"એપમાં નવું",update:"અપડેટ",review:"તમારો અભિપ્રાય",fixed:"તમારી ભૂલનો જવાબ",right:"તમારી ભૂલનો જવાબ",sent:""};
let popBack=null,popAct=null,popForce=false,popSeen=false,popAt=0; // popAt = when the last pop-up was opened or closed
const lines=x=>(Array.isArray(x)?x:[]).map(str).filter(Boolean).slice(0,6);
function openPop(o){
  coachEnd(false);
  $("pop").dataset.kind=o.kind;$("popIc").innerHTML=POP_IC[o.kind];$("popK").textContent=POP_K[o.kind];popSeen=popSeen||!/^(ads|sent|fixed|right)$/.test(o.kind);popAt=Date.now();
  $("popT").textContent=o.title;$("popK").hidden=!POP_K[o.kind];$("popH").innerHTML=o.html||"";$("popL").innerHTML=o.lines.map(l=>"<li><span>"+esc(l)+"</span></li>").join("");$("popL").hidden=!o.lines.length;
  $("popGo").textContent=o.btn;popAct=o.act;popForce=!!o.force;$("popX").hidden=popForce;$("popLater").hidden=popForce||o.later==="";$("popLater").textContent=o.later||"પછી";
  popBack=document.activeElement;$("pop").hidden=false;$("popGo").focus();
}
function closePop(){if($("pop").hidden)return;$("pop").hidden=true;popAt=Date.now();if(popBack&&popBack.focus)try{popBack.focus()}catch(e){}}
$("popGo").addEventListener("click",()=>{const a=popAct;if(!popForce)closePop();if(a)a()});
$("popX").addEventListener("click",closePop);$("popLater").addEventListener("click",closePop);
$("pop").addEventListener("click",e=>{if(e.target===$("pop")&&!popForce)closePop()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!popForce)closePop()});
/* ---------- who is learning here: name and district, asked once before the app opens, kept on the phone as S.me = {n, d: number in DIST, id, s: when the server got it} ----------
   The server keeps them so that the students of each district can be counted; its id is another random number than the one of the marks, so marks are never tied to it.
   The name goes along with the marks of a common test for ranks 1 to 3. Everything that opens by itself (pop-ups, a test from a notification) waits for it: afterSplash, meDo.
   ?nm=off in the address opens the app without it: only for checking the site. DIST has the same order as in the server: never change it, only add at the end. */
const DIST="ગુજરાત બહાર|અમદાવાદ|અમરેલી|અરવલ્લી|આણંદ|કચ્છ|ખેડા|ગાંધીનગર|ગીર સોમનાથ|છોટાઉદેપુર|જામનગર|જૂનાગઢ|ડાંગ|તાપી|દાહોદ|દેવભૂમિ દ્વારકા|નર્મદા|નવસારી|પંચમહાલ|પાટણ|પોરબંદર|બનાસકાંઠા|બોટાદ|ભરૂચ|ભાવનગર|મહીસાગર|મહેસાણા|મોરબી|રાજકોટ|વડોદરા|વલસાડ|વાવ-થરાદ|સાબરકાંઠા|સુરત|સુરેન્દ્રનગર".split("|");
const meOff=/[?&]nm=off(&|$)/.test(location.search),meW=[],meDo=f=>S.me||meOff?f():meW.push(f);
const splashEnd=f=>window.tkSplashDone||!$("splash")?f():window.addEventListener("tk-splash-done",f,{once:true}),afterSplash=f=>splashEnd(()=>meDo(f));
const mhNaam=x=>String(x||"").replace(/[^A-Za-z.\u0900-\u0963\u0970-\u097f\u0a81-\u0ae3\u0af9-\u0aff\u200c\u200d ]+/g," ").replace(/ +/g," ").trim().slice(0,30).trim(),mhNameOk=x=>(x.match(/[A-Za-z\u0904-\u0939\u0a85-\u0ab9]/g)||[]).length>1;
if(S.me&&!(typeof S.me==="object"&&mhNameOk(str(S.me.n))&&DIST[S.me.d]))delete S.me;
let nmBy=null,meBusy=false;
function nmOpen(){const m=S.me;nmBy=document.activeElement;$("nmX").hidden=!m;$("nmH").textContent=m?"નામ અને જિલ્લો બદલો":"સ્વાગત છે!";$("nmS").hidden=!!m;$("nmOk").textContent=m?"સાચવો":"આગળ વધો";
  $("nmD").innerHTML='<option value="">જિલ્લો પસંદ કરો</option>'+DIST.map((x,i)=>i?`<option value="${i}">${x}</option>`:"").join("")+`<option value="0">${DIST[0]}</option>`;
  $("nmT").value=m?m.n:"";$("nmD").value=m?m.d:"";$("nmM").textContent="";$("nmF").hidden=false}
function nmClose(){if($("nmF").hidden||!S.me)return;$("nmF").hidden=true;popAt=Date.now();if(nmBy)try{nmBy.focus({preventScroll:true})}catch(e){}}
function nmSave(){const n=mhNaam($("nmT").value),d=$("nmD").value,ok=mhNameOk(n);
  $("nmM").textContent=!ok?"તમારું નામ લખો (ફક્ત અક્ષર, નંબર નહીં).":d===""?"તમારો જિલ્લો પસંદ કરો.":"";if(!ok||d==="")return $(ok?"nmD":"nmT").focus();
  S.me={n,d:+d,id:S.me?S.me.id:[...crypto.getRandomValues(new Uint8Array(12))].map(x=>x.toString(16).padStart(2,"0")).join("")};save();$("nmT").blur();nmClose();meSend();
  if(view()==="maha"&&!Q)renderMaha();if(view()==="settings")renderSettings();setTimeout(()=>meW.splice(0).forEach(f=>f()),500)}
function meAsk(){if(S.me||meOff)return;if(Q&&!Q.done)return void setTimeout(meAsk,1500);nmOpen()} // never in the middle of a test
async function meSend(){ // again after every change and every 90 days: the server deletes whoever has not opened the app for a year
  const m=S.me;if(!MC||MC.demo||!m||meBusy||m.s&&Date.now()-m.s<90*DAY)return;
  meBusy=true;try{const r=await mhFetch("/join",{method:"POST",body:JSON.stringify({id:m.id,n:m.n,d:m.d})});if(r.ok&&S.me===m){m.s=Date.now();save()}}catch(e){}meBusy=false;if(S.me!==m)meSend()}
const meRow=x=>S.me?`<div class="box mhn1"><div><span>તમારું નામ અને જિલ્લો</span><b>${esc(S.me.n)}, ${DIST[S.me.d]}</b>${x?`<span>${x}</span>`:""}</div><button class="ghost me">બદલો</button></div>`:"";
$("nmOk").addEventListener("click",nmSave);$("nmX").addEventListener("click",nmClose);$("nmT").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();$("nmT").blur()}});
$("nmF").addEventListener("click",e=>{if(e.target===$("nmF"))nmClose()});document.addEventListener("click",e=>{if(e.target.closest("button.me"))nmOpen()});
document.addEventListener("keydown",e=>{if(e.key==="Escape")nmClose()});addEventListener("hashchange",nmClose);
/* App versions with TKApp.checkUpdate (1.1 on) learn from the Play Store itself that a newer version is out; "update" in notice.json is needed only for version 1.0
   (and, for the later ones, only to change the words or to force an update). Asked once a day. */
const APPJ=window.TKApp||null;
const updGo=link=>APPJ&&APPJ.update?APPJ.update():window.open(link,"_blank","noopener");
let updT=null,updLink=false,updUp=false; // updLink = a notification asked for it; updUp = the question has been shown since the app was opened
const UPD_FROM={4:"2027-01-03",5:"2027-01-03",6:"2027-01-03"}; // 1.3 came on the day of 1.2: its question waits until this Sunday
window.tkUpdate=v=>{
  if(!(+v>APPV)||S.updAsk===addDays(0)||(UPD_FROM[v]||"")>addDays(0))return;
  clearTimeout(updT);updT=setTimeout(function f(){
    if(S.updAsk===addDays(0))return;
    if(!$("pop").hidden||Q||document.hidden||Date.now()-popAt<4e3){updT=setTimeout(f,2500);return}
    S.updAsk=addDays(0);save();
    openPop({kind:"update",title:"એપની નવી અપડેટ આવી છે",lines:["નવી સુવિધા અને સુધારા મેળવો","તમારો સ્કોર અને સેવ કરેલું બધું સચવાઈ રહેશે"],btn:"અપડેટ કરો",act:()=>APPJ.update()});
  },1500);
};
if(APPJ&&APPJ.checkUpdate)afterSplash(()=>APPJ.checkUpdate());
async function checkNotice(){
  const d=await getJSON("notice.json");if(d&&d.review)RV=d.review;if(d)AB=d.ads&&d.ads.on?d.ads:null;if(d&&d.house&&ADW&&ADW.house)ADW.house(JSON.stringify(d.house)); /* 1.5 on: the strip while Google has no banner ad, see House.java */ if(!d||(Q&&!Q.done))return;
  const u=d.update,n=d.news,today=addDays(0);if(updUp&&!updLink)return;
  if(u&&APPV&&+u.version>APPV&&/^https:\/\/play\.google\.com\//.test(u.link||"")&&(u.force||updLink||S.updAsk!==today)){
    updLink=false;updUp=true;S.updAsk=today;save();
    return afterSplash(()=>openPop({kind:"update",title:str(u.title)||"એપની નવી અપડેટ આવી છે",lines:lines(u.lines),btn:"અપડેટ કરો",force:u.force===true,act:()=>updGo(u.link)}));
  }
  if(n&&str(n.id)&&str(n.title)&&S.seen!==str(n.id)&&(!isISO(n.until)||today<=n.until)){
    const to=VIEWS.includes(n.go)?n.go:"";
    afterSplash(()=>{if(Q&&!Q.done)return;S.seen=str(n.id);save();openPop({kind:"news",title:str(n.title),lines:lines(n.lines),btn:str(n.btn)||(to?"જોઈએ":"બરાબર"),later:to?"પછી":"બંધ કરો",act:to?()=>go(to):null})});
  }
}

/* ---------- asking for a Play Store review ----------
   Only inside the Android app, after use on 3 different days, and only at a natural pause: a finished test has been closed, or today's current affairs
   have been read to the end. "પછી" asks again after 15 days, 3 times at most; "Review આપો" never asks again. Removing "review" from notice.json turns it off.
   App versions with window.TKApp (1.1 on) show Google Play's own review card inside the app instead. Google's rules: no question or button of ours may come before it. */
let RV=null,revDue=false,revT=null;
function revMay(){ // may the review be asked for now?
  const c=RV,r=S.rev&&typeof S.rev==="object"?S.rev:{};
  if(!revDue||!c||!APPV||popSeen||Date.now()-popAt<6e4||!$("pop").hidden||Q||document.hidden||navigator.onLine===false)return false;
  return/^https:\/\/play\.google\.com\//.test(c.link||"")&&!r.ok&&(r.n||0)<(+c.max||3)&&(AD.test||new Set(S.days).size>=(+c.days||3))&&!(isISO(r.at)&&-daysTo(r.at)<(+c.gap||15));
}
function askReview(){
  if(!revMay())return;const c=RV,r=S.rev&&typeof S.rev==="object"?S.rev:{},t=today();
  revDue=false;S.rev={n:(r.n||0)+1,at:t};save();
  if(APPJ&&APPJ.review){popSeen=true;popAt=Date.now();return APPJ.review()}
  openPop({kind:"review",title:str(c.title)||"એપ ઉપયોગી લાગી?",lines:lines(c.lines),btn:"Review આપો",act:()=>{S.rev.ok=true;save();window.open(c.link,"_blank","noopener")}});
}
const reviewSoon=ms=>{clearTimeout(revT);revT=setTimeout(askReview,ms)};
window.addEventListener("scroll",()=>{
  if(revDue||Q||caSavedOnly||view()!=="ca"||caDate!==today()||!caShown.length||scrollY<200||$("caList").getBoundingClientRect().bottom>innerHeight+20)return;
  revDue=true;reviewSoon(1500);
},{passive:true});
window.addEventListener("hashchange",()=>{if(revDue)reviewSoon(900)});

/* ---------- one ad, then some hours without ads ----------
   Works only inside an Android app version that has window.TKAds (see Ads.java); everywhere else nothing here is ever shown.
   The question comes once each time the app is opened, after it has been in use for 2 minutes (AD_WAIT), and never while ads are off. It waits while a test
   or a game is going on or something is being typed, and is left out when no ad is available. "અત્યારે નહીં" = not again until the app is opened anew.
   Google's rules: the text may only say what to do and what the student gets (never "support us"), and "no" must always be possible. */
const ADW=window.TKAds&&window.TKAds.show?window.TKAds:null;
let AD={until:+S.adU||0},adTry=0,adTries=0,adWant=0;
/* Asked for only when it is about to be used: 40 seconds before the question, or on a tap. (Until 2 Jan 2027 it was fetched at every opening and change of screen:
   244,000 requests for 2,200 ads seen, and Google answers fewer requests of an app that wastes them.) No ad: again after 5 minutes, 3 times at most. */
function adPrep(){if(!ADW||adTries>2||Date.now()-adTry<3e5)return;adTry=Date.now();adTries++;ADW.prepare()}
const adH=()=>(+AD.hours||3)+" કલાક"; // set in the Android app
const adFree=()=>AD.until>Date.now();
const adTill=()=>{const d=new Date(AD.until);return(dkey(d)===today()?"આજે ":"કાલે ")+d.toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit"}).toUpperCase()+" સુધી"};
function adRow(){
  const on=!!ADW&&AD.on!==false&&(adFree()||navigator.onLine!==false);$("adRow").hidden=!on;if(!on)return;
  const f=adFree();$("adRow").classList.toggle("free",f);$("adRow").disabled=f;
  $("adRowT").textContent=f?"એપમાં Ads બંધ છે":adH()+" Ads વગર વાપરો";$("adRowS").textContent=f?adTill():"એક Ad પૂરી જુઓ અને બધી Ads બંધ";
}
window.tkAds=(s,ev)=>{
  AD=s||{};if((+S.adU||0)!==(+AD.until||0)){S.adU=+AD.until||0;save()}
  adRow();
  if(adWant&&(AD.ready||adFree())){clearTimeout(adWant);adWant=0;if(AD.ready&&!adBusy())adOffer()}
  if(ev==="reward")toast("થઈ ગયું! હવે "+adTill()+" એપમાં એકેય Ad નહીં આવે.");
  if(ev==="full"){const t=abDay();t.n++;t.at=Date.now();t.g=0;save();popAt=Date.now()}
  if(ev==="fullclosed")popAt=Date.now();
  if(ev==="closed")toast("Ad પૂરી જોયા પછી જ "+adH()+" માટે Ads બંધ થાય છે.");
  if(ev==="failed")toast("અત્યારે Ad મળી નથી. થોડી વાર પછી ફરી પ્રયત્ન કરો.");
};
/* ---------- a full-screen ad in the pause after a test or after some games ----------
   Only in app versions that have TKAds.showFull (1.3 on), and only while notice.json has
   "ads":{"on":true,"gap":10,"day":5,"games":3}: minutes between two such ads, ads a day, every how many games. Changed or turned off online, without an app update.
   When: a test (subject, day, mock) with at least half of it answered is over, its result has been seen and the student goes back to a list; or a game is over and
   the student goes back to the game zone. Never: in the hours without ads, on the first day, around a live test, when another test begins, while something is open.
   Google's rules: never by the clock, never while reading or playing, never before what was just asked for; so an ad that is not ready in time is left out. */
let AB=null,abDue=false,abOver=false;
const abDay=()=>{const d=today();let t=S.ab;if(!t||typeof t!=="object"||!isISO(t.first))t=S.ab={first:S.days.find(x=>x<d)||d,d,n:0,at:0,g:0};if(t.d!==d){t.d=d;t.n=0}return t};
function abMay(){
  if(!AB||!ADW||!ADW.showFull||adFree()||navigator.onLine===false)return false;
  const t=abDay(),ago=Date.now()-t.at;
  return t.first<today()&&t.n<(+AB.day||0)&&(ago<0||ago>=(+AB.gap||10)*MIN)&&!(MC&&Array.isArray(MC.events)&&gtQuiet());
}
const abPrep=()=>{if(abMay()&&!AD.full)ADW.prepareFull()};
function abTest(){abDue=true;abPrep()}                                   // the ad is fetched while the result is being read
function abLeave(){if(!abDue)return;abDue=false;setTimeout(abShow,450)}
function abGame(){if(!ADW||!ADW.showFull)return;abOver=true;const t=abDay();t.g=(t.g||0)+1;save();if(t.g>=(AB&&+AB.games||3))abPrep()}
function abMenu(){if(abOver&&(abDay().g||0)>=(AB&&+AB.games||3))setTimeout(abShow,450);abOver=false}
function abShow(){
  if(!abMay()||!AD.full||Q||document.hidden||!$("pop").hidden||!$("nmF").hidden||revMay()||Date.now()-popAt<2e4)return; // asking for a review comes first
  ADW.showFull();
}
function adOffer(){adAsked=true;openPop({kind:"ads",title:adH()+" Ads વગર શાંતિથી વાંચો",lines:["એક Ad પૂરી જુઓ","પછી "+adH()+" સુધી એપમાં એકેય Ad નહીં"],btn:"Ad જુઓ",later:"અત્યારે નહીં",act:()=>ADW.show()})}
const AD_WAIT=120,AD_AWAY=18e5; // seconds of use before the question; half an hour in the background counts as opening the app anew
let adSec=0,adAsked=false,adHid=0;
const adBusy=()=>!!Q||!$("pop").hidden||!$("errF").hidden||!$("repF").hidden||!$("nmF").hidden||(view()==="games"&&!$("gBack").hidden)||/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement||{}).tagName||"");
function adTick(){
  if(adFree()){adSec=0;adAsked=false;return}
  if(document.hidden||AD.on===false)return;
  adSec++;
  if(!AD.ready&&!adAsked&&adSec>AD_WAIT-40)adPrep(); // e.g. the hours without ads have just ended
  if(adSec<AD_WAIT||adAsked||!AD.ready||navigator.onLine===false||Date.now()-popAt<2e4||adBusy())return;
  adOffer();
}
$("adRow").addEventListener("click",()=>{
  if(adFree()||adWant)return;if(AD.ready)return adOffer();
  adWant=setTimeout(()=>{adWant=0;toast("અત્યારે Ad મળી નથી. થોડી વાર પછી ફરી પ્રયત્ન કરો.")},12e3);adTry=Date.now();toast("Ad આવી રહી છે…");ADW.prepare();
});
if(ADW){adRow();setInterval(adTick,1000);window.addEventListener("hashchange",adRow);document.addEventListener("visibilitychange",()=>{if(document.hidden){adHid=Date.now();return}if(adHid&&Date.now()-adHid>AD_AWAY){adSec=0;adAsked=false;adTries=0}})}

onBtn("jList",b=>{if(b.dataset.more){jMore+=JOB_PAGE;renderBharti();return}
  const j=jShown[+b.dataset.n];if(!j||!b.classList.contains("wa"))return;
  const last=j.lastTxt||(j.last?gDate(j.last):"");
  waShare(["📢 *"+j.org+" ભરતી*",j.title,j.vac?"જગ્યા: "+j.vac:"",j.qual?"લાયકાત: "+j.qual:"",last?(j.mode.includes("વોક-ઇન")?"ઇન્ટરવ્યૂ: ":"છેલ્લી તારીખ: ")+last:"",j.official?"સત્તાવાર વેબસાઇટ: "+j.official:"","","📲 પૂરી વિગત અને બીજી નવી ભરતી માટે Current With Kishan Sir એપ:"].filter((l,i)=>l||i===6).join("\n"))});
window.addEventListener("offline",()=>toast("ઇન્ટરનેટ નથી. છેલ્લે આવેલી માહિતી દેખાશે."));

onBtn("xTabs",b=>{xG=b.dataset.g;const x=$("xTabs").scrollLeft;renderExams();$("xTabs").scrollLeft=x});
onBtn("xList",b=>{const e=EX.exams.find(x=>x.id===b.dataset.id);if(!e)return;
  if(xMine(e)){S.plan.exam=S.plan.date="";delete S.plan.xid;delete S.plan.xd;save();toast("હોમ પરથી કાઢી નાખ્યું.")}else examSet(e);
  renderExams()});


/* ---------- આજનો દિવસ ----------
   din/MM.json, one file a month: {"month","days":{"MM-DD":[{t,y,n,p}]}}. t: D a day that is observed (y = since), B birthday, P death anniversary, E something that happened (y = year). No daily work: the same files serve every year. */
const DT={B:["જન્મજયંતી","#d97706",'<path d="M10 23h28v16a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z" fill="#fbbf24"/><path d="M8 22a4 4 0 0 1 4-4h24a4 4 0 0 1 4 4v3c-3 4-6 4-8 0-2 4-6 4-8 0-2 4-6 4-8 0-2 4-5 4-8 0z" fill="#fff"/><path d="M24 18v-7" stroke="#db2777" stroke-width="4" stroke-linecap="round"/><path d="M24 2c4 4 3 7 0 7s-4-3 0-7z" fill="#fde047"/>'],
P:["પુણ્યતિથિ","#7c3aed",'<path d="M5 27h38c0 9-8 14-19 14S5 36 5 27z" fill="#c2410c"/><path d="M5 27h38" stroke="#fdba74" stroke-width="4" stroke-linecap="round"/><path d="M24 4c9 9 7 19 0 19s-9-10 0-19z" fill="#fbbf24"/><path d="M24 12c4 5 3 9 0 9s-4-4 0-9z" fill="#fff7ed"/>'],
D:["મહત્વનો દિવસ","#dc2626",'<rect x="6" y="9" width="36" height="34" rx="6" fill="#fff"/><path d="M6 15a6 6 0 0 1 6-6h24a6 6 0 0 1 6 6v4H6z" fill="#ef4444"/><path d="M15 5v8M33 5v8" stroke="#fecaca" stroke-width="3.400" stroke-linecap="round"/><path d="M24 22l2.700 5.500 6 .900-4.300 4.200 1 6-5.400-2.900-5.400 2.900 1-6-4.300-4.200 6-.900z" fill="#f59e0b"/>'],
E:["ઇતિહાસમાં આજે","#0369a1",'<path d="M24 4l19 11H5z" fill="#fde68a"/><path d="M10 19v17M19 19v17M29 19v17M38 19v17" stroke="#fff" stroke-width="5" stroke-linecap="round"/><rect x="5" y="37" width="38" height="6" rx="2" fill="#fbbf24"/>']};
let DIN=cache("_din")||{},dinK="",dinO=0;
const dinIc=t=>`<svg viewBox="0 0 48 48" aria-hidden="true">${DT[t][2]}</svg>`;
const dinSub=x=>DT[x.t][0]+(x.y?x.t==="D"?" · "+x.y+" થી":" · "+x.y:"");
const dinDate=k=>pDate("2028-"+k).toLocaleDateString("gu-IN",{day:"numeric",month:"long"});
const dinStep=(k,n)=>{const d=pDate("2028-"+k);d.setDate(d.getDate()+n);return dkey(d).slice(5)};
async function dinLoad(m){
  const d=await getJSON("din/"+m+".json"),o={};if(!d||!d.days||typeof d.days!=="object")return;
  for(const k in d.days)if(/^\d\d-\d\d$/.test(k)&&Array.isArray(d.days[k])){const l=d.days[k].slice(0,3).filter(x=>x&&DT[x.t]&&str(x.n)&&Array.isArray(x.p)).map(x=>({t:x.t,y:+x.y||0,n:str(x.n),p:x.p.map(str).filter(Boolean).slice(0,5)}));if(l.length)o[k]=l}
  Object.assign(DIN,o);if(m===today().slice(5,7))cache("_din",o);
}
const dinRow=(x,i)=>`<button data-i="${i}" aria-label="${esc(x.n)}, ${dinSub(x)}"><i style="--c:${DT[x.t][1]}">${dinIc(x.t)}</i><span><b>${esc(x.n)}</b>${x.y&&x.t!=="D"?`<small>&nbsp;· ${x.y}</small>`:""}</span><svg class="ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>`;
function dinCard(){
  const k=today().slice(5),l=DIN[k]||[];$("dCard").hidden=!l.length;if(!l.length)return;
  $("dDay").textContent=+k.slice(3);$("dMon").textContent=pDate(today()).toLocaleDateString("gu-IN",{month:"short"});
  $("dRows").innerHTML=l.map(dinRow).join("");
}
function renderDin(){
  if(!dinK){dinK=today().slice(5);for(const n of[-1,8]){const m=dinStep(dinK,n).slice(0,2);if(!Object.keys(DIN).some(k=>k.startsWith(m)))dinLoad(m).then(()=>{if(view()==="din"&&Object.keys(DIN).some(k=>k.startsWith(m)))renderDin()})}}
  const l=DIN[dinK]||[],now=dinK===today().slice(5);
  $("dHead").textContent=dinDate(dinK);$("dSub").textContent=now?"આજના દિવસે જન્મેલા મહાનુભાવો, મહત્વના દિવસ અને ઐતિહાસિક ઘટનાઓ.":"આ દિવસના મહાનુભાવો, મહત્વના દિવસ અને ઐતિહાસિક ઘટનાઓ.";
  $("dNow").disabled=now;$("dPrev").disabled=!DIN[dinStep(dinK,-1)];$("dNext").disabled=!DIN[dinStep(dinK,1)];
  $("dList").innerHTML=l.map((x,i)=>`<article class="dc${i===dinO?" open":""}" style="--c:${DT[x.t][1]}"><button class="dh" data-i="${i}" aria-expanded="${i===dinO}"><i>${dinIc(x.t)}</i><span><small>${dinSub(x)}</small><b>${esc(x.n)}</b></span><svg class="ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button><div class="dt"${i===dinO?"":" hidden"}><ul>${x.p.map(p=>`<li>${esc(p)}</li>`).join("")}</ul><button class="wa" data-w="${i}">${SH}મિત્રોને મોકલો</button></div></article>`).join("")||`<p class="box">${ready?"આ દિવસની માહિતી હજુ ઉમેરાઈ નથી.":"લોડ થઈ રહ્યું છે…"}</p>`;
}
async function dinGo(n){dinK=n?dinStep(dinK,n):today().slice(5);dinO=0;renderDin();const w=dinStep(dinK,n||1);if(!DIN[w]){await dinLoad(w.slice(0,2));if(view()==="din")renderDin()}}
onBtn("dRows",b=>{dinK=today().slice(5);dinO=+b.dataset.i;location.hash="din";setTimeout(()=>{const a=$("dList").children[dinO];if(a&&dinO)a.scrollIntoView({block:"center"})},60)});
onBtn("dList",b=>{if(b.dataset.w!==undefined){const x=DIN[dinK][+b.dataset.w];return waShare("📅 *"+dinDate(dinK)+": "+x.n+"*\n"+dinSub(x)+"\n\n"+x.p.map(p=>"✅ "+p).join("\n")+"\n")}
  if(b.dataset.i===undefined)return;const i=+b.dataset.i;dinO=dinO===i?-1:i;renderDin()});
$("dPrev").addEventListener("click",()=>dinGo(-1));$("dNext").addEventListener("click",()=>dinGo(1));$("dNow").addEventListener("click",()=>dinGo(0));
window.addEventListener("hashchange",()=>{if(view()!=="din")dinK=""});

/* ---------- settings ----------
   Kept on the phone: tk_theme and tk_text (read by index.html before the first paint), S.set {timer,neg}, and the exam in S.plan (the study planner's own). */
const EXAMS=["GPSC","પોલીસ","તલાટી","ક્લાર્ક (GSSSB)","TET / TAT","SSC / Railway"];
let sOwn=false;
const setSeg=(id,v)=>{for(const b of $(id).children)b.setAttribute("aria-pressed",b.dataset.v===v)};
const stored=k=>{try{return localStorage.getItem(k)||""}catch(e){return""}};
function renderSettings(){
  $("sMe").innerHTML=S.me?`<h2>મારી માહિતી</h2>${meRow()}`:"";$("sMe").hidden=!S.me;
  const P=S.plan,own=sOwn||(!!P.exam&&!EXAMS.includes(P.exam)),n=examLeft();
  setSeg("sTheme",stored("tk_theme"));setSeg("sText",stored("tk_text"));
  $("sExam").innerHTML=EXAMS.concat("બીજી").map((x,i)=>`<button data-i="${i}" aria-pressed="${i===EXAMS.length?own:!own&&x===P.exam}">${esc(x)}</button>`).join("");
  $("sOther").hidden=!own;if(document.activeElement!==$("sName"))$("sName").value=own?P.exam:"";$("sDate").value=P.date;
  $("sLeft").textContent=n===null?"સત્તાવાર જાહેરાતમાંથી તારીખ જોઈને અહીં મૂકો.":n<0?"આ તારીખ નીકળી ગઈ છે. નવી તારીખ પસંદ કરો.":n?n+" દિવસ બાકી. હોમ પર દેખાશે.":"આજે પરીક્ષા છે. All the best!";
  $("sClear").hidden=!P.exam&&!P.date;
  $("swT").setAttribute("aria-checked",S.set.timer!==false);$("swN").setAttribute("aria-checked",S.set.neg!==false);
}
$("setBtn").addEventListener("click",e=>{if(view()==="settings"){e.preventDefault();go("home")}}); // a second tap goes back home
const keepLocal=(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(e){}};
onBtn("sTheme",b=>{const v=b.dataset.v;keepLocal("tk_theme",v);if(v)rootEl.dataset.theme=v;else delete rootEl.dataset.theme;themeShow();renderSettings()});
onBtn("sText",b=>{const v=b.dataset.v;keepLocal("tk_text",v);if(v)rootEl.dataset.text=v;else delete rootEl.dataset.text;renderSettings()});
onBtn("sExam",b=>{const i=+b.dataset.i;sOwn=i===EXAMS.length;if(sOwn){if(EXAMS.includes(S.plan.exam))S.plan.exam=""}else S.plan.exam=EXAMS[i];save();renderSettings();if(sOwn)$("sName").focus()});
$("sName").addEventListener("change",()=>{S.plan.exam=$("sName").value.replace(/\s+/g," ").trim().slice(0,40);save();renderSettings()});
$("sDate").addEventListener("change",()=>{const d=$("sDate").value;S.plan.date=isISO(d)?d:"";save();renderSettings()});
$("sClear").addEventListener("click",()=>{S.plan.exam=S.plan.date="";sOwn=false;save();renderSettings()});
for(const[id,k]of[["swT","timer"],["swN","neg"]])$(id).addEventListener("click",()=>{if(S.set[k]===false)delete S.set[k];else S.set[k]=false;save();renderSettings()});
const sureShow=on=>{$("sSure").hidden=!on;$("sReset").hidden=on};
$("sReset").addEventListener("click",()=>{sureShow(true);$("sNo").focus()});$("sNo").addEventListener("click",()=>sureShow(false));
$("sYes").addEventListener("click",()=>{S.history=[];ANS={};cache("_ans",ANS);S.wrong={};S.okq={};S.game={};defaults();save();sureShow(false);toast("પ્રગતિ ભૂંસાઈ ગઈ. નવી શરૂઆત માટે શુભેચ્છા!")});
window.addEventListener("hashchange",()=>{sOwn=false;sureShow(false)});

/* ---------- a finger shows what is new, once ----------
   For EVERY new feature add one entry at the top of COACH: the page goes dark, only the new button stays light and a finger taps it.
   id = remembered on the phone as tk_coach_<id>; el = the button on the home page; till = last day it still counts as new; page = its own page (whoever has been there is not shown it).
   On the home page, after the opening screen and any pop-up; one a visit, newest first. Counts as seen when it is closed or has run for 9 seconds. */
const COACH=[
  {id:"pdf",el:()=>PD&&document.querySelector("#home .c-pdf"),page:"pdf",till:"2027-02-28",h:"PDF હવે એપમાં જ ખૂલશે!",p:"એક વાર ખોલેલી PDF પછી ઇન્ટરનેટ વગર પણ વાંચી શકાશે. ફોનમાં ડાઉનલોડ કરવી હોય તો PDF ની ઉપરનું કેસરી બટન દબાવો."},
  {id:"syl",el:()=>document.querySelector("#home .c-syl"),page:"syllabus",till:"2027-02-05",h:"સિલેબસ હવે એપમાં!",p:"કોન્સ્ટેબલ, PSI, GPSC, CCE, તલાટી, TET, TAT જેવી 20 પરીક્ષાનો સિલેબસ અને પરીક્ષા પદ્ધતિ. ખોલવા આ બટન દબાવો."},
  {id:"gtop",el:()=>gtOn()&&document.querySelector("#home .c-games"),page:"games",till:"2027-01-31",h:"ગેમ રમો, ટોપ 3 માં આવો!",p:"દરેક ગેમમાં આ અઠવાડિયાના ટોપ 3 નાં નામ દેખાશે. સૌથી વધુ રમો અને \"હાર્ડકોર GK ગેમર\" બનો."},
  {id:"papers",el:()=>document.querySelector("#home .c-papers"),page:"papers",till:"2027-01-31",h:"જૂના પેપરો આવી ગયાં!",p:"કોન્સ્ટેબલ, PSI, TET, TAT, GPSC, તલાટી, ક્લાર્ક જેવી 23 પરીક્ષાનાં 174 પેપર. ખોલવા આ બટન દબાવો."},
  {id:"",el:()=>$("thmBtn"),round:true,seen:()=>!!stored("tk_theme"),h:"Dark mode આવી ગયું!",p:"રાત્રે આરામથી વાંચવા અહીં ઉપર 🌙 દબાવો. ફરી દબાવો એટલે Light mode."}];
const coachKey=c=>"tk_coach"+(c.id?"_"+c.id:""),coachNext=()=>COACH.find(c=>stored(coachKey(c))!=="1"&&!(c.seen&&c.seen())&&!(c.till&&today()>c.till)&&c.el());
let coachT=null,coachNow=null,coachOver=false;
function coachEnd(seen){
  if(!coachNow)return;const c=coachNow,shown=!$("coach").hidden;clearTimeout(coachT);coachNow=null;$("coach").hidden=true;if(shown)popAt=Date.now();
  if(seen){coachOver=true;keepLocal(coachKey(c),"1")}else setTimeout(coachTry,1500);
}
function coachPlace(){
  const c=coachNow,q=s=>$("coach").querySelector(s),r=c.el().getBoundingClientRect(),h=q(".hole"),f=q(".hand"),x=r.left+r.width/2,y=r.top+r.height/2,g=c.round?6:5,s=q(".say");
  h.style.cssText=`left:${r.left-g}px;top:${r.top-g}px;width:${r.width+2*g}px;height:${r.height+2*g}px`;
  f.style.left=(c.round?x-26:r.right-r.width*.3-26)+"px";f.style.top=(c.round?y+12:r.bottom-24)+"px";f.style.setProperty("--fx",innerWidth/2-x-10+"px");f.style.setProperty("--fy",(c.round?innerHeight*.62-y:Math.max(60,innerHeight-r.bottom-30))+"px");
  s.style.right=(c.round?14:Math.max(14,innerWidth-r.left-45-s.offsetWidth))+"px";
  s.style.top=(c.round||r.top<s.offsetHeight+24?r.bottom+(c.round?80:60):r.top-s.offsetHeight-20)+"px";
}
const coachSee=()=>{const up=coachNow.el().getBoundingClientRect().bottom-innerHeight*.78;if(up>1)window.scrollBy(0,up)}; // the button must be in sight
/* while it shows: on a slow phone the page may still move (boxes above that come later) */
function coachKeep(y){if(!coachNow||$("coach").hidden)return;const t=Math.round(coachNow.el().getBoundingClientRect().top);if(t!==y){coachSee();coachPlace()}setTimeout(coachKeep,300,Math.round(coachNow.el().getBoundingClientRect().top))}
function coachTry(){
  if(coachNow||coachOver||!coachNext())return;
  if(view()!=="home"||Q||document.hidden||!$("pop").hidden||!$("errF").hidden||!$("repF").hidden||!$("nmF").hidden||scrollY>30||Date.now()-popAt<1200)return void setTimeout(coachTry,900);
  const c=coachNow=coachNext(),r=c.el().getBoundingClientRect(),up=r.bottom-innerHeight*.78;
  if(up>0)window.scrollTo({top:up,behavior:"smooth"});
  coachT=setTimeout(()=>{
    if(!$("pop").hidden||view()!=="home")return coachEnd(false);
    $("coT").textContent=c.h;$("coP").textContent=c.p;$("coach").classList.toggle("sq",!c.round);
    $("coach").hidden=false;coachSee();coachPlace();setTimeout(coachKeep,300);popAt=Date.now()+9e3;coachT=setTimeout(()=>coachEnd(true),9e3); // other pop-ups wait
  },up>0?700:0);
}
$("coach").addEventListener("click",e=>{
  if(!coachNow)return;const b=coachNow.el(),r=b.getBoundingClientRect(),on=!e.target.closest(".say")&&e.clientX>=r.left-8&&e.clientX<=r.right+8&&e.clientY>=r.top-8&&e.clientY<=r.bottom+8;
  if(!on&&e.target.closest(".say")&&!e.target.closest("button"))return;
  coachEnd(true);if(on)b.click();
});
$("coach").addEventListener("touchmove",e=>e.preventDefault(),{passive:false});
for(const v of["resize","scroll"])window.addEventListener(v,()=>{
  if(!coachNow||$("coach").hidden)return;
  if(v==="resize")coachSee(); // the banner has come
  coachPlace();
});
const coachBeen=()=>{const c=COACH.find(c=>c.page===view());if(c)keepLocal(coachKey(c),"1")};
window.addEventListener("hashchange",()=>{coachBeen();coachEnd(false)});coachBeen();
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("coach").hidden)coachEnd(true)});
afterSplash(()=>setTimeout(coachTry,2200));

/* ---------- social media ---------- */
const SOC={
  whatsapp:["#16a34a","#22c55e","#0a6b3c",'<path d="M4 20l1.4-4.2A8 8 0 1 1 8.3 18.7z"/><path d="M9 10.5c.5 1.6 1.9 3 3.5 3.5"/>'],
  telegram:["#0369a1","#38bdf8","#075985",'<path d="M21 4L3 11l6 2.2L11 20l3.2-4.4L19 19z"/><path d="M9 13.2L21 4"/>'],
  instagram:["#7c3aed","#f43f5e","#5b21b6",'<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.6"/><path d="M16.8 7.2h.01"/>'],
  youtube:["#b91c1c","#f43f5e","#7f1d1d",'<rect x="3" y="6" width="18" height="12" rx="4"/><path d="M10.5 9.5v5l4-2.5z"/>'],
  facebook:["#1e3a8a","#3b82f6","#172554",'<circle cx="9" cy="9" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="10" r="2.3"/><path d="M16 14.6a4.5 4.5 0 0 1 4.8 4.4"/>'],
  app:["#c2410c","#f59e0b","#7c2d12",'<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M12 8v6M9.5 11.5L12 14l2.5-2.5M10.5 18h3"/>']};
function renderSocial(){
  $("socList").innerHTML=(Array.isArray(TK.social)?TK.social:[]).filter(s=>s&&s.name&&/^https:\/\//.test(s.url||"")).map(s=>{const k=SOC[s.kind]||SOC.app;
    return`<a class="soc" style="--g1:${k[0]};--g2:${k[1]};--edge:${k[2]}" href="${esc(s.url)}" target="_blank" rel="noopener"><i><svg viewBox="0 0 24 24" aria-hidden="true">${k[3]}</svg></i><div><b>${esc(s.name)}</b><span>${esc(s.sub||"")}</span></div><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a>`}).join("");
}

/* ---------- a test that all students take together: LRD mock test, મહા ટેસ્ટ ----------
   All get the same questions at the same time; after the result time each one sees the rank in Gujarat.
   maha/config.json switches it on: {on, api and api2: addresses of the server, demo, events:[{id, title, sub: small line under the title, theme: "police" (constable), "bus" (conductor), "tet" (teacher) or "helper" (GSRTC helper) = its own colours and picture, start, min, res: minutes after the start when the result opens, n, parts:[{name,n,subs:[[name,n]]}], pass: % needed in every part, neg: 0 = no negative marks, cut: [[who, marks, %]] = pass mark of the whole paper, topics}]}.
   Nothing is shown while the file is missing, "on" is false, or there is neither a server nor "demo". demo = private preview: sample numbers, always labelled so.
   The phone marks the test. It sends only the number of right and wrong answers of each part and a random number kept on the phone (so that one phone counts once), the name, shown to everybody only for ranks 1 to 3 (event.hide = [id] hides one), and the district, counted and shown beside the names of ranks 1 to 3. No mobile number, no login.
   Questions come early but locked (maha/<id>.json, made by tools/make_event.py); the server gives the key from the start. */
let MC=null,mhOff=0,mhDemo=0,mhT=null,mhPh="",mhSending=false,mhAsking=false;const MQ={},MF={};
const MIN=6e4,IST=330*MIN,DAY=864e5,mhNow=()=>Date.now()+mhOff+mhDemo,mhNum=n=>Number(n).toLocaleString("en-IN");
const mhState=()=>{const m=S.maha=S.maha&&typeof S.maha==="object"?S.maha:{};if(!m.u)m.u=[...crypto.getRandomValues(new Uint8Array(12))].map(x=>x.toString(16).padStart(2,"0")).join("");m.t=m.t||{};return m};
const mhMine=id=>mhState().t[id],mhEv=id=>MC.events.find(e=>e.id===id)||MC.papers.find(e=>e.id===id)||(mhMine(id)||{}).ev;
/* The home page shows a test from 6 in the morning of its day until 8 in the morning after its result; then the next test counts. Two tests on one day: the second one takes over 90 minutes before its start */
const mhDay=t=>Math.floor((t+IST)/DAY)*DAY-IST,mhEnd=e=>{const m=mhDay(e.s+e.res*MIN)+DAY+480*MIN,n=Math.min(...MC.events.filter(x=>x.s>e.s).map(x=>x.s))-90*MIN;return n<m?Math.max(n,e.s+(e.res+30)*MIN):m};
const mhId=()=>(MC.events.find(e=>mhNow()<mhEnd(e))||MC.events[MC.events.length-1]).id;
const mhOn=()=>!!MC,mhShow=()=>{if(!MC)return false;const e=mhEv(mhId()),t=mhNow();return t>=mhDay(e.s)+360*MIN&&t<mhEnd(e)&&!mhNo(e.id)};
/* "હું આપીશ" / "મારે આપવાની નથી" under the home card, answered once for every test and kept on the phone only: w = {id: 1 or 0}. After "no" the card stays away
   from the home page, and only the Mock Test section has a button to bring it back; whoever takes that test after all sees the card again */
const mhW=()=>{const m=mhState();return m.w=m.w&&typeof m.w==="object"?m.w:{}},mhNo=id=>mhW()[id]===0&&!mhMine(id);
let mhLateAt=0;
/* ranks 1 to 3 with names, the same on every phone: tp = {id, l: [[rank, students with these marks, marks, [[name, id]]]]} */
const mhTop3=id=>{const t=mhState().tp;return t&&t.id===id?t.l:null};
const mhNeedTop=id=>!mhTop3(id)&&(mhShow()||view()==="maha")&&mhNow()<mhEv(id).s+30*DAY;
function mhTopOf(d,n){const l=[];if(!Array.isArray(d.top)||!d.top.length)return l;for(let k=d.h.length-1,up=0;k>=0&&up<3;k--)if(d.h[k]){l.push([up+1,d.h[k],(k-n)/4,d.top.filter(x=>x[0]===k).map(x=>[str(x[1]),str(x[2]),Number.isInteger(x[3])?x[3]:-1])]);up+=d.h[k]}return l}
function mhPod(id){
  const l=mhTop3(id)||[],e=mhEv(id),t=mhMine(id),hide=Array.isArray(e.hide)?e.hide:[];if(!l.length)return"";
  /* every name on a line of its own with its district, and the student's own rank below the first three */
  const who=(n,d)=>esc(n)+(DIST[d]?` <small>(${DIST[d]})</small>`:""),me=t&&t.r?t.r.rank:0,own=me&&!(t.sent===1&&l.some(x=>x[0]===me));
  return`<div class="mh3" role="list">${l.map(([r,c,m,nm])=>{const a=nm.filter(x=>x[0]&&!hide.includes(x[1])).map(x=>who(x[0],x[2])).slice(0,5),I=t&&t.sent===1&&me===r,z=c-a.length;
    if(z>0)a.push(a.length?`<small>+ બીજા ${mhNum(z)}</small>`:`<small>${c>1?mhNum(c)+" વિદ્યાર્થી":"નામ લખ્યું નથી"}</small>`);
    return`<div role="listitem" class="r${r}${I?" me":""}"><i>${r}</i><b>${a.map(x=>`<u>${x}</u>`).join("")}<span>${fmt(m)} ગુણ${I?"<em>તમે</em>":""}</span></b></div>`}).join("")}${own?`<div role="listitem" class="own"><i>${mhNum(me)}</i><b><u>${S.me?who(S.me.n,S.me.d):"તમારો ક્રમ"}</u><span>${fmt(t.c-t.w*mhNeg(e))} ગુણ<em>તમે</em></span></b></div>`:""}</div>`;
}
/* an earlier test of this phone whose marks or rank have not come yet: the app was closed until the next morning */
const mhLate=id=>Object.keys(mhState().t).find(k=>{const t=mhMine(k),e=mhEv(k);return k!==id&&e&&e.s&&mhPhase(k)==="done"&&mhNow()<e.s+30*DAY&&!t.busy&&!(t.done&&t.r)});
function mhPhase(id){const e=mhEv(id),t=mhNow()-e.s;return t<0?"pre":t<e.min*MIN?"live":t<e.res*MIN?"wait":"done"}
const mhTo=(id,p)=>{const e=mhEv(id);return e.s+(p==="pre"?0:p==="live"?e.min:e.res)*MIN-mhNow()};
const mhDate=e=>new Date(e.s+IST).toLocaleDateString("gu-IN",{day:"numeric",month:"long",timeZone:"UTC"}),mhWeek=e=>new Date(e.s+IST).toLocaleDateString("gu-IN",{weekday:"long",timeZone:"UTC"});
const mhAt=(e,m)=>{const d=new Date(e.s+m*MIN+IST),h=d.getUTCHours();return(h<12?"સવારે ":h<16?"બપોરે ":h<20?"સાંજે ":"રાત્રે ")+((h+11)%12+1)+":"+String(d.getUTCMinutes()).padStart(2,"0")};
const mhTill=e=>{const a=mhAt(e,0).split(" "),b=mhAt(e,e.min).split(" ");return a[0]===b[0]?b[1]:b.join(" ")}; // રાત્રે 9:00 થી 10:00
const mhClock=t=>{t=Math.max(0,Math.ceil(t/1000));return new Date((t%86400)*1000).toISOString().slice(t%86400<3600?14:11,19)};
const mhBoxes=id=>`<div class="mht" role="timer" data-k="${id}">${["દિવસ","કલાક","મિનિટ","સેકન્ડ"].map(n=>`<div><b></b><span>${n}</span></div>`).join("")}</div>`;
const mhAr='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',mhMap=`<svg class="mhmap" viewBox="0 0 96 80" aria-hidden="true"><path d="M76.6 63.6L77.5 61.9L81.5 64.5L84.4 60.2L83.6 58.8L83 57.8L82.4 57.6L82.3 57.3L81.4 56.5L84.4 53.1L85 49.7L82.8 49.7L84.4 44.2L86.6 42L87 35.7L86.1 33.6L90.8 32.3L92 29.5L88.8 23.7L85 21.7L82.8 19.9L79.7 19.7L80.2 16.8L75.8 14.1L76.2 12.3L70.1 5.1L57.4 0.3L54 1.1L48.5 0L45.8 1L43.2 0.1L41.4 1.3L41.4 5L38.8 7.3L35.3 6.8L35.4 4.1L28.6 6.1L27.4 8.1L23.1 8.1L21.1 6.1L15.3 7L9.1 6.1L8.9 11.3L2.9 11.3L1 12.8L0 17.1L2.4 17.5L5.9 21L7.1 23.9L14.4 28.5L21.9 29.8L28.2 27.8L31.6 23.2L37.1 24.7L34.3 27.6L32.8 28.1L28.9 33.6L23.5 35.7L17.4 37.3L12.6 35.4L12 38.6L15.6 42.9L18.3 44L17.9 44.9L22.8 49.5L26.8 54.2L30.5 57.9L33.5 60.1L39.1 62.6L44.6 60.9L51.4 57.8L57.8 54.7L57.7 53.1L60.6 48.1L59 46.1L59.7 42.3L61.6 37.3L69.9 37.7L68.8 38.9L64.4 39.4L63.5 43.1L64 46.4L66.8 50.4L64.8 52.9L65.2 56.2L67.1 56.8L68.6 61.6L69 66.1L74.3 71.3L76.8 70.2Z"/></svg>`;
async function mhBoot(){
  const c=await getJSON("maha/config.json");
  if(c&&location.hostname==="current.teachingkishan.com")c.demo=false; // sample numbers never on the real site
  if(!c||c.on!==true||!Array.isArray(c.events)||!(c.demo===true||/^https:\/\//.test(c.api||"")))return;
  c.events=c.events.filter(e=>{e.s=Date.parse(e.start);e.parts=Array.isArray(e.parts)?e.parts:[];return e.s&&e.id&&e.n>0&&e.min>0&&e.res>e.min}).sort((a,b)=>a.s-b.s);if(!c.events.length)return;
  c.papers=(Array.isArray(c.mocks)?c.mocks:[]).flatMap(g=>Array.isArray(g.papers)?g.papers:[]).filter(e=>e.id&&e.n>0&&e.min>0);for(const e of c.papers){e.s=0;e.parts=Array.isArray(e.parts)?e.parts:[]}
  // the phone's clock may be wrong: the web server's clock decides
  if(c.demo!==true)try{const r=await fetch(BASE()+"maha/config.json?t="+Date.now(),{method:"HEAD",cache:"no-store"}),d=Date.parse(r.headers.get("date")||"");if(d&&Math.abs(d-Date.now())>15e3)mhOff=d-Date.now()}catch(e){}
  MC=c;repOn();meSend();mhState();mhTick();clearInterval(mhT);mhT=setInterval(mhTick,1000);if(!Q&&/^(home|maha|test|syllabus)$/.test(view()))RENDER[view()]();if(view()==="games"){gtDraw();gtLoad()}
}
function mhTick(){
  if(!mhOn())return;const id=mhId(),p=mhPhase(id),t=mhMine(id),k=id+p+mhShow()+(t?[t.done,t.sent,!!t.r].join():"")+!!mhTop3(id);
  if(!Q&&p!=="pre"&&p!=="live"&&t&&!t.done&&!t.busy)mhSweep(id);
  if(t&&t.done&&!t.sent)mhSend(id);
  if(p==="done"&&!Q&&!mhAsking&&(t&&t.done&&!t.r||mhNeedTop(id)))mhResult(id);
  const o=Q||Date.now()<mhLateAt?0:mhLate(id);if(o){mhLateAt=Date.now()+15e3;const x=mhMine(o);if(!x.done)mhSweep(o);else if(!x.sent)mhSend(o);else if(!mhAsking&&p!=="done")mhResult(o)}
  if(k!==mhPh){mhPh=k;if(!Q&&/^(home|maha|test)$/.test(view()))return view()==="home"?mhHome():RENDER[view()]()}
  const ms=mhTo(id,p);
  for(const b of document.querySelectorAll("main:not([hidden]) .mht")){const s=Math.max(0,Math.ceil(mhTo(b.dataset.k,"pre")/1000)),v=[Math.floor(s/86400),Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60];[...b.querySelectorAll("b")].forEach((e,i)=>{const x=i?String(v[i]).padStart(2,"0"):String(v[i]);if(e.textContent!==x)e.textContent=x})}
  for(const e of document.querySelectorAll("main:not([hidden]) .mhs"))e.textContent=mhClock(ms);
}
/* the card: on the home page, and at the top of its own page */
const mhPic={police:["pol","police.svg"],bus:["pol bus","conductor.svg"],tet:["pol bus tet","teacher.svg"],helper:["pol bus help","helper.svg"]},mhSkin=id=>(mhPic[mhEv(id).theme]||[""])[0]; // theme: [class of the card, picture in maha/]
const mhFace=(e,x)=>mhPic[e.theme]?`<div class="mhw"><div>${x}</div><span class="mhf"><img src="${BASE()}maha/${mhPic[e.theme][1]}" alt="" width="126" height="143"></span></div>`:x;
/* the big start button: on the home page the whole card is the link */
const mhGo=(x,home)=>{const T=home?"span":"button";return`<${T} class="mhgo"${home?"":' data-a="start"'}><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z"/></svg></i><b>${x}</b>${mhAr}</${T}>`};
function mhCard(id,home){
  const e=mhEv(id),p=mhPhase(id),t=mhMine(id),kick=(x,dot)=>`<span class="mhk">${dot?"<i></i>":""}<span>${x}</span></span>`,more=x=>home?`<div class="mhm"><span>${x}</span>${mhAr}</div>`:"",H=home?"span":"h2",T=x=>`<${H} class="h2">${x}</${H}>`,name=esc(e.title),sub=e.sub?`<p class="mhu">${esc(e.sub)}</p>`:"",
    top=(a,b)=>mhFace(e,a+b+sub);
  if(p==="pre")return top(kick(mhDate(e)+", "+mhWeek(e)+(mhPic[e.theme]?"<br>":" · ")+mhAt(e,0)+" થી "+mhTill(e)),T(name))+`<p><span class="mhl1">આખું ગુજરાત એકસાથે આપશે. </span>જાણો ગુજરાતમાં તમારો રેન્ક.</p>`+mhBoxes(id)+more(e.n+" પ્રશ્ન · "+e.min+" મિનિટ · Free");
  if(p==="live"&&!(t&&t.done))return top(kick("અત્યારે ચાલુ છે",1),T(name))+`<p>આખું ગુજરાત અત્યારે ટેસ્ટ આપી રહ્યું છે.</p><div class="mhr mhn"><b class="mhs"></b><span>બાકી</span></div>`+mhGo(t?"ટેસ્ટ ચાલુ રાખો":"ટેસ્ટ શરૂ કરો",home);
  if(p==="live"||p==="wait")return kick(name+" · "+(t&&t.done?"તમારી ટેસ્ટ જમા થઈ ગઈ":"સમય પૂરો થયો"))+T(t&&t.done?"ગુજરાતમાં તમારો રેન્ક "+mhAt(e,e.res)+" વાગ્યે":"પરિણામ "+mhAt(e,e.res)+" વાગ્યે")+(p==="wait"?`<p>પરિણામ આવવામાં <b class="mhs"></b> બાકી</p>`:`<p>બધા વિદ્યાર્થીઓની ટેસ્ટ પૂરી થાય પછી રેન્ક ગણાશે.</p>`)+more("વિગત જુઓ");
  if(t&&t.r)return kick(name+" · "+mhDate(e))+T("ગુજરાતમાં તમારો રેન્ક")+`<div class="mhr"><b>${mhNum(t.r.rank)}</b><span>${mhNum(t.r.n)} વિદ્યાર્થીઓમાંથી</span></div>`+(t.r.pct?`<span class="mhp">તમે ${t.r.pct}% વિદ્યાર્થીઓથી આગળ</span>`:"")+(home?mhPod(id):"")+more("પૂરું પરિણામ જુઓ");
  if(t&&t.done)return kick(name+" · "+mhDate(e))+T("ગુજરાતનો રેન્ક ગણાઈ રહ્યો છે…")+`<p>ઇન્ટરનેટ ચાલુ રાખો, રેન્ક થોડી વારમાં દેખાશે.</p>`+(home?mhPod(id):"")+more("તમારા ગુણ જુઓ");
  return kick(name+" · "+mhDate(e))+T((mhTop3(id)||[]).length?"ગુજરાતમાં પહેલા 3":"ટેસ્ટ પૂરી થઈ")+(home?mhPod(id):"")+`<p>રહી ગયા હો તો પ્રેક્ટિસ માટે આપી શકો છો.</p>`+more("પ્રેક્ટિસ માટે આ ટેસ્ટ આપો");
}
function mhAsk(){
  const a=$("mhAsk"),id=mhOn()?mhId():"",p=id&&mhPhase(id),yes='<button data-a="1" class="y"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.500 4.500L19 7.500"/></svg>હું આપીશ</button>',no='<button data-a="0" class="n">મારે આપવાની નથી</button>';
  const x=!id?"":mhShow()&&!mhMine(id)&&mhW()[id]==null?p==="pre"?yes+no:p==="live"?no:"":"";
  a.hidden=!x;a.className=x?mhSkin(id):"";if(a.innerHTML!==x)a.innerHTML=x;
}
$("mhAsk").addEventListener("click",ev=>{const b=ev.target.closest("button");if(!b||!mhOn())return;const id=mhId(),a=b.dataset.a;mhW()[id]=+a;save();
  toast(a==="1"?"સરસ! ટેસ્ટ શરૂ થાય એટલે અહીંથી જ આપજો.":"આ ટેસ્ટ હવે મોક ટેસ્ટ વિભાગમાં મળશે.");mhHome()});
/* another live test later on the same day: one line under the card, which leads to its tab */
function mhSecond(){
  const a=$("mhNext"),id=mhOn()?mhId():"",e=id&&mhEv(id),t=id&&mhNow(),x=id&&t>=mhDay(e.s)+360*MIN&&MC.events.find(o=>o.s>e.s&&o.s>t&&mhDay(o.s)===mhDay(t)&&!mhNo(o.id)),g=x&&mkAll().find(g=>g.tests.includes(x.id));
  a.hidden=!g;if(!g)return;a.className=mhSkin(x.id);a.href="#test/"+mkKey(g);
  a.innerHTML=(mhPic[x.theme]?`<img src="${BASE()}maha/${mhPic[x.theme][1]}" alt="" width="46" height="52">`:"")+`<span><small>આજે ${mhAt(x,0)} વાગ્યે LIVE</small><b>${esc(x.title)}</b></span>${mhAr}`;
}
function mhHome(){const e=$("mhHome");mhAsk();mhSecond();e.hidden=!mhShow();if(e.hidden)return;e.className="mhc "+mhSkin(mhId());e.innerHTML=mhMap+mhCard(mhId(),true);mhPh="";mhTickSoon()}
const mhTickSoon=()=>{const id=mhId(),t=mhMine(id);mhPh=id+mhPhase(id)+mhShow()+(t?[t.done,t.sent,!!t.r].join():"")+!!mhTop3(id);mhTick()};
/* neg: 0 in the event = an exam without negative marks (TET): four options, a wrong answer costs nothing. cut: [[who, marks, %]] = the pass mark of the whole paper */
const mhNeg=e=>e&&e.neg===0?0:NEG,mhNegBox=e=>mhNeg(e)?`<div><b>−0.25</b><span>ખોટો જવાબ</span></div>`:`<div><b>0</b><span>ખોટો જવાબ</span></div>`;
const mhCut=(e,v)=>(Array.isArray(e.cut)?e.cut:[]).map(([w,m,p])=>`<div class="mhq"><div><b>${esc(w)}: ${m} ગુણ</b><span>પાસ થવા ${p}% જોઈએ</span></div>${v==null?"":`<i class="${v>=m?"y":"n"}">${v>=m?"પાસ":"બાકી"}</i>`}</div>`).join("");
const mhMark=([c,w])=>c-w*NEG,mhNeed=(e,x)=>(e.pass||0)*x.n/100;
const mhPart=(e,v)=>e.parts.map((q,i)=>{const y=v[i]>=mhNeed(e,q);return`<div class="mhq"><div><b>${esc(q.name)}: ${fmt(v[i])} / ${q.n}</b><span>પાસ થવા ${fmt(mhNeed(e,q))} ગુણ જોઈએ (${e.pass}%)</span></div><i class="${y?"y":"n"}">${y?"પાસ":"નાપાસ"}</i></div>`}).join("");
function mhRes(id){
  const e=mhEv(id),x=mhMine(id),m=x.r||{h:[]},mx=Math.max(1,...m.h),need=e.pass&&e.parts.length,ok=need&&e.parts.every((q,i)=>mhMark(x.p[i])>=mhNeed(e,q));
  return`<div class="mhg"><div><b>${fmt(x.c-x.w*mhNeg(e))}</b><span>તમારા ગુણ</span></div><div><b>${x.c}</b><span>સાચા</span></div><div><b>${x.w}</b><span>ખોટા</span></div><div><b>${e.n-x.c-x.w}</b><span>બાકી રાખ્યા</span></div></div>
  ${need?`<div class="box" style="margin-top:14px;padding-block:6px">${mhPart(e,x.p.map(mhMark))}<p class="small" style="margin:6px 0 8px">${ok?"તમે બંને Part માં પાસ છો.":"મુખ્ય પરીક્ષામાં બંને Part માં અલગ અલગ "+e.pass+"% જરૂરી છે."}${m.pass>=0&&m.n>=100?" બંને Part માં પાસ થનાર કુલ વિદ્યાર્થી: <b>"+mhNum(m.pass)+"</b>":""}</p></div>`:e.cut?`<div class="box" style="margin-top:14px;padding-block:6px">${mhCut(e,x.c-x.w*mhNeg(e))}</div>`:""}
  <div class="row">${x.r?`<button class="wa" data-a="share" data-k="${id}">${SH}WhatsApp પર મોકલો</button>`:""}<button class="ghost" data-a="rev" data-k="${id}">જવાબ અને સમજૂતી</button></div>
  ${(x.sb||[]).length>1?`<h2>વિષયવાર તમારું પરિણામ</h2><div class="box">${x.sb.map(([n,c,k])=>`<div class="sb"><span>${esc(n)}</span><div class="bar"><i style="width:${c/k*100}%"></i></div><b>${c}/${k}</b></div>`).join("")}</div>`:""}`+(x.r?`
  <h2>ગુજરાતનું પરિણામ</h2><div class="box"><p class="small" style="margin:0">સૌથી વધુ ગુણ <b>${fmt(m.top)}</b> · સરેરાશ ગુણ <b>${fmt(m.avg)}</b> · કુલ ગુણ ${e.n}</p><div class="mhb" role="img" aria-label="ગુણ પ્રમાણે વિદ્યાર્થીઓ">${m.h.map((v,i)=>`<i class="${i===m.me?"me":""}" style="height:${Math.round(v/mx*100)}%"></i>`).join("")}</div><div class="mhx">${[0,1,2,3,4,5].map(i=>`<span>${e.n/5*i}</span>`).join("")}</div><p class="small" style="margin:8px 0 0">કેટલા ગુણ પર કેટલા વિદ્યાર્થી છે. તમે કેસરી ભાગમાં છો.</p></div>`:"")+(x.sent===-1&&x.r?'<p class="note">તમારા ગુણ સમયસર પહોંચ્યા નહોતા, એટલે ગણતરીમાં નથી. ઉપરનો રેન્ક તમારા ગુણ પ્રમાણે છે.</p>':"");
}
function renderMaha(){
  if(!mhOn()){$("mhTop").innerHTML="";$("mhBody").innerHTML='<p class="box" style="margin-top:14px">અત્યારે કોઈ ટેસ્ટ નથી.</p>';return}
  const id=mhId(),e=mhEv(id),p=mhPhase(id),t=mhMine(id),old=Object.keys(mhState().t).filter(k=>k!==id&&mhMine(k).r&&mhMine(k).p&&mhEv(k)).sort((a,b)=>mhEv(a).s-mhEv(b).s).pop();
  $("mhTop").innerHTML=(MC.demo?`<div class="mhd"><b>ખાનગી preview: કયો સમય જોવો છે? (વિદ્યાર્થીઓના આંકડા નમૂનાના છે)</b><div>${[["","સાચો સમય"],["pre","શરૂ થવાની 10 સેકન્ડ પહેલાં"],["live","ટેસ્ટ ચાલુ"],["wait","પરિણામની રાહ"],["done","પરિણામ"]].map(([k,n])=>`<button data-a="demo" data-k="${k}" aria-pressed="${(MC.dk||"")===k}">${n}</button>`).join("")}</div></div>`:"")+`<section class="mhc ${mhSkin(id)}">${mhMap}${mhCard(id)}</section>`;
  let b="";
  if(p==="done"&&mhPod(id))b+=`<section class="box mh3b"><h2>પહેલા 3 રેન્ક</h2>${mhPod(id)}</section>`;
  if(p==="done"&&t&&t.done)b+=mhRes(id);
  if(p==="done"&&!(t&&t.done))b+='<button class="go" data-a="prac" style="margin-top:16px">પ્રેક્ટિસ માટે આ ટેસ્ટ આપો</button><p class="small" style="text-align:center">પ્રેક્ટિસમાં રેન્ક આવતો નથી.</p>';
  if((p==="live"||p==="wait")&&t&&t.done)b+=`<p class="note">${t.sent===1?"તમારા ગુણ મોકલાઈ ગયા છે.":t.sent===-1?"તમારા ગુણ સમયસર મોકલી શકાયા નથી.":"તમારા ગુણ મોકલાઈ રહ્યા છે. ઇન્ટરનેટ ચાલુ રાખો."} સાચા જવાબ પણ પરિણામ સાથે દેખાશે.</p>`;
  if(p==="pre"||p==="live"&&!(t&&t.done))b+=meRow("પહેલા 3 રેન્કમાં આવો તો આ નામ અને જિલ્લો બધાને દેખાશે.")+`<div class="mhg"><div><b>${e.n}</b><span>પ્રશ્ન</span></div><div><b>${e.min}</b><span>મિનિટ</span></div><div><b>+1</b><span>સાચો જવાબ</span></div>${mhNegBox(e)}</div>
    <h2>કેવી રીતે આપવી?</h2><ul class="mhl"><li>${mhWeek(e)}ે ${mhAt(e,0)} વાગ્યે એપ ખોલો અને "ટેસ્ટ શરૂ કરો" દબાવો.</li><li>ટેસ્ટ બધા માટે ${mhAt(e,e.min)} વાગ્યે પૂરી થશે. મોડા આવશો તો ઓછો સમય મળશે.</li><li>એપ બંધ થઈ જાય તો ચિંતા નહીં, જવાબ સચવાયેલા રહે છે. ફરી ખોલીને "ટેસ્ટ ચાલુ રાખો" દબાવો.</li><li>${mhAt(e,e.res)} વાગ્યે ગુજરાતમાં તમારો રેન્ક, સાચા જવાબ અને સમજૂતી દેખાશે.</li><li>પહેલા 3 રેન્કવાળાનાં નામ અને જિલ્લો બધાના ફોનમાં દેખાશે.</li><li>એક ફોનથી એક જ વાર ટેસ્ટ આપી શકાશે. સરખા ગુણવાળાનો રેન્ક સરખો ગણાશે.</li></ul>
    <h2>શું પૂછાશે?</h2><div class="box">${e.parts.map(q=>`<div class="mhq"><div><b>${esc(q.name)} · ${q.n} ગુણ</b>${(q.subs||[]).map(([n,k])=>`<span>${esc(n)}: ${k} પ્રશ્ન</span>`).join("")}</div></div>`).join("")}${e.topics?esc(e.topics):""}${e.pass&&e.parts.length?`<p class="small" style="margin:8px 0 0">દરેક Part માં ઓછામાં ઓછા ${e.pass}% ગુણ જરૂરી: ${e.parts.map(q=>esc(q.name)+" માં "+fmt(mhNeed(e,q))).join(", ")}.</p>`:""}</div>${e.cut?`<h2>પાસ થવા કેટલા ગુણ?</h2><div class="box">${mhCut(e)}</div>`:""}
    <p class="small" style="margin-top:14px">આ પ્રેક્ટિસ માટેની ટેસ્ટ છે, સત્તાવાર પરીક્ષા નથી. મોબાઇલ નંબર કે login માંગતા નથી. રેન્ક એપમાં ટેસ્ટ આપનાર વિદ્યાર્થીઓમાં ગણાય છે. ફક્ત સાચા-ખોટા જવાબની સંખ્યા, ફોનમાં બનેલો એક random નંબર, તમારું નામ અને જિલ્લો મોકલાય છે. નામ અને જિલ્લો પહેલા 3 રેન્કમાં હોય તો જ બીજાને દેખાય છે.</p>`;
  if(p!=="done"&&old)b+=`<h2>${esc(mhEv(old).title)}: તમારું પરિણામ</h2><section class="mhc"><span class="mhk">ગુજરાતમાં તમારો રેન્ક</span><div class="mhr"><b>${mhNum(mhMine(old).r.rank)}</b><span>${mhNum(mhMine(old).r.n)} વિદ્યાર્થીઓમાંથી</span></div>${mhMine(old).r.pct?`<span class="mhp">તમે ${mhMine(old).r.pct}% વિદ્યાર્થીઓથી આગળ</span>`:""}</section><div class="row"><button class="ghost" data-a="rev" data-k="${old}">જવાબ અને સમજૂતી</button></div>`;
  $("mhBody").innerHTML=b;mhTickSoon();if(p==="pre"&&mhTo(id,p)<20*MIN)mhFile(id); // the locked file comes before the crowd
}
/* ---------- questions ---------- */
const mhB=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const mhFile=id=>MF[id]||(MF[id]=getJSON("maha/"+(MC.demo&&!MC.papers.some(e=>e.id===id)?"demo":id)+".json").then(f=>{if(!f)delete MF[id];return f}));
async function mhLoad(id){
  if(MQ[id])return MQ[id];let L=null;
  if(!MC.demo)try{const k=JSON.parse(localStorage.getItem("tk_mq")||"null");if(k&&k.id===id)L=k.L}catch(e){} // opened once: a restart needs no internet
  if(!L){
    const f=await mhFile(id);if(!f)return null;if(f.q)L=f;
    else try{ // locked: the key comes from the server, not before the start
      let r;for(let i=0;i<4;i++){r=await mhFetch("/key?id="+id+"&k="+encodeURIComponent(f.k)).catch(()=>null);if(r&&r.ok)break;await new Promise(z=>setTimeout(z,900+Math.random()*1200))}
      const k=await crypto.subtle.importKey("raw",mhB((await r.json()).key),"AES-GCM",false,["decrypt"]);
      L=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:mhB(f.iv)},k,mhB(f.d))));
      try{localStorage.setItem("tk_mq",JSON.stringify({id,L}))}catch(e){}
    }catch(e){return null}
  }
  if(!L||!Array.isArray(L.q)||L.q.length!==mhEv(id).n)return null;const g=L.g||{};
  return MQ[id]=L.q.map(q=>({sub:str(q[4]),q:str(q[0]),options:q[1].map(str),answer:+q[2],exp:str(q[3]),...(q[5]&&g[q[5]]?{grp:g[q[5]]}:{})}));
}
let mhBusy=false;
async function mhStart(){
  if(mhBusy)return;const id=mhId(),e=mhEv(id);if(mhPhase(id)!=="live"||(mhMine(id)||{}).done)return renderMaha();
  mhBusy=true;const w=setTimeout(()=>toast("પ્રશ્નો ખૂલી રહ્યા છે…"),700),qs=await mhLoad(id);clearTimeout(w);mhBusy=false;
  if(Q||view()!=="maha")return;if(!qs)return toast("પ્રશ્નો ખૂલ્યા નહીં. ઇન્ટરનેટ ચાલુ કરીને ફરી દબાવો.");
  if(mhPhase(id)!=="live")return renderMaha();
  const m=mhState(),t=m.t[id]=m.t[id]||{ans:[],ev:e};for(const k of Object.keys(m.t).sort((a,b)=>(m.t[a].ev||{s:0}).s-(m.t[b].ev||{s:0}).s).slice(0,-6))delete m.t[k];save();
  const next=qs.findIndex((_,i)=>t.ans[i]==null);
  start({id:"maha-"+id,maha:id,title:e.title,qs,mode:"test",total:e.min*60,parts:e.parts,no:!mhNeg(e),back:"maha",ans:t.ans,i:t.ans.some(v=>v!=null)&&next>0?next:0,end:Date.now()+mhTo(id,"live")});
}
const mhKeep=()=>{const t=mhMine(Q.maha);if(t){t.ans=Q.ans.map(v=>v==null?null:v);save()}};
function mhDone(id,qs,ans,here){
  const e=mhEv(id),st=qs.map((q,i)=>state(q,ans[i])),t=mhMine(id)||(mhState().t[id]={}),cnt=a=>[a.filter(x=>x===1).length,a.filter(x=>x===-1).length];
  t.ev=e;t.ans=[...ans].map(v=>v==null?null:v);[t.c,t.w]=cnt(st);let k=0;t.p=e.parts.length?e.parts.map(x=>cnt(st.slice(k,k+=x.n))):[[t.c,t.w]];
  const sb={};qs.forEach((q,i)=>{const x=sb[q.sub]=sb[q.sub]||[q.sub,0,0];x[2]++;if(st[i]===1)x[1]++});t.sb=Object.values(sb);t.done=1;delete t.busy;ansPut("maha-"+id,qs,ans,mhNeg(e));
  t.late=mhTo(id,"live")<3000?1:0;S.history.push({set:"maha-"+id,name:e.title,mode:"test",score:t.c-t.w*mhNeg(e),ok:t.c,total:qs.length,at:Date.now()});if(!S.days.includes(today()))S.days.push(today());save();
  if(here){Q=null;go("maha")}
}
/* left half way: what was answered before the end still counts */
async function mhSweep(id){const t=mhMine(id);t.busy=1;const qs=await mhLoad(id);delete t.busy;if(!qs||t.done)return;if(!(t.ans||[]).some(v=>v!=null)){delete mhState().t[id];save();return}mhDone(id,qs,t.ans);if(!Q&&view()==="maha")renderMaha()}
/* ---------- the server ---------- */
/* api: on the app's own address. api2: the server's other address, tried when the first one cannot be reached or is not working */
const mhFetch=async(p,o)=>{let r=null;try{r=await fetch(MC.api+p,o)}catch(e){}if((!r||r.status>=404&&r.status!==410)&&MC.api2)r=await fetch(MC.api2+p,o);if(!r)throw 0;return r};
const mhBody=(id,t)=>JSON.stringify({id,u:mhState().u,p:t.p,...(S.me?{m:S.me.n,d:S.me.d,g:1}:{})}); // g: the page has said that ranks 1 to 3 are shown with name and district
let mhWaitTo=0,mhTry=0;
async function mhSend(id){
  const t=mhMine(id),e=mhEv(id);if(mhSending||t.sent)return;
  if(MC.demo){t.sent=1;save();return}
  if(mhNow()>e.s+(e.res-1)*MIN){t.sent=-1;save();return}
  if(!mhWaitTo)mhWaitTo=Date.now()+(t.late?Math.random()*1e5:0); // all tests end in the same second: spread the sending over 100 seconds
  if(Date.now()<mhWaitTo)return;
  mhSending=true;try{const r=await mhFetch("/score",{method:"POST",body:mhBody(id,t),keepalive:true});if(r.ok)t.sent=1;else if(r.status===410)t.sent=-1;else throw 0;save()}catch(x){mhWaitTo=Date.now()+8e3+Math.random()*8e3}
  mhSending=false;
}
addEventListener("pagehide",()=>{if(!mhOn()||MC.demo)return;const id=mhId(),t=mhMine(id);if(t&&t.done&&!t.sent&&navigator.sendBeacon)navigator.sendBeacon(MC.api+"/score",mhBody(id,t))});
function mhRank(h,t,n0,pass,neg){ // h[k]: how many students have k = 4 x marks + n0 points, so no index is below 0
  const k=4*t.c-(neg?t.w:0)+n0;let n=0,up=0,lo=0,sum=0,top=0;const g=Array(10).fill(0),bin=i=>Math.min(9,Math.max(0,Math.floor((i-n0)/4/(n0/10))));
  h.forEach((v,i)=>{if(!v)return;n+=v;if(i>k)up+=v;if(i<k)lo+=v;sum+=v*(i-n0)/4;top=(i-n0)/4;g[bin(i)]+=v});if(t.sent!==1)n++;
  return{n,rank:up+1,pct:n<100?0:Math.floor(lo/n*100),avg:Math.round(sum/Math.max(1,n)*10)/10,top:Math.max(top,(k-n0)/4),h:g,me:bin(k),pass:pass==null?-1:pass};
}
async function mhResult(id){
  const t=mhMine(id),e=mhEv(id),n=e.n,mine=t&&t.done;if(!mine&&!mhNeedTop(id))return;mhAsking=true;let d=null;
  if(MC.demo){const h=Array(5*n+1).fill(0),mean=.44*n*4+n,sd=.17*n*4;let a=0;for(let k=0;k<h.length;k++)a+=h[k]=mhNeg(e)||(k-n)%4===0?Math.round((mhNeg(e)?1:4)*52480*Math.exp(-.5*((k-mean)/sd)**2)/(sd*2.5066)):0;for(let k=5*n-40;k<=5*n;k++)h[k]=k===5*n-16||k===5*n-20||k===5*n-28?1:0;if(mine)h[4*t.c-(mhNeg(e)?t.w:0)+n]++;d={h,pass:Math.round(a*.46)};d.top=[];for(let k=h.length-1;k>=0&&d.top.length<3;k--)for(let i=0;i<h[k]&&d.top.length<3;i++)d.top.push([k,["રાહુલ પટેલ (નમૂનો)","મીરા શાહ (નમૂનો)","વિજય ઠાકોર (નમૂનો)"][d.top.length],"x"+k+i,[7,1,27][d.top.length]])}
  else{await new Promise(r=>setTimeout(r,Math.random()*12000));try{const r=await mhFetch("/result?id="+id);if(r.ok)d=await r.json()}catch(x){}}
  if(d&&Array.isArray(d.h)&&d.h.length===5*n+1){if(mine)t.r=mhRank(d.h,t,n,d.pass,mhNeg(e));mhState().tp={id,l:mhTopOf(d,n)};save()}else await new Promise(r=>setTimeout(r,Math.min(300,10*2**mhTry++)*1e3));
  mhAsking=false;mhTick();
}
async function mhReview(id){
  const qs=await mhLoad(id),e=mhEv(id);if(!qs)return toast("પ્રશ્નો આવ્યા નહીં. ઇન્ટરનેટ ચાલુ કરીને ફરી દબાવો.");if(Q||view()!=="maha")return;
  Q={id:"maha-"+id,seen:true,title:e.title,qs,ans:mhMine(id).ans||[],mode:"test",neg:mhNeg(e),no:!mhNeg(e),cut:e.cut,total:e.min*60,back:"maha",i:0};finish();
}
$("maha").addEventListener("click",ev=>{const b=ev.target.closest("[data-a]");if(!b)return;const a=b.dataset.a,k=b.dataset.k;
  if(a==="start")mhStart();if(a==="prac")mkStart(mhId());if(a==="rev")mhReview(k);
  if(a==="share"){const x=mhMine(k),r=x.r,e=mhEv(k);waShare("🏆 *"+e.title+"*"+(MC.demo?" (નમૂનો)":"")+"\nમારા ગુણ: *"+fmt(x.c-x.w*mhNeg(e))+"/"+e.n+"*\nગુજરાતમાં મારો રેન્ક: *"+mhNum(r.rank)+"* ("+mhNum(r.n)+" વિદ્યાર્થીઓમાંથી)"+(r.pct?"\nહું "+r.pct+"% વિદ્યાર્થીઓથી આગળ છું.":"")+"\nઆવી ટેસ્ટ Free માં આપો Current With Kishan Sir app માં:")}
  if(a==="demo")mhPreview(k)
});
/* private preview only: jump to a moment of the test */
async function mhPreview(k){MC.dk=k;mhDemo=0;const id=mhId(),e=mhEv(id),m=mhState(),at={pre:-10e3,live:5e3,wait:(e.min+3)*MIN,done:(e.res+1)*MIN}[k];if(k)mhDemo=e.s+at-Date.now();if(!k||k==="pre"||k==="live")delete m.t[id];if(k!=="done")delete m.tp;
    if((k==="wait"||k==="done")&&!(m.t[id]&&(m.t[id].done||m.t[id].ans.some(v=>v!=null)))){const qs=await mhLoad(id)||[],l=S.history.length;mhDone(id,qs,qs.map((q,i)=>i%7===5?null:i%4===3?(q.answer+1)%4:q.answer));S.history.length=l;m.t[id].sent=1}
  save();if(!Q&&view()==="maha"){renderMaha();window.scrollTo(0,0)}}

/* ---------- running for the police physical test ----------
   Kept on the phone only, in S.run: who (m man, f woman, x ex-serviceman), log [{d, km, s seconds, f 0..2}], wk0 (Monday of the plan's first week),
   sw = the running stopwatch {st, L lap length, D metres, laps [ms]}, so it goes on when the app was closed.
   The test only has to be passed (no marks for a faster run). Videos: his own MuscleBricks renders, in daud/. */
const RUN={m:["પુરુષ","5 કિમી",5,1500],f:["મહિલા","1600 મીટર",1.6,570],x:["માજી સૈનિક","2400 મીટર",2.4,750]};
let dTab="log",dForm=null,dWk=0,dSt="pre",dSwT=0,dL=400;
const dS=()=>{const r=S.run&&typeof S.run==="object"&&!Array.isArray(S.run)?S.run:(S.run={});if(!Array.isArray(r.log))r.log=[];return r};
const dT=s=>{s=Math.round(s);return Math.floor(s/60)+":"+String(s%60).padStart(2,"0")};
const dKm=k=>k<1||(k*1000)%500?Math.round(k*1000)+" મીટર":fmt(k)+" કિમી";
const dMin=s=>{s=Math.round(s);const m=Math.floor(s/60),x=s%60;return(m?m+" મિનિટ":"")+(m&&x?" ":"")+(x||!m?x+" સેકન્ડ":"")};
/* time over the test's distance: real when that distance was run, else worked out from a run of at least 40% of it (Riegel) */
const dEst=(x,g)=>Math.abs(x.km-g[2])<.011?{t:x.s,real:true}:x.km>=g[2]*.4?{t:x.s*Math.pow(g[2]/x.km,1.06),real:false}:null;
const RIC='<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="31" cy="8" r="5" fill="#8a4b22"/><path d="M27 16l-7 11 8 5-2 11" fill="none" stroke="#14213d" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"/><path d="M21 27l-5 7-9 1" fill="none" stroke="#27406f" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"/><path d="M27 15l-6.500 12" stroke="#f97316" stroke-width="8.500" stroke-linecap="round"/><path d="M27 17l6 6 7-2M25 16l-8 1-3 7" fill="none" stroke="#a65f30" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const dI=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`,DIC={st:dI('<circle cx="8.500" cy="4.500" r="2" fill="currentColor"/><path d="M9 9l1 6h5l1 6M10 15l-5 6M9 9l6-1 4-4M9 9l-4 4"/>'),log:dI('<circle cx="15.500" cy="4" r="2" fill="currentColor"/><path d="M13.500 8.500l-3.500 5.500 4 2.500-1 5M10 14l-2 3.500H3.500M13.500 8.500l3 3 3.500-1M13.500 8.500L9 9l-1.500 3"/>'),sw:dI('<circle cx="12" cy="14" r="7.500"/><path d="M12 10v4l2.500 2M9.500 2.500h5M12 2.500v4M18.500 6.500l1.500 1.500"/>'),pl:dI('<rect x="3.500" y="5" width="17" height="15.500" rx="3"/><path d="M3.500 10h17M8 2.800V6M16 2.800V6M8.500 15l2.300 2.300 4.500-4.500"/>')};
const TIPS=[["ધીમેથી શરૂ કરો","પહેલો કિલોમીટર ધીમો રાખો. શરૂઆતમાં ઝડપ કરનાર છેલ્લે થાકી જાય છે."],["વાત કરી શકો એટલી ઝડપ","હળવી દોડમાં સાથે વાત કરી શકાય એટલી જ ઝડપ રાખો. સ્ટેમિના આનાથી જ બને છે."],["આરામ પણ તૈયારી છે","અઠવાડિયામાં 4 દિવસ દોડ અને 3 દિવસ આરામ કે ચાલવું પૂરતું છે. આરામના દિવસે જ પગ મજબૂત બને છે."],["શ્વાસ","નાક અને મોં બંનેથી ઊંડો શ્વાસ લો. છાતીથી નહીં, પેટથી શ્વાસ લેવાની ટેવ પાડો."],["નાનાં પગલાં","લાંબા પગલાં ભરવાને બદલે નાનાં અને ઝડપી પગલાં ભરો. પગ શરીરની નીચે જ પડવો જોઈએ."],["ખભા ઢીલા","ખભા ઢીલા, મુઠ્ઠી હળવી અને નજર 15 થી 20 મીટર આગળ રાખો."],["જૂતાં","સારી ગાદીવાળાં દોડવાનાં જૂતાં પહેરો. પરીક્ષાના દિવસે નવાં જૂતાં ક્યારેય ન પહેરશો."],["પાણી","આખો દિવસ થોડું થોડું પાણી પીતા રહો. દોડતાં પહેલાં તરત પેટ ભરીને ન પીશો."],["ખોરાક","ભારે જમ્યા પછી 2 થી 3 કલાક સુધી ન દોડો. દોડના 45 મિનિટ પહેલાં એક કેળું ચાલે."],["ઊંઘ","રોજ 7 થી 8 કલાકની ઊંઘ લો. ઓછી ઊંઘમાં સમય પણ બગડે અને ઈજા પણ જલદી થાય."],["ધીમે ધીમે વધારો","અઠવાડિયાની કુલ દોડ એકસાથે ન વધારો. દર અઠવાડિયે થોડી થોડી વધારો."],["મેદાન પર દોડો","બને તો માટીના મેદાન કે ટ્રેક પર દોડો. ડામરના રસ્તા પર ઘૂંટણને વધારે આંચકા લાગે છે."],["પરીક્ષાના અઠવાડિયામાં","છેલ્લા 3 દિવસ ભારે દોડ બંધ. ફક્ત હળવી દોડ અને સ્ટ્રેચિંગ કરો."],["દુખાવો","દુખાવો હોય તો દોડ બંધ રાખો. 3 થી 4 દિવસમાં ન મટે તો ડૉક્ટરને બતાવો."]];
const dSafe='<div class="dtip" style="background:var(--soft)"><b>ધ્યાન રાખો</b>દોડતાં છાતીમાં દુખાવો, ચક્કર કે શ્વાસમાં ખૂબ તકલીફ થાય તો તરત અટકો અને ડૉક્ટરને બતાવો. હૃદય, દમ કે બીજી બીમારી હોય તો શરૂ કરતાં પહેલાં ડૉક્ટરને પૂછો.</div>';
/* [video or drawing, name, how, seconds, both sides] */
const STR={pre:[["~jog","ચાલો, પછી ધીમું દોડો","પહેલી 1 મિનિટ ઝડપથી ચાલો, પછી 2 મિનિટ સાવ ધીમું દોડો.",180],["shoulder-rolls","ખભા ગોળ ફેરવો","ખભા કાન સુધી ઊંચા કરી પાછળ અને નીચે ગોળ ફેરવો. અડધા સમયે દિશા બદલો.",30],["~march","ઘૂંટણ ઊંચા કરીને માર્ચ","એક જ જગ્યાએ વારાફરતી ઘૂંટણ કમર સુધી ઊંચા કરો. હાથ પણ સાથે ચલાવો.",30],["~swing","પગ આગળ-પાછળ ઝુલાવો","દીવાલ કે ઝાડ પકડીને એક પગ આગળ-પાછળ આરામથી ઝુલાવો. કમર સીધી રાખો.",25,1],["bodyweight-squat","સ્ક્વોટ (બેઠક)","પગ ખભા જેટલા પહોળા રાખી ખુરશી પર બેસતા હો તેમ નીચે જાઓ અને ઊભા થાઓ.",30],["side-lunge-stretch","બાજુનો લંજ","પગ પહોળા રાખી એક બાજુ બેસો, બીજો પગ સીધો રાખો. પછી બાજુ બદલો.",20,1],["high-lunge","આગળનો લંજ","એક પગ આગળ મૂકી ઘૂંટણ વાળો, પાછલો પગ સીધો રાખો. હાથ ઉપર કરો.",20,1],["calf-raise","પંજા પર ઊંચા થાઓ","સીધા ઊભા રહી પંજા પર ઊંચા થાઓ અને ધીમે ધીમે નીચે આવો.",30]],
post:[["~walk","ધીમે ધીમે ચાલો","દોડ પૂરી થાય એટલે તરત બેસી ન જાઓ. 3 મિનિટ ચાલીને શ્વાસ શાંત કરો.",180],["wall-calf-stretch","પિંડીનું સ્ટ્રેચ","દીવાલ પર હાથ મૂકો. પાછલો પગ સીધો અને એડી જમીન પર દબાવેલી રાખો.",30,1],["standing-quad-stretch","સાથળના આગળના ભાગનું સ્ટ્રેચ","એક પગ પાછળથી પકડી એડી કમર તરફ ખેંચો. બંને ઘૂંટણ નજીક રાખો.",30,1],["lunge-hip-flexor-stretch","કમરના આગળના ભાગનું સ્ટ્રેચ","પાછલો ઘૂંટણ જમીન પર મૂકી કમર ધીમે ધીમે આગળ લઈ જાઓ. છાતી સીધી રાખો.",30,1],["lying-hamstring-stretch","સાથળના પાછળના ભાગનું સ્ટ્રેચ","ચત્તા સૂઈ એક પગ સીધો ઊંચો કરો અને સાથળ પાછળથી પકડી પોતાની તરફ ખેંચો.",30,1],["lying-figure-four","નિતંબનું સ્ટ્રેચ","ચત્તા સૂઈ એક પગની ઘૂંટી બીજા ઘૂંટણ પર મૂકો અને નીચેનો પગ છાતી તરફ ખેંચો.",30,1],["butterfly-stretch","બટરફ્લાય","બેસીને બંને પગના તળિયાં ભેગાં કરો અને ઘૂંટણ ધીમે ધીમે નીચે જવા દો.",40]]};
const dDur=l=>Math.round(STR[l].reduce((a,x)=>a+x[3]*(x[4]?2:1)+5,0)/60);
/* drawn figure for the moves without a video: side view, walking to the right */
function dFig(k,t){
  const P=Math.PI,c=Math.sin(t),run=k==="jog",R=(a,l,[x,y])=>[x+Math.sin(a)*l,y+Math.cos(a)*l],hip=[100,152-(run?Math.abs(Math.cos(t))*6:0)],lean=run?.12:.02,sh=[hip[0]+Math.sin(lean)*58,hip[1]-58];
  const leg=s=>{const q=Math.sin(t+(s?P:0)),v=Math.cos(t+(s?P:0));let a,b;
    if(k==="swing"){if(s){a=0;b=0}else{a=c*.75;b=c<0?-.35:-.08}}
    else if(k==="march"){const u=Math.max(0,q);a=u*1.5;b=-u*1.65}
    else if(run){a=q*.62+.12;b=-(.35+Math.max(0,v)*1.15)}
    else{a=q*.42;b=-Math.max(0,v)*.55-.05}
    const kn=R(a,46,hip),an=R(a+b,46,kn),f=R(a+b+(k==="march"&&q>0?1.3:1.5),15,an);return[hip,kn,an,f]};
  const arm=s=>{const q=-Math.sin(t+(s?P:0)),fix=k==="swing"&&s;const a=fix?1.45:q*(run?.8:k==="march"?.7:.4),b=fix?.1:run||k==="march"?1.45:.25;const e=R(a,29,sh);return[sh,e,R(a+b,27,e)]};
  const p=(a,w,col)=>`<path d="M${a.map(z=>z.map(n=>n.toFixed(1)).join(" ")).join("L")}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const L=(s,skin,sho)=>{const[a,b,c2,d]=leg(s),m=[(a[0]+b[0]*2)/3,(a[1]+b[1]*2)/3];return p([a,b,c2],14,skin)+p([a,m],19,s?"#0d1730":"#14213d")+p([c2,d],11,sho)},A=(s,skin)=>{const[a,b,c2]=arm(s);return p([a,b,c2],10.5,skin)+p([a,[(a[0]*2+b[0]*3)/5,(a[1]*2+b[1]*3)/5]],14.5,s?"#c2500f":"#f97316")};
  const hx=sh[0]+Math.sin(lean)*30+3,hy=sh[1]-30;
  return`${k==="swing"?'<path d="M158 30V250" stroke="#94a3b8" stroke-width="12"/>':""}<path d="M20 254H180" stroke="#cbd5e1" stroke-width="5" stroke-linecap="round"/>${A(1,"#a8683d")}${L(1,"#a8683d","#475569")}${p([hip,[sh[0],sh[1]+4]],30,"#f97316")}${p([[hip[0],hip[1]-4],[hip[0],hip[1]+3]],27,"#14213d")}${L(0,"#c68553","#e11d48")}${p([[sh[0],sh[1]-4],[hx-3,hy+10]],11,"#c68553")}<circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="16.500" fill="#c68553"/><path d="M${(hx-16.500).toFixed(1)} ${(hy+1).toFixed(1)}a16.500 16.500 0 0 1 32-6c-9 3-16 1-21-2-1 5-5 9-11 8z" fill="#2b1a10"/>${A(0,"#c68553")}`}
const dSvg=(k,t)=>`<svg viewBox="0 0 200 270" data-f="${k}">${dFig(k,t)}</svg>`;
/* 8 weeks: Monday easy, Wednesday fast laps, Friday easy, Sunday steady distance; the last week is lighter with a trial */
function dPlan(w){const k=dS().who,five=k==="m",g=RUN[k],easy=(k==="f"?[12,15,15,18,20,20,20,12]:k==="x"?[15,18,20,20,22,25,25,15]:[20,22,25,25,28,30,30,20])[w],n=(k==="f"?[4,5,6,6,8,8,8,4]:[4,5,6,6,7,8,8,4])[w],ln=k==="f"?200:400,km=(k==="f"?[1.2,1.6,1.6,2,2,2.4,2.4,1.6]:k==="x"?[1.6,2,2,2.4,2.8,3,3.2,2.4]:[3,3.5,4,4.5,5,5.5,6,5])[w],lap=g[3]/(g[2]*1000)*ln;
  const e=["હળવી દોડ "+easy+" મિનિટ",w<2?"2 મિનિટ દોડો, 1 મિનિટ ચાલો, એ રીતે.":"આખી દોડ વાત કરી શકાય એટલી ધીમી."],r=["આરામ","20 મિનિટ ચાલવું કે સ્ટ્રેચિંગ."];
  return[e,r,[n+" વાર "+ln+" મીટર ઝડપી",`દરેક ${dT(lap)} ની આસપાસ. વચ્ચે 2 મિનિટ ચાલો.`],r,e,r,w===7?["ટ્રાયલ: "+g[1],"પરીક્ષાની જેમ જ દોડો અને સમય નોંધો."]:[dKm(km)+" સળંગ","સમયની ચિંતા વગર, એકસરખી ઝડપે."]]}
const WD=["સોમ","મંગળ","બુધ","ગુરુ","શુક્ર","શનિ","રવિ"],dMon=k=>{const d=pDate(k);d.setDate(d.getDate()-(d.getDay()+6)%7);return dkey(d)},dWkNo=()=>{const a=dS().wk0;return isISO(a)?Math.round((pDate(dMon(today()))-pDate(a))/6048e5):-1};

function renderDaud(){
  const r=dS(),g=RUN[r.who],box=$("dBox");
  if(!g){$("dSeg").hidden=$("dWho").hidden=true;box.innerHTML=`<h2>તમારી દોડ પસંદ કરો</h2><div class="dwho">${Object.entries(RUN).map(([k,x])=>`<button data-a="who" data-k="${k}" class="w-${k}"><span class="tx"><b>${x[0]}</b><span>${x[1]}</span><i>${dT(x[3])}</i><small>મિનિટમાં</small></span><img src="daud/${k}.svg" alt="" width="230" height="262"></button>`).join("")}</div><p class="small note">આ સમયમાં દોડ પૂરી કરવાની હોય છે. દોડ ફક્ત પાસ કરવાની છે, તેના ગુણ નથી. તમારી ભરતીની જાહેરાતમાં લખેલો નિયમ જ છેલ્લો ગણાય.</p>`;return}
  $("dWho").hidden=false;$("dWho").innerHTML=Object.entries(RUN).map(([k,x])=>`<button data-a="who" data-k="${k}" class="w-${k}" aria-pressed="${r.who===k}"><img src="daud/${k}.svg" alt="" width="30" height="34"><span><b>${x[0]}</b><small>${x[1]}</small></span></button>`).join("");
  $("dSeg").hidden=false;$("dSeg").innerHTML=[["st","સ્ટ્રેચિંગ"],["log","દોડ"],["sw","ટાઇમર"],["pl","પ્લાન"]].map(([k,n])=>`<button data-k="${k}" class="t-${k}" aria-pressed="${dTab===k}"><i>${DIC[k]}</i><span>${n}</span></button>`).join("");
  clearInterval(dSwT);box.innerHTML={log:dLog,sw:dSw,st:dStr,pl:dPl}[dTab](r,g);if(dTab==="sw"&&r.sw&&r.sw.st)dSwT=setInterval(dTick,200);if(dTab==="st")dMove();
}
function dLog(r,g){
  const L=r.log.map((x,i)=>({...x,i,e:dEst(x,g)})).sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:b.i-a.i),E=L.filter(x=>x.e),real=E.filter(x=>x.e.real),pool=real.length?real:E,best=pool.length?Math.min(...pool.map(x=>x.e.t)):0,est=best&&!real.length,gap=best-g[3];
  const pc=best?Math.max(6,Math.min(100,g[3]/best*100)):4,wn=dWkNo(),td=wn>=0&&wn<8?dPlan(wn)[(new Date().getDay()+6)%7]:null;
  if(!dForm)dForm={km:g[2],f:1};const ks=[...new Set([g[2],...(r.who==="f"?[.8,1,2]:r.who==="x"?[1,1.6,3]:[1,2,3])])].sort((a,b)=>a-b);
  const m0=dMon(today()),wk=WD.map((n,i)=>{const d=pDate(m0);d.setDate(d.getDate()+i);const k=dkey(d);return[n,k,L.filter(x=>x.d===k).reduce((a,x)=>a+x.km,0)]}),wL=wk.filter(x=>x[2]);
  const tip=TIPS[Math.floor(pDate(today())/864e5)%TIPS.length];
  return`<div class="dgo"><div class="t"><div><small>${est?"અંદાજે સમય":"તમારો શ્રેષ્ઠ સમય"}</small><b>${best?dT(best):"--:--"}</b></div><div><small>${g[1]}</small><b>${dT(g[3])}</b></div></div><div class="dtk"><i style="width:${pc}%"></i><u></u><span>${RIC.replace("<svg",`<svg style="left:${pc}%"`)}</span></div>
  <p>${!best?"પહેલી દોડ નોંધો, એટલે ખબર પડશે કે કેટલો સમય ઘટાડવાનો છે.":gap>0?`હજી ${dMin(gap)} ઘટાડવાની છે.`:gap>-g[3]*.04?"તમે સમયની અંદર છો. થોડી વધારે છૂટ રહે એટલી તૈયારી કરો.":`સરસ! તમે ${dMin(-gap)} વહેલા પહોંચો છો.`}${est?`<small style="font-weight:500;margin-top:4px">આ તમારી ટૂંકી દોડ પરથી કાઢેલો અંદાજ છે. ${g[1]} દોડીને સાચો સમય નોંધો.</small>`:""}</p></div>
  ${td?`<div class="dtip"><b>આજનો પ્લાન (અઠવાડિયું ${wn+1})</b>${td[0]}. ${td[1]}</div>`:""}
  <h2>આજની દોડ નોંધો</h2><div class="box dadd"><fieldset><legend>કેટલું દોડ્યા?</legend><div class="dchips" id="dKm">${ks.map(k=>`<button data-a="km" data-k="${k}" aria-pressed="${!dForm.o&&dForm.km===k}">${dKm(k)}</button>`).join("")}<button data-a="kmo" aria-pressed="${!!dForm.o}">બીજું</button></div>${dForm.o?`<label>કિલોમીટર લખો<input type="text" inputmode="decimal" id="dKo" maxlength="5" placeholder="દા.ત. 2.5" value="${esc(dForm.ko||"")}" autocomplete="off"></label>`:""}</fieldset>
  <fieldset><legend>કેટલો સમય લાગ્યો?</legend><div class="dtm"><input type="text" inputmode="numeric" id="dM" maxlength="3" placeholder="મિનિટ" aria-label="મિનિટ" value="${esc(dForm.m||"")}" autocomplete="off"><b>:</b><input type="text" inputmode="numeric" id="dSe" maxlength="2" placeholder="સેકન્ડ" aria-label="સેકન્ડ" value="${esc(dForm.s||"")}" autocomplete="off"></div></fieldset>
  <fieldset><legend>દોડ કેવી લાગી?</legend><div class="dchips">${["સહેલી","બરાબર","અઘરી"].map((n,i)=>`<button data-a="feel" data-k="${i}" aria-pressed="${dForm.f===i}">${n}</button>`).join("")}</div></fieldset>
  <label>તારીખ<input type="date" id="dD" max="${today()}" value="${esc(dForm.d||today())}"></label><button class="go" data-a="add">દોડ સેવ કરો</button></div>
  <h2>આ અઠવાડિયું</h2><div class="box"><div class="dwk">${wk.map(([n,k,v])=>`<div class="${v?"y":""} ${k===today()?"n":""}"><i>${v?fmt(Math.round(v*10)/10):"–"}</i>${n}</div>`).join("")}</div><div class="dst"><div><b>${fmt(wL.reduce((a,x)=>a+x[2],0))}</b><span>કિમી</span></div><div><b>${wL.length}</b><span>દિવસ દોડ્યા</span></div><div><b>${r.log.length}</b><span>કુલ દોડ</span></div></div></div>
  ${E.length>1?`<h2>સમય ઘટે છે?</h2><div class="box">${dGraph(E.slice(0,20).reverse(),g)}<p class="small" style="margin:8px 0 0">ભરેલું ટપકું: ${g[1]} નો સાચો સમય. ખાલી ટપકું: ટૂંકી દોડ પરથી અંદાજ. લીટી નીચે જાય એટલે સમય ઘટે છે.</p></div>`:""}
  <div class="dtip"><b>આજની ટિપ: ${tip[0]}</b>${tip[1]}</div>
  ${L.length?`<h2>મારી દોડ</h2><div class="box" style="padding-block:4px">${L.slice(0,dForm.all?200:7).map(x=>`<div class="dlg"><div><b>${dKm(x.km)} · ${dT(x.s)}</b><div class="small">${dLabel(x.d)} · 1 કિમી ${dT(x.s/x.km)} માં · ${["સહેલી","બરાબર","અઘરી"][x.f]||"બરાબર"}</div></div><button class="x" data-a="del" data-k="${x.i}" aria-label="આ દોડ કાઢી નાખો"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`).join("")}</div>${L.length>7&&!dForm.all?`<div class="row"><button class="ghost" data-a="all" style="width:100%">બધી ${L.length} દોડ જુઓ</button></div>`:""}<div class="row"><button class="wa" data-a="share" style="width:100%">${SH}મારી પ્રગતિ મોકલો</button></div>`:""}`}
function dGraph(E,g){const W=340,H=176,l=40,rr=12,t=14,b=26,v=E.map(x=>x.e.t),hi=Math.max(...v,g[3])*1.04,lo=Math.min(...v,g[3])*.96,X=i=>l+(E.length<2?0:i*(W-l-rr)/(E.length-1)),Y=s=>t+(hi-s)/(hi-lo)*(H-t-b),pts=E.map((x,i)=>X(i).toFixed(1)+" "+Y(x.e.t).toFixed(1)).join("L"),far=(s)=>Math.abs(Y(s)-Y(g[3]))>15;
  const mx=Math.max(...v),mn=Math.min(...v);
  return`<svg class="dgr" viewBox="0 0 ${W} ${H}" role="img" aria-label="${g[1]} નો સમય, છેલ્લી ${E.length} દોડ"><path d="M${l} ${Y(g[3])}H${W-rr}" stroke="var(--ok)" stroke-width="2" stroke-dasharray="6 5"/><text x="${l-6}" y="${Y(g[3])+4}" text-anchor="end" style="fill:var(--ok)">${dT(g[3])}</text>${far(mx)?`<text x="${l-6}" y="${Y(mx)+4}" text-anchor="end">${dT(mx)}</text>`:""}${far(mn)&&Math.abs(Y(mx)-Y(mn))>15?`<text x="${l-6}" y="${Y(mn)+4}" text-anchor="end">${dT(mn)}</text>`:""}<path d="M${pts}" fill="none" stroke="#f97316" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>${E.map((x,i)=>`<circle cx="${X(i).toFixed(1)}" cy="${Y(x.e.t).toFixed(1)}" r="4.500" fill="${x.e.real?"#f97316":"var(--card)"}" stroke="#f97316" stroke-width="2.500"/>`).join("")}<text x="${l}" y="${H-6}">${dLabel(E[0].d)}</text><text x="${W-rr}" y="${H-6}" text-anchor="end">${dLabel(E[E.length-1].d)}</text></svg>`}
/* lap stopwatch: the first lap is the short one when the distance is not a whole number of laps */
const dLaps=(D,L)=>{const n=Math.ceil(D/L);return Array.from({length:n},(_,i)=>i?L:D-(n-1)*L)};
function dSw(r,g){
  const w=r.sw,D=g[2]*1000;if(!w){const ls=dLaps(D,dL);
    return`<h2>મેદાનનો આંટો</h2><div class="seg dseg">${[[200,"200 મીટર"],[400,"400 મીટર"]].map(([k,n])=>`<button data-a="len" data-k="${k}" aria-pressed="${dL===k}">${n}</button>`).join("")}</div><div class="box" style="margin-top:14px;text-align:center"><div class="dclk">0:00</div><p class="small" style="margin:0">${g[1]} = ${ls[0]<dL?`પહેલાં ${ls[0]} મીટર, પછી ${ls.length-1} આંટા`:ls.length+" આંટા"}. દર ${dL} મીટરે <b>${dT(g[3]/D*dL)}</b> થાય તો ${dT(g[3])} માં પૂરું.</p><button class="go" data-a="go" style="margin-top:14px">દોડ શરૂ કરો</button></div><p class="small note">દર આંટે મોટું બટન દબાવો. ફોનની સ્ક્રીન બંધ થાય કે એપ બંધ થાય તોપણ સમય ચાલુ રહે છે. ફોન સાથે ન દોડવું હોય તો મિત્રને આપો.</p>${dSafe}`}
  const ls=dLaps(w.D,w.L),n=w.laps.length,fin=n>=ls.length;let c=0,p=0;const cells=w.laps.map((x,i)=>{c+=ls[i];const s=(x-p)/1000;p=x;return`<div class="${s<=g[3]/D*ls[i]?"g":"b"}">${c} મી<b>${dT(s)}</b></div>`}).join("");
  const tot=n?w.laps[n-1]/1000:0,gap=tot-g[3]/D*c;
  return fin?`<div class="box" style="margin-top:14px;text-align:center"><p style="margin:0">${dKm(w.D/1000)} પૂરું</p><div class="dclk">${dT(tot)}</div><p style="margin:0;font-weight:600;color:var(${tot<=g[3]?"--ok":"--bad"})">${tot<=g[3]?`પાસ! ${dMin(g[3]-tot)} વહેલા`:`${dMin(tot-g[3])} મોડા. આગલી વાર વધારે સારું થશે.`}</p><div class="dlps">${cells}</div><button class="go" data-a="keep" style="margin-top:16px">આ દોડ સેવ કરો</button><div class="row"><button class="ghost" data-a="undo" style="flex:1">છેલ્લો આંટો પાછો</button><button class="ghost" data-a="drop" style="flex:1">સેવ નથી કરવું</button></div></div>`
  :`<div class="box" style="margin-top:14px;text-align:center"><p style="margin:0">${n} / ${ls.length} આંટા પૂરા · ${w.D-c} મીટર બાકી</p><div class="dclk" id="dClk">${dT((Date.now()-w.st)/1000)}</div>${n?`<p style="margin:0;font-weight:600;color:var(${gap<=0?"--ok":"--bad"})">લક્ષ્યથી ${dMin(Math.abs(gap))} ${gap<=0?"આગળ":"પાછળ"}</p>`:`<p style="margin:0" class="small">પહેલા ${ls[0]} મીટર: ${dT(g[3]/D*ls[0])} માં</p>`}<button class="go dlap" data-a="lap">${n===ls.length-1?"દોડ પૂરી":"આંટો પૂરો"}<small>${c+ls[n]} મીટર પર દબાવો</small></button>${cells?`<div class="dlps">${cells}</div>`:""}<div class="row">${n?'<button class="ghost" data-a="undo" style="flex:1">છેલ્લો આંટો પાછો</button>':""}<button class="ghost" data-a="drop" style="flex:1">${w.ask?"ખાતરી છે? ફરી દબાવો":"દોડ રદ કરો"}</button></div></div>`}
function dTick(){const w=dS().sw,el=$("dClk");if(!w||!el||view()!=="daud"){clearInterval(dSwT);return}el.textContent=dT((Date.now()-w.st)/1000)}
let dLock=null;const dWake=async on=>{try{if(on)dLock=await navigator.wakeLock.request("screen");else if(dLock){dLock.release();dLock=null}}catch(e){}},dBuzz=p=>{try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};
function dStr(){const l=STR[dSt];return`<div class="seg dseg" style="margin-top:14px">${[["pre","દોડ પહેલાં"],["post","દોડ પછી"]].map(([k,n])=>`<button data-a="set" data-k="${k}" aria-pressed="${dSt===k}">${n}</button>`).join("")}</div><p class="small note">${dSt==="pre"?"દોડ પહેલાં હલનચલનવાળી કસરત કરો, એટલે શરીર ગરમ થાય. ઠંડા શરીરે લાંબો સમય ખેંચીને ન રહો.":"દોડ પછી ધીમે ધીમે ખેંચો અને સ્થિર રહો. હળવું ખેંચાણ લાગવું જોઈએ, દુખાવો નહીં."}</p><button class="go" data-a="play">શરૂ કરો · ${dDur(dSt)} મિનિટ</button><div class="box" style="margin-top:14px;padding-block:6px">${l.map(([v,n,h,s,two],i)=>`<button class="dex" data-a="play" data-k="${i}" aria-label="${n}: વિડિયો જુઓ"><span class="th">${v[0]==="~"?dSvg(v.slice(1),v==="~swing"?1.1:.9):`<video data-v="${v}" poster="daud/${v}.jpg" muted loop playsinline preload="none"></video>`}</span><span class="nm"><b>${n}</b><span class="small">${h}</span><em>${s>=60?s/60+" મિનિટ":s+" સેકન્ડ"}${two?" × 2 બાજુ":""}</em></span></button>`).join("")}</div>${dSafe}`}
/* videos: fetched once and kept with the app's other saved files (all 11 together are under 1 MB), then played from memory */
const dVid={},dGet=n=>dVid[n]||(dVid[n]=(async()=>{const u="daud/"+n+".mp4";try{const o=(self.caches&&await caches.match(u).catch(()=>null))||await fetch(u);if(!o.ok)throw 0;const b=await o.blob();return URL.createObjectURL(b.type?b:new Blob([b],{type:"video/mp4"}))}catch(e){delete dVid[n];return u}})());
const dPlay=v=>{const n=v.dataset.v,go=()=>{v.muted=true;const p=v.play();if(p)p.catch(()=>{})};if(v.getAttribute("src"))return go();if(v._w)return;v._w=1;dGet(n).then(u=>{v._w=0;if(!v.isConnected)return;v.onerror=()=>{v.onerror=null;if(u!=="daud/"+n+".mp4"){v.src="daud/"+n+".mp4";go()}};v.src=u;go()})};
const DW={jog:9,walk:4.5,march:5,swing:3.2};let dEye=null,dRaf=0;
/* in the list only what stands on the screen moves */
function dMove(){if(dEye)dEye.disconnect();cancelAnimationFrame(dRaf);const L=[...document.querySelectorAll("#dBox .dex .th>*")];if(!L.length||!self.IntersectionObserver||matchMedia("(prefers-reduced-motion:reduce)").matches)return;
  const on=new Set();dEye=new IntersectionObserver(es=>es.forEach(e=>{const t=e.target,v=t.tagName==="VIDEO";if(e.isIntersecting){v?dPlay(t):on.add(t)}else{v?t.pause():on.delete(t)}}),{threshold:.35});L.forEach(x=>dEye.observe(x));
  let last=0;const f=t=>{if(!L[0].isConnected||view()!=="daud")return;if(t-last>40&&!P0){last=t;on.forEach(g=>{const k=g.dataset.f;g.innerHTML=dFig(k,t/1000*DW[k])})}dRaf=requestAnimationFrame(f)};dRaf=requestAnimationFrame(f)}
/* guided stretching */
let P0=null,pT=0,pF=0;const pSteps=l=>STR[l].flatMap(([v,n,h,s,two])=>two?[[v,n,h,s,"પહેલી બાજુ"],[v,n,h,s,"બાજુ બદલો"]]:[[v,n,h,s,""]]);
function pShow(){const s=P0.l[P0.i],e=$("dPl"),d=s[0][0]==="~";e.hidden=false;document.body.style.overflow="hidden";
  e.innerHTML=`<div class="hd"><b>${P0.i+1} / ${P0.l.length}</b><button class="ghost" data-a="px">બંધ કરો</button></div><div class="vw">${d?dSvg(s[0].slice(1),0):`<video data-v="${s[0]}" poster="daud/${s[0]}.jpg" muted loop playsinline ${s[4]==="બાજુ બદલો"?'style="transform:scaleX(-1)"':""}></video>`}</div><h2>${s[1]}</h2><p><span class="sd">${s[4]?s[4]+". ":""}</span>${s[2]}</p><div class="cn" id="pC"></div><div class="ct"><button class="ghost" data-a="pp" ${P0.i?"":"disabled"}>પાછળ</button><button class="go" data-a="ps">${P0.on?"થોભો":"ચાલુ કરો"}</button><button class="ghost" data-a="pn">આગળ</button></div>`;
  const v=e.querySelector("video");if(v){if(P0.on)dPlay(v)}pC();cancelAnimationFrame(pF);if(d){const g=e.querySelector("svg"),k=s[0].slice(1),w=DW[k],f=t=>{if(!P0||!g.isConnected)return;if(P0.on)g.innerHTML=dFig(k,t/1000*w);pF=requestAnimationFrame(f)};pF=requestAnimationFrame(f)}}
const pC=()=>{const c=$("pC");if(c)c.textContent=P0.left>=60?dT(P0.left):P0.left};
function pGo(i){if(i>=P0.l.length){const post=P0.k==="post";pEnd();dBuzz([200,100,200]);toast(post?"સ્ટ્રેચિંગ પૂરું. હવે પાણી પીઓ.":"શરીર તૈયાર છે. હવે દોડ શરૂ કરો.");if(!post){dTab="sw";renderDaud();window.scrollTo(0,0)}return}P0.i=i;P0.left=P0.l[i][3];pShow()}
function pEnd(){clearInterval(pT);cancelAnimationFrame(pF);P0=null;$("dPl").hidden=true;$("dPl").innerHTML="";document.body.style.overflow="";if(dTab==="st"&&view()==="daud")dMove();if(!(dS().sw&&dS().sw.st))dWake(false)}
function dPl(r){const n=dWkNo(),on=n>=0&&n<8,w=on&&!(dForm&&dForm.pw)?n:dWk,mi=(new Date().getDay()+6)%7;
  return`<h2>8 અઠવાડિયાનો પ્લાન</h2><p class="small" style="margin:0">અઠવાડિયામાં 4 દિવસ દોડ, 3 દિવસ આરામ. ${on?`તમારું અત્યારે અઠવાડિયું ${n+1} ચાલે છે.`:n>=8?"તમારો પ્લાન પૂરો થયો.":""}</p><div class="scroll" style="margin-top:12px">${Array.from({length:8},(_,i)=>`<button class="chip" data-a="wk" data-k="${i}" aria-pressed="${i===w}">${i+1}${on&&i===n?" (આ અઠવાડિયું)":""}</button>`).join("")}</div><div class="box" style="margin-top:12px;padding-block:6px">${dPlan(w).map(([a,b],i)=>`<div class="dday ${on&&w===n&&i===mi?"t":""} ${a==="આરામ"?"r":""}"><i>${WD[i]}</i><div><b>${a}</b><span class="small">${b}</span></div></div>`).join("")}</div>${on?`<div class="row"><button class="ghost" data-a="p0" style="width:100%">આ અઠવાડિયાથી ફરી પહેલેથી શરૂ કરો</button></div>`:`<button class="go" data-a="p0" style="margin-top:14px">આ અઠવાડિયાથી પ્લાન શરૂ કરો</button>`}<p class="small note">આ સામાન્ય પ્લાન છે. વધારે થાક લાગે તો આખું અઠવાડિયું ફરી કરો, આગળ ન વધો.</p><h2>દોડની ટિપ્સ</h2><div class="box" style="padding-block:6px">${TIPS.map(([a,b])=>`<div class="dlg"><div><b>${a}</b><div class="small">${b}</div></div></div>`).join("")}</div>${dSafe}`}
function dRead(){if(!dForm)return;for(const[k,id]of[["m","dM"],["s","dSe"],["ko","dKo"],["d","dD"]])if($(id))dForm[k]=$(id).value.trim()}
const dNum=v=>+String(v).replace(/[૦-૯]/g,c=>c.charCodeAt(0)-2790).replace(",",".");
function dAdd(x){const r=dS(),g=RUN[r.who],old=r.log.map(y=>dEst(y,g)).filter(e=>e&&e.real).map(e=>e.t),e=dEst(x,g);r.log.push(x);if(r.log.length>400)r.log.shift();save();dForm=null;dTab="log";renderDaud();window.scrollTo(0,0);
  toast(e&&e.real&&old.length&&e.t<Math.min(...old)?"નવો શ્રેષ્ઠ સમય! "+dMin(Math.min(...old)-e.t)+" ઘટી.":"દોડ સેવ થઈ. 1 કિમી "+dT(x.s/x.km)+" માં.")}
$("dSeg").addEventListener("click",ev=>{const b=ev.target.closest("button");if(!b)return;dRead();dTab=b.dataset.k;renderDaud()});
$("daud").addEventListener("click",ev=>{const b=ev.target.closest("[data-a]");if(!b||b.disabled)return;const a=b.dataset.a,k=b.dataset.k,r=dS(),g=RUN[r.who];dRead();
  if(a==="who"&&k!==r.who){if(r.sw&&!b.dataset.ok){b.dataset.ok=1;return toast("ટાઇમર ચાલુ છે. બદલશો તો એ બંધ થશે. બદલવા ફરી દબાવો.")}
    r.who=k;dForm=null;if(r.sw){delete r.sw;dWake(false);$("toast").hidden=true}save();renderDaud();if(!g)window.scrollTo(0,0)}
  if(a==="km"){dForm.km=+k;dForm.o=false;renderDaud()}if(a==="kmo"){dForm.o=true;renderDaud();$("dKo").focus()}if(a==="feel"){dForm.f=+k;renderDaud()}if(a==="all"){dForm.all=true;renderDaud()}
  if(a==="add"){const km=dForm.o?dNum(dForm.ko):dForm.km,m=dNum(dForm.m||0),s=dNum(dForm.s||0),t=m*60+s,d=isISO(dForm.d)?dForm.d:today();
    if(!(km>=.1&&km<=50))return toast("કેટલા કિલોમીટર દોડ્યા તે લખો.");if(!(t>0)||s>59)return toast("મિનિટ અને સેકન્ડ બરાબર લખો.");if(d>today())return toast("આગળની તારીખ ન ચાલે.");if(t/km<150||t/km>1500)return toast("આ સમય બરાબર લાગતો નથી. અંતર અને સમય ફરી જુઓ.");dAdd({d,km:Math.round(km*1000)/1000,s:Math.round(t),f:dForm.f})}
  if(a==="del"){if(b.dataset.ok){r.log.splice(+k,1);save();renderDaud()}else{b.dataset.ok=1;b.style.color="var(--bad)";toast("કાઢી નાખવા ફરી દબાવો.")}}
  if(a==="share"){const E=r.log.map(x=>({...x,e:dEst(x,g)})).filter(x=>x.e&&x.e.real),best=E.length?Math.min(...E.map(x=>x.e.t)):0;waShare("🏃 *PSI / કોન્સ્ટેબલ દોડની તૈયારી*\n"+(best?"મારો શ્રેષ્ઠ સમય: *"+g[1]+" "+dT(best)+"*\nલક્ષ્ય: "+dT(g[3])+"\n":"")+"કુલ "+r.log.length+" વાર, "+fmt(r.log.reduce((s,x)=>s+x.km,0))+" કિમી દોડ પૂરી.\nતમે પણ તમારી દોડ Free માં નોંધો:")}
  if(a==="len"){dL=+k;renderDaud()}
  if(a==="go"){r.sw={st:Date.now(),L:dL,D:g[2]*1000,laps:[]};save();dWake(true);dBuzz(200);renderDaud()}
  if(a==="lap"&&r.sw){const t=Date.now()-r.sw.st,p=r.sw.laps[r.sw.laps.length-1]||0;if(t-p<15000)return toast("હમણાં જ આંટો ગણાયો છે.");r.sw.laps.push(t);r.sw.ask=false;save();dBuzz(120);if(r.sw.laps.length>=dLaps(r.sw.D,r.sw.L).length)dWake(false);renderDaud()}
  if(a==="undo"&&r.sw){r.sw.laps.pop();save();renderDaud()}
  if(a==="drop"&&r.sw){if(r.sw.laps.length<dLaps(r.sw.D,r.sw.L).length&&!r.sw.ask){r.sw.ask=true;renderDaud()}else{delete r.sw;save();dWake(false);renderDaud()}}
  if(a==="keep"&&r.sw){const w=r.sw,s=Math.round(w.laps[w.laps.length-1]/1000);delete r.sw;dAdd({d:dkey(new Date(w.st)),km:w.D/1000,s,f:1})}
  if(a==="set"){dSt=k;renderDaud()}
  if(a==="play"){P0={k:dSt,l:pSteps(dSt),i:0,on:true};dWake(true);{const n=k?STR[dSt][+k][1]:"";document.querySelectorAll("#dBox video").forEach(v=>v.pause());pGo(Math.max(0,P0.l.findIndex(x=>x[1]===n)))}clearInterval(pT);pT=setInterval(()=>{if(!P0||!P0.on)return;P0.left--;if(P0.left<=0){dBuzz(150);pGo(P0.i+1)}else pC()},1000)}
  if(a==="px")pEnd();if(a==="pp")pGo(P0.i-1);if(a==="pn")pGo(P0.i+1);
  if(a==="ps"){P0.on=!P0.on;b.textContent=P0.on?"થોભો":"ચાલુ કરો";const v=$("dPl").querySelector("video");if(v)P0.on?dPlay(v):v.pause()}
  if(a==="wk"){dWk=+k;dForm=Object.assign(dForm||{km:g[2],f:1},{pw:true});renderDaud()}
  if(a==="p0"){r.wk0=dMon(today());dWk=0;if(dForm)dForm.pw=false;save();renderDaud();toast("પ્લાન શરૂ થયો. રોજનું કામ \"દોડ\" માં દેખાશે.")}
});
addEventListener("hashchange",()=>{if(P0)pEnd();if(view()!=="daud"){clearInterval(dSwT);document.querySelectorAll("#dBox video").forEach(v=>v.pause())}});

const RENDER={home:renderHome,ca:renderCA,bharti:renderBharti,updates:renderUpd,mcq:renderMcq,pdf:renderPdf,test:renderTest,planner:renderPlanner,games:renderGames,social:renderSocial,settings:renderSettings,din:renderDin,exams:renderExams,maha:renderMaha,daud:renderDaud,papers:renderOld,syllabus:renderSyl};

function boot(d){
  if(d&&d.Q&&!d.Q.done&&d.Q.qs){Q=d.Q;show("run");runTimer();if(Q&&!Q.done)renderQ()}else show(view());
  if(!Q)deepLink();
  const gc=chRead(new URLSearchParams(location.search).get("g"));
  splashEnd(meAsk);
  if(gc&&!Q)meDo(()=>{if(Q)return;try{history.replaceState(null,"",location.pathname+"#games")}catch(e){}show("games");gPanel("g6Box");g6={k:"ch",st:"wait"};gDraw();chPlay(gc.seed,gc.score)});
  loadOnline();checkNotice();mhBoot();
  if(navigator.onLine===false)setTimeout(()=>toast("ઇન્ટરનેટ નથી. છેલ્લે આવેલી માહિતી દેખાશે."),2600);
}
const hot=(window.claude||{}).hot||{};hot.ready?hot.ready(boot):boot(hot.data==null?{}:hot.data);
}
