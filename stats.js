/* The owner's private page with the numbers of students (address /stats#key). It holds no numbers itself: without the key it stays empty. */
export const PAGE = `<!doctype html><html lang="gu"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>વિદ્યાર્થીઓના આંકડા</title>
<link rel="icon" href="/logo-192.png"><link rel="apple-touch-icon" href="/logo-192.png"><meta name="color-scheme" content="light dark">
<style>
:root{--bg:#f2f4fb;--card:#fff;--ink:#17204f;--mute:#5b6488;--line:#e0e5f4;--bar:#ff8f12;--soft:#eef1fb}
@media(prefers-color-scheme:dark){:root{--bg:#0a0f26;--card:#141b3d;--ink:#eef1ff;--mute:#a5afd6;--line:#27305c;--soft:#1c2550}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:400 16px/1.5 "Noto Sans Gujarati","Anek Gujarati",system-ui,sans-serif}
main{max-width:640px;margin:0 auto;padding:16px 16px 48px}header{display:flex;align-items:center;gap:12px;margin-bottom:14px}header img{width:46px;height:46px;border-radius:50%;border:2px solid #ff8f12}
h1{font-size:21px;line-height:1.3;margin:0}header p{margin:0;font-size:14px;color:var(--mute)}h2{font-size:18px;margin:24px 0 10px}
.big{display:grid;grid-template-columns:1.4fr 1fr;gap:12px}.big div,.box{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:16px}.big b{display:block;font-size:42px;line-height:1.1;font-variant-numeric:tabular-nums}.big span{color:var(--mute);font-size:15px}
.big div:first-child{background:linear-gradient(135deg,#ff8f12,#e2520a);border:0;color:#fff}.big div:first-child span{color:#fff}
.row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;padding:9px 0;border-bottom:1px solid var(--line)}.row:last-child{border:0}.row b{font-variant-numeric:tabular-nums}.row small{color:#0f8a5f;font-weight:600;margin-left:6px}
@media(prefers-color-scheme:dark){.row small{color:#6ee7b7}}.row i{grid-column:1/-1;height:8px;border-radius:9px;background:var(--soft);overflow:hidden}.row i u{display:block;height:100%;border-radius:9px;background:var(--bar)}
.days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;align-items:end;text-align:center;font-size:13px;color:var(--mute)}.days div{display:grid;gap:4px}.days b{color:var(--ink);font-size:14px}.days u{display:block;border-radius:6px 6px 0 0;background:var(--bar);min-height:3px}
button{font:inherit;font-weight:700;min-height:48px;width:100%;margin-top:20px;border:0;border-radius:16px;background:#1f3bc4;color:#fff}details summary{cursor:pointer;font-weight:700;padding:4px 0}details+details{border-top:1px solid var(--line);margin-top:8px;padding-top:8px}.m{color:var(--mute);font-size:14.5px;margin:10px 0 0}
</style></head><body><main><header><img src="/logo-192.png" alt=""><div><h1>વિદ્યાર્થીઓના આંકડા</h1><p id="at">લોડ થાય છે…</p></div></header><div id="o"></div></main>
<script>
var K=location.hash.slice(1),o=document.getElementById("o"),at=document.getElementById("at"),N=function(n){return Number(n).toLocaleString("en-IN")},E=function(s){return String(s).replace(/[&<>"]/g,function(c){return"&#"+c.charCodeAt(0)+";"})};
function get(q){return fetch("/api/students"+q,{headers:{"x-key":K},cache:"no-store"}).then(function(r){if(!r.ok)throw r.status;return r.json()})}
function rows(l,d){var m=l.length?l[0][1]:1;return l.map(function(x){return'<div class="row"><span>'+E(x[0])+'</span><b>'+N(x[1])+(d&&x[2]?"<small>+"+N(x[2])+" આજે</small>":"")+'</b><i><u style="width:'+Math.max(2,x[1]/m*100)+'%"></u></i></div>'}).join("")}
function days(l){var m={},a=[],mx=1,t=Date.now()+198e5;l.forEach(function(x){m[x[0]]=x[1];mx=Math.max(mx,x[1])});for(var i=6;i>=0;i--){var d=new Date(t-i*864e5),k=d.toISOString().slice(0,10),n=m[k]||0;a.push("<div><b>"+N(n)+'</b><u style="height:'+Math.round(n/mx*90)+'px"></u>'+(i?d.getUTCDate()+"/"+(d.getUTCMonth()+1):"આજ")+"</div>")}return'<div class="days">'+a.join("")+"</div>"}
function go(){
  if(!K){at.textContent="Link અધૂરી છે. મોકલેલી આખી link ખોલો.";return}
  Promise.all([get(""),fetch("/maha/config.json",{cache:"no-store"}).then(function(r){return r.json()}).catch(function(){return{events:[]}})]).then(function(v){
    var s=v[0],ev=(v[1].events||[]).filter(function(e){return Date.parse(e.start)<Date.now()}).reverse();
    return Promise.all(ev.map(function(e){return get("?id="+encodeURIComponent(e.id)).catch(function(){return null})})).then(function(T){
      o.innerHTML='<div class="big"><div><span>કુલ વિદ્યાર્થી</span><b>'+N(s.total)+'</b></div><div><span>આજે નવા</span><b>'+N(s.today)+'</b></div></div><h2>છેલ્લા 7 દિવસ: નવા નોંધાયેલા</h2><div class="box">'+days(s.days||[])+'</div><h2>જિલ્લાવાર ('+s.districts.length+')</h2><div class="box">'+(rows(s.districts,1)||"હજી કોઈ નથી.")+"</div>"
      +(ev.length?"<h2>LIVE ટેસ્ટ: કેટલાએ આપી?</h2><div class=\\"box\\">"+ev.map(function(e,i){var t=T[i];return t?"<details><summary>"+E(e.title)+": "+N(t.total)+"</summary>"+(rows(t.districts)||'<p class="m">આ ટેસ્ટ વખતે જિલ્લો પૂછાતો નહોતો.</p>')+"</details>":""}).join("")+"</div>":"")
      +'<button onclick="go()">તાજા આંકડા લાવો</button><p class="m">27 ડિસેમ્બર 2026 સાંજથી નામ અને જિલ્લો ભરનાર વિદ્યાર્થીઓ ગણાય છે. એપ કાઢીને ફરી install કરનાર ફરી ગણાય છે. આ link કોઈને મોકલશો નહીં.</p>';
      at.textContent=new Date().toLocaleString("gu-IN",{day:"numeric",month:"long",hour:"numeric",minute:"2-digit"})+" ના આંકડા";
    })}).catch(function(e){at.textContent=e===404?"આ link સાચી નથી.":"આંકડા આવ્યા નહીં. ઇન્ટરનેટ ચાલુ કરીને ફરી ખોલો."})}
go();addEventListener("hashchange",function(){location.reload()});
</script></body></html>`;
