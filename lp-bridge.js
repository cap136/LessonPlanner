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
/* Teacher Hub: the shared hub teachers can join (optional). Plans come back from it as #hubplan=<data>. */
var HUB=window.LP_HUB_URL||'https://cap136.github.io/TeacherHub/',HUBIN=null;
(function(){var m=location.hash.match(/^#hubplan=([\w-]+)/);if(!m)return;try{HUBIN=JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g,'+').replace(/_/g,'/')))))}catch(x){}history.replaceState(null,'',location.pathname+location.search)})();

/* ---------- the Google Sheet (Connect script) ---------- */
function remote(fn,args,c){c=c||conn();if(!c)return Promise.reject(new Error('Not connected'));
  return fetch(c.url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({key:c.key,fn:fn,args:args||[]})})
   .then(function(r){return r.json().catch(function(){throw new Error('The Connect script answered with something unexpected. Check it is deployed as a Web app for Anyone, and that you used the newest deployment link.')})})
   .then(function(j){if(!j.ok){var er=new Error(j.error||'Request failed');er.code=j.code;throw er}return j.result})}

/* ---------- library banks ---------- */
var BANKS=null,BCACHE={};
function bankList(){return BANKS||(BANKS=fetch('banks/index.json').then(function(r){return r.json()}).catch(function(){return []}))}
function bank(id){return BCACHE[id]||(BCACHE[id]=bankList().then(function(l){var b=l.filter(function(x){return x.id===id})[0];if(!b)return null;if(b.addon)return addonBank(b);return fetch('banks/'+b.file).then(function(r){return r.json()}).then(function(d){d.meta=b;return d})}).catch(function(){return null}))}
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
  $('lpBanks').onclick=banksPanel;$('lpConn').onclick=function(){setupScreen()};
  r.insertAdjacentHTML('beforeend','<button id="lpHub" style="color:var(--ink)" title="Share plans and plan with other teachers">Teacher Hub</button>');$('lpHub').onclick=hubPanel}
function startApp(cfg){window.__CFG=cfg||{};document.title=(__CFG['School name']?__CFG['School name']+' – ':'')+'Lesson Planner';btns();
  [].slice.call(document.querySelectorAll('script[type="text/plain"][data-app]')).forEach(function(s){var n=document.createElement('script');n.textContent=s.textContent;document.body.appendChild(n)});
  if(__P.paths)setTimeout(function(){pathsFlow(__P.paths)},300);
  if(HUBIN)setTimeout(hubImport,400)}

function overlay(html){var o=$('lpOv');if(!o){o=document.createElement('div');o.id='lpOv';o.style.cssText='position:fixed;inset:0;background:rgba(29,22,38,.45);z-index:50;display:flex;align-items:flex-start;justify-content:center;padding:4vh 12px;overflow:auto';document.body.appendChild(o);o.onclick=function(e){if(e.target===o)o.remove()}}
  o.innerHTML='<div class="sec" style="max-width:720px;width:100%;margin:0">'+html+'</div>';return o}

function banksPanel(){bankList().then(function(l){var on=chosen();
  var h='<div class="bar" style="justify-content:space-between"><h2>📚 Library banks</h2><button data-x>✕</button></div><p class="meta" style="margin-top:0">Pick the libraries this planner pulls from. They show up in Resources, the Standards map and the "add to plan" suggestions.'+(mode()==='sheet'?' Your own sheet’s library is always included.':'')+'</p>';
  h+=l.map(function(b){if(b.addon)return addonCard(b,on);return '<label style="display:flex;gap:10px;align-items:flex-start;border:2px solid var(--line);border-radius:12px;padding:10px;margin:8px 0;cursor:pointer;font-weight:400"><input type="checkbox" data-bank="'+esc(b.id)+'"'+(on.indexOf(b.id)>=0?' checked':'')+' style="margin-top:5px;width:20px;height:20px"><span><b style="font-size:16px">'+esc(b.emoji)+' '+esc(b.name)+'</b> <span class="meta">'+b.count.toLocaleString()+(b.kind==='standards'?' standards':' resources')+(b.plans?' · '+b.plans+' example plans':'')+'</span><br><span class="meta">'+esc(b.about)+'</span></span></label>'}).join('');
  var ex=l.filter(function(b){return b.plans})[0];
  if(ex&&mode()==='local')h+='<div class="bar" style="margin-top:10px"><button data-explans>➕ Add the '+ex.plans+' example plans</button><span class="meta">Adds '+esc(ex.name)+' plans to this browser, dated this week and the next two.</span></div>';
  h+='<div class="bar" style="margin-top:12px"><button class="pri" data-save>Save and reload</button><span class="meta" id="lpBm"></span></div>';
  var o=overlay(h);o.querySelector('[data-x]').onclick=function(){o.remove()};
  wireAddonCards(o,l);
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
/* ===================== ADD-ON BANKS (PATHS Extended) =====================
   An add-on is a bank in banks/index.json with an "addon" block. It stays locked
   until the teacher passes its gate. "gate" is one of:
   • "honor" – the teacher ticks "My classroom uses PATHS".
   • "code"  – the teacher types an access code you gave them (only its SHA-256
               fingerprint is stored here; make one with addons/make-code.html).
   • "login" – the teacher signs in with an approved email through the PATHS Access
               script (connect/paths-addon-login.gs). Only this one checks a list.
   Preview any gate's screen with ?pathsgate=honor|code|login (preview unlocks nothing). */
var RANK={honor:1,code:2,login:3};
var RHEAD=["ID","Resource Name","Source","Link","Category","Subcategory","Grade Level","Cost","Season/Theme","Description","Grade Bands","Subject","Skill","Ohio Standards","Extended Standards","SEL Standards","Alignment","Show on Site","Date Added"];
function aKey(b){return 'lp:addon:'+b.id}
function aState(b){return lsGet(aKey(b),null)}
function unlocked(b){var st=aState(b);if(!st)return false;
  if((RANK[st.via]||0)<(RANK[b.addon.gate]||1))return false;
  if(st.via==='login'&&st.exp&&Date.now()>st.exp)return false;return true}
function sha(t){return crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)).then(function(b){return [].map.call(new Uint8Array(b),function(x){return ('0'+x.toString(16)).slice(-2)}).join('')})}
function normCode(t){return String(t||'').trim().toUpperCase().replace(/\s+/g,'')}
function loginCall(b,fn,data){var u=b.addon.loginUrl;if(!u)return Promise.reject(new Error('The sign-in for this add-on is not set up yet.'));
  var body={fn:fn};for(var k in data)body[k]=data[k];
  return fetch(u,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body)}).then(function(r){return r.json()}).then(function(j){if(!j.ok){var er=new Error(j.error||'Request failed');er.code=j.code;throw er}return j.result})}
