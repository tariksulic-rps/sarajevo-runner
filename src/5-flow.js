// ===================== SCREENS, RESULTS, SAVING =====================
function hideAll() { ['startScreen', 'countScreen', 'resultScreen', 'boardScreen'].forEach(id => $(id).classList.add('hidden')); }

function showStart() {
  S.mode = 'attract'; hideAll(); $('startScreen').classList.remove('hidden');
  $('fName').value = ''; $('fSurname').value = ''; $('fClass').value = '';
  setTimeout(() => $('fName').focus(), 50);
  $('hPlayer').textContent = '-'; idleTyping('Enter your name and press START'); $('startMsg').textContent = '';
  $('sTime').classList.remove('low');
  [['hWpm', 0], ['hAcc', '100%'], ['hStreak', 0], ['hDist', '0 m'], ['hXp', '0 XP'], ['hLvlTitle', 'LEVEL 1']].forEach(([k, v]) => setText(k, v));
  $('xpfill').style.width = '0%';
  retryPending();
}

// "amar  hodžić" -> "Amar Hodžić", so the same student is always counted once
function normName(s) {
  return s.trim().replace(/\s+/g, ' ').split(' ').map(w => w.split('-').map(p => p.charAt(0).toLocaleUpperCase() + p.slice(1).toLocaleLowerCase()).join('-')).join(' ');
}
const playerKey = (n, s) => (n + ' ' + s).toLocaleLowerCase();

async function getTries(name, surname) {
  const k = playerKey(name, surname);
  const mine = loadLocal().filter(x => !!x.r.test === TEST_MODE && playerKey(x.r.name, x.r.surname) === k);
  const localBest = mine.reduce((b, x) => Math.max(b, x.r.wpm), 0);
  if (SHEET_READY) {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 10000);
    try {
      const res = await fetch(CONFIG.SHEET_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'tries', name, surname, test: TEST_MODE }), signal: ctl.signal });
      const j = await res.json(); clearTimeout(to);
      if (j.ok) {
        const unsent = mine.filter(x => x.sent === false).length;   // played here but not on the sheet yet
        return { used: j.tries + unsent, best: Math.max(j.best || 0, localBest), online: true };
      }
    } catch (e) { clearTimeout(to); }
  }
  return { used: mine.length, best: localBest, online: false };     // offline: count this PC only
}

let starting = false;
$('startForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (starting) return;
  const name = normName($('fName').value), surname = normName($('fSurname').value);
  if (!name || !surname) return;
  starting = true; $('startMsg').style.color = '#9fb3ff'; $('startMsg').textContent = 'Checking your tries...';
  const info = await getTries(name, surname);
  starting = false;
  if (info.used >= CONFIG.MAX_TRIES) {
    $('startMsg').style.color = '#ff5d5d';
    $('startMsg').textContent = name + ' ' + surname + ' has used all ' + CONFIG.MAX_TRIES + ' tries. Best score: ' + Math.round(info.best) + ' WPM.';
    return;
  }
  $('startMsg').textContent = '';
  S.player = { name, surname, className: $('fClass').value.trim(), tryNo: info.used + 1, best: info.best };
  startCountdown();
});
$('btnAgain').onclick = () => { S.player.tryNo++; startCountdown(); };

