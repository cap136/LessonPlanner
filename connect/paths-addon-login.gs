/* ===================== PATHS ACCESS (Lesson Planner add-on sign-in) =====================
   The "login" version of the PATHS Extended add-on. Teachers type their school email on
   the Lesson Planner, get a 6-digit code by email, and only emails you approve get in.

   SET UP (once, about 5 minutes):
   1. Open https://script.new, delete what is there, paste this whole file.
   2. Choose "setup" in the function list and click Run. Allow it. The Execution log shows
      the link to your new "PATHS Access" sheet.
   3. Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone. Copy the
      Web app URL.
   4. In the Lesson Planner repo, open banks/index.json, find the "paths" add-on and set
        "gate": "login",
        "loginUrl": "<the Web app URL>"
   5. Approve teachers in the PATHS Access sheet: put their email in the Email column and
      tick Approved. Requests from the site land there unticked. Untick to take access away
      (it stops working the next time their planner loads PATHS).

   The codes are sent from your Google account (about 100 emails a day on a free account). */

var FEED_URL = 'https://cap136.github.io/paths-extended/planner/paths-lessons.json';
var DAYS_SIGNED_IN = 180;          // how long a sign-in lasts on one device
var NOTIFY_ME_ON_REQUEST = true;   // email you when someone asks for access
var HEAD = ['Email', 'Name', 'School', 'Approved', 'Requested', 'Last sign-in', 'Notes'];

function setup() {
  var P = PropertiesService.getScriptProperties();
  if (!P.getProperty('SECRET')) P.setProperty('SECRET', Utilities.getUuid() + Utilities.getUuid());
  var id = P.getProperty('SHEET_ID'), ss;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create('PATHS Access');
    var sh = ss.getSheets()[0];
    sh.setName('PATHS Access');
    sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold').setBackground('#d8f0d2');
    sh.setFrozenRows(1);
    sh.getRange(2, 4, 500, 1).insertCheckboxes();
    sh.setColumnWidth(1, 240); sh.setColumnWidth(3, 200); sh.setColumnWidth(7, 260);
    P.setProperty('SHEET_ID', ss.getId());
  }
  MailApp.getRemainingDailyQuota(); // asks for the email permission now
  Logger.log('PATHS Access sheet: ' + ss.getUrl());
  Logger.log('Next: Deploy → New deployment → Web app (Execute as Me, Anyone) and put the URL in banks/index.json.');
}

/* Run this if you ever want to sign everyone out (they sign in again with a new code). */
function signEveryoneOut() {
  PropertiesService.getScriptProperties().setProperty('SECRET', Utilities.getUuid() + Utilities.getUuid());
  Logger.log('Done. Every device has to sign in again.');
}

function doGet() {
  return ContentService.createTextOutput('PATHS Access is running. Approve teachers in the PATHS Access sheet.');
}

function doPost(e) {
  var out;
  try {
    var q = JSON.parse(e.postData.contents || '{}');
    var fn = { sendCode: sendCode_, verify: verify_, feed: feed_, request: request_ }[q.fn];
    if (!fn) throw err_('Unknown request', 'fn');
    out = { ok: true, result: fn(q) };
  } catch (x) {
    out = { ok: false, error: x.message || String(x), code: x.code || '' };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function err_(m, c) { var e = new Error(m); e.code = c; return e; }
function clean_(s) { return String(s || '').trim().toLowerCase(); }
function sheet_() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!id) throw err_('PATHS Access is not set up yet. Run setup in the script.', 'setup');
  return SpreadsheetApp.openById(id).getSheetByName('PATHS Access');
}
function find_(email) {
  var sh = sheet_(), v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (clean_(v[i][0]) === email) return { sh: sh, row: i + 1, approved: v[i][3] === true, name: v[i][1] };
  return { sh: sh, row: -1, approved: false };
}
function tooMany_(key, max, secs) {
  var C = CacheService.getScriptCache(), n = Number(C.get(key) || 0) + 1;
  C.put(key, String(n), secs);
  return n > max;
}

