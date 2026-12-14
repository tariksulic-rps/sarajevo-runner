// ===================== SCENE (pixel art drawn in code) =====================
const cv = document.getElementById('game');
const g = cv.getContext('2d');
const W = 320, H = 180, GY = 148;      // ground line
const PPM = 2.5;                        // pixels per metre
const START_X = 60;
const LAP_M = 990;

function R(x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function hash(n) { n = n | 0; n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n ^= n >>> 16; return (n >>> 0) / 4294967296; }
function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
function mix(a, b, t) { const A = hex(a), B = hex(b); return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')'; }
function mixRgb(a, b, t) {   // a, b are 'rgb(r,g,b)' strings
  const A = a.match(/\d+/g).map(Number), B = b.match(/\d+/g).map(Number);
  return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')';
}
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

const LANDMARKS = [
  { m: 30,   name: 'Sebilj',            sub: 'Baščaršija',      w: 26, draw: drawSebilj },
  { m: 110,  name: 'Vijećnica',         sub: 'City Hall',       w: 96, draw: drawVijecnica },
  { m: 210,  name: 'Latinska ćuprija',  sub: 'Latin Bridge',    w: 60, draw: drawBridge, river: true },
  { m: 310,  name: 'Vječna vatra',      sub: 'Eternal Flame',   w: 34, draw: drawFlame },
  { m: 420,  name: 'Avaz Twist Tower',  sub: 'Marijin Dvor',    w: 26, draw: drawAvaz },
  { m: 540,  name: 'Trebević',          sub: 'Cable car',       w: 32, draw: drawCable },
  { m: 680,  name: 'Bob track',         sub: 'Olympic 1984',    w: 84, draw: drawBob },
  { m: 830,  name: 'Žuta tabija',       sub: 'Yellow Fortress', w: 74, draw: drawTabija },
];
const lmX = (lap, lm) => START_X + (lap * LAP_M + lm.m) * PPM;
function riverSpans(camX) {
  const out = [], lapPx = LAP_M * PPM, k0 = Math.floor((camX - START_X) / lapPx) - 1;
  for (let k = k0; k <= k0 + 2; k++) for (const lm of LANDMARKS) if (lm.river) { const x = lmX(k, lm); out.push([x - 14, x + lm.w + 14]); }
  return out;
}

const SKY = [
  [0, '#4aa3ff', '#cdeeff'], [0.55, '#3d7fd9', '#ffe0b0'], [0.75, '#6a3d8f', '#ff8a5c'],
  [0.9, '#141b3a', '#3a3f7a'], [1.01, '#0b1030', '#28305e']];
function skyAt(t) {
  for (let i = 0; i < SKY.length - 1; i++) {
    const a = SKY[i], b = SKY[i + 1];
    if (t <= b[0]) { const k = (t - a[0]) / (b[0] - a[0]); return [mix(a[1], b[1], k), mix(a[2], b[2], k)]; }
  }
  return [mix(SKY[4][1], SKY[4][1], 0), mix(SKY[4][2], SKY[4][2], 0)];
}

let lights = [];
const snow = Array.from({ length: 70 }, (_, i) => ({ x: hash(i) * W, y: hash(i + 300) * H, s: 0.4 + hash(i + 600) * 0.8 }));

function drawScene(camX, dayT, time, runner, dt) {
  lights = [];
  const night = clamp((dayT - 0.72) / 0.18, 0, 1);
  const [top, bot] = skyAt(dayT);
  // pixel sky bands from top colour to bottom colour
  for (let i = 0; i < 12; i++) R(0, i * 13, W, 13, mixRgb(top, bot, i / 11));
  // stars + moon / sun
  if (night > 0) {
    for (let i = 0; i < 45; i++) { if (Math.sin(time * 2 + i) > -0.6) { g.globalAlpha = night; R(hash(i + 50) * W, hash(i + 90) * 90, 1, 1, '#ffffff'); } }
    g.globalAlpha = 1;
    discs(262, 28, 7, mix('#ffffff', '#f6f1c8', 0.5), night); R(265, 25, 2, 2, '#d8d4b0');
  }
  if (dayT < 0.85) {
    const sx = 30 + dayT * 270, sy = 22 + dayT * dayT * 100;
    discs(sx, sy, 8, dayT > 0.6 ? '#ff9a3c' : '#ffe14d', 1 - night);
  }
  // far mountains (Trebević / Igman) with snow caps
  for (let sx = 0; sx < W; sx++) {
    const wx = sx + camX * 0.08;
    const h = 52 + 16 * Math.sin(wx * 0.021) + 9 * Math.sin(wx * 0.057 + 2) + 5 * Math.sin(wx * 0.13);
    const t = GY - 8 - h;
    R(sx, t, 1, GY - t, '#8297cf');
    if (h > 60) R(sx, t, 1, Math.min(5, (h - 60) * 0.5 + 1), '#eef3ff');
  }
  // near hills with houses
  const hh = wx => 30 + 12 * Math.sin(wx * 0.011 + 1) + 6 * Math.sin(wx * 0.043);
  for (let sx = 0; sx < W; sx++) { const wx = sx + camX * 0.3, t = GY - hh(wx); R(sx, t, 1, GY - t, '#557e5e'); R(sx, t, 1, 1, '#cfe3d2'); }
  const lc = camX * 0.3, t0 = Math.floor(lc / 11) - 1;
  for (let t = t0; t < t0 + 32; t++) {
    const lx = t * 11 + hash(t + 99) * 3, sx = lx - lc;
    if (hash(t + 500) < 0.07) { drawMosque(sx, GY - hh(lx) + 6); continue; }
    if (hash(t) > 0.6) continue;
    const y = GY - hh(lx) + 4 + hash(t + 7) * 12;
    R(sx, y - 5, 7, 5, ['#efe3c8', '#e8d3b0', '#f4efe6'][Math.floor(hash(t + 3) * 3)]);
    R(sx - 1, y - 7, 9, 2, '#b5452f'); R(sx + 1, y - 8, 5, 1, '#b5452f');
    R(sx + 3, y - 4, 1, 2, '#3a3a50');
    if (hash(t + 11) < 0.7) lights.push([sx + 3, y - 4, 1, 2]);
  }
  // street lamps
  const L0 = Math.floor(camX / 90) - 1, rivers = riverSpans(camX);
  const inRiver = wx => rivers.some(r => wx >= r[0] && wx <= r[1]);
  for (let k = L0; k < L0 + 6; k++) {
    const wx = k * 90 + 40; if (inRiver(wx)) continue;
    const sx = wx - camX;
    R(sx, GY - 28, 1, 28, '#2b2b33'); R(sx - 2, GY - 30, 5, 2, '#2b2b33'); R(sx - 1, GY - 28, 3, 1, '#ffe8a0');
    lights.push(['glow', sx, GY - 27, 12]);
  }
  // landmarks
  const lapPx = LAP_M * PPM, k0 = Math.floor((camX - START_X) / lapPx) - 1;
  for (let k = k0; k <= k0 + 2; k++) for (const lm of LANDMARKS) {
    const sx = lmX(k, lm) - camX;
    if (sx > -260 && sx < W + 60) lm.draw(sx, time, runner);
  }
  // ground: cobbles, curb, road with tram rails
  for (let sx = -4; sx < W + 4; sx += 4) {
    const wx = sx + camX; if (inRiver(wx)) continue;
    const off = ((camX % 4) + 4) % 4, col = Math.floor(wx / 4), gx = sx - off;
    for (let row = 0; row < 3; row++) R(gx, GY + row * 3, 4, 3, ['#a89b8a', '#b8ac9b', '#968a7a'][Math.floor(hash(col * 7 + row * 1000) * 3)]);
    R(gx, GY + 9, 4, 1, '#d6cfc4');
    R(gx, GY + 10, 4, H - GY - 10, '#3b3a45');
  }
  for (const r of rivers) {
    const a = r[0] - camX, b = r[1] - camX; if (b < 0 || a > W) continue;
    R(a, GY, b - a, H - GY, '#2f6fae');
    for (let i = 0; i < 14; i++) R(a + ((i * 23 + time * 12) % (b - a)), GY + 6 + (i % 5) * 5, 4, 1, '#6fb0ea');
    R(a - 2, GY, 2, H - GY, '#8f8574'); R(b, GY, 2, H - GY, '#8f8574');
  }
  for (let sx = 0; sx < W; sx++) { const wx = sx + camX; if (!inRiver(wx)) { R(sx, GY + 15, 1, 1, '#8a8a99'); R(sx, GY + 22, 1, 1, '#8a8a99'); } }
  for (const lm of LANDMARKS) if (lm.river) for (let k = k0; k <= k0 + 2; k++) { const sx = lmX(k, lm) - camX; if (sx > -80 && sx < W + 10) drawBridgeDeck(sx); }
  return night;
}

function discs(cx, cy, r, c, alpha) {
  g.globalAlpha = alpha;
  for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y)); R(cx - w, cy + y, w * 2 + 1, 1, c); }
  g.globalAlpha = 1;
}

