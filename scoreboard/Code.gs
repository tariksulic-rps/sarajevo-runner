/**
 * Sarajevo Runner - scoreboard script (Google Apps Script)
 * See README.md, section "Scoreboard (optional)".
 */
const SHEET_ID = 'PASTE_YOUR_GOOGLE_SHEET_ID_HERE';   // the long ID in the sheet's link: /spreadsheets/d/<ID>/edit
const MAX_TRIES = 3;
const RESULTS_SHEET = 'Results';
const TEST_SHEET = 'Test runs';
const HEADERS = ['Time', 'Name', 'Surname', 'Class', 'WPM', 'Accuracy %', 'Correct words', 'Mistakes',
  'XP', 'Level', 'Distance (m)', 'Furthest landmark', 'Best streak', 'Minutes', 'PC', 'Result ID'];

function setup() {
  getSheet_(RESULTS_SHEET);
  getSheet_(TEST_SHEET);
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let lb = ss.getSheetByName('Leaderboard') || ss.insertSheet('Leaderboard');
  lb.clear();
  lb.getRange('A1:E1').setValues([['Name', 'Surname', 'Class', 'WPM', 'Accuracy %']])
    .setFontWeight('bold').setBackground('#1d2b53').setFontColor('#ffec27');
  lb.getRange('A2').setFormula('=IFERROR(SORT(FILTER(Results!B2:F, Results!B2:B<>""), 4, FALSE), "")');
  lb.setFrozenRows(1);
}

function getSheet_(name) {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#1d2b53').setFontColor('#ffec27');
    sh.setFrozenRows(1);
  }
  return sh;
}

function clean_(v, max) {
  let s = String(v == null ? '' : v).trim().slice(0, max || 40);
  if (/^[=+\-@]/.test(s)) s = "'" + s;          // stop formulas being typed in as names
  return s;
}
function num_(v, lo, hi) { const n = Number(v); return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : 0; }

function rank_(sh, name, surname) {
  const all = players_(sh).best, me = all[key_(name, surname)];
  const list = Object.values(all);
  if (!me) return { rank: list.length + 1, total: list.length + 1, tries: 0, best: 0 };
  return { rank: list.filter(p => p.wpm > me.wpm).length + 1, total: list.length, tries: me.tries, best: me.wpm };
}

const key_ = (n, s) => (String(n) + ' ' + String(s)).trim().replace(/\s+/g, ' ').toLowerCase();

// Best result and number of tries for every player on a sheet
function players_(sh) {
  const last = sh.getLastRow(), best = {};
  const rows = last > 1 ? sh.getRange(2, 1, last - 1, HEADERS.length).getValues() : [];
  rows.forEach(r => {
    const k = key_(r[1], r[2]);
    const item = { name: String(r[1]), surname: String(r[2]), className: String(r[3]), wpm: Number(r[4]), accuracy: Number(r[5]), level: Number(r[9]) };
    const b = best[k];
    const tries = (b ? b.tries : 0) + 1;
    if (!b || item.wpm > b.wpm || (item.wpm === b.wpm && item.accuracy > b.accuracy)) best[k] = item;
    best[k].tries = tries;
  });
  return { best: best, runs: rows.length };
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// Each PC sends its result here when the timer ends
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const d = JSON.parse(e.postData.contents);
    const sh = getSheet_(d.test ? TEST_SHEET : RESULTS_SHEET);
    const name = clean_(d.name), surname = clean_(d.surname);
    if (d.action === 'tries') {                       // asked before a game starts
      const me = players_(sh).best[key_(name, surname)];
      return json_({ ok: true, tries: me ? me.tries : 0, best: me ? me.wpm : 0, max: MAX_TRIES });
    }
    const id = clean_(d.id, 60), wpm = num_(d.wpm, 0, 300);
    const last = sh.getLastRow();
    if (last > 1) {
      const ids = sh.getRange(2, HEADERS.length, last - 1, 1).getValues();
      if (ids.some(r => r[0] === id)) return json_(Object.assign({ ok: true, duplicate: true }, rank_(sh, name, surname)));
    }
    const before = players_(sh).best[key_(name, surname)];
    if (before && before.tries >= MAX_TRIES) return json_({ ok: false, limit: true, tries: before.tries, max: MAX_TRIES });
    sh.appendRow([new Date(), name, surname, clean_(d.className, 20), wpm,
      num_(d.accuracy, 0, 100), num_(d.correctWords, 0, 9999), num_(d.wrongWords, 0, 9999), num_(d.xp, 0, 9999999),
      num_(d.level, 1, 999), num_(d.distance, 0, 999999), clean_(d.landmark, 40), num_(d.bestStreak, 0, 9999),
      num_(d.minutes, 0, 60), clean_(d.device, 20), id]);
    return json_(Object.assign({ ok: true }, rank_(sh, name, surname)));
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// The leaderboard screen reads the top players from here
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.action !== 'top') return ContentService.createTextOutput('Sarajevo Runner scoreboard is online.');
  const pl = players_(getSheet_(p.test ? TEST_SHEET : RESULTS_SHEET)), best = pl.best, rows = { length: pl.runs };
  const top = Object.values(best).sort((a, b) => b.wpm - a.wpm || b.accuracy - a.accuracy).slice(0, Math.min(Number(p.n) || 15, 50));
  const payload = JSON.stringify({ ok: true, top: top, players: Object.keys(best).length, runs: rows.length });
  if (p.callback && /^[A-Za-z_$][\w$]*$/.test(p.callback)) {
    return ContentService.createTextOutput(p.callback + '(' + payload + ')').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(payload).setMimeType(ContentService.MimeType.JSON);
}