var FEED={};
function addonFeed(b){if(FEED[b.id])return FEED[b.id];
  var p=b.addon.gate==='login'?loginCall(b,'feed',{token:(aState(b)||{}).token}).catch(function(er){if(er.code==='token'){lsSet(aKey(b),null)}throw er})
    :fetch(b.addon.feed).then(function(r){if(!r.ok)throw new Error('Could not load PATHS Extended');return r.json()});
  return FEED[b.id]=p.catch(function(er){delete FEED[b.id];throw er})}
function addonBank(b){if(!unlocked(b))return null;return addonFeed(b).then(function(f){return {head:RHEAD,rows:feedRows(f),meta:b,feed:f}}).catch(function(){return null})}

/* one row per lesson room, game, extra, read-aloud and link (same columns as All Resources) */
function feedRows(f){var out=[],n=0,src='PATHS Extended';
  function row(name,link,cat,u,l,desc,skill){n++;out.push(['P'+('0000'+n).slice(-4),name,src,link,cat,'PATHS Unit '+u.unit,'','Free','PATHS Unit '+u.unit+': '+u.title,desc,'','Social-Emotional Learning',skill,'','','','PATHS Lesson '+l.lesson,'TRUE',f.updated||''])}
  (f.units||[]).forEach(function(u){
    if(u.deck)out.push(['PU'+('00'+u.unit).slice(-2),'PATHS '+u.deckName+' slides (Canva)',src,u.deck,'Lesson Slides','PATHS Unit '+u.unit,'','Free','PATHS Unit '+u.unit+': '+u.title,u.about,'','Social-Emotional Learning',u.title,'','','','PATHS Unit '+u.unit,'TRUE',f.updated||'']);
    u.lessons.forEach(function(l){var pre='PATHS L'+l.lesson+' '+l.title+': ';
      row('PATHS Lesson '+l.lesson+': '+l.title+' (game room)',l.link,'SEL Games',u,l,l.question,l.title);
      l.games.forEach(function(g){row(pre+g.title,g.link,'SEL Games',u,l,g.about,l.title)});
      l.extras.forEach(function(g){row(pre+g.title,g.link,g.id==='sheet'||g.id==='cards'?'Printables':'SEL Games',u,l,g.about,l.title)});
      l.books.forEach(function(k){if(k.video)row(pre+k.title+(k.author?' by '+k.author:'')+' (read-aloud)',k.video,'Read-Alouds',u,l,'Read-aloud video for '+l.title,l.title)});
      l.links.forEach(function(k){row(pre+k.label,k.url,'Videos & Links',u,l,'From the lesson slides',l.title)})})});
  return out}