function drawMosque(x, y) {
  R(x, y - 6, 10, 6, '#ece6d8');
  for (const [w, dy] of [[8, 7], [6, 8], [4, 9]]) R(x + 5 - w / 2, y - dy, w, 1, '#7f8c99');
  R(x + 11, y - 20, 2, 20, '#f2eee4'); R(x + 10, y - 14, 4, 1, '#f2eee4');
  R(x + 11, y - 23, 2, 3, '#3f6f8f'); R(x + 12, y - 25, 1, 2, '#3f6f8f');
}

function drawSebilj(x, time, runner) {
  R(x, GY - 3, 26, 3, '#9a8f80'); R(x + 1, GY - 4, 24, 1, '#b5aa98');
  R(x + 4, GY - 20, 18, 16, '#7a4a24');
  for (let i = 0; i < 4; i++) R(x + 6 + i * 4, GY - 17, 2, 10, '#3a2412');
  for (let i = 0; i <= 4; i++) R(x + 4 + i * 4, GY - 20, 1, 16, '#a8693a');
  R(x + 1, GY - 23, 24, 3, '#5a3418'); R(x, GY - 21, 26, 1, '#3e230f');
  [20, 20, 18, 18, 16, 14, 12, 9, 6, 3].forEach((w, i) => R(x + 13 - Math.floor(w / 2), GY - 24 - i, w, 1, i < 2 ? '#2f7a4d' : '#3f9a5f'));
  R(x + 8, GY - 28, 2, 1, '#7fd49a'); R(x + 13, GY - 37, 1, 4, '#e0b84a');
  // pigeons fly away when the runner gets close
  [-14, -6, 32, 39, 47].forEach((dx, i) => {
    const px0 = x + dx, off = Math.max(0, runner.sx + 8 - px0 + 22);
    const px = px0 + off * 0.7, py = GY - 2 - off * 0.9;
    const flap = off > 0 && Math.floor(time * 12 + i) % 2;
    R(px, py, 3, 2, '#8d93a3'); R(px + 2, py - 1, 1, 1, '#5f6676');
    if (off > 0) R(px, py - (flap ? 2 : 0) - 1, 2, 1, '#b4b9c6');
    else if (Math.sin(time * 3 + i * 2) > 0.7) R(px + 3, py, 1, 1, '#5f6676');
  });
}