function resetRun() {
  Object.assign(S, { words: [], idx: 0, lineStart: 0, buf: '', res: [], correctChars: 0, okWords: 0, badWords: 0,
    keys: 0, goodKeys: 0, xp: 0, level: 1, streak: 0, best: 0, distance: 0, displayX: START_X, nextCp: 0,
    place: 'Start', stumble: 0, particles: [] });
  S.runId = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

function startCountdown() {
  resetRun(); hideAll(); S.mode = 'countdown';
  if (document.activeElement) document.activeElement.blur();
  $('hPlayer').textContent = S.player.name + ' ' + S.player.surname + '  -  try ' + S.player.tryNo + '/' + CONFIG.MAX_TRIES;
  renderTyping();
  $('countScreen').classList.remove('hidden');
  let n = 3; $('count').textContent = n; sfx('tick');
  const iv = setInterval(() => {
    n--;
    if (n > 0) { $('count').textContent = n; sfx('tick'); }
    else if (n === 0) { $('count').textContent = 'GO!'; sfx('go'); }
    else {
      clearInterval(iv); $('countScreen').classList.add('hidden');
      S.mode = 'play'; S.startT = performance.now(); S.endT = S.startT + DURATION;
    }
  }, 800);
}

function finishGame() {
  S.mode = 'results'; sfx('end'); $('sTime').classList.remove('low');
  const mins = DURATION / 60000;
  const r = {
    id: S.runId, time: new Date().toISOString(), name: S.player.name, surname: S.player.surname, className: S.player.className,
    wpm: Math.round((S.correctChars / 5 / mins) * 10) / 10,
    accuracy: S.keys ? Math.round((S.goodKeys / S.keys) * 1000) / 10 : 0,
    correctWords: S.okWords, wrongWords: S.badWords, xp: S.xp, level: S.level, distance: Math.round(S.distance),
    landmark: S.place, bestStreak: S.best, minutes: mins, tryNo: S.player.tryNo, device: deviceId(), test: TEST_MODE, event: CONFIG.EVENT_NAME
  };
  saveLocal(r);
  $('rName').textContent = r.name + ' ' + r.surname + (r.className ? '  -  ' + r.className : '');
  $('rWpm').textContent = Math.round(r.wpm); $('rTitle').textContent = titleFor(r.level);
  const pb = r.wpm > (S.player.best || 0), left = CONFIG.MAX_TRIES - r.tryNo;
  $('rTry').innerHTML = 'Try ' + r.tryNo + ' of ' + CONFIG.MAX_TRIES + '  -  ' + (pb ? '<b style="color:#3ddc84">NEW PERSONAL BEST!</b>' : 'Your best is still <b>' + Math.round(S.player.best) + ' WPM</b>');
  S.player.best = Math.max(S.player.best || 0, r.wpm);
  $('btnAgain').classList.toggle('hidden', left <= 0);
  $('btnAgain').textContent = 'TRY AGAIN (' + left + ' left)';
  $('btnAgain').disabled = true; setTimeout(() => { $('btnAgain').disabled = false; }, 2500);
  $('rAcc').textContent = r.accuracy + '%'; $('rLvl').textContent = r.level; $('rXp').textContent = r.xp;
  $('rStreak').textContent = r.bestStreak; $('rOk').textContent = r.correctWords; $('rBad').textContent = r.wrongWords;
  $('rDist').textContent = r.distance + ' m'; $('rPlace').textContent = r.landmark;
  $('btnNext').disabled = true; setTimeout(() => { $('btnNext').disabled = false; }, 2500);   // avoid an accidental click
  setTimeout(() => { $('resultScreen').classList.remove('hidden'); sendAndShow(r); }, 1200);
  idleTyping('Time is up!');
}
$('btnNext').onclick = showStart;

// ---------- local backup ----------
function loadLocal() { try { return JSON.parse(store('results') || '[]'); } catch (e) { return []; } }
function saveLocal(r) { const all = loadLocal(); all.push({ r, sent: false, tries: 0 }); store('results', JSON.stringify(all)); }
function markSent(id, sent) { const all = loadLocal(); for (const x of all) if (x.r.id === id) { x.sent = sent; x.tries = (x.tries || 0) + 1; } store('results', JSON.stringify(all)); }

// ---------- Google Sheet ----------
async function sendResult(r) {
  if (!SHEET_READY) return { ok: false, noSheet: true };
  const body = JSON.stringify(r), headers = { 'Content-Type': 'text/plain;charset=utf-8' };
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 20000);
  try {
    const res = await fetch(CONFIG.SHEET_URL, { method: 'POST', headers, body, signal: ctl.signal });
    const j = await res.json(); clearTimeout(to);
    return { ok: !!j.ok, confirmed: true, rank: j.rank, total: j.total, limit: !!j.limit };
  } catch (e) {
    clearTimeout(to);
    // response could not be read (browser security); send blind. The sheet ignores duplicates by Result ID.
    try { await fetch(CONFIG.SHEET_URL, { method: 'POST', mode: 'no-cors', headers, body }); return { ok: true, confirmed: false }; }
    catch (e2) { return { ok: false }; }
  }
}

