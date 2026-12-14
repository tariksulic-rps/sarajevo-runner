// ===================== GAME LOGIC =====================
const params = new URLSearchParams(location.search);
const TEST_MODE = params.has('test');
const DURATION = (TEST_MODE ? 1 : CONFIG.GAME_MINUTES) * 60000;
const SHEET_READY = /^https:\/\/script\.google\.com\//.test(CONFIG.SHEET_URL);
const $ = id => document.getElementById(id);
const TITLES = ['Tourist', 'Pigeon Chaser', 'Burek Courier', 'Tram Surfer', 'Bridge Runner',
  'Carsija Champion', 'Miljacka Sprinter', 'Trebevic Climber', 'Olympic Star', 'Keyboard Legend'];

const S = { mode: 'attract', player: null, words: [], idx: 0, lineStart: 0, buf: '', res: [],
  correctChars: 0, okWords: 0, badWords: 0, keys: 0, goodKeys: 0, xp: 0, level: 1, streak: 0, best: 0,
  distance: 0, displayX: START_X, phase: 0, moving: false, speed: 0, startT: 0, endT: 0,
  nextCp: 0, place: 'Start', stumble: 0, runId: '', particles: [] };

function store(k, v) { try { if (v === undefined) return localStorage.getItem('sr.' + k); localStorage.setItem('sr.' + k, v); } catch (e) { return null; } }
function deviceId() { let d = store('device'); if (!d) { d = 'PC-' + Math.random().toString(36).slice(2, 6).toUpperCase(); store('device', d); } return d; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- levels & XP ----------
const levelFor = xp => Math.floor((1 + Math.sqrt(1 + (4 * xp) / 120)) / 2);
const xpForLevel = L => 120 * L * (L - 1);
const titleFor = L => TITLES[Math.min(L - 1, TITLES.length - 1)];
const comboMult = () => Math.min(3, 1 + Math.floor(S.streak / 10) * 0.25);

function addXP(n) {
  S.xp += n;
  const L = levelFor(S.xp);
  if (L > S.level) {
    S.level = L; toast('LEVEL ' + L + '  -  ' + titleFor(L)); sfx('level');
    for (let i = 0; i < 30; i++) S.particles.push({ x: S.displayX + 3, y: GY - 20, vx: (Math.random() - 0.5) * 80, vy: -40 - Math.random() * 60, life: 1.2, c: ['#ffec27', '#29adff', '#ff4fa3', '#3ddc84'][i % 4] });
  }
}

// ---------- words ----------
function nextWord() {
  const maxLen = S.level < 3 ? 5 : S.level < 6 ? 7 : S.level < 10 ? 9 : 12;
  let w; do { w = WORDS[Math.floor(Math.random() * WORDS.length)]; } while (w.length > maxLen || w === S.words[S.words.length - 1]);
  return w;
}
function ensureWords() { while (S.words.length < S.lineStart + 60) S.words.push(nextWord()); }

let charW = 16.5;
function measure() { const s = document.createElement('span'); s.textContent = 'abcdefghij'; s.style.visibility = 'hidden'; $('line1').appendChild(s); charW = s.getBoundingClientRect().width / 10 || 16.5; s.remove(); }

function lineEnd(start) {
  const avail = $('typing').clientWidth - 60; let px = 0, i = start;
  while (true) { const w = S.words[i].length * charW + 16 + 14; if (px > 0 && px + w > avail) break; px += w; i++; }
  return i;
}
function wordHTML(i) {
  const w = S.words[i];
  if (i < S.idx) return '<span class="w ' + (S.res[i] ? 'ok' : 'bad') + '">' + w + '</span>';
  if (i > S.idx) return '<span class="w">' + w + '</span>';
  const b = S.buf, n = Math.max(w.length, b.length); let h = '<span class="w cur">';
  for (let k = 0; k < n; k++) {
    if (k === b.length) h += '<span class="caret"></span>';
    if (k < b.length) h += k >= w.length ? '<span class="c-extra">' + esc(b[k]) + '</span>' : (b[k] === w[k] ? '<span class="c-ok">' : '<span class="c-bad">') + w[k] + '</span>';
    else h += w[k];
  }
  if (b.length >= n) h += '<span class="caret"></span>';
  return h + '</span>';
}
function renderTyping() {
  ensureWords();
  let e1 = lineEnd(S.lineStart);
  if (S.idx >= e1) { S.lineStart = e1; ensureWords(); e1 = lineEnd(S.lineStart); }
  const e2 = lineEnd(e1);
  let a = '', b = '';
  for (let i = S.lineStart; i < e1; i++) a += wordHTML(i);
  for (let i = e1; i < e2; i++) b += wordHTML(i);
  $('line1').innerHTML = a; $('line2').innerHTML = b;
}
function idleTyping(msg) { $('line1').innerHTML = '<span class="w">' + esc(msg) + '</span>'; $('line2').innerHTML = ''; }

// ---------- checkpoints ----------
function cp(n) { const lap = Math.floor(n / LANDMARKS.length), lm = LANDMARKS[n % LANDMARKS.length]; return { m: lap * LAP_M + lm.m + lm.w / 2 / PPM, lm, lap }; }
function checkCheckpoints() {
  while (S.distance >= cp(S.nextCp).m) {
    const c = cp(S.nextCp); S.nextCp++;
    S.place = c.lm.name + (c.lap ? ' (lap ' + (c.lap + 1) + ')' : '');
    addXP(300); toast(c.lm.name + ' - ' + c.lm.sub + '   +300 XP'); sfx('cp');
  }
}

// ---------- typing input ----------
function submitWord() {
  if (!S.buf) return;
  const w = S.words[S.idx], ok = S.buf === w;
  S.res[S.idx] = ok;
  if (ok) {
    S.okWords++; S.correctChars += w.length + 1; S.streak++; S.best = Math.max(S.best, S.streak);
    addXP(Math.round(w.length * 10 * comboMult()));
    S.distance += w.length + 1; sfx('ok');
    if (S.streak % 25 === 0) toast(S.streak + ' WORD STREAK!  x' + comboMult().toFixed(2) + ' XP');
  } else { S.badWords++; S.streak = 0; S.stumble = 0.4; sfx('bad'); }
  S.idx++; S.buf = ''; renderTyping(); checkCheckpoints();
}

document.addEventListener('keydown', e => {
  if (e.ctrlKey && e.shiftKey && (e.key === 'E' || e.key === 'e')) { e.preventDefault(); exportCSV(); return; }
  if (S.mode === 'board' && e.key === 'Escape') { showStart(); return; }
  if (S.mode !== 'play') return;
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); submitWord(); return; }
  if (e.key === 'Backspace') { e.preventDefault(); S.buf = e.ctrlKey ? '' : S.buf.slice(0, -1); renderTyping(); return; }
  if (e.key === 'Tab') { e.preventDefault(); return; }
  if (e.metaKey || (e.ctrlKey && !e.altKey)) { e.preventDefault(); return; }   // blocks Ctrl+V etc.
  if (e.key.length !== 1) return;
  e.preventDefault();
  const w = S.words[S.idx]; if (S.buf.length >= w.length + 8) return;
  S.keys++; if (w[S.buf.length] === e.key) S.goodKeys++;
  S.buf += e.key; renderTyping();
});
['paste', 'drop', 'contextmenu'].forEach(ev => document.addEventListener(ev, e => { if (S.mode === 'play') e.preventDefault(); }));
window.addEventListener('beforeunload', e => { if (S.mode === 'play') { e.preventDefault(); e.returnValue = ''; } });