/* ---------- bank panel card ---------- */
function addonCard(b,on){var g=b.addon.gate,lk=!unlocked(b);
  var who={honor:'For classrooms that use PATHS.',code:'Needs an access code.',login:'Sign in with an approved email.'}[g]||'';
  if(lk)return '<div style="display:flex;gap:10px;align-items:flex-start;border:2px dashed var(--line);border-radius:12px;padding:10px;margin:8px 0"><span style="margin-top:2px;font-size:18px" aria-hidden="true">&#128274;</span><span style="flex:1"><b style="font-size:16px">'+esc(b.name)+'</b> <span class="meta">Add-on · locked</span><br><span class="meta">'+esc(b.about)+' '+who+'</span><div class="bar" style="margin-top:6px"><button class="pri" data-unlock="'+esc(b.id)+'">Unlock</button></div></span></div>';
  var st=aState(b);
  return '<div style="border:2px solid var(--line);border-radius:12px;padding:10px;margin:8px 0"><label style="display:flex;gap:10px;align-items:flex-start;cursor:pointer;font-weight:400"><input type="checkbox" data-bank="'+esc(b.id)+'"'+(on.indexOf(b.id)>=0?' checked':'')+' style="margin-top:5px;width:20px;height:20px"><span><b style="font-size:16px">'+esc(b.name)+'</b> <span class="meta">Add-on · unlocked'+(st&&st.email?' for '+esc(st.email):'')+'</span><br><span class="meta">'+esc(b.about)+'</span></span></label>'+
   '<div class="bar" style="margin-top:6px;padding-left:30px"><button data-addplan="'+esc(b.id)+'">Add a PATHS lesson to a plan</button><button data-relock="'+esc(b.id)+'">Lock again</button></div></div>'}
function wireAddonCards(o,l){
  [].forEach.call(o.querySelectorAll('[data-unlock]'),function(x){x.onclick=function(){var b=l.filter(function(y){return y.id===x.dataset.unlock})[0];o.remove();gateDialog(b,null,function(){banksPanel()})}});
  [].forEach.call(o.querySelectorAll('[data-relock]'),function(x){x.onclick=function(){lsSet('lp:addon:'+x.dataset.relock,null);lsSet('lp:banks',chosen().filter(function(i){return i!==x.dataset.relock}));location.reload()}});
  [].forEach.call(o.querySelectorAll('[data-addplan]'),function(x){x.onclick=function(){var b=l.filter(function(y){return y.id===x.dataset.addplan})[0];pickDialog(b,null)}})}

