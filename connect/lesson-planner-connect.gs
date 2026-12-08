/* =====================================================================
   LESSON PLANNER CONNECT  (for the Lesson Planner website)
   Lets your Lesson Planner site (GitHub Pages) read and save the plans in
   YOUR Lesson Plan Library Google Sheet. Your plans never go to GitHub.

   SET IT UP ONCE (about 5 minutes):
   1. Go to https://script.new (signed in to the Google account that owns
      your Lesson Plan Library sheet). Name the project "Lesson Planner Connect".
   2. Delete what is there and paste this whole file.
   3. Paste your Lesson Plan Library sheet link between the quotes below.
   4. Pick "setup" in the function menu at the top and click Run.
      Allow the permissions. Open "Execution log": copy your KEY.
   5. Deploy → New deployment → ⚙️ Web app.
      Execute as: Me.   Who has access: Anyone.   Deploy.
      Copy the Web app URL.
   6. On your Lesson Planner site, paste the URL and the KEY. Done.

   "Anyone" only means the site can reach this script. Nothing is shared
   without your KEY, and the KEY only lives on your own devices.
   New key: run "newKey" (every device then needs the new key).
   ===================================================================== */
var SHEET_LINK = 'PASTE YOUR LESSON PLAN LIBRARY SHEET LINK HERE';

function book_(){var m=/\/d\/([\w-]{20,})/.exec(SHEET_LINK)||/^([\w-]{20,})$/.exec(String(SHEET_LINK).trim());
  if(!m)throw new Error('Paste your Lesson Plan Library sheet link at the top of the Lesson Planner Connect script.');
  return SpreadsheetApp.openById(m[1])}
function key_(){return PropertiesService.getScriptProperties().getProperty('LP_KEY')||''}
function setup(){var p=PropertiesService.getScriptProperties();if(!p.getProperty('LP_KEY'))p.setProperty('LP_KEY',Utilities.getUuid().replace(/-/g,''));
  var b=book_(),need=['Lesson Plans','Plan Resources','All Resources','Standards'],miss=need.filter(function(n){return !b.getSheetByName(n)});
  authorizePrintDay();
  Logger.log('Connected to: '+b.getName()+(miss.length?'\n⚠️ Missing tabs: '+miss.join(', '):''));
  Logger.log('YOUR KEY (paste it on your Lesson Planner site): '+key_());
  return key_()}
function newKey(){PropertiesService.getScriptProperties().setProperty('LP_KEY',Utilities.getUuid().replace(/-/g,''));Logger.log('NEW KEY: '+key_())}

/* ---------- the website talks to these ---------- */
var API_={ping:function(){return {sheet:book_().getName()}},getConfig:function(){return settings_()},
  getLibrary:getLibrary,getPlans:getPlans,getStandards:getStandards,savePlan:savePlan,savePlanResources:savePlanResources,
  saveWording:saveWording,fileForPrint:fileForPrint,getPreviewMapPlanner:getPreviewMapPlanner};
