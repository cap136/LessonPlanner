/* ===================== LESSON PLANNER SITE BRIDGE =====================
   The planner in index.html is the same one that runs inside the Lesson Plan
   Library sheet. On this site, this file stands in for google.script.run:
   • Library banks (banks/*.json) are added to the Resources and Standards.
   • Try it mode keeps plans in this browser.
   • Sheet mode reads and saves YOUR Google Sheet through the Lesson Planner
     Connect script (connect/lesson-planner-connect.gs). The link and key stay
     in this browser; plans never go to GitHub. */
(function(){
var BLANK='https://docs.google.com/spreadsheets/d/1xzFPO21pYV1eEcFO6sl3zgQHjpXc7vcfW8WhGG1lmDw/copy';
function lsGet(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(x){return d}}
function lsSet(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch(x){}}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function conn(){return lsGet('lp:conn',null)}
function mode(){return conn()?'sheet':lsGet('lp:mode','')==='local'?'local':''}
function chosen(){var b=lsGet('lp:banks',null);return b||(mode()==='local'?['standards','example-school']:['standards'])}

/* connect link from another device: #connect=<code> */
var m=/[#&]connect=([^&]+)/.exec(location.hash);
if(m){try{var o=JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g,'+').replace(/_/g,'/')))));if(o.url&&o.key)lsSet('lp:conn',{url:o.url,key:o.key})}catch(x){}history.replaceState(null,'',location.pathname+location.search)}
window.__P={};new URLSearchParams(location.search).forEach(function(v,k){window.__P[k]=v});

/* ---------- the Google Sheet (Connect script) ---------- */
function remote(fn,args,c){c=c||conn();if(!c)return Promise.reject(new Error('Not connected'));
  return fetch(c.url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({key:c.key,fn:fn,args:args||[]})})
   .then(function(r){return r.json().catch(function(){throw new Error('The Connect script answered with something unexpected. Check it is deployed as a Web app for Anyone, and that you used the newest deployment link.')})})
   .then(function(j){if(!j.ok){var er=new Error(j.error||'Request failed');er.code=j.code;throw er}return j.result})}

/* ---------- library banks ---------- */
var BANKS=null,BCACHE={};
function bankList(){return BANKS||(BANKS=fetch('banks/index.json').then(function(r){return r.json()}).catch(function(){return []}))}
function bank(id){return BCACHE[id]||(BCACHE[id]=bankList().then(function(l){var b=l.filter(function(x){return x.id===id})[0];if(!b)return null;return fetch('banks/'+b.file).then(function(r){return r.json()}).then(function(d){d.meta=b;return d})}).catch(function(){return null}))}
function chosenBanks(){return Promise.all(chosen().map(bank)).then(function(a){return a.filter(Boolean)})}
function mergeLib(base){return chosenBanks().then(function(bs){var seen={},out=[];
  function add(r){var k=String(r[3]||'').trim().toLowerCase();if(k&&seen[k])return;if(k)seen[k]=1;out.push(r)}
  (base||[]).forEach(add);
  bs.forEach(function(b){if(b.meta.kind!=='resources')return;b.rows.forEach(function(r){var x=r.slice();x[0]=b.meta.id+':'+r[0];add(x)})});
  return JSON.stringify(out)})}
function mergeStd(base){return chosenBanks().then(function(bs){var seen={},out=[],w=lsGet('lp:wording',{});
  function add(o){var k=o.Code+'|'+o.Type;if(seen[k])return;seen[k]=1;if(w[k])o['Official Wording']=w[k];out.push(o)}
  (base||[]).forEach(add);
  bs.forEach(function(b){if(b.meta.kind!=='standards')return;b.rows.forEach(function(r){var o={};b.head.forEach(function(h,i){o[h]=r[i]});add(o)})});
  return JSON.stringify(out)})}