/* ---------- the three gates ---------- */
function gateDialog(b,preview,done){var g=preview||b.addon.gate,P=!!preview;
  var top='<div class="bar" style="justify-content:space-between"><h2>Unlock '+esc(b.name)+'</h2><button data-x>✕</button></div>'+
   (P?'<p style="background:#fff4c2;padding:8px 12px;border-radius:10px;font-weight:800">Preview of the '+esc(g)+' version. Nothing is unlocked in preview.</p>':'')+
   '<p class="meta" style="margin-top:0">'+esc(b.addon.blurb||'Adds PATHS Extended games, worksheets, cue cards and lesson slides to your planner, and lets you add a PATHS lesson to a plan in one step.')+'</p>';
  var body='';
  if(g==='honor')body='<label style="display:flex;gap:10px;align-items:flex-start;font-weight:400;cursor:pointer"><input type="checkbox" id="adOk" style="width:22px;height:22px;margin-top:2px"><span><b>My classroom or school uses the PATHS curriculum.</b><br><span class="meta">PATHS Extended adds games and printables to the PATHS lessons you already teach. It does not replace the PATHS materials.</span></span></label><div class="bar" style="margin-top:12px"><button class="pri" id="adGo">Turn on the add-on</button><span class="meta" id="adMsg"></span></div>';
  else if(g==='code')body='<label>Access code</label><input id="adCode" style="width:100%" placeholder="Type the code you were given" autocomplete="off"><div class="bar" style="margin-top:12px"><button class="pri" id="adGo">Unlock</button><span class="meta" id="adMsg"></span></div>'+(b.addon.contact?'<p class="meta">No code? Ask '+esc(b.addon.contact)+'.</p>':'');
  else body='<div id="adStep1"><label>School email</label><input id="adEmail" type="email" style="width:100%" placeholder="name@school.org" autocomplete="email"><div class="bar" style="margin-top:12px"><button class="pri" id="adSend">Email me a sign-in code</button><span class="meta" id="adMsg"></span></div></div>'+
    '<div id="adStep2" hidden><label>6-digit code from your email</label><input id="adPin" inputmode="numeric" maxlength="6" style="width:100%;font-size:22px;letter-spacing:6px" autocomplete="one-time-code"><div class="bar" style="margin-top:12px"><button class="pri" id="adVerify">Sign in</button><button id="adBack">Use a different email</button><span class="meta" id="adMsg2"></span></div></div>'+
    '<div id="adReq" hidden><p class="meta">That email is not on the PATHS list yet. Send a request. Once it is approved, come back and sign in.</p><label>Your name</label><input id="adName" style="width:100%"><label>School</label><input id="adSchool" style="width:100%"><div class="bar" style="margin-top:12px"><button class="pri" id="adAsk">Ask for access</button><span class="meta" id="adMsg3"></span></div></div>';
  var o=overlay(top+body),q=function(s){return o.querySelector(s)},say=function(id,t){var m=q('#'+id);if(m)m.textContent=t};
  q('[data-x]').onclick=function(){o.remove()};
  function win(st){if(P){say('adMsg','Preview: this is where it would unlock.');say('adMsg2','Preview: this is where it would unlock.');return}
    st.at=now();lsSet(aKey(b),st);var c=chosen();if(c.indexOf(b.id)<0)lsSet('lp:banks',c.concat(b.id));delete BCACHE[b.id];delete FEED[b.id];
    o.innerHTML='<div class="sec" style="max-width:720px;width:100%;margin:0"><h2>Unlocked</h2><p class="meta">'+esc(b.name)+' is on. It now shows in Resources and in the Banks list, where you can also add a PATHS lesson to a plan.</p><div class="bar"><button class="pri" id="adDone">Continue</button></div></div>';
    o.querySelector('#adDone').onclick=function(){o.remove();done?done():location.reload()}}
  if(g==='honor')q('#adGo').onclick=function(){if(!q('#adOk').checked)return say('adMsg','Tick the box first.');win({via:'honor'})};
  else if(g==='code'){var go=function(){var t=normCode(q('#adCode').value);if(!t)return say('adMsg','Type the code first.');say('adMsg','Checking…');
      sha(t).then(function(h){if(P||(b.addon.codes||[]).indexOf(h)>=0)win({via:'code'});else say('adMsg','That code did not work. Check it and try again.')},function(){say('adMsg','This browser cannot check codes. Try another browser.')})};
    q('#adGo').onclick=go;q('#adCode').onkeydown=function(e){if(e.key==='Enter')go()}}
  else{var email='';
    q('#adSend').onclick=function(){email=q('#adEmail').value.trim().toLowerCase();if(!/^\S+@\S+\.\S+$/.test(email))return say('adMsg','Type your email.');
      if(P){q('#adStep1').hidden=true;q('#adStep2').hidden=false;return}
      say('adMsg','Sending…');loginCall(b,'sendCode',{email:email}).then(function(){q('#adStep1').hidden=true;q('#adStep2').hidden=false;q('#adPin').focus()},function(er){if(er.code==='notlisted'){q('#adStep1').hidden=true;q('#adReq').hidden=false}else say('adMsg',er.message)})};
    q('#adBack').onclick=function(){q('#adStep2').hidden=true;q('#adStep1').hidden=false};
    q('#adVerify').onclick=function(){var pin=q('#adPin').value.trim();if(!/^\d{6}$/.test(pin))return say('adMsg2','Type the 6 numbers from the email.');
      if(P)return win({});say('adMsg2','Checking…');loginCall(b,'verify',{email:email,code:pin}).then(function(r){win({via:'login',email:r.email,token:r.token,exp:r.exp})},function(er){say('adMsg2',er.message)})};
    q('#adAsk').onclick=function(){say('adMsg3','Sending…');loginCall(b,'request',{email:email,name:q('#adName').value.trim(),school:q('#adSchool').value.trim()}).then(function(){say('adMsg3','Sent. Once it is approved, come back and sign in.')},function(er){say('adMsg3',er.message)})}}}