function sendCode_(q) {
  var email = clean_(q.email);
  if (!/^\S+@\S+\.\S+$/.test(email)) throw err_('Type a full email address.', 'email');
  if (tooMany_('send:' + email, 5, 3600)) throw err_('Too many codes asked for. Wait an hour and try again.', 'limit');
  var f = find_(email);
  if (!f.approved) throw err_('That email is not approved yet.', 'notlisted');
  var code = String(Math.floor(100000 + Math.random() * 900000));
  CacheService.getScriptCache().put('code:' + email, code, 600);
  MailApp.sendEmail({
    to: email,
    subject: 'Your PATHS add-on sign-in code: ' + code,
    body: 'Your code for the PATHS Extended add-on in the Lesson Planner is ' + code +
      '\n\nIt works for 10 minutes. If you did not ask for it, you can ignore this email.'
  });
  return true;
}

function verify_(q) {
  var email = clean_(q.email), C = CacheService.getScriptCache();
  if (tooMany_('try:' + email, 6, 600)) throw err_('Too many tries. Ask for a new code in 10 minutes.', 'limit');
  var want = C.get('code:' + email);
  if (!want || want !== String(q.code || '').trim()) throw err_('That code did not work. Check the newest email, or ask for a new code.', 'code');
  C.remove('code:' + email);
  var f = find_(email);
  if (!f.approved) throw err_('That email is not approved.', 'notlisted');
  f.sh.getRange(f.row, 6).setValue(new Date());
  var exp = Date.now() + DAYS_SIGNED_IN * 864e5;
  return { email: email, exp: exp, token: sign_(email + '|' + exp) };
}

function sign_(body) {
  var secret = PropertiesService.getScriptProperties().getProperty('SECRET');
  var mac = Utilities.computeHmacSha256Signature(body, secret);
  return Utilities.base64EncodeWebSafe(body) + '.' + Utilities.base64EncodeWebSafe(mac);
}
function check_(token) {
  var parts = String(token || '').split('.');
  if (parts.length !== 2) throw err_('Please sign in again.', 'token');
  var body = Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString();
  if (sign_(body) !== token) throw err_('Please sign in again.', 'token');
  var bits = body.split('|');
  if (Date.now() > Number(bits[1])) throw err_('Your sign-in ran out. Please sign in again.', 'token');
  var f = find_(bits[0]);
  if (!f.approved) throw err_('Your access to the PATHS add-on was turned off.', 'token');
  return bits[0];
}

function feed_(q) {
  check_(q.token);
  var C = CacheService.getScriptCache(), t = C.get('feed');
  if (!t) {
    t = UrlFetchApp.fetch(FEED_URL, { muteHttpExceptions: true }).getContentText();
    if (t.length < 95000) C.put('feed', t, 3600);
  }
  return JSON.parse(t);
}

function request_(q) {
  var email = clean_(q.email);
  if (!/^\S+@\S+\.\S+$/.test(email)) throw err_('Type a full email address.', 'email');
  if (tooMany_('req:' + email, 3, 86400)) throw err_('Your request was already sent.', 'limit');
  var f = find_(email);
  if (f.row < 0) {
    f.sh.appendRow([email, String(q.name || '').slice(0, 80), String(q.school || '').slice(0, 120), false, new Date(), '', 'Asked from the Lesson Planner']);
    f.sh.getRange(f.sh.getLastRow(), 4).insertCheckboxes();
  }
  if (NOTIFY_ME_ON_REQUEST) {
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'PATHS add-on request: ' + email,
      (q.name || '') + (q.school ? ' (' + q.school + ')' : '') + ' asked for the PATHS add-on.\n\nApprove them by ticking Approved in the PATHS Access sheet:\n' +
      SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID')).getUrl());
  }
  return true;
}
