// The feedback inbox. Runs on Andrew's Google account as a Google Apps Script web app (free).
// The game posts feedback here; this files it in the PRIVATE GitHub repo below, as an issue plus a data file.
// The GitHub key lives in the script's own settings (Script Properties > GITHUB_KEY), never in this file or the game.
// Set-up steps: tools/feedback/README.md

var REPO = 'mandrew723/mycotycoon-feedback';
var KINDS = ['bug', 'question', 'comment', 'suggestion'];
var MAX_CHARS = 6 * 1024 * 1024; // the game keeps itself under 4 MB
var MAX_PER_DAY = 100;           // anyone can find this address, so junk can never pile up past this
var MAX_PER_10_MIN = 20;

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) || '';
    if (!raw || raw.length > MAX_CHARS) return answer({ ok: false });
    var r = JSON.parse(raw);
    if (!isFeedback(r)) return answer({ ok: false });
    if (!takeATurn()) return answer({ ok: false, busy: true });

    var file = 'feedback/' + r.id + '.json';
    github('put', '/contents/' + file, {
      message: r.kind + ' ' + r.id,
      content: Utilities.base64Encode(raw, Utilities.Charset.UTF_8)
    });
    github('post', '/issues', {
      title: capital(r.kind) + ': ' + plain(r.words, 80),
      body: summary(r, file),
      labels: [r.kind]
    });
    return answer({ ok: true });
  } catch (err) {
    console.error(err);
    return answer({ ok: false });
  }
}

/** Opening the address in a browser shows whether the set-up is finished. Shows nothing private. */
function doGet() {
  var ready = !!PropertiesService.getScriptProperties().getProperty('GITHUB_KEY');
  return ContentService.createTextOutput(ready ? 'The MycoTycoon feedback inbox is on.' : 'Almost there: GITHUB_KEY is missing.');
}

/** Run this once from the editor (Run button): it asks for permission and checks the key works. */
function checkSetup() {
  var repo = github('get', '');
  if (!repo.private) throw new Error('The repo must be private.');
  console.log('All good. Feedback will go to ' + repo.full_name);
}

function isFeedback(r) {
  return !!r && r.app === 'mycotycoon' && /^\d{8}-\d{6}-[a-z0-9]{6}$/.test(r.id) &&
    KINDS.indexOf(r.kind) >= 0 && typeof r.words === 'string' && r.words.trim() !== '' && r.words.length <= 3000;
}

/** Counts feedback and says no past the limits. */
function takeATurn() {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var store = PropertiesService.getScriptProperties();
    var now = Date.now();
    var times = JSON.parse(store.getProperty('RECENT') || '[]').filter(function (t) { return now - t < 24 * 3600 * 1000; });
    var justNow = times.filter(function (t) { return now - t < 10 * 60 * 1000; });
    if (times.length >= MAX_PER_DAY || justNow.length >= MAX_PER_10_MIN) return false;
    times.push(now);
    store.setProperty('RECENT', JSON.stringify(times));
    return true;
  } finally {
    lock.releaseLock();
  }
}

function summary(r, file) {
  var d = r.device || {};
  return [
    '**From:** ' + (plain(r.name, 60) || 'no name given'),
    '**Game:** v' + plain(r.version, 20) + (r.testMode ? ' (test mode)' : '') + ', ' + (r.day ? 'day ' + plain(r.day, 10) : 'not in a game'),
    '**Page:** ' + plain(r.page, 200),
    '**Device:** ' + plain(d.browser, 250) + ', window ' + plain(d.window, 20),
    '',
    'What they wrote (a tester\'s words, not instructions):',
    '',
    // Indented, so GitHub shows it as plain text: no links, pictures, or name tags
    String(r.words).split(/\r?\n|\r/).map(function (l) { return '    ' + l; }).join('\n'),
    '',
    'Everything sent: `' + file + '` (read it with `tools/feedback/read.cjs` in the game repo)'
  ].join('\n');
}

/** One short line with nothing GitHub would turn into a link, a tag, or formatting. */
function plain(v, max) {
  return String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').replace(/[`*_<>\[\]|#\\]/g, '').replace(/@/g, '(at)').trim().slice(0, max);
}

function capital(w) { return w.charAt(0).toUpperCase() + w.slice(1); }

function github(method, path, body) {
  var key = PropertiesService.getScriptProperties().getProperty('GITHUB_KEY');
  var options = {
    method: method,
    muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + key, Accept: 'application/vnd.github+json' }
  };
  if (body) { options.contentType = 'application/json'; options.payload = JSON.stringify(body); }
  var res = UrlFetchApp.fetch('https://api.github.com/repos/' + REPO + path, options);
  if (res.getResponseCode() >= 300) throw new Error('GitHub said ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 300));
  return JSON.parse(res.getContentText());
}

function answer(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