function drawVijecnica(x) {
  const top = GY - 56;
  const stripe = (sx, w, y0) => { for (let y = y0; y < GY; y++) R(sx, y, w, 1, Math.floor((y - y0) / 3) % 2 ? '#e7b85a' : '#c25f36'); };
  stripe(x + 12, 72, top + 8); stripe(x, 14, top); stripe(x + 82, 14, top);
  for (let i = 0; i < 18; i++) R(x + 14 + i * 4, top + 5, 2, 3, '#c25f36');
  for (const tx of [x, x + 82]) for (let i = 0; i < 4; i++) R(tx + i * 4, top - 3, 2, 3, '#c25f36');
  for (const wy of [top + 14, top + 28]) for (let i = 0; i < 7; i++) {
    const wx = x + 17 + i * 9; R(wx, wy + 1, 5, 7, '#2a2f55'); R(wx + 1, wy, 3, 1, '#2a2f55');
    if ((i + wy) % 3 === 0) lights.push([wx + 1, wy + 2, 3, 5]);
  }
  for (const tx of [x + 4, x + 86]) { R(tx, top + 12, 5, 8, '#2a2f55'); R(tx, top + 30, 5, 8, '#2a2f55'); }
  R(x + 41, GY - 18, 14, 18, '#3a2414'); R(x + 43, GY - 20, 10, 2, '#3a2414'); R(x + 46, GY - 21, 4, 1, '#3a2414');
  R(x + 36, GY - 2, 24, 2, '#d9d0c0');
  lights.push([x + 43, GY - 16, 10, 6]);
}

function drawBridge() {}
function drawBridgeDeck(x) {
  const c = '#d8cbb0', d = '#b9ab8e';
  R(x - 6, GY - 4, 72, 2, '#cbbd9f');
  for (let i = 0; i < 9; i++) R(x - 4 + i * 8, GY - 6, 2, 2, '#cbbd9f');
  R(x - 6, GY - 2, 72, 18, c);
  for (let y = 0; y < 14; y++) {                 // main arch
    const w = Math.floor(Math.sqrt(Math.max(0, 196 - (14 - y) * (14 - y))));
    if (w > 0) R(x + 30 - w, GY + 2 + y, w * 2, 1, '#2f6fae');
  }
  for (const ex of [x + 7, x + 53]) for (let y = -3; y <= 3; y++) { const w = Math.floor(Math.sqrt(9 - y * y)); R(ex - w, GY + 6 + y, w * 2 + 1, 1, '#2f6fae'); }
  R(x - 6, GY - 2, 72, 1, d);
}