/* ---------- add a PATHS lesson to a plan ---------- */
function planFrom(u,l,date,parts){var games=l.games.map(function(g){return g.title}).join(', '),bk=l.books.map(function(k){return k.title+(k.author?' by '+k.author:'')}).join('; ');
  var p={'Plan ID':'',Title:'PATHS Lesson '+l.lesson+': '+l.title,Status:'Planning',Date:date,Subject:'Social-Emotional Learning','Grade Band':'',Group:'',
    Objective:'Students talk about and practice the big question: '+l.question,
    Materials:'PATHS '+u.deckName+' slides'+(l.slide?' (lesson starts on slide '+l.slide+')':'')+'; PATHS Extended games'+(bk?'; read-aloud: '+bk:''),
    Opening:'Ask the big question: '+l.question,
    Teach:'Teach PATHS Lesson '+l.lesson+' from the '+u.deckName+' slides.'+(bk?' Read aloud: '+bk+'.':''),
    'Guided Practice':'Play together on the board: '+games+'.',
    'Independent Practice':'PATHS Extended printable worksheet for this lesson.',
    Supports:'PATHS Extended Adapt panel (picture mode, read aloud); cue and response cards.',
    'Data / Check':'Stand or Sit check: note how many students choose the right answer.',
    Closing:'Come back to the big question. A few students share an answer.',
    Notes:'Made with the PATHS Extended add-on: '+l.link};
  var r=[];function add(name,link,part,on){if(on&&link)r.push({rid:'paths:'+l.lesson+':'+r.length,name:name,link:link,part:part})}
  add('PATHS '+u.deckName+' slides',u.deck,'Teacher Prep',parts.slides);
  add('PATHS Lesson '+l.lesson+' game room',l.link,'Teacher Prep',true);
  l.books.forEach(function(k){add(k.title+' (read-aloud)',k.video,'Teach',parts.books)});
  l.games.forEach(function(g){add(g.title,g.link,'Practice',parts.games)});
  l.extras.forEach(function(g){var pt={move:'Check',sheet:'Practice',cards:'Teacher Prep',res:'Opening'}[g.id];add(g.title,g.link,pt,parts[g.id==='res'?'books':g.id==='move'?'games':'print'])});
  return {plan:p,links:r}}
