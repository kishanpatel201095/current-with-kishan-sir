/* Current With Kishan Sir: offline helper.
   Always tries the network first, so anything changed online shows at once.
   With no network (or a very slow one) it serves the copy saved on the last visit. PDFs are not saved (too large). */
const C="cwks-v2";
const SHELL=["./","app.js","data.js","games.js","india.js","visual.js","manifest.json","logo-192.png","logo-360.jpg","notice.json","jobs.json","updates.json","exams.json","pdf/index.json"];
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)).catch(()=>{}))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
const keep=(r,res)=>{if(res&&(res.ok||res.type==="opaque")){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp)).catch(()=>{})}return res};
self.addEventListener("fetch",e=>{
  const r=e.request;if(r.method!=="GET")return;
  const u=new URL(r.url),font=u.hostname==="fonts.googleapis.com"||u.hostname==="fonts.gstatic.com";
  if((u.origin!==location.origin&&!font)||u.pathname.endsWith(".pdf")||u.pathname.endsWith("sw.js")||u.pathname.startsWith("/api/"))return;
  if(font){e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>keep(r,res))));return}
  const saved=()=>caches.match(r,{ignoreSearch:true});
  const net=fetch(r).then(res=>keep(r,res));net.catch(()=>{});
  const slow=new Promise(ok=>setTimeout(ok,4000)).then(saved).then(m=>m||net);
  e.respondWith(Promise.race([net,slow]).catch(()=>saved().then(m=>m||(r.mode==="navigate"?caches.match("./"):Response.error()))));
});
