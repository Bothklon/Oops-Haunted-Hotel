// Cuts the captured gameplay to the 40 s score. Everything is drawn at native 1080x1920; clips are never enlarged.
import { INK, RIM, bake, canvas as mk, cut, cutPoly, rect, round, line, halo, dot } from '../src/art/paint.js';
import { renderIntroBookCover } from '../src/art/intro-cutscene.js';
import { comboBadge, windowCoinBurst, windowFearWisp, waxSealStamp } from '../src/art/payoff-juice.js';
import { devilPortrait, devilParlorBackdrop } from '../src/art/devil.js';

const W = 1080, H = 1920, FPS = 30;
const cv = document.getElementById('c'), g = cv.getContext('2d', { alpha: false });
g.imageSmoothingQuality = 'high';
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (t) => { t = cl(t); return t * t * (3 - 2 * t); };
const outC = (t) => 1 - (1 - cl(t)) ** 3, inC = (t) => cl(t) ** 3;
const back = (t) => { t = cl(t) - 1; return 1 + 2.7 * t ** 3 + 1.7 * t * t; };
const rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const seg = (t, a, b) => cl((t - a) / (b - a));
const SERIF = '"Trirong", serif', SANS = '"IBM Plex Sans Thai Looped", sans-serif';

// ---- gameplay clips ----
const LEN = { building: 132, counter: 102, decor: 96, decorB: 51, scareA: 51, storm: 51, blackout: 51, moon: 51, scareC: 63, combo: 231 };
let held = {};
async function clip(name, sec) {
  const i = cl(Math.round(sec * FPS), 0, LEN[name] - 1), key = `${name}/${String(i).padStart(4, '0')}`;
  if (!held[key]) {
    const r = await fetch(`./teaser-output/clips/${key}.png`);
    if (!r.ok) throw new Error(`missing ${key}`);
    for (const k in held) { held[k].close(); delete held[k]; }
    held[key] = await createImageBitmap(await r.blob());
  }
  return held[key];
}