/* ---------- Try it mode: plans in this browser ---------- */
function LS(){return lsGet('lp:local',{plans:[],links:[]})}
function saveLS(d){lsSet('lp:local',d)}
function now(){var d=new Date(),p=function(n){return ('0'+n).slice(-2)};return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes())}
function nextId(list){var mx=0;list.forEach(function(p){mx=Math.max(mx,parseInt(String(p['Plan ID']).slice(1))||0)});return 'P'+('000'+(mx+1)).slice(-3)}
function b64(buf){var s='',u=new Uint8Array(buf);for(var i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)}
var LOCAL={
  getConfig:function(){return lsGet('lp:localcfg',{})},
  getLibrary:function(){return mergeLib([])},
  getStandards:function(){return mergeStd([])},
  getPlans:function(){var d=LS();return JSON.stringify({plans:d.plans,links:d.links})},
  savePlan:function(p){var d=LS(),id=p['Plan ID'];if(!id)id=nextId(d.plans);var o={};for(var k in p)o[k]=p[k]==null?'':String(p[k]);o['Plan ID']=id;o.Updated=now();
    var i=d.plans.findIndex(function(x){return x['Plan ID']===id});if(i<0)d.plans.push(o);else d.plans[i]=o;saveLS(d);return id},
  savePlanResources:function(id,list){var d=LS();d.links=d.links.filter(function(k){return k['Plan ID']!==id}).concat(list.map(function(o,i){return {'Plan ID':id,'Resource ID':o.rid||'','Resource Name':o.name||'','Link':o.link||'','Lesson Part':o.part||'','Order':String(i+1),'Note':o.note||''}}));saveLS(d);return true},
  saveWording:function(type,code,text){var w=lsGet('lp:wording',{});w[code+'|'+type]=text;lsSet('lp:wording',w);return true},
  getPreviewMapPlanner:function(){return {}},
  fileForPrint:function(url){url=String(url||'').trim();var no={ok:false,why:'In Try it mode only direct PDF or picture links that allow it can be printed. Connect your Google Sheet (⚙️) to print Drive and Dropbox files.'};
    if(!/^https?:/i.test(url))return {ok:false,why:'No file link'};
    return fetch(url).then(function(r){if(!r.ok)throw 0;var ct=r.headers.get('Content-Type')||'';return r.arrayBuffer().then(function(b){var h=String.fromCharCode.apply(null,new Uint8Array(b.slice(0,4)));
      if(h==='%PDF')return {ok:true,name:'file.pdf',type:'application/pdf',b64:b64(b)};if(/image\/(png|jpeg)/.test(ct))return {ok:true,name:'image',type:ct,b64:b64(b)};return no})}).catch(function(){return no})}
};
function call(fn,args){args=args||[];
  if(mode()==='local'){var f=LOCAL[fn];if(!f)return Promise.reject(new Error('Not available in Try it mode: '+fn));try{return Promise.resolve(f.apply(null,args))}catch(er){return Promise.reject(er)}}
  if(fn==='getLibrary')return remote('getLibrary').then(function(s){return mergeLib(JSON.parse(s||'[]'))});
  if(fn==='getStandards')return remote('getStandards').then(function(s){return mergeStd(JSON.parse(s||'[]'))});
  return remote(fn,args)}
window.LP_CALL=call;

/* google.script.run, the website way */
function runner(ok,no){return new Proxy({},{get:function(_,n){
  if(n==='withSuccessHandler')return function(h){return runner(h,no)};
  if(n==='withFailureHandler')return function(h){return runner(ok,h)};
  if(n==='withUserObject')return function(){return runner(ok,no)};
  return function(){call(n,[].slice.call(arguments)).then(function(r){ok&&ok(r)},function(er){if(er.code==='key')setupScreen(er.message);no&&no(er)})}}})}
window.google={script:{run:runner()}};

/* ---------- screens ---------- */
function $(i){return document.getElementById(i)}
function hideApp(){var N=$('nav');if(N)N.innerHTML='';var nb=document.querySelector('[data-a="newPlan"]');if(nb)nb.style.display='none'}
function btns(){var r=document.querySelector('.brand .right');if(!r||$('lpBanks'))return;
  r.insertAdjacentHTML('beforeend','<span id="lpMode" style="font-weight:800;font-size:13px;opacity:.9">'+(mode()==='local'?'🧪 Try it mode':'🔗 Google Sheet')+'</span><button id="lpBanks" style="color:var(--ink)" title="Choose the libraries to pull from">📚 Banks</button><button id="lpConn" style="color:var(--ink)" title="Settings and connection">⚙️</button>');
  $('lpBanks').onclick=banksPanel;$('lpConn').onclick=function(){setupScreen()}}
function startApp(cfg){window.__CFG=cfg||{};document.title=(__CFG['School name']?__CFG['School name']+' – ':'')+'Lesson Planner';btns();
  [].slice.call(document.querySelectorAll('script[type="text/plain"][data-app]')).forEach(function(s){var n=document.createElement('script');n.textContent=s.textContent;document.body.appendChild(n)})}