function pickDialog(b,n){addonFeed(b).then(function(f){var all=[];f.units.forEach(function(u){u.lessons.forEach(function(l){all.push([u,l])})});
  var t=new Date(),iso=t.getFullYear()+'-'+('0'+(t.getMonth()+1)).slice(-2)+'-'+('0'+t.getDate()).slice(-2);
  var opts=f.units.map(function(u){return '<optgroup label="Unit '+u.unit+': '+esc(u.title)+'">'+u.lessons.map(function(l){return '<option value="'+l.lesson+'"'+(String(l.lesson)===String(n)?' selected':'')+'>Lesson '+l.lesson+': '+esc(l.title)+'</option>'}).join('')+'</optgroup>'}).join('');
  var ck=function(k,t){return '<label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" data-part="'+k+'" checked style="width:20px;height:20px">'+t+'</label>'};
  var o=overlay('<div class="bar" style="justify-content:space-between"><h2>Add a PATHS lesson to a plan</h2><button data-x>✕</button></div>'+
    '<label>Lesson</label><select id="pkL" style="width:100%">'+opts+'</select><p class="meta" id="pkQ"></p>'+
    '<label>Date</label><input type="date" id="pkD" value="'+iso+'">'+
    '<label style="margin-top:10px">Attach to the plan</label>'+ck('games','Games and Stand or Sit')+ck('print','Worksheet and cue cards')+ck('slides','Lesson slides')+ck('books','Read-alouds and lesson resources')+
    '<div class="bar" style="margin-top:12px"><button class="pri" id="pkGo">Add to my planner</button><span class="meta" id="pkMsg"></span></div>');
  var q=function(s){return o.querySelector(s)},cur=function(){var v=q('#pkL').value;return all.filter(function(x){return String(x[1].lesson)===v})[0]};
  var showQ=function(){var c=cur();q('#pkQ').textContent=c?'Unit '+c[0].unit+' · '+c[1].question:''};showQ();q('#pkL').onchange=showQ;
  q('[data-x]').onclick=function(){o.remove()};
  q('#pkGo').onclick=function(){var c=cur(),parts={};[].forEach.call(o.querySelectorAll('[data-part]'),function(x){parts[x.dataset.part]=x.checked});
    var made=planFrom(c[0],c[1],q('#pkD').value,parts),btn=q('#pkGo');btn.disabled=true;q('#pkMsg').textContent='Adding…';
    call('savePlan',[made.plan]).then(function(id){return call('savePlanResources',[id,made.links]).then(function(){return id})}).then(function(id){
      if(__P.paths)history.replaceState(null,'',location.pathname);
      o.querySelector('.sec').innerHTML='<h2>Added</h2><p class="meta">'+esc(made.plan.Title)+' is plan '+esc(id)+' on '+esc(made.plan.Date)+', with '+made.links.length+' resources attached.</p><div class="bar"><button class="pri" id="pkOpen">Open the plan</button><button id="pkMore">Add another lesson</button></div>';
      o.querySelector('#pkOpen').onclick=function(){location.href=location.pathname+'?open='+encodeURIComponent(id)};
      o.querySelector('#pkMore').onclick=function(){pickDialog(b,null)}},
     function(er){btn.disabled=false;q('#pkMsg').textContent='Could not add it: '+er.message})}},
  function(er){overlay('<div class="bar" style="justify-content:space-between"><h2>PATHS Extended</h2><button onclick="document.getElementById(\'lpOv\').remove()">✕</button></div><p class="meta">Could not load the PATHS lessons: '+esc(er.message)+'</p>')})}

/* ?paths=12 from a PATHS Extended lesson page; ?pathsgate=code previews a gate */
function pathsFlow(n){bankList().then(function(l){var b=l.filter(function(x){return x.addon&&x.id==='paths'})[0];if(!b)return;
  if(unlocked(b))pickDialog(b,n);else gateDialog(b,null,function(){pickDialog(b,n)})})}
document.addEventListener('DOMContentLoaded',function(){var g=__P.pathsgate;if(g&&RANK[g])bankList().then(function(l){var b=l.filter(function(x){return x.addon&&x.id==='paths'})[0];if(b)gateDialog(b,g,function(){})})});