function out_(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON)}
function same_(a,b){a=String(a||'');b=String(b||'');if(!a||!b||a.length!==b.length)return false;var d=0;for(var i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
function doPost(e){try{var q=JSON.parse((e&&e.postData&&e.postData.contents)||'{}');
  if(!same_(q.key,key_()))return out_({ok:false,code:'key',error:'That key does not match. Check the key from the Lesson Planner Connect script.'});
  var f=API_[q.fn];if(!f)return out_({ok:false,error:'Unknown request: '+q.fn});
  return out_({ok:true,result:f.apply(null,q.args||[])})}catch(err){return out_({ok:false,error:String(err&&err.message||err)})}}
function doGet(){return HtmlService.createHtmlOutput('<p style="font:16px system-ui;padding:20px">✅ Lesson Planner Connect is running. Paste this page’s web address and your key on your Lesson Planner site.</p>')}

/* ---------- Lesson Plan Library (same as the sheet's own Code.gs) ---------- */
function settings_(){var o={};try{var v=book_().getSheetByName('Settings').getDataRange().getDisplayValues();v.slice(1).forEach(function(r){if(r[0])o[String(r[0]).trim()]=String(r[1]||'').trim()})}catch(e){}return o}
function getLibrary(){var v=book_().getSheetByName('All Resources').getDataRange().getDisplayValues();return JSON.stringify(v.slice(1).filter(function(r){return r[1]}))}
function tab_(n){return book_().getSheetByName(n)}
function rows_(sh){var v=sh.getDataRange().getDisplayValues(),h=v[0];return v.slice(1).filter(function(r){return r[0]}).map(function(r){var o={};h.forEach(function(k,i){o[k]=r[i]});return o})}
function getPlans(){return JSON.stringify({plans:rows_(tab_('Lesson Plans')),links:rows_(tab_('Plan Resources'))})}
function savePlan(p){var l=LockService.getScriptLock();l.waitLock(15000);try{var sh=tab_('Lesson Plans'),v=sh.getDataRange().getDisplayValues(),h=v[0],id=p['Plan ID'],row=-1,max=0;
for(var i=1;i<v.length;i++){if(v[i][0]===id)row=i+1;max=Math.max(max,parseInt(String(v[i][0]).slice(1))||0)}
if(!id){id='P'+('000'+(max+1)).slice(-3)}if(row<0)row=Math.max(v.length,1)+1;
var now=Utilities.formatDate(new Date(),'America/New_York','yyyy-MM-dd HH:mm'),out=h.map(function(k){return k==='Plan ID'?id:k==='Updated'?now:String(p[k]==null?'':p[k])});
var rg=sh.getRange(row,1,1,h.length);rg.setNumberFormat('@');rg.setValues([out]);return id}finally{l.releaseLock()}}
function savePlanResources(id,list){var l=LockService.getScriptLock();l.waitLock(15000);try{var sh=tab_('Plan Resources'),v=sh.getDataRange().getDisplayValues(),h=v[0],keep=v.slice(1).filter(function(r){return r[0]&&r[0]!==id});
var add=list.map(function(o,i){return [id,o.rid||'',o.name||'',o.link||'',o.part||'',String(i+1),o.note||'']}),all=keep.concat(add);
if(sh.getLastRow()>1)sh.getRange(2,1,sh.getLastRow()-1,h.length).clearContent();
if(all.length){var rg=sh.getRange(2,1,all.length,h.length);rg.setNumberFormat('@');rg.setValues(all)}return true}finally{l.releaseLock()}}

function getStandards(){return JSON.stringify(rows_(tab_('Standards')))}
function saveWording(type,code,text){var l=LockService.getScriptLock();l.waitLock(15000);try{var sh=tab_('Standards'),v=sh.getRange(1,1,sh.getLastRow(),2).getDisplayValues();for(var i=1;i<v.length;i++){if(v[i][0]===code&&v[i][1]===type){sh.getRange(i+1,7).setNumberFormat('@').setValue(text);return true}}return false}finally{l.releaseLock()}}
var SIGNIN_=/teacherspayteachers\.com|n2y\.com|superteacherworksheets\.com|k5learning\.com|boomlearning\.com|wakelet\.com/i;
function fileForPrint(url){url=String(url||'').trim();if(!/^https?:/i.test(url))return {ok:false,why:'No file link'};
try{var m=url.match(/\/d\/([\w-]{20,})/)||url.match(/[?&]id=([\w-]{20,})/);
if(/(drive|docs)\.google\.com/.test(url)&&m){var f=DriveApp.getFileById(m[1]),mt=f.getMimeType(),b;
if(mt==='application/pdf'||/^image\/(png|jpeg)$/.test(mt))b=f.getBlob();
else if(/vnd\.google-apps\.(document|presentation|spreadsheet|drawing)/.test(mt))b=f.getAs('application/pdf');
else return {ok:false,why:'This Drive file type can’t be printed here'};return pack_(b,f.getName())}
if(/google\.com/.test(url))return {ok:false,why:'This is a web page, not a printable file'};
if(SIGNIN_.test(url))return {ok:false,why:'Needs your sign-in. Download it once, save it to Drive, then add the Drive link'};
if(/dropbox\.com\/(scl\/fo|sh)\//.test(url))return {ok:false,why:'This is a Dropbox folder. Add the single file’s link instead'};
var u=url;if(/dropbox\.com/.test(u)){u=u.replace(/([?&])(dl=0|raw=1)/,'$1dl=1');if(!/[?&]dl=1/.test(u))u+=(u.indexOf('?')<0?'?':'&')+'dl=1'}
var r=UrlFetchApp.fetch(u,{muteHttpExceptions:true,followRedirects:true});if(r.getResponseCode()>=400)return {ok:false,why:'Couldn’t open it (error '+r.getResponseCode()+')'};
var bl=r.getBlob(),by=bl.getBytes(),head=String.fromCharCode(by[0]&255,by[1]&255,by[2]&255,by[3]&255);
if(head==='%PDF')return pack_(bl.setContentType('application/pdf'),'file.pdf');
var ct=String(r.getHeaders()['Content-Type']||'');if(/image\/(png|jpeg)/.test(ct))return pack_(bl,'image');
return {ok:false,why:'This is a web page, not a printable file'}}catch(err){return {ok:false,why:'Couldn’t open it: '+err.message}}}
function pack_(b,name){var by=b.getBytes();if(by.length>45*1024*1024)return {ok:false,why:'Too large to merge here (over 45 MB)'};return {ok:true,name:name,type:b.getContentType(),b64:Utilities.base64Encode(by)}}
function authorizePrintDay(){DriveApp.getRootFolder();UrlFetchApp.fetch('https://www.google.com',{muteHttpExceptions:true});return 'ok'}

function getPreviewMapPlanner() {
  var sh = book_().getSheetByName('All Resources');
  if (!sh || sh.getLastRow() < 2) return {};
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(function (h) { return String(h).trim(); });
  var cl = head.indexOf('Link'), cp = head.indexOf('Preview Image');
  if (cl < 0 || cp < 0) return {};
  var out = {};
  sh.getRange(2, 1, sh.getLastRow() - 1, head.length).getDisplayValues().forEach(function (r) {
    var img = String(r[cp]).trim();
    if (img && img !== 'none' && /^https?:/i.test(img)) out[pvHashPlanner_(String(r[cl]).trim())] = img;
  });
  return out;
}
function pvHashPlanner_(s) {
  var h = 5381;
  for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
/* ===================== PLANNER PREVIEW IMAGES (server end) ===================== */