function overlay(html){var o=$('lpOv');if(!o){o=document.createElement('div');o.id='lpOv';o.style.cssText='position:fixed;inset:0;background:rgba(29,22,38,.45);z-index:50;display:flex;align-items:flex-start;justify-content:center;padding:4vh 12px;overflow:auto';document.body.appendChild(o);o.onclick=function(e){if(e.target===o)o.remove()}}
  o.innerHTML='<div class="sec" style="max-width:720px;width:100%;margin:0">'+html+'</div>';return o}

function banksPanel(){bankList().then(function(l){var on=chosen();
  var h='<div class="bar" style="justify-content:space-between"><h2>📚 Library banks</h2><button data-x>✕</button></div><p class="meta" style="margin-top:0">Pick the libraries this planner pulls from. They show up in Resources, the Standards map and the "add to plan" suggestions.'+(mode()==='sheet'?' Your own sheet’s library is always included.':'')+'</p>';
  h+=l.map(function(b){return '<label style="display:flex;gap:10px;align-items:flex-start;border:2px solid var(--line);border-radius:12px;padding:10px;margin:8px 0;cursor:pointer;font-weight:400"><input type="checkbox" data-bank="'+esc(b.id)+'"'+(on.indexOf(b.id)>=0?' checked':'')+' style="margin-top:5px;width:20px;height:20px"><span><b style="font-size:16px">'+esc(b.emoji)+' '+esc(b.name)+'</b> <span class="meta">'+b.count.toLocaleString()+(b.kind==='standards'?' standards':' resources')+(b.plans?' · '+b.plans+' example plans':'')+'</span><br><span class="meta">'+esc(b.about)+'</span></span></label>'}).join('');
  var ex=l.filter(function(b){return b.plans})[0];
  if(ex&&mode()==='local')h+='<div class="bar" style="margin-top:10px"><button data-explans>➕ Add the '+ex.plans+' example plans</button><span class="meta">Adds '+esc(ex.name)+' plans to this browser, dated this week and the next two.</span></div>';
  h+='<div class="bar" style="margin-top:12px"><button class="pri" data-save>Save and reload</button><span class="meta" id="lpBm"></span></div>';
  var o=overlay(h);o.querySelector('[data-x]').onclick=function(){o.remove()};
  o.querySelector('[data-save]').onclick=function(){lsSet('lp:banks',[].slice.call(o.querySelectorAll('[data-bank]:checked')).map(function(c){return c.dataset.bank}));location.reload()};
  var eb=o.querySelector('[data-explans]');if(eb)eb.onclick=function(){addExamples(ex.id).then(function(n){o.querySelector('#lpBm').textContent='Added '+n+' plans. Reloading…';setTimeout(function(){location.reload()},700)})}})}

function addExamples(id){return bank(id).then(function(b){var d=LS(),days=[],t=new Date();t.setHours(12);while(days.length<15){if(t.getDay()%6)days.push(new Date(t));t.setDate(t.getDate()+1)}
  var iso=function(x){return x.getFullYear()+'-'+('0'+(x.getMonth()+1)).slice(-2)+'-'+('0'+x.getDate()).slice(-2)},byId={};b.rows.forEach(function(r){byId[r[0]]=r});
  b.plans.forEach(function(p,i){var o={};for(var k in p)if(k!=='_links')o[k]=p[k];o['Plan ID']=nextId(d.plans);o.Date=iso(days[i%days.length]);o.Updated=now();d.plans.push(o);
    (p._links||[]).forEach(function(k,j){var r=byId[k.rid];if(r)d.links.push({'Plan ID':o['Plan ID'],'Resource ID':b.meta.id+':'+r[0],'Resource Name':r[1],'Link':r[3],'Lesson Part':k.part,'Order':String(j+1),'Note':''})})});
  saveLS(d);return b.plans.length})}

function download(name,text){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download=name;document.body.appendChild(a);a.click();a.remove()}