function drawFlame(x, time) {
  R(x, GY - 18, 34, 18, '#6d6a66'); R(x + 1, GY - 17, 32, 1, '#86827c');
  R(x + 9, GY - 15, 16, 4, '#c9a54a');
  R(x + 11, GY - 5, 12, 3, '#2b2b2b'); R(x + 10, GY - 6, 14, 1, '#4a4a4a');
  for (let i = 0; i < 6; i++) {
    const h = 4 + Math.round(4 * Math.abs(Math.sin(time * 9 + i * 1.7)));
    R(x + 12 + i * 2, GY - 6 - h, 2, h, '#ff6a1a');
    R(x + 12 + i * 2, GY - 6 - Math.floor(h / 2), 2, Math.floor(h / 2), '#ffd23f');
  }
  lights.push(['glow', x + 17, GY - 10, 14, '#ff9a3c']);
}

function drawAvaz(x, time) {
  R(x - 5, GY - 10, 36, 10, '#2b4a66'); R(x + 9, GY - 8, 8, 8, '#a8d8ff');
  for (let y = GY - 128; y < GY - 10; y++) {
    const k = GY - y, w = 22 + Math.round(4 * Math.sin(k * 0.035)), l = x + 13 - Math.floor(w / 2);
    R(l, y, w, 1, '#4f97c9'); R(l, y, 1, 1, '#2f6f9a'); R(l + w - 1, y, 1, 1, '#2f6f9a');
    R(l + ((Math.floor(k * 0.4)) % w), y, 3, 1, '#a9dcf7');
    if (k % 6 === 0) { R(l, y, w, 1, '#3b7fb0'); if (hash(k) < 0.5) lights.push([l + 2 + Math.floor(hash(k + 1) * (w - 6)), y + 1, 3, 2]); }
  }
  R(x + 9, GY - 134, 8, 6, '#d9e2ea'); R(x + 12, GY - 146, 2, 12, '#c4ccd4');
  if (Math.floor(time * 2) % 2) R(x + 12, GY - 147, 2, 1, '#ff3030');
}

function drawCable(x, time) {
  R(x, GY - 18, 30, 18, '#c4c9d0'); R(x - 2, GY - 21, 34, 3, '#c33b3b');
  R(x + 3, GY - 14, 24, 4, '#2a3a5a'); lights.push([x + 3, GY - 14, 24, 4]);
  const ax = x + 28, ay = GY - 20, slope = 0.62;
  for (let i = 0; i < 260; i++) R(ax + i, ay - i * slope, 1, 1, '#333333');
  for (const pi of [90, 200]) { const px = ax + pi, py = ay - pi * slope; R(px - 1, py, 3, GY - py, '#7d8590'); for (let y = py + 4; y < GY; y += 8) R(px - 2, y, 5, 1, '#5d636d'); }
  for (let k = 0; k < 3; k++) {
    const s = (time * 10 + k * 87) % 260, cx = ax + s, cy = ay - s * slope;
    R(cx, cy, 1, 4, '#333'); R(cx - 3, cy + 4, 7, 6, '#d63c3c'); R(cx - 2, cy + 5, 5, 2, '#a8d8ff');
  }
}

function pine(x, h) {
  R(x + 3, GY - 4, 2, 4, '#5a3a20');
  for (let i = 0; i < h; i++) { const w = Math.floor((i / h) * 9) + 1; R(x + 4 - w / 2, GY - 4 - h + i, w, 1, i % 4 === 0 ? '#e8f0ff' : '#2e5a3c'); }
}

function drawBob(x) {
  pine(x - 16, 18); pine(x + 90, 22); pine(x + 104, 15);
  for (let i = 0; i < 84; i++) {
    const y = GY - 34 + Math.round(14 * Math.sin(i * 0.06)) + Math.round(i * 0.15);
    R(x + i, y, 1, 7, '#a7a9ab'); R(x + i, y + 1, 1, 3, '#8c8e91');
    if (hash(i * 3) < 0.28) R(x + i, y + 1 + Math.floor(hash(i) * 4), 1, 2, ['#ff4fa3', '#29adff', '#ffec27', '#3ddc84', '#ff7a2f'][Math.floor(hash(i + 9) * 5)]);
    if (i % 16 === 4) R(x + i, y + 7, 2, GY - y - 7, '#6f7275');
  }
}

