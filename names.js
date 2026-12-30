/* The owner's private page with the names of the students (address /names#key). It holds no name itself: without the key it stays empty. */
import { PAGE as STATS } from "./stats.js";
const CSS = STATS.slice(STATS.indexOf("<style>") + 7, STATS.indexOf("</style>"));
export const NAMES = `<!doctype html><html lang="gu"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>વિદ્યાર્થીઓનાં નામ</title>
<link rel="icon" href="/logo-192.png"><link rel="apple-touch-icon" href="/logo-192.png"><meta name="color-scheme" content="light dark">
<style>${CSS}
.f{display:grid;gap:10px;margin:0 0 12px}input,select{font:inherit;width:100%;min-height:48px;padding:8px 14px;border:1px solid var(--line);border-radius:14px;background:var(--card);color:var(--ink)}
.two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.ch{display:flex;flex-wrap:wrap;gap:8px}.ch button{width:auto;margin:0;min-height:44px;padding:6px 14px;border-radius:99px;font-size:15px;background:var(--card);color:var(--ink);border:1px solid var(--line)}.ch button[aria-pressed=true]{background:#1f3bc4;color:#fff;border-color:#1f3bc4}
ol{list-style:none;margin:0;padding:4px 16px;background:var(--card);border:1px solid var(--line);border-radius:20px}li{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:2px 12px;align-items:baseline;padding:10px 0;border-bottom:1px solid var(--line)}li:last-child{border:0}li b{overflow-wrap:anywhere;font-size:17px}li i{font-style:normal;color:var(--mute);font-size:13px;font-variant-numeric:tabular-nums;min-width:3.2em}li span{color:var(--mute);font-size:14.5px;text-align:right}li em{grid-column:2/-1;font-style:normal;font-size:13.5px;color:#b3440a}li b.no{color:var(--mute);font-weight:500}
@media(prefers-color-scheme:dark){li em{color:#ffb27a}}[hidden]{display:none!important}
</style></head><body><main><header><img src="/logo-192.png" alt=""><div><h1>વિદ્યાર્થીઓનાં નામ</h1><p id="at">લોડ થાય છે…</p></div></header>
<div id="o" hidden><div class="f"><input id="q" type="search" placeholder="નામ શોધો" aria-label="નામ શોધો" autocomplete="off"><div class="two"><select id="d" aria-label="જિલ્લો"></select><select id="s" aria-label="ક્રમ"><option value="new">નવા પહેલાં</option><option value="old">જૂના પહેલાં</option><option value="az">નામ પ્રમાણે</option></select></div><div class="ch" id="c"></div></div><p class="m" id="w" style="margin:0 0 10px"></p><ol id="l"></ol><button id="more">હજુ વધુ બતાવો</button><button id="re">તાજી યાદી લાવો</button><p class="m">આ યાદી ફક્ત તમારા માટે છે. આ link કોઈને મોકલશો નહીં.</p></div></main>
<script>
var K=location.hash.slice(1),$=function(i){return document.getElementById(i)},N=function(n){return Number(n).toLocaleString("en-IN")},A=[],D=[],F="all",V=[],P=100,
E=function(s){return String(s).replace(/[&<>"]/g,function(c){return"&#"+c.charCodeAt(0)+";"})},
BAD=new Set("test testing abc abcd xyz asdf qwerty name naam student user admin app guest unknown none null demo sir madam boy girl king queen police constable talati gpsc psi hello hi ok okay yes no good love study exam teaching gujarat india bharat android mobile phone google none na nil નામ ટેસ્ટ વિદ્યાર્થી પોલીસ કોન્સ્ટેબલ તલાટી એપ મોબાઇલ પરીક્ષા ગુજરાત ભારત હા ના".split(" "));
/* why a name may not be a real one: only a hint for the owner, nothing is changed by it */
function why(n){
  if(!n)return"નામ નથી કે અયોગ્ય શબ્દ હતો, એટલે ખાલી રાખ્યું છે";
  var w=n.toLowerCase().split(/[ .]+/).filter(Boolean),j=w.join("");
  if((j.match(/\\p{L}/gu)||[]).length<3)return"બહુ ટૂંકું નામ";
  if(w.some(function(x){return BAD.has(x)}))return"નામને બદલે બીજો શબ્દ લાગે છે";
  if(D.indexOf(n)>=0)return"નામને બદલે જિલ્લો લખ્યો છે";
  if(w.every(function(x){return x.length===1}))return"ફક્ત છૂટા અક્ષર";
  if(w.some(function(x){return/^[a-z]{4,}$/.test(x)&&!/[aeiouy]/.test(x)||/[bcdfghjklmnpqrstvwxz]{6,}/.test(x)||/(.)\\1\\1/.test(x)||/^(..?)\\1\\1+$/.test(x)||/asdf|qwer|zxcv|hjkl/.test(x)}))return"અર્થ વગરના અક્ષર લાગે છે";
  return"";
}
var one=function(n){return n&&n.trim().split(/[ .]+/).filter(Boolean).length===1};
function pick(){
  var q=$("q").value.trim().toLowerCase(),d=$("d").value,s=$("s").value;
  V=A.filter(function(x){return(!q||x.k.indexOf(q)>=0)&&(d===""||x.d===+d)&&(F==="all"||F==="bad"&&x.y||F==="one"&&x.o&&!x.y)});
  if(s==="az"){var c=new Intl.Collator("gu");V.sort(function(a,b){return(a.n?0:1)-(b.n?0:1)||c.compare(a.n,b.n)})}else V.sort(function(a,b){return s==="new"?b.f-a.f:a.f-b.f});
  P=100;draw();
}
function draw(){
  $("w").textContent=N(V.length)+" વિદ્યાર્થી"+(F==="bad"?". આ ફક્ત અંદાજ છે, સાચાં નામ પણ હોઈ શકે.":F==="one"?". નામ છે પણ અટક લખી નથી.":"");
  $("l").hidden=!V.length;$("l").innerHTML=V.slice(0,P).map(function(x,i){return"<li><i>"+N(i+1)+"</i><b"+(x.n?"":' class="no"')+">"+(x.n?E(x.n):"(ખાલી)")+"</b><span>"+E(D[x.d]||"")+"</span>"+(x.y?"<em>"+x.y+"</em>":"")+"</li>"}).join("");
  $("more").hidden=V.length<=P;
}
function chips(){$("c").innerHTML=[["all","બધાં",A.length],["bad","ચકાસવા જેવાં",A.filter(function(x){return x.y}).length],["one","અટક વગરનાં",A.filter(function(x){return x.o&&!x.y}).length]].map(function(x){return'<button data-f="'+x[0]+'" aria-pressed="'+(F===x[0])+'">'+x[1]+": "+N(x[2])+"</button>"}).join("")}
function go(){
  if(!K){$("at").textContent="Link અધૂરી છે. મોકલેલી આખી link ખોલો.";return}
  $("at").textContent="લોડ થાય છે…";
  fetch("/api/names.json",{headers:{"x-key":K},cache:"no-store"}).then(function(r){if(!r.ok)throw r.status;return r.json()}).then(function(v){
    var d=$("d").value;D=v.dist;A=v.list.map(function(x){return{n:x[0],k:x[0].toLowerCase(),d:x[1],f:x[2],y:why(x[0]),o:one(x[0])}});
    $("d").innerHTML='<option value="">બધા જિલ્લા</option>'+D.map(function(x,i){return'<option value="'+i+'">'+E(x)+"</option>"}).join("");$("d").value=d;
    $("at").textContent=N(A.length)+" વિદ્યાર્થી · "+new Date().toLocaleString("gu-IN",{day:"numeric",month:"long",hour:"numeric",minute:"2-digit"});$("o").hidden=false;chips();pick();
  }).catch(function(e){$("at").textContent=e===404?"આ link સાચી નથી.":"યાદી આવી નહીં. ઇન્ટરનેટ ચાલુ કરીને ફરી ખોલો."});
}
var T=0;$("q").addEventListener("input",function(){clearTimeout(T);T=setTimeout(pick,200)});$("d").addEventListener("change",pick);$("s").addEventListener("change",pick);
$("c").addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;F=b.dataset.f;chips();pick()});
$("more").addEventListener("click",function(){P+=200;draw()});$("re").addEventListener("click",go);
go();addEventListener("hashchange",function(){location.reload()});
</script></body></html>`;