function setupScreen(msg){var c=conn()||{},md=mode(),A=$('app'),here=location.href.split('#')[0].split('?')[0],raw=here.replace(/[^/]*$/,'')+'connect/lesson-planner-connect.gs',loc=LS();
  hideApp();
  var connectForm='<ol style="line-height:1.7;padding-left:20px"><li>No Lesson Plan Library yet? <a href="'+BLANK+'" target="_blank" rel="noopener">Make a copy of the blank one ↗</a>. Already have one? Use it.</li>'+
  '<li>Tap <button id="lpCopy">📋 Copy the Connect script</button> then open <a href="https://script.new" target="_blank" rel="noopener">script.new ↗</a>, delete what is there and paste it. (<a href="'+raw+'" target="_blank" rel="noopener">see the script</a>)</li>'+
  '<li>Paste your sheet link at the top of the script (<b>SHEET_LINK</b>). Choose <b>setup</b>, click <b>Run</b>, allow it, and copy the <b>KEY</b> from the Execution log.</li>'+
  '<li><b>Deploy → New deployment → Web app</b>. Execute as <b>Me</b>, Who has access <b>Anyone</b>. Copy the <b>Web app URL</b>.</li>'+
  '<li>Paste both here.</li></ol>'+
  '<label>Web app URL</label><input id="lpUrl" style="width:100%" placeholder="https://script.google.com/macros/s/…/exec" value="'+esc(c.url)+'">'+
  '<label>Key</label><input id="lpKey" style="width:100%" placeholder="Paste the key from the Execution log" value="'+esc(c.key)+'">'+
  '<div class="bar" style="margin-top:12px"><button class="pri" id="lpGo">Connect</button>'+(md==='sheet'?'<button id="lpLink">Copy a link for another device</button><button id="lpOff">Disconnect this device</button>':'')+'<span class="meta" id="lpMsg"></span></div>'+
  (md==='sheet'&&loc.plans.length?'<div class="bar"><button id="lpMove">⬆️ Copy my '+loc.plans.length+' Try it plans into my sheet</button><span class="meta" id="lpMvMsg"></span></div>':'')+
  '<p class="meta">The link and key are saved only in this browser. Anyone who opens this site without your key never sees your plans.</p>';
  var h='<div class="sec" style="max-width:780px;margin:0 auto 14px">'+(md?'<div class="bar" style="justify-content:space-between"><h2>⚙️ Settings</h2><button id="lpBack">← Back to my planner</button></div>':'<h2>👋 Welcome to the Lesson Planner</h2><p class="meta">Plan lessons, put them on a calendar, connect them to Ohio standards, attach resources and print a whole day as one PDF.</p>')+
   (msg?'<p style="background:#ffe1d9;color:#b23a1e;padding:8px 12px;border-radius:10px;font-weight:800">'+esc(msg)+'</p>':'');
  if(!md)h+='<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin:12px 0"><div class="sec" style="margin:0"><h3>🧪 Try it now</h3><p class="meta">No setup. Plans are saved in this browser. Starts with the Standards and Example School banks, and you can add the example plans.</p><button class="pri" id="lpTry">Start planning</button></div><div class="sec" style="margin:0"><h3>🔗 Use my Google Sheet</h3><p class="meta">Plans live in your own Lesson Plan Library sheet, on every device. About 5 minutes to set up, once.</p><button id="lpShow">Set it up</button></div></div><div id="lpCf" hidden>'+connectForm+'</div>';
  else if(md==='local')h+='<h3>🧪 Try it mode</h3><p class="meta">'+loc.plans.length+' plans saved in this browser. Download a backup now and then: clearing your browser data erases them.</p>'+
   '<label>School or class name</label><input id="lpName" style="width:100%" value="'+esc((lsGet('lp:localcfg',{})['School name'])||'')+'" placeholder="Shows in the tab title">'+
   '<div class="bar" style="margin-top:10px"><button id="lpBk">⬇️ Download backup</button><label class="btn alt" style="padding:6px 12px;cursor:pointer;margin:0">⬆️ Restore backup<input type="file" id="lpRs" accept=".json" hidden></label><button id="lpClr">🗑️ Clear browser plans</button><span class="meta" id="lpLm"></span></div>'+
   '<h3 style="margin-top:16px">🔗 Move to my Google Sheet</h3><p class="meta">Connect your sheet, then copy these plans into it from this page.</p><button id="lpShow">Set it up</button><div id="lpCf" hidden>'+connectForm+'</div>';
  else h+='<h3>🔗 Connected to your Google Sheet</h3>'+connectForm;
  h+='</div>';A.innerHTML=h;
  var say=function(t){if($('lpMsg'))$('lpMsg').textContent=t};
  if($('lpBack'))$('lpBack').onclick=function(){location.reload()};
  if($('lpTry'))$('lpTry').onclick=function(){lsSet('lp:mode','local');location.reload()};
  if($('lpShow'))$('lpShow').onclick=function(){$('lpCf').hidden=false;$('lpShow').remove()};
  if($('lpCopy'))$('lpCopy').onclick=function(){fetch(raw).then(function(r){if(!r.ok)throw 0;return r.text()}).then(function(t){return navigator.clipboard.writeText(t)}).then(function(){$('lpCopy').textContent='✅ Copied'},function(){window.open(raw,'_blank')})};
  if($('lpGo'))$('lpGo').onclick=function(){var t={url:$('lpUrl').value.trim(),key:$('lpKey').value.trim()};
    if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec/.test(t.url))return say('That link should start with https://script.google.com/macros/s/ and end with /exec');
    if(!t.key)return say('Paste your key too');say('Checking…');
    remote('ping',[],t).then(function(r){lsSet('lp:conn',t);say('Connected to '+r.sheet+'.'+(loc.plans.length?' You can now copy your Try it plans into it.':' Opening…'));if(loc.plans.length)setupScreen();else setTimeout(function(){location.reload()},500)},function(er){say('⚠️ '+er.message)})};
  if($('lpOff'))$('lpOff').onclick=function(){lsSet('lp:conn',null);lsSet('lp:mode',null);location.reload()};
  if($('lpLink'))$('lpLink').onclick=function(){var code=btoa(unescape(encodeURIComponent(JSON.stringify(conn())))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),u=here+'#connect='+code;
    (navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(function(){say('Copied. Open it once on the other device. It holds your key, so only send it to yourself.')},function(){prompt('Copy this link and open it once on the other device:',u)})};
  if($('lpName'))$('lpName').onchange=function(){var g=lsGet('lp:localcfg',{});g['School name']=this.value.trim();lsSet('lp:localcfg',g)};
  if($('lpBk'))$('lpBk').onclick=function(){download('lesson-planner-backup-'+now().slice(0,10)+'.json',JSON.stringify({local:LS(),banks:chosen(),wording:lsGet('lp:wording',{}),cfg:lsGet('lp:localcfg',{})},null,1))};
  if($('lpRs'))$('lpRs').onchange=function(e){e.target.files[0].text().then(function(t){var o=JSON.parse(t);if(!o.local||!o.local.plans)throw 0;saveLS(o.local);if(o.banks)lsSet('lp:banks',o.banks);if(o.wording)lsSet('lp:wording',o.wording);if(o.cfg)lsSet('lp:localcfg',o.cfg);$('lpLm').textContent='Restored '+o.local.plans.length+' plans.'}).catch(function(){$('lpLm').textContent='That file is not a Lesson Planner backup.'})};
  if($('lpClr'))$('lpClr').onclick=function(){if(confirm('Delete all '+loc.plans.length+' plans saved in this browser? This cannot be undone. Download a backup first if you want to keep them.')){saveLS({plans:[],links:[]});setupScreen()}};
  if($('lpMove'))$('lpMove').onclick=function(){var b=$('lpMove'),M=$('lpMvMsg'),ch=Promise.resolve(),n=0;b.disabled=true;
    loc.plans.forEach(function(p){ch=ch.then(function(){var q={};for(var k in p)q[k]=p[k];var old=q['Plan ID'];q['Plan ID']='';return remote('savePlan',[q]).then(function(id){n++;M.textContent='Copied '+n+' of '+loc.plans.length+'…';
      var ks=loc.links.filter(function(k){return k['Plan ID']===old});return ks.length?remote('savePlanResources',[id,ks.map(function(k){return {rid:k['Resource ID'],name:k['Resource Name'],link:k.Link,part:k['Lesson Part'],note:k.Note}})]):0})})});
    ch.then(function(){M.textContent='✅ All '+n+' plans are in your sheet. They are still in this browser too; clear them from Try it mode if you like.'},function(er){b.disabled=false;M.textContent='⚠️ Stopped after '+n+': '+er.message})}}
window.LP_SETUP=setupScreen;

document.addEventListener('DOMContentLoaded',function(){var md=mode();
  if(!md)return setupScreen();
  if(md==='local')return startApp(LOCAL.getConfig());
  remote('getConfig').then(startApp,function(er){setupScreen(er.code==='key'?er.message:'Could not reach your Lesson Plan Library: '+er.message)})});
})();