/* ---------- Teacher Hub ---------- */
function hubEnc(o){return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function hubPanel(){var plans=(window.P||[]).filter(function(p){return p.Status!=='Archived'}),cur=window.S&&S.cur&&S.cur['Plan ID'];
  plans.sort(function(a,b){return String(b.Date||'').localeCompare(String(a.Date||''))});
  var o=overlay('<div class="bar" style="justify-content:space-between"><h2>Teacher Hub</h2><button data-x>✕</button></div>'+
    '<p class="meta" style="margin-top:0">A shared space for teachers: post, share lesson plans, leave notes on each other\'s plans and plan on a drag-and-drop calendar. Joining is up to you. Tap <b>Open Teacher Hub</b> and choose <b>Ask to join</b>.</p>'+
    '<div class="bar"><a class="pri" style="padding:7px 12px;border-radius:8px;text-decoration:none;color:#fff" href="'+esc(HUB)+'" target="_blank" rel="noopener">Open Teacher Hub</a></div>'+
    '<h2 style="margin-top:16px">Share plans</h2><p class="meta" style="margin-top:0">Pick plans to send. In the hub you choose who can see them: just you, teachers you pick, or the whole hub. Group stays here, and Supports, Data and Notes are left out unless you choose to include them there.</p>'+
    (plans.length?'<div style="max-height:46vh;overflow:auto;border:2px solid var(--line);border-radius:12px;padding:4px 10px">'+plans.map(function(p){var id=p['Plan ID'];return '<label style="display:flex;gap:10px;align-items:center;padding:6px 0;font-weight:400;cursor:pointer"><input type="checkbox" data-hp="'+esc(id)+'"'+(id===cur?' checked':'')+' style="width:20px;height:20px"><span><b>'+esc(p.Title||'Untitled plan')+'</b> <span class="meta">'+esc([p.Subject,p['Grade Band'],p.Date].filter(Boolean).join(' · '))+'</span></span></label>'}).join('')+'</div>':'<p class="meta">No plans yet. Make one first, then share it here.</p>')+
    '<div class="bar" style="margin-top:12px"><button class="pri" data-hgo'+(plans.length?'':' disabled')+'>Send to Teacher Hub</button><span class="meta" id="hubMsg"></span></div>');
  o.querySelector('[data-x]').onclick=function(){o.remove()};
  var go=o.querySelector('[data-hgo]');if(go)go.onclick=function(){var ids=[].map.call(o.querySelectorAll('[data-hp]:checked'),function(c){return c.dataset.hp});
    if(!ids.length){$('hubMsg').textContent='Tick at least one plan.';return}
    var K=window.K||[],out=ids.map(function(id){var p=(window.P||[]).filter(function(x){return x['Plan ID']===id})[0],c={};for(var k in p)if(['Plan ID','Group','Share','Updated','Status'].indexOf(k)<0)c[k]=p[k];
      return {plan:c,links:K.filter(function(k){return k['Plan ID']===id}).map(function(k){return {name:k['Resource Name'],link:k.Link,part:k['Lesson Part'],note:k.Note||''}})}});
    var url=HUB+'#lp='+hubEnc({v:1,from:location.href.split('#')[0].split('?')[0],plans:out});
    if(url.length>60000){$('hubMsg').textContent='That is too much to send at once. Try fewer plans.';return}
    window.open(url,'_blank','noopener');$('hubMsg').textContent='Opened Teacher Hub in a new tab. Finish sharing there.'}}
function hubImport(){var d=HUBIN;HUBIN=null;if(!d||!d.plans||!d.plans.length)return;var x=d.plans[0],p=x.plan||{},links=x.links||[];
  var o=overlay('<div class="bar" style="justify-content:space-between"><h2>Add from Teacher Hub</h2><button data-x>✕</button></div>'+
    '<p><b>'+esc(p.Title||'Untitled plan')+'</b><br><span class="meta">'+esc([p.Subject,p['Grade Band']].filter(Boolean).join(' · '))+(links.length?' · '+links.length+' resources':'')+'</span></p>'+
    '<label>Date</label><input type="date" id="hiD" value="'+esc(/^\d{4}-\d\d-\d\d$/.test(p.Date||'')?p.Date:'')+'">'+
    '<div class="bar" style="margin-top:12px"><button class="pri" id="hiGo">Add to my planner</button><span class="meta" id="hiMsg"></span></div>');
  o.querySelector('[data-x]').onclick=function(){o.remove()};
  o.querySelector('#hiGo').onclick=function(){var b=this,plan={};for(var k in p)plan[k]=p[k];plan['Plan ID']='';plan.Date=o.querySelector('#hiD').value;plan.Status=plan.Status||'Planning';b.disabled=true;$('hiMsg').textContent='Adding…';
    call('savePlan',[plan]).then(function(id){return call('savePlanResources',[id,links.map(function(l,i){return {rid:'hub:'+i,name:l.name,link:l.link,part:l.part||'Teacher Prep',note:l.note||''}})]).then(function(){return id})}).then(function(id){
      o.querySelector('.sec').innerHTML='<h2>Added</h2><p class="meta">'+esc(plan.Title||'The plan')+' is plan '+esc(id)+(plan.Date?' on '+esc(plan.Date):'')+'.</p><div class="bar"><button class="pri" id="hiOpen">Open the plan</button></div>';
      o.querySelector('#hiOpen').onclick=function(){location.href=location.pathname+'?open='+encodeURIComponent(id)}},
     function(er){b.disabled=false;$('hiMsg').textContent='Could not add it: '+er.message})}}

window.LP_SETUP=setupScreen;

document.addEventListener('DOMContentLoaded',function(){var md=mode();
  if(!md)return setupScreen();
  if(md==='local')return startApp(LOCAL.getConfig());
  remote('getConfig').then(startApp,function(er){setupScreen(er.code==='key'?er.message:'Could not reach your Lesson Plan Library: '+er.message)})});
})();
