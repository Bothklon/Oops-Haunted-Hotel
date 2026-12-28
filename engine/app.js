// PaperCut Core: WebGPU-first Pixi app that fits a fixed design size into its host.
import { Application, Container, UPDATE_PRIORITY } from '../vendor/pixi.min.mjs';
import { createQuality } from './quality.js';

const COVERED_GAP = 80; // ms between draws while a page hides the building

export async function createStage(host, { width, height, background, onLost, isCovered = () => false, onQuality, savedQuality }) {
  const app = new Application();
  const deviceRes = Math.min(window.devicePixelRatio || 1, 2);
  await app.init({
    preference: 'webgpu', background, resizeTo: host, antialias: true,
    resolution: deviceRes, autoDensity: true,
  });
  host.appendChild(app.canvas);
  const world = new Container();
  app.stage.addChild(world);
  const fit = () => {
    const w = host.clientWidth, h = host.clientHeight;
    app.renderer.resize(w, h);
    const k = Math.min(w / width, h / height);
    world.scale.set(k);
    world.position.set((w - width * k) / 2, h - height * k);
  };
  new ResizeObserver(fit).observe(host);
  fit();
  // Draw step: slower under an open page, at most ~90 per second, and lighter when the phone cannot keep up.
  const quality = createQuality((level, save) => {
    app.renderer.resize(host.clientWidth, host.clientHeight, Math.min(deviceRes, level.resolution));
    onQuality?.(level, save);
  }, savedQuality);
  if (quality.level.resolution < deviceRes) app.renderer.resize(host.clientWidth, host.clientHeight, quality.level.resolution);
  let lastDraw = 0;
  app.ticker.remove(app.render, app);
  app.ticker.add(() => {
    const now = performance.now(), covered = isCovered();
    quality.sample(now, covered);
    if (now - lastDraw < (covered ? COVERED_GAP : quality.level.gap)) return;
    lastDraw = now;
    app.render();
  }, undefined, UPDATE_PRIORITY.LOW);
  app.canvas.addEventListener('webglcontextlost', () => onLost?.());
  app.renderer.gpu?.device?.lost?.then(() => onLost?.());
  document.addEventListener('visibilitychange', () => (document.hidden ? app.ticker.stop() : app.ticker.start()));
  return { app, world, quality };
}