function drawTabija(x) {
  R(x, GY - 22, 74, 22, '#d9b552');
  for (let r = 0; r < 5; r++) for (let c = 0; c < 10; c++) R(x + c * 8 + (r % 2) * 4, GY - 20 + r * 4, 1, 3, '#b8953c');
  for (let i = 0; i < 12; i++) R(x + i * 6, GY - 26, 4, 4, '#d9b552');
  R(x + 54, GY - 32, 20, 32, '#e0bd5c'); for (let i = 0; i < 4; i++) R(x + 54 + i * 5, GY - 36, 3, 4, '#e0bd5c');
  R(x + 62, GY - 26, 3, 6, '#3a2a14');
  R(x + 20, GY - 13, 10, 13, '#3a2a14'); R(x + 22, GY - 15, 6, 2, '#3a2a14');
  lights.push([x + 62, GY - 26, 3, 6]);
}

function drawRunner(x, y, phase, moving, stumble) {
  const sw = moving ? Math.sin(phase) : 0, leg = Math.round(sw * 2), arm = Math.round(sw * 2);
  const bob = moving ? Math.round(Math.abs(Math.sin(phase))) : 0;
  y -= bob; if (stumble > 0) x += Math.round(Math.sin(stumble * 70) * 1.5);
  R(x - 1, GY, 10, 1, 'rgba(0,0,0,0.3)');
  const parts = [
    [x + 2 - arm, y - 12, 2, 5, '#a8322c'],          // back arm
    [x + 1 - leg, y - 6, 2, 5, '#2a4170'],           // back leg
    [x + 4 + leg, y - 6, 2, 5, '#3a5a94'],           // front leg
    [x - leg, y - 1, 3, 1, '#f2f2f2'], [x + 4 + leg, y - 1, 3, 1, '#ffffff'],
    [x, y - 13, 7, 7, '#d6453d'],                    // hoodie
    [x + 3 + arm, y - 12, 2, 5, '#e2574e'],          // front arm
    [x + 1, y - 19, 6, 6, '#f1c27d'],                // head
    [x + 1, y - 21, 6, 3, '#29adff'],                // beanie
  ];
  for (const p of parts) R(p[0] - 1, p[1] - 1, p[2] + 2, p[3] + 2, '#14101e');
  for (const p of parts) R(p[0], p[1], p[2], p[3], p[4]);
  R(x + 3, y - 23, 2, 2, '#ffffff');                 // pom-pom
  R(x + 1, y - 18, 1, 3, '#3b2a1a');                 // hair
  R(x + 5, y - 17, 1, 1, '#14101e');                 // eye
  R(x + 3 + arm, y - 7, 2, 1, '#f1c27d');            // hand
  const flap = moving ? Math.round(Math.sin(phase * 2)) : 0;
  R(x + 1, y - 13, 6, 1, '#f4c430'); R(x - 3, y - 12 + flap, 4, 2, '#f4c430');   // scarf
  if (stumble > 0) { R(x + 3, y - 32, 2, 5, '#ff4040'); R(x + 3, y - 26, 2, 2, '#ff4040'); }
}

function drawLights(night) {
  if (night <= 0) return;
  for (const l of lights) {
    if (l[0] === 'glow') {
      const [, x, y, r, c] = l;
      for (let k = 3; k >= 1; k--) { g.globalAlpha = night * 0.12; discsRaw(x, y, Math.round(r * k / 3), c || '#ffe8a0'); }
      g.globalAlpha = 1;
    } else { g.globalAlpha = night; R(l[0], l[1], l[2], l[3], '#ffd86b'); g.globalAlpha = 1; }
  }
}
function discsRaw(cx, cy, r, c) { for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y)); R(cx - w, cy + y, w * 2 + 1, 1, c); } }

function drawSnow(dt, speed) {
  for (const f of snow) {
    f.y += f.s * 14 * dt; f.x += Math.sin(f.y * 0.05) * 0.1 - speed * dt * 0.25 * f.s;
    if (f.y > H) { f.y = -2; } if (f.x < 0) f.x += W; if (f.x > W) f.x -= W;
    R(f.x, f.y, f.s > 0.9 ? 2 : 1, f.s > 0.9 ? 2 : 1, '#ffffff');
  }
}
