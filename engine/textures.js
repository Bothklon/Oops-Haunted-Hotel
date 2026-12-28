// PaperCut Core: procedural paper textures (no image files).
import { Texture } from '../vendor/pixi.min.mjs';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

export function grainTexture(size = 256) {
  const [c, g] = canvas(size, size);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 2600; i++) {
    const v = 150 + Math.floor(Math.random() * 90);
    g.strokeStyle = `rgba(${v},${v - 8},${v - 20},${0.25 + Math.random() * 0.4})`;
    const x = Math.random() * size, y = Math.random() * size;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.random() * 5 - 2.5, y + Math.random() * 5 - 2.5); g.stroke();
  }
  return Texture.from(c);
}

export function glowTexture(size = 128) {
  const [c, g] = canvas(size, size);
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return Texture.from(c);
}

// Soft watercolor wash: base colour plus blotches.
export function washTexture(color, w = 128, h = 128) {
  const [c, g] = canvas(w, h);
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 28; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = 12 + Math.random() * w * 0.35;
    const light = Math.random() > 0.5 ? '255,248,238' : '22,27,51';
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${light},0.13)`);
    grad.addColorStop(1, `rgba(${light},0)`);
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return Texture.from(c);
}
