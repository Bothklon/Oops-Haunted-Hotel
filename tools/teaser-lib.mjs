// Teaser tooling (not part of the game): a patched static server + a headless Edge driver over CDP.
// The game's own files are never changed. Higher bake resolution is applied to the served copy only.
import { createServer } from 'node:http';
import { readFile, mkdtemp } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.wav': 'audio/wav' };

const swap = (src, from, to, file) => {
  if (!src.includes(from)) throw new Error(`patch target missing in ${file}: ${from}`);
  return src.replace(from, to);
};
function patch(path, src, bake) {
  if (path === '/src/art/paint.js') return swap(src, 'export const S = 2;', `export const S = ${bake};`, path);
  if (path === '/engine/app.js') {
    src = swap(src, "Math.min(window.devicePixelRatio || 1, 2)", 'window.devicePixelRatio || 1', path);
    src = swap(src, 'Math.min(w / width, h / height)', 'Math.max(w / width, h / height)', path); // full-bleed 9:16
    return swap(src, "preference: 'webgpu',", "preference: 'webgl', preserveDrawingBuffer: true,", path);
  }
  if (path === '/src/game/scene.js') {
    src = swap(src, "const t = new Text({\n      text: '',", "const t = new Text({\n      resolution: 9, text: '',", path);
    return swap(src, 'build, scare, payday, setTime,', `camSet(x, y, z) { camX = camTargetX = x; camY = camTargetY = y; camZoom = camTargetZoom = z; panVelX = panVelY = 0; applyCameraAndCulling(); },
    flashNow(v = 0.5) { lightningFlash = v; lightningTimer = 9; }, get rooms() { return rooms; }, get mgrLayer() { return managerLayer; },
    build, scare, payday, setTime,`, path);
  }
  if (path === '/src/game/main.js') {
    return `${src}\n;window.__T = { scene, app, cfg, sfx, openOverlay, closeOverlays, openRoomInspect, closeRoomInspect, rebuild, renderHud, renderShowroom, renderGuestCounter,
      get state() { return state; }, set state(v) { state = v; }, set paused(v) { paused = v; }, set room(i) { selectedShowroomRoom = i; }, set slot(s) { showroomSlotTab = s; } };`;
  }
  return src;
}

export function serve({ port, bake, onPost }) {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x');
      if (req.method === 'POST') {
        const parts = [];
        for await (const c of req) parts.push(c);
        await onPost(url, Buffer.concat(parts));
        res.writeHead(200).end('ok');
        return;
      }
      const path = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
      const file = join(ROOT, normalize(path));
      if (!file.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) throw new Error('outside');
      let body = await readFile(file);
      if (path.endsWith('.js')) body = patch(path, body.toString('utf8').replaceAll('\r\n', '\n'), bake);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(body);
    } catch (e) {
      if (String(e.message).startsWith('patch')) console.error(e.message);
      res.writeHead(404).end('not found');
    }
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok(server)));
}

export async function launch({ width, height, dsf, preload, debugPort }) {
  const profile = await mkdtemp(join(tmpdir(), 'teaser-edge-'));
  const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--mute-audio', '--hide-scrollbars', '--force-color-profile=srgb', '--disable-background-timer-throttling', '--ignore-gpu-blocklist', 'about:blank'], { stdio: 'ignore' });
  let target;
  for (let i = 0; i < 80 && !target; i++) {
    await new Promise((r) => setTimeout(r, 250));
    try { target = (await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json()).find((t) => t.type === 'page'); } catch { /* starting */ }
  }
  if (!target) { proc.kill(); throw new Error('Edge did not start'); }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0;
  const wait = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { const w = wait.get(d.id); wait.delete(d.id); d.error ? w.no(new Error(d.error.message)) : w.ok(d.result); }
    else if (d.method === 'Runtime.exceptionThrown') console.error('PAGE ERROR', d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
    else if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(d.params.type)) console.error('PAGE', d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
  };
  const send = (method, params = {}) => new Promise((ok, no) => { wait.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params })); const n = id; setTimeout(() => { if (wait.delete(n)) no(new Error(`CDP timeout: ${method}`)); }, 30000).unref(); });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dsf, mobile: false });
  if (preload) await send('Page.addScriptToEvaluateOnNewDocument', { source: preload });
  const run = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const shot = async () => Buffer.from((await send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true })).data, 'base64');
  const close = async () => { try { await send('Browser.close'); } catch { proc.kill(); } };
  return { send, run, shot, close };
}