async function sendAndShow(r) {
  const st = $('sendStatus'); $('btnRetry').classList.add('hidden');
  if (!SHEET_READY) { st.innerHTML = 'Saved on this PC. (Scoreboard link not set up yet. Press Ctrl+Shift+E to export.)'; return; }
  st.textContent = 'Sending to the scoreboard...';
  const res = await sendResult(r);
  if (res.limit) {
    markSent(r.id, true);
    st.innerHTML = '<span style="color:#ff5d5d">Not counted: ' + esc(r.name + ' ' + r.surname) + ' had already used all ' + CONFIG.MAX_TRIES + ' tries.</span>';
    $('btnAgain').classList.add('hidden'); return;
  }
  if (res.ok) {
    markSent(r.id, res.confirmed ? true : 'maybe');
    st.innerHTML = res.confirmed && res.rank
      ? '<span style="color:#3ddc84">Saved to the scoreboard!</span> Your best puts you <b style="color:#ffec27">#' + res.rank + '</b> of ' + res.total + ' players.'
      : '<span style="color:#3ddc84">Sent to the scoreboard.</span>';
  } else {
    markSent(r.id, false);
    st.innerHTML = '<span style="color:#ff5d5d">Could not reach the scoreboard.</span> Your result is saved on this PC and will be sent automatically later.';
    $('btnRetry').classList.remove('hidden'); $('btnRetry').onclick = () => sendAndShow(r);
  }
}

async function retryPending() {
  const all = loadLocal(), pending = all.filter(x => x.sent === false || (x.sent === 'maybe' && (x.tries || 0) < 3));
  const waiting = all.filter(x => x.sent === false).length;
  $('pendingNote').textContent = waiting ? waiting + ' result(s) waiting to be sent.' : '';
  if (!SHEET_READY) return;
  for (const x of pending) { const res = await sendResult(x.r); if (res.limit) markSent(x.r.id, true); else if (res.ok) markSent(x.r.id, res.confirmed ? true : 'maybe'); }
  const left = loadLocal().filter(x => x.sent === false).length;
  $('pendingNote').textContent = left ? left + ' result(s) waiting to be sent.' : '';
}

function exportCSV() {
  const cols = ['time', 'name', 'surname', 'className', 'wpm', 'accuracy', 'correctWords', 'wrongWords', 'xp', 'level', 'distance', 'landmark', 'bestStreak', 'minutes', 'tryNo', 'device', 'test', 'id'];
  const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const rows = [cols.join(',')].concat(loadLocal().map(x => cols.map(c => q(x.r[c])).join(',')));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + rows.join('\r\n')], { type: 'text/csv' }));
  a.download = 'sarajevo-runner-' + deviceId() + '.csv'; a.click();
  toast('Exported ' + (rows.length - 1) + ' result(s) from this PC');
}

// ---------- leaderboard ----------
let boardTimer = null;
$('btnBoard').onclick = showBoard;
$('btnBoardBack').onclick = showStart;
function showBoard() {
  hideAll(); S.mode = 'board'; $('boardScreen').classList.remove('hidden');
  idleTyping('Leaderboard');
  loadBoard(); clearInterval(boardTimer);
  boardTimer = setInterval(() => { if (S.mode === 'board') loadBoard(); else clearInterval(boardTimer); }, 15000);
}
function localTop() {
  const best = {};
  for (const { r } of loadLocal()) {
    if (r.test) continue;
    const k = playerKey(r.name, r.surname), tries = (best[k] ? best[k].tries : 0) + 1;
    if (!best[k] || r.wpm > best[k].wpm) best[k] = Object.assign({}, r);
    best[k].tries = tries;
  }
  return Object.values(best).sort((a, b) => b.wpm - a.wpm).slice(0, 15);
}
function renderBoard(top, meta) {
  $('boardBody').innerHTML = top.map((p, i) =>
    '<tr class="top' + (i + 1) + '"><td>' + (i + 1) + '</td><td>' + esc(p.name + ' ' + p.surname) + '</td><td>' + esc(p.className || '') +
    '</td><td class="n">' + Math.round(p.wpm) + '</td><td>' + p.accuracy + '%</td><td>' + (p.tries || 1) + '/' + CONFIG.MAX_TRIES + '</td></tr>').join('') ||
    '<tr><td colspan="6" style="text-align:center;color:#9fb3ff">No results yet. Be the first!</td></tr>';
  $('boardMeta').textContent = meta;
}
function loadBoard() {
  if (!SHEET_READY) { renderBoard(localTop(), 'Results from this PC only (scoreboard link not set up)'); return; }
  const cb = 'srBoard' + Date.now(), s = document.createElement('script');
  window[cb] = d => {
    renderBoard(d.top || [], (d.players || 0) + ' players  -  updated ' + new Date().toLocaleTimeString());
    delete window[cb]; s.remove();
  };
  s.onerror = () => { renderBoard(localTop(), 'Scoreboard offline - showing this PC only'); s.remove(); };
  s.src = CONFIG.SHEET_URL + '?action=top&n=15&callback=' + cb;
  document.body.appendChild(s);
}

