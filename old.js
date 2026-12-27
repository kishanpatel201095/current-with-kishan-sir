/* Only for phones with an old browser engine (Android System WebView before 123): index.html loads this file just for them, before the other scripts.
   1. the few functions that those engines lack; 2. the page's styles rewritten into forms that they know (colours of light and dark mode, mixed colours, inset, gaps in rows).
   Newer phones never load it, so nothing changes for them. */
(function(){
  function add(o,k,f){if(!o[k])Object.defineProperty(o,k,{value:f,configurable:true,writable:true})}
  add(Array.prototype,"flatMap",function(f,t){return Array.prototype.concat.apply([],this.map(f,t))});
  add(Array.prototype,"flat",function(){return Array.prototype.concat.apply([],this)});
  add(Array.prototype,"at",function(i){return this[i<0?this.length+i:i]});
  add(String.prototype,"at",function(i){return this[i<0?this.length+i:i]});
  add(Object,"fromEntries",function(x){var o={};Array.from(x).forEach(function(p){o[p[0]]=p[1]});return o});
  add(String.prototype,"replaceAll",function(a,b){return a instanceof RegExp?this.replace(a,b):this.split(a).join(b)});
  add(String.prototype,"matchAll",function(r){var a=[],m,x=new RegExp(r.source,r.flags);while((m=x.exec(this))){a.push(m);if(m[0]==="")x.lastIndex++}return a[Symbol.iterator]()});
  if(window.AbortSignal&&!AbortSignal.timeout)AbortSignal.timeout=function(ms){var c=new AbortController();setTimeout(function(){c.abort()},ms);return c.signal};

  var ok=function(p,v){try{return CSS.supports(p,v)}catch(e){return false}},root=document.documentElement;
  var noMix=!ok("color","color-mix(in srgb,red,blue)"),noInset=!ok("inset","0"),noClamp=!ok("width","clamp(1px,2px,3px)"),noIn=!ok("margin-inline","0"),noDvh=!ok("height","1dvh");
  // one function call, brackets counted: f gets its arguments
  function call(s,name,f){
    var i=0,k,out="";
    while((k=s.indexOf(name+"(",i))>=0){
      if(k&&/[\w-]/.test(s[k-1])){out+=s.slice(i,k+1);i=k+1;continue}
      var d=1,j=k+name.length+1,st=j,a=[];
      for(;j<s.length&&d;j++){if(s[j]==="(")d++;else if(s[j]===")")d--;else if(s[j]===","&&d===1){a.push(s.slice(st,j));st=j+1}}
      a.push(s.slice(st,j-1));out+=s.slice(i,k)+f(a.map(function(x){return x.trim()}));i=j;
    }
    return out+s.slice(i);
  }
  function parts(v){var o=[],d=0,w="",i;for(i=0;i<v.length;i++){if(v[i]==="(")d++;if(v[i]===")")d--;if(/\s/.test(v[i])&&!d){if(w)o.push(w);w=""}else w+=v[i]}if(w)o.push(w);return o} // the brackets of calc() stay together
  function four(v){var p=parts(v);return[p[0],p[1]||p[0],p[2]||p[0],p[3]||p[1]||p[0]]}
  function mix(a){ // color-mix(in srgb, X p%, Y)
    var x=a[1].replace(/\s+[\d.]+%$/,""),y=a[2]||"";
    return y==="transparent"?"rgba(40,50,110,.2)":/^var\(--card\)/.test(y)?"var(--soft)":/^var\(--ink\)/.test(y)?"var(--ink)":x;
  }
  function change(s,dark){
    s=call(s,"light-dark",function(a){return a[dark?1:0]});
    if(noMix)while(s.indexOf("color-mix(")>=0)s=call(s,"color-mix",mix);
    if(noInset)s=s.replace(/([{;\s])inset:([^;}!]+)/g,function(m,p,v){v=four(v.trim());return p+"top:"+v[0]+";right:"+v[1]+";bottom:"+v[2]+";left:"+v[3]})
      .replace(/([{;\s])inset-inline-start:/g,"$1left:").replace(/([{;\s])inset-inline-end:/g,"$1right:");
    if(noIn)s=s.replace(/([{;\s])(margin|padding)-(inline|block):([^;}!]+)/g,function(m,p,n,d,v){v=parts(v);var e=d==="inline"?["left","right"]:["top","bottom"];return p+n+"-"+e[0]+":"+v[0]+";"+n+"-"+e[1]+":"+(v[1]||v[0])});
    if(noClamp){s=call(s,"clamp",function(a){return a[0]});s=call(s,"max",function(a){return a[0]});s=call(s,"min",function(a){return a[0]})}
    if(noInset)s=s.replace(/display:grid;place-items:center/g,"display:flex;flex-direction:column;align-items:center;justify-content:center"); // a button cannot be a grid there
    if(noDvh)s=s.replace(/(\d)[ds]vh/g,"$1vh");
    return s.replace(/overflow-x:clip/g,"overflow-x:hidden").replace(/#pop:is\(([^)]*)\) \.pop-x/g,function(m,l){return l.split(",").map(function(x){return"#pop"+x+" .pop-x"}).join(",")});
  }
  // is a gap between the parts of a row known?
  function gapOk(){var d=document.createElement("div");d.style.cssText="display:flex;flex-direction:column;row-gap:1px;position:absolute";d.appendChild(document.createElement("i"));d.appendChild(document.createElement("i"));document.body.appendChild(d);var r=d.scrollHeight===1;document.body.removeChild(d);return r}
  function gaps(css){ // margins in place of the gaps
    var disp={},dir={},wrap={},out="";
    function each(f){
      css.replace(/\/\*[\s\S]*?\*\//g,"").replace(/([^{}]+)\{([^{}]*)\}/g,function(m,sel,b){if(!/^\s*(@|from|to|\d)/.test(sel))sel.split(/,(?![^(]*\))/).forEach(function(x){f(x.trim(),b)});return m});
    }
    each(function(x,b){var m=/(?:^|;)\s*display:\s*([\w-]+)/.exec(b);if(m&&m[1]!=="none")disp[x]=m[1];m=/flex-direction:\s*([\w-]+)/.exec(b);if(m)dir[x]=m[1];if(/flex-wrap:\s*wrap/.test(b))wrap[x]=1});
    each(function(x,b){
      var m=/(?:^|;)\s*gap:\s*([^;!]+)/.exec(b);if(!m||!/flex/.test(disp[x]||"")||/::/.test(x))return;
      var g=parts(m[1]),row=g[0],col=g[1]||g[0];if(row==="0"&&col==="0")return;
      out+=/column/.test(dir[x]||"")?x+">*+*{margin-top:"+row+"}":wrap[x]?x+">*{margin-right:"+col+";margin-bottom:"+row+"}":x+">*+*{margin-left:"+col+"}"+["svg","img","i","b","span"].map(function(t){return x+">"+t+":only-child"}).join(",")+"{margin-right:"+col+"}"; // a lone picture has its text after it
    });
    return out;
  }
  var all=[].slice.call(document.querySelectorAll("style")).map(function(e){return{e:e,s:e.textContent}}),gapSheet=null;
  var sys=window.matchMedia("(prefers-color-scheme: dark)"),was=null;
  function paint(){
    var t=root.getAttribute("data-theme"),d=t?t==="dark":sys.matches;if(d===was)return;was=d;
    all.forEach(function(x){var n=change(x.s,d);if(n!==x.s)x.e.textContent=n});
  }
  paint();
  if(noInset){ // engines in which a button cannot be a grid
    var fix=document.createElement("style");document.body.appendChild(fix);
    fix.textContent="#dRows button,#dRows button:active:not(:disabled){display:flex}#dRows button>*{margin-right:9px}#dRows button>span{flex:1}#dRows button>svg{width:16px;flex:none;margin:0}";
  }
  try{if(!gapOk()){gapSheet=document.createElement("style");gapSheet.textContent=gaps(all.map(function(x){return change(x.s,was)}).join("\n"));document.head.insertBefore(gapSheet,document.head.querySelector("style"))}}catch(e){}
  try{new MutationObserver(paint).observe(root,{attributes:true,attributeFilter:["data-theme"]})}catch(e){}
  if(sys.addListener)sys.addListener(paint);
})();
