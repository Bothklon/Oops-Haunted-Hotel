// Watercolor paper-cut baking toolkit (Canvas 2D -> Pixi texture).
// Everything expensive (soft shadow, wash, grain) is baked once. No runtime filters.
import { Texture, ImageSource, Sprite } from '../../vendor/pixi.min.mjs';

export const S = 2; // bake resolution
export const INK = '#2a2142', RIM = '#fff8ee', SHADOW = '22,27,51';

export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0) / 4294967296);
}
const hash = (str) => [...str].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0, 7);

export function canvas(w, h, scale = S) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale);
  const g = c.getContext('2d');
  g.scale(scale, scale);
  return [c, g];
}

let noise;
export function noiseTile() {
  if (noise) return noise;
  const [c, g] = canvas(256, 256, 1);
  const r = rng(11);
  g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const v = 120 + Math.floor(r() * 110);
    g.fillStyle = `rgba(${v},${v - 6},${v - 16},${0.12 + r() * 0.3})`;
    g.fillRect(r() * 256, r() * 256, 1 + r() * 1.6, 1);
  }
  for (let i = 0; i < 420; i++) { // paper fibres
    const x = r() * 256, y = r() * 256, a = r() * Math.PI;
    g.strokeStyle = `rgba(140,122,104,${0.1 + r() * 0.2})`;
    g.lineWidth = 0.7;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * 4, y + Math.sin(a) * 2, x + Math.cos(a) * 9, y + Math.sin(a) * 8);
    g.stroke();
  }
  return (noise = c);
}

// ---- shapes: every one returns { path, box } ----
export const shape = (path, x, y, w, h) => ({ path, box: [x, y, w, h] });

// Hand-cut polygon: edges subdivided and nudged so nothing is machine straight.
export function cutPoly(points, seed = 3, jitter = 0.7, step = 11) {
  const r = rng(seed), p = new Path2D();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  points.forEach(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
    for (let k = 0; k < n; k++) {
      const x = ax + ((bx - ax) * k) / n + (k ? (r() - 0.5) * jitter * 2 : 0);
      const y = ay + ((by - ay) * k) / n + (k ? (r() - 0.5) * jitter * 2 : 0);
      if (!i && !k) p.moveTo(x, y); else p.lineTo(x, y);
    }
    x0 = Math.min(x0, ax); y0 = Math.min(y0, ay); x1 = Math.max(x1, ax); y1 = Math.max(y1, ay);
  });
  p.closePath();
  return shape(p, x0, y0, x1 - x0, y1 - y0);
}
export const rect = (x, y, w, h, seed = 3, jitter = 0.6) =>
  cutPoly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], seed, jitter);
export function round(x, y, w, h, r) {
  const p = new Path2D(); p.roundRect(x, y, w, h, r);
  return shape(p, x, y, w, h);
}
export function oval(cx, cy, rx, ry = rx, rot = 0) {
  const p = new Path2D(); p.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
  return shape(p, cx - rx, cy - ry, rx * 2, ry * 2);
}
export const path = (d, x, y, w, h) => shape(new Path2D(d), x, y, w, h);

// ---- colour ----
export function mix(a, b, t) {
  const n = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = n(a), y = n(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

// ---- one paper piece ----
export function cut(g, s, color, { depth = 3, rim = 0.85, wash = 1, grain = 0.55, seed, to } = {}) {
  const [x, y, w, h] = s.box;
  const r = rng(seed ?? hash(color + (x | 0) + ':' + (y | 0) + ':' + (w | 0)));
  const scale = g.getTransform().a;
  g.save();
  if (depth) { // pre-baked drop shadow, blue-violet
    g.shadowColor = `rgba(${SHADOW},0.38)`;
    g.shadowBlur = depth * 1.7 * scale;
    g.shadowOffsetX = depth * 0.55 * scale;
    g.shadowOffsetY = depth * scale;
  }
  g.fillStyle = color;
  g.fill(s.path);
  g.restore();

  g.save();
  g.clip(s.path);
  const base = g.createLinearGradient(x, y, x + w * 0.35, y + h);
  base.addColorStop(0, to ? color : mix(color, RIM, 0.14 * wash));
  base.addColorStop(1, to ?? mix(color, '#1a1c3a', 0.16 * wash));
  g.fillStyle = base;
  g.fillRect(x - 2, y - 2, w + 4, h + 4);
  if (wash) { // pigment blooms
    const count = Math.min(26, 5 + Math.round((w * h) / 500));
    for (let i = 0; i < count; i++) {
      const cx = x + r() * w, cy = y + r() * h, rad = 4 + r() * Math.max(8, Math.min(w, h) * 0.6);
      const tone = r() > 0.52 ? '255,246,232' : r() > 0.4 ? '34,30,74' : '126,60,104';
      const a = (0.07 + r() * 0.12) * wash;
      const gr = g.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
      gr.addColorStop(0, `rgba(${tone},${a * 0.6})`);
      gr.addColorStop(0.82, `rgba(${tone},${a})`); // darker tide line
      gr.addColorStop(1, `rgba(${tone},0)`);
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(cx, cy, rad, rad * (0.55 + r() * 0.6), r() * 3, 0, 7); g.fill();
    }
    g.lineCap = 'round';
    for (let i = 0; i < Math.min(10, (w * h) / 700); i++) { // dry brush
      const bx = x + r() * w, by = y + r() * h, len = 8 + r() * w * 0.4;
      g.strokeStyle = r() > 0.5 ? `rgba(255,248,238,${0.1 * wash})` : `rgba(${SHADOW},${0.08 * wash})`;
      g.lineWidth = 0.8 + r() * 2.4;
      g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + len / 2, by - 2 + r() * 4, bx + len, by + r() * 3); g.stroke();
    }
    g.strokeStyle = `rgba(${SHADOW},${0.14 * wash})`; // edge pooling
    g.lineWidth = 3.5;
    g.stroke(s.path);
  }
  if (grain) {
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = grain;
    g.fillStyle = g.createPattern(noiseTile(), 'repeat');
    g.fillRect(x - 2, y - 2, w + 4, h + 4);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }
  if (rim) { // warm cut edge on top-left only: stroke shifted down-right inside the clip
    g.translate(1, 1.1);
    g.strokeStyle = `rgba(255,248,238,${rim})`;
    g.lineWidth = 1.3;
    g.stroke(s.path);
  }
  g.restore();
}

export function line(g, d, color, width = 1, alpha = 1) {
  g.save();
  g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
  g.stroke(d instanceof Path2D ? d : new Path2D(d));
  g.restore();
}
export function dot(g, x, y, r, color, alpha = 1, ry = r) {
  g.save(); g.globalAlpha = alpha; g.fillStyle = color;
  g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); g.fill();
  g.restore();
}
export function halo(g, x, y, r, rgb, alpha) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${rgb},${alpha})`);
  gr.addColorStop(0.5, `rgba(${rgb},${alpha * 0.35})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

// ---- cached textures ----
const cache = new Map();
// draw(g) works in logical px inside a w x h box.
export function bake(key, w, h, draw) {
  let entry = cache.get(key);
  if (!entry) {
    const [c, g] = canvas(w, h);
    draw(g);
    const texture = new Texture({ source: new ImageSource({ resource: c, resolution: S }) });
    cache.set(key, (entry = { canvas: c, texture }));
  }
  return entry;
}
export function sprite(entry, x = 0, y = 0, ax = 0, ay = 0) {
  const sp = new Sprite(entry.texture);
  sp.anchor.set(ax, ay);
  sp.position.set(x, y);
  return sp;
}