// ---- paper-cut pieces, same toolkit as the game ----
let cover, laugh = [];
const table = () => bake('tz_table', 360, 640, (c) => {
  for (let i = 0; i < 5; i++) cut(c, rect(i * 74 - 6, -8, 73, 656, 20 + i, 0.8), i % 2 ? '#2b1c36' : '#31203c', { depth: 3, rim: 0.12, to: '#1b1229', seed: 30 + i });
  halo(c, 180, 300, 330, '255,190,110', 0.3);
});
function textW(str, font) { g.font = font; return g.measureText(str).width; }
function strip(text, kind) {
  const bold = kind === 'bold', fam = `${bold ? 800 : 700}`;
  let size = bold ? 23 : 30;
  while (textW(text, `${fam} ${size}px ${SERIF}`) > 296) size -= 0.5;
  const w = Math.ceil(textW(text, `${fam} ${size}px ${SERIF}`)) + 44, h = Math.round(Math.max(50, size * 1.9));
  return Object.assign(bake(`tz_${kind}_${text}`, w + 12, h + 14, (c) => {
    const s = bold
      ? cutPoly([[4, 6], [w + 4, 4], [w - 5, 29], [w + 5, h + 3], [5, h + 5], [14, 30]], 71, 0.5, 13)
      : cutPoly([[6, 5], [w + 3, 7], [w + 5, h + 3], [4, h + 4]], 72, 0.8, 12);
    cut(c, s, bold ? '#8c2340' : '#f4e6ca', { depth: 4.5, rim: 0.9, to: bold ? '#5f1530' : '#e2cba0', seed: 73 });
    c.font = `${fam} ${size}px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const y = h / 2 + 7;
    if (bold) { c.fillStyle = 'rgba(30,8,20,.55)'; c.fillText(text, w / 2 + 5.8, y + 1.2); }
    c.fillStyle = bold ? '#fff0cc' : INK; c.fillText(text, w / 2 + 5, y);
  }), { w: w + 12, h: h + 14 });
}
const plaque = () => bake('tz_logo', 330, 190, (c) => {
  cut(c, cutPoly([[8, 40], [60, 26], [110, 8], [220, 8], [270, 26], [322, 40], [322, 168], [300, 182], [30, 182], [8, 168]], 81, 0.5, 14), '#e0b356', { depth: 7, rim: 0.9, to: '#9d6c24', seed: 82 });
  cut(c, cutPoly([[15, 46], [64, 33], [113, 15], [217, 15], [266, 33], [315, 46], [315, 164], [296, 175], [34, 175], [15, 164]], 83, 0.4, 14), '#5a1730', { depth: 1.5, rim: 0.3, to: '#35101f', seed: 84 });
  halo(c, 165, 92, 130, '255,196,120', 0.2);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const foil = (t, y, size) => {
    const lg = c.createLinearGradient(0, y - size * 0.45, 0, y + size * 0.45);
    lg.addColorStop(0, '#fff3c6'); lg.addColorStop(0.5, '#f1c25b'); lg.addColorStop(1, '#c98a2e');
    c.font = `800 ${size}px ${SERIF}`;
    c.fillStyle = 'rgba(24,6,16,.75)'; c.fillText(t, 166.6, y + 2.4);
    c.fillStyle = lg; c.fillText(t, 165, y);
  };
  foil('Oops!', 68, 58); foil('Haunted Hotel', 128, 35);
  line(c, 'M70 158 H150 M180 158 H260', '#e0b356', 1.3, 0.8); dot(c, 165, 158, 3, '#f1c25b');
});
const contract = () => bake('tz_contract', 360, 640, (c) => {
  cut(c, rect(-10, -10, 380, 660, 5, 0.4), '#2b1c36', { depth: 0, to: '#1b1229' });
  cut(c, cutPoly([[22, 34], [338, 26], [344, 616], [16, 622]], 91, 1.1, 14), '#f2e2c0', { depth: 9, rim: 0.9, to: '#dcc292', seed: 92 });
  line(c, 'M36 50 H324 V602 H36 Z', '#a5762f', 1.4, 0.6);
  c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `800 34px ${SERIF}`; c.fillText('สัญญา', 180, 96);
  for (let i = 0; i < 21; i++) { // unreadable fine print, on purpose
    const y = 140 + i * 20; let x = 56, d = '';
    while (x < 296 - (i % 5 === 4 ? 90 : 0)) { const w = 10 + rnd(i * 31 + x) * 26; d += `M${x} ${y} q${w / 4} ${-3 - rnd(x) * 3} ${w / 2} 0 t${w / 2} 0 `; x += w + 6; }
    line(c, d, '#4a3a5c', 1.5, 0.5);
  }
});

const put = (e, x, y, w, h, s = 1, rot = 0, a = 1) => { if (a <= 0) return; g.save(); g.globalAlpha *= cl(a); g.translate(x, y); g.rotate(rot); g.scale(s, s); g.drawImage(e.canvas, -w / 2, -h / 2, w, h); g.restore(); };
function caption(text, kind, y, t, a, b) {
  if (t < a || t >= b) return;
  const e = strip(text, kind), i = back((t - a) / 0.3), o = inC(seg(t, b - 0.18, b));
  put(e, W / 2, y + (1 - i) * 60 - o * 40, e.w * 3, e.h * 3, 1, (1 - i) * -0.03, Math.min(seg(t, a, a + 0.12), 1 - o));
}
const flash = (rgb, a) => { if (a > 0.004) { g.fillStyle = `rgba(${rgb},${a})`; g.fillRect(0, 0, W, H); } };
const pulse = (t, at, d) => (t >= at && t < at + d ? (1 - (t - at) / d) ** 2 : 0);
function vignette(k) {
  const r = g.createRadialGradient(W / 2, H / 2, 480, W / 2, H / 2, 1200);
  r.addColorStop(0, 'rgba(10,10,26,0)'); r.addColorStop(1, `rgba(10,10,26,${k})`); g.fillStyle = r; g.fillRect(0, 0, W, H);
}
function dust(t, a) {
  g.save();
  for (let i = 0; i < 46; i++) {
    const x = (rnd(i) * W + (rnd(i + 90) - 0.5) * 30 * t + Math.sin(t * 1.3 + i) * 24 + W) % W, y = ((rnd(i + 200) * H - (14 + rnd(i + 300) * 30) * t) % H + H) % H;
    g.globalAlpha = a * (0.4 + 0.6 * Math.abs(Math.sin(t * 1.7 + i))); g.fillStyle = i % 3 ? '#f3c96b' : '#fff1d0';
    g.beginPath(); g.arc(x, y, 1.8 + rnd(i + 400) * 4, 0, 7); g.fill();
  }
  g.restore();
}
function rain(t, a) {
  g.save(); g.strokeStyle = '#cfe0ff'; g.lineCap = 'round';
  for (let i = 0; i < 130; i++) {
    const L = 50 + rnd(i + 9) * 80, y = (rnd(i + 5) * H + (1700 + rnd(i) * 900) * t) % (H + 200) - 140, x = ((rnd(i + 3) * W - 330 * t) % W + W) % W;
    g.globalAlpha = a * (0.25 + rnd(i + 7) * 0.4); g.lineWidth = 2 + rnd(i + 8) * 2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - L * 0.17, y + L); g.stroke();
  }
  g.restore();
}

// ---- the book: page is exactly 9:16, so at full zoom the clip lands pixel for pixel ----
const BW = 830, BH = 1516, PW = 780, PH = PW * 16 / 9, FILL = W / PW;
function book({ s, cy, theta, page, dim = 0 }) {
  g.save(); g.translate(W / 2, cy); g.scale(s, s);
  g.save(); g.shadowColor = 'rgba(5,4,14,.8)'; g.shadowBlur = 70 * s; g.shadowOffsetY = 34 * s; g.fillStyle = '#370b1a'; g.fillRect(-BW / 2, -BH / 2, BW + 12, BH + 10); g.restore();
  for (let i = 5; i >= 0; i--) { g.fillStyle = i % 2 ? '#d8c096' : '#f3e4c4'; g.fillRect(-BW / 2 + 8, -BH / 2 + 10, BW - 12 + i * 2, BH - 20 + i * 2); }
  if (page) {
    g.drawImage(page, -PW / 2, -PH / 2, PW, PH);
    if (dim) { g.fillStyle = `rgba(14,10,28,${dim})`; g.fillRect(-PW / 2, -PH / 2, PW, PH); }
    const sh = g.createLinearGradient(-BW / 2, 0, -BW / 2 + 130, 0); const k = 0.6 * (1 - seg(s, 1.15, FILL));
    sh.addColorStop(0, `rgba(30,12,24,${k})`); sh.addColorStop(1, 'rgba(30,12,24,0)'); g.fillStyle = sh; g.fillRect(-BW / 2, -BH / 2, 130, BH);
  }
  // swinging cover in true perspective, column by column
  const c = Math.cos(theta), sn = Math.sin(theta), D = 2600, n = 415, px = (u) => { const k = D / (D - u * sn); return [-BW / 2 + u * c * k, k]; };
  if (theta < 0.001) g.drawImage(cover, -BW / 2, -BH / 2, BW, BH);
  else for (let i = 0; i < n; i++) {
    const [x0, k0] = px(i * BW / n), [x1, k1] = px((i + 1) * BW / n), k = (k0 + k1) / 2, h = BH * k, x = Math.min(x0, x1), w = Math.abs(x1 - x0) + 0.8;
    if (c > 0) g.drawImage(cover, i * cover.width / n, 0, cover.width / n, cover.height, x, -h / 2, w, h);
    else { g.fillStyle = i > n - 14 || i < 3 ? '#5a1730' : '#e6d0a4'; g.fillRect(x, -h / 2, w, h); if (i <= n - 14 && i >= 3) { g.fillStyle = '#5a1730'; g.fillRect(x, -h / 2, w, 22 * k); g.fillRect(x, h / 2 - 22 * k, w, 22 * k); } }
    g.fillStyle = `rgba(16,6,18,${c > 0 ? sn * 0.5 : 0.18 + sn * 0.35})`; g.fillRect(x, -h / 2, w, h);
  }
  g.restore();
}
const scene = () => g.drawImage(table().canvas, 0, 0, W, H);

function stinger(t) {
  const lt = t - 37.2, a = Math.min(outC(lt / 0.3), 1 - seg(t, 39.55, 39.95)), p = laugh[Math.round(t * FPS)] ?? 0;
  g.fillStyle = '#07070f'; g.fillRect(0, 0, W, H);
  g.save(); g.globalAlpha = a; g.translate(W / 2, 880 - p * 26); g.scale(1.25 + p * 0.04, 1.25 + p * 0.04);
  const au = g.createRadialGradient(0, 0, 20, 0, 0, 430); au.addColorStop(0, `rgba(180,36,68,${0.26 + p * 0.22})`); au.addColorStop(1, 'rgba(7,7,15,0)'); g.fillStyle = au; g.fillRect(-430, -430, 860, 860);
  const open = 1 - 0.35 * p, blink = lt < 0.28 ? ss(lt / 0.28) : 1;
  for (const d of [-1, 1]) {
    g.save(); g.scale(d, 1);
    g.fillStyle = `rgba(140,40,70,${0.45 + p * 0.2})`; g.beginPath(); g.moveTo(96, -160); g.quadraticCurveTo(205, -220, 180, -350); g.quadraticCurveTo(120, -270, 60, -190); g.closePath(); g.fill();
    g.translate(140, -45); g.rotate(-0.12); g.scale(1, open * blink);
    const e = g.createRadialGradient(0, 0, 6, 0, 0, 120); e.addColorStop(0, 'rgba(255,190,80,.55)'); e.addColorStop(1, 'rgba(218,72,72,0)'); g.fillStyle = e; g.fillRect(-120, -120, 240, 240);
    g.fillStyle = '#ffd56b'; g.beginPath(); g.moveTo(-74, 14); g.quadraticCurveTo(-4, -26, 78, -30); g.quadraticCurveTo(40, 44, -74, 14); g.fill();
    g.fillStyle = '#240914'; g.beginPath(); g.ellipse(8, -3, 10, 23, 0, 0, 7); g.fill();
    g.fillStyle = '#fff9e6'; g.beginPath(); g.arc(17, -13, 6, 0, 7); g.fill();
    g.restore();
  }
  const m = 46 + p * 95; g.translate(0, 120);
  const mouth = new Path2D(`M-200 -34 Q0 34 200 -34 Q120 ${m + 30} 0 ${m + 34} Q-120 ${m + 30} -200 -34 Z`);
  g.fillStyle = '#4a0c20'; g.fill(mouth); g.save(); g.clip(mouth);
  g.fillStyle = '#fff0d0'; g.beginPath(); g.moveTo(-200, -40); g.quadraticCurveTo(0, 28, 200, -40);
  for (let i = 0; i <= 12; i++) { const x = 180 - i * 30, y = -26 * (x / 200) ** 2 + 16, f = Math.abs(x) === 120 ? 46 : 14; g.lineTo(x, y + f); if (i < 12) g.lineTo(x - 15, -26 * ((x - 15) / 200) ** 2 + 20); }
  g.closePath(); g.fill(); g.restore();
  g.strokeStyle = '#f0b854'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-214, -50); g.quadraticCurveTo(-200, -34, -190, -31); g.quadraticCurveTo(0, 36, 190, -31); g.quadraticCurveTo(200, -34, 214, -50); g.stroke();
  g.restore();
}

let shadowBust;
function devilShot(t) {
  const k = ss(seg(t, 28, 30.75)), ph = H * lerp(1.06, 1.16, k), pw = ph * 1.5;
  g.drawImage(devilParlorBackdrop().canvas, W / 2 - pw / 2, H / 2 - ph / 2, pw, ph); flash('14,8,28', 0.62);
  const w = lerp(1040, 1150, k), h = w * 1.1, x = W / 2 - w / 2, y = 1010 - h / 2, u = w / 120;
  const gl = g.createRadialGradient(W / 2, 860, 60, W / 2, 860, 760); gl.addColorStop(0, 'rgba(200,60,80,.55)'); gl.addColorStop(1, 'rgba(120,20,50,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
  g.drawImage(shadowBust, x, y, w, h);
  // only the glint of eyes and a smirk
  const on = seg(t, 28.7, 29.0);
  g.save(); g.globalAlpha = on; g.translate(x, y); g.scale(u, u);
  for (const d of [-1, 1]) { g.save(); g.translate(60 + d * 11.5, 55); g.scale(d, 1); halo(g, 0, 0, 10, '255,190,80', 0.55); g.fillStyle = '#ffd56b'; g.beginPath(); g.moveTo(-6, 1.4); g.quadraticCurveTo(0, -2.4, 6.6, -2.8); g.quadraticCurveTo(3.6, 3.6, -6, 1.4); g.fill(); g.fillStyle = '#240914'; g.beginPath(); g.ellipse(0.8, -0.3, 0.9, 2, 0, 0, 7); g.fill(); g.restore(); }
  const sm = seg(t, 29.5, 30.0);
  if (sm > 0) { g.strokeStyle = '#ffd98a'; g.lineCap = 'round'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(50, 73); g.quadraticCurveTo(62, 78.5, lerp(56, 74, ss(sm)), lerp(75.5, 69, ss(sm))); g.stroke(); if (sm > 0.8) { g.fillStyle = '#fff3d6'; g.beginPath(); g.moveTo(66.5, 74.8); g.lineTo(69.6, 73.2); g.lineTo(68.7, 77.4); g.fill(); } }
  g.restore();
}
function sealShot(t) {
  const z = lerp(1.0, 1.05, seg(t, 30.75, 33.5));
  g.save(); g.translate(W / 2, 1000); g.scale(z, z); g.translate(-W / 2, -1000);
  g.drawImage(contract().canvas, 0, 0, W, H);
  const d = t - 31, sx = 610, sy = 900;
  if (d < 0) { const r = lerp(620, 330, seg(t, 30.75, 31)); const sh = g.createRadialGradient(sx, sy, 20, sx, sy, r); sh.addColorStop(0, 'rgba(20,8,24,.6)'); sh.addColorStop(1, 'rgba(20,8,24,0)'); g.fillStyle = sh; g.fillRect(0, 0, W, H); }
  if (d >= 0 && d < 1.3) { g.save(); g.translate(sx, sy); g.rotate(d * 0.2); g.globalAlpha = (1 - d / 1.3) * 0.8; for (let i = 0; i < 18; i++) { g.rotate(Math.PI / 9); g.fillStyle = i % 2 ? '#f6d27a' : '#d99a35'; const L = 380 + outC(d / 0.5) * 520; g.beginPath(); g.moveTo(-8, -200); g.lineTo(-24, -L); g.lineTo(24, -L); g.lineTo(8, -200); g.fill(); } g.restore(); }
  const s = d < 0 ? lerp(1.9, 1.0, inC(seg(t, 30.78, 31))) : 1 + 0.05 * Math.exp(-d * 9) * Math.cos(d * 30);
  if (t > 30.78) put(waxSealStamp(1), sx, sy, 860, 860, s, -0.12, seg(t, 30.78, 30.88));
  g.restore();
}
function payday(t) {
  const d = t - 26.5; if (d < 0) return;
  for (let i = 0; i < 64; i++) {
    const lt = d - rnd(i + 20) * 0.45; if (lt < 0) continue;
    const a = -Math.PI / 2 + (rnd(i) - 0.5) * 2.2, v = 900 + rnd(i + 50) * 1300, x = W / 2 + Math.cos(a) * v * lt * 0.75, y = 1050 + Math.sin(a) * v * lt + 1500 * lt * lt, sz = 60 + rnd(i + 70) * 62;
    if (y < H + 100) put(i % 3 ? windowCoinBurst() : windowFearWisp(), x, y, sz, sz, 1, (rnd(i + 5) - 0.5) * 2 + lt * 3 * (i % 2 ? 1 : -1));
  }
  g.save(); g.translate(W / 2, 960); const s = back(d / 0.35); g.scale(s, s); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.font = `700 150px ${SANS}`; g.strokeStyle = INK; g.lineWidth = 34; g.strokeText('+184,500 ฿', 0, 0); g.fillStyle = '#ffe27a'; g.fillText('+184,500 ฿', 0, 0); g.restore();
}

const HITS = [[10.75, 10], [13.5, 14], [14.6, 9], [16, 18], [18.5, 18], [21.25, 7], [22.75, 9], [24.25, 11], [25, 18], [26.5, 14], [31, 30], [34.2, 32]];
const CUTS = [5.5, 8.5, 11.5, 12.25, 13.1, 14.5, 16, 17.5, 18.5, 20.5, 22.75, 25, 28, 30.75];
const EDIT = [ // start, end, clip, clip time at start
  [3.8, 5.5, 'building', 1.8], [5.5, 8.5, 'counter', 0], [8.5, 11.5, 'decor', 0], [11.5, 13.1, 'decorB', 0], [13.1, 14.5, 'scareA', 0], [14.5, 16, 'storm', 0],
  [16, 17.5, 'blackout', 0], [17.5, 18.5, 'moon', 0], [18.5, 20.5, 'scareC', 0], [20.5, 28, 'combo', 0]];

async function render(f) {
  const t = f / FPS + 1e-6;
  let sx = 0, sy = 0, amp = 0;
  for (const [at, a] of HITS) { const d = t - at; if (d >= 0 && d < 0.32) { const k = a * (1 - d / 0.32); amp += k; sx += Math.sin(d * 92 + 1) * k; sy += Math.cos(d * 114) * k; } }
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#0b0d1b'; g.fillRect(0, 0, W, H);
  g.save();
  if (amp > 0.3) { const z = 1 + amp * 2.1 / W; g.translate(W / 2 + sx, H / 2 + sy); g.scale(z, z); g.translate(-W / 2, -H / 2); }
  const e = EDIT.find(([a, b]) => t >= a && t < b);
  if (t < 3.8) {
    scene(); const z = ss(seg(t, 2.55, 3.75));
    const s = t < 2.55 ? lerp(0.95, 1, ss(t / 2.55)) : lerp(1, FILL, z);
    book({ s, cy: lerp(1010, H / 2, z), theta: ss(seg(t, 2.1, 3.25)) * 2.75, page: t > 2.05 ? await clip('building', t - 2) : null });
    flash('255,226,160', 0.22 * Math.exp(-(((t - 3.0) / 0.3) ** 2)));
    vignette(0.6 * (1 - z)); dust(t, 0.8 * (1 - z));
  } else if (e) {
    // the two menu pages barely move by themselves: a slow push-in, captured 10% oversize so it never enlarges pixels
    const z = e[2] === 'counter' || e[2] === 'decor' ? lerp(1, 1.08, seg(t, e[0], e[1])) : 1;
    g.imageSmoothingQuality = 'high';
    g.drawImage(await clip(e[2], e[3] + t - e[0]), (W - W * z) / 2, (H - H * z) / 2, W * z, H * z);
    if (e[2] === 'storm') { flash('20,26,70', 0.22); rain(t, 1); }
    if (e[2] === 'blackout') { rain(t, 0.35); }
    vignette(0.34);
  } else if (t < 30.75) devilShot(t), vignette(0.5);
  else if (t < 33.5) sealShot(t), vignette(0.5);
  else if (t < 34.2) {
    scene(); const z = ss(seg(t, 33.5, 34.0));
    book({ s: lerp(FILL, 1, z), cy: lerp(H / 2, 1010, z), theta: 2.75 * (1 - inC(seg(t, 33.8, 34.19))), page: await clip('building', 0), dim: 0.35 * z });
    vignette(0.6 * z);
  } else if (t < 37.2) {
    scene(); book({ s: lerp(1, 0.96, seg(t, 34.2, 37.2)), cy: 1010, theta: 0 });
    flash('12,6,20', 0.5 * ss(seg(t, 34.4, 34.8))); vignette(0.6);
    const d = t - 34.2;
    if (d < 0.9) for (let i = 0; i < 70; i++) { const side = i % 2 ? 1 : -1, v = 300 + rnd(i) * 900, k = outC(d / 0.9); g.save(); g.globalAlpha = (1 - d / 0.9) * 0.7; g.fillStyle = i % 3 ? '#f3c96b' : '#ffe9bd'; g.beginPath(); g.arc(W / 2 + side * (380 + v * k * 0.5), 1010 + (rnd(i + 9) - 0.5) * 1500 - 60 * k, 4 + rnd(i + 4) * 10, 0, 7); g.fill(); g.restore(); }
    dust(t, 0.9);
    if (t > 34.5) put(plaque(), W / 2, 850, 990, 570, lerp(1.35, 1, back(seg(t, 34.5, 34.85))), 0, seg(t, 34.5, 34.62));
    caption('ยินดีต้อนรับ... ผู้จัดการคนใหม่', 'paper', 1290, t, 35.2, 37.6);
  } else stinger(t);
  // impact light
  for (const c of CUTS) flash('255,240,210', 0.16 * pulse(t, c, 0.13));
  for (const [at, k] of [[14.6, 0.5], [15.25, 0.35], [31, 0.4], [34.2, 0.22], [26.5, 0.3]]) flash('246,244,255', k * pulse(t, at, 0.22));
  if (t >= 20.5 && t < 28) {
    for (const [lv, a, b] of [[2, 21.25, 22.7], [3, 22.75, 24.2], [4, 24.25, 26.3]]) if (t >= a && t < b) put(comboBadge(lv, SANS), W / 2, 370, 700, 225, lerp(0.4, 1, back((t - a) / 0.25)), -0.04, 1 - seg(t, b - 0.15, b));
    payday(t);
  }
  g.restore();
  // no tagline strips over the footage (client request): only the logo and the closing line carry text
  if (f < 8) flash('0,0,0', 1 - f / 8);
}

window.__init = async (env) => {
  laugh = env;
  await Promise.all(['700', '800'].map((w) => document.fonts.load(`${w} 40px "Trirong"`, 'กAb')).concat(document.fonts.load('700 40px "IBM Plex Sans Thai Looped"', 'กA฿'), document.fonts.load('800 40px "IBM Plex Sans Thai Looped"', 'A'), document.fonts.load('800 40px "Sarabun"', 'ก')));
  cover = new Image(); cover.src = await renderIntroBookCover(); await cover.decode();
  const [c, x] = mk(120, 132); x.drawImage(devilPortrait().canvas, 0, 0, 120, 132);
  x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(20,9,28,.955)'; x.fillRect(0, 0, 120, 132);
  shadowBust = c; // darkened to a shadow so the character stays a secret
  return [cover.width, cover.height];
};
window.__frame = async (f, type = 'image/jpeg') => {
  await render(f);
  const b = await new Promise((r) => cv.toBlob(r, type, 1));
  const r = await fetch(`/frame/${f}`, { method: 'POST', body: b });
  if (!r.ok) throw new Error('upload');
};
window.__ready = true;
