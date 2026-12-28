// PaperCut Core: WebGPU-first Pixi app that fits a fixed design size into its host.
import { Application, Container } from '../vendor/pixi.min.mjs';

export async function createStage(host, { width, height, background, onLost }) {
  const app = new Application();
  await app.init({
    preference: 'webgpu', background, resizeTo: host, antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true,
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
  app.canvas.addEventListener('webglcontextlost', () => onLost?.());
  app.renderer.gpu?.device?.lost?.then(() => onLost?.());
  document.addEventListener('visibilitychange', () => (document.hidden ? app.ticker.stop() : app.ticker.start()));
  return { app, world };
}