// ===================== MAIN LOOP =====================
function fitCanvas() {
  const st = $('stage'), k = Math.min(st.clientWidth / W, st.clientHeight / H);
  cv.style.width = Math.floor(W * k) + 'px'; cv.style.height = Math.floor(H * k) + 'px';
  measure(); if (S.mode === 'play' || S.mode === 'countdown') renderTyping();
}
window.addEventListener('resize', fitCanvas);

function fmt(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
function setText(id, v) { const el = $(id); if (el.textContent !== String(v)) el.textContent = v; }

let last = performance.now(), lastTick = 99;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;
  let dayT = 0.25;
  if (S.mode === 'play') {
    const left = S.endT - now, el = now - S.startT;
    dayT = clamp(el / DURATION, 0, 1);
    setText('hTime', fmt(left));
    $('sTime').classList.toggle('low', left < 30000);
    const secLeft = Math.ceil(left / 1000); if (secLeft <= 5 && secLeft !== lastTick) { lastTick = secLeft; sfx('tick'); }
    const mins = Math.max(el, 5000) / 60000;
    setText('hWpm', Math.round(S.correctChars / 5 / mins));
    if (left <= 0) { lastTick = 99; finishGame(); }
  } else if (S.mode === 'results') { dayT = 1; setText('hTime', '00:00'); }
  else if (S.mode === 'board') { dayT = 0.95; S.distance += dt * 14; }
  else if (S.mode === 'attract') { dayT = 0.3 + 0.25 * Math.sin(t / 25); S.distance += dt * 14; setText('hTime', fmt(DURATION)); }
  if (S.mode === 'play' || S.mode === 'results') {
    setText('hAcc', (S.keys ? Math.round((S.goodKeys / S.keys) * 100) : 100) + '%');
    setText('hStreak', S.streak + (S.streak >= 10 ? ' x' + comboMult() : ''));
    setText('hDist', Math.round(S.distance) + ' m');
    setText('hLvlTitle', 'LEVEL ' + S.level); setText('hXp', S.xp + ' XP');
    const a = xpForLevel(S.level), b = xpForLevel(S.level + 1);
    $('xpfill').style.width = Math.round(((S.xp - a) / (b - a)) * 100) + '%';
  }
  // runner movement (smoothly catches up with the typed distance)
  const target = START_X + S.distance * PPM;
  if (target < S.displayX) S.displayX = target;            // new game started
  if (target - S.displayX > 600) S.displayX = target - 600; // never fall too far behind
  const diff = target - S.displayX;
  S.speed = Math.min(diff * 4, 240); S.displayX += S.speed * dt; S.moving = S.speed > 4;
  S.phase += S.speed * dt * 0.35; if (S.stumble > 0) S.stumble -= dt;
  const camX = S.displayX - 90;
  const night = drawScene(camX, dayT, t, { sx: 90 }, dt);
  if (S.moving && Math.random() < 0.3) S.particles.push({ x: S.displayX, y: GY - 1, vx: -10 - Math.random() * 20, vy: -8 - Math.random() * 8, life: 0.4, c: '#d6cfc4' });
  drawRunner(90, GY, S.phase, S.moving, S.stumble);
  S.particles = S.particles.filter(p => (p.life -= dt) > 0);
  for (const p of S.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; R(p.x - camX, p.y, 2, 2, p.c); }
  g.fillStyle = 'rgba(10,14,40,' + (night * 0.55) + ')'; g.fillRect(0, 0, W, H);
  drawLights(night);
  drawSnow(dt, S.speed);
  requestAnimationFrame(frame);
}

// ===================== START =====================
if (TEST_MODE) { $('testBadge').classList.remove('hidden'); $('howMinutes').textContent = '1 minute (test)'; }
else $('howMinutes').textContent = CONFIG.GAME_MINUTES + (CONFIG.GAME_MINUTES === 1 ? ' minute' : ' minutes');
$('howTries').textContent = CONFIG.MAX_TRIES + ' tries';
setSoundLabel(); fitCanvas(); showStart();
if (params.has('board')) showBoard();
requestAnimationFrame(frame);