// ---------- toasts & sound ----------
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; $('toasts').appendChild(d); setTimeout(() => d.remove(), 2400); }
let AC = null, soundOn = store('sound') === '1';
function beep(f, dur, type, vol, delay) {
  if (!soundOn) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), gn = AC.createGain(), t = AC.currentTime + (delay || 0);
    o.type = type || 'square'; o.frequency.value = f; gn.gain.setValueAtTime(vol || 0.03, t);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(gn).connect(AC.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch (e) {}
}
function sfx(k) {
  if (k === 'ok') beep(880, 0.05);
  if (k === 'bad') beep(140, 0.15, 'sawtooth');
  if (k === 'level') [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.12, 'square', 0.04, i * 0.08));
  if (k === 'cp') [784, 988, 1319].forEach((f, i) => beep(f, 0.1, 'triangle', 0.05, i * 0.07));
  if (k === 'go') beep(1047, 0.3, 'square', 0.05);
  if (k === 'tick') beep(600, 0.08, 'square', 0.04);
  if (k === 'end') [784, 659, 523, 392].forEach((f, i) => beep(f, 0.18, 'square', 0.05, i * 0.12));
}
function setSoundLabel() { $('btnSound').textContent = 'Sound: ' + (soundOn ? 'ON' : 'OFF'); }
$('btnSound').onclick = () => { soundOn = !soundOn; store('sound', soundOn ? '1' : '0'); setSoundLabel(); sfx('ok'); };
