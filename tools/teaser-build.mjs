// node tools/teaser-build.mjs                 full teaser: 4 render workers, then ffmpeg with the approved mix
// node tools/teaser-build.mjs --at=1.2,3.4    only write stills (png) to teaser-output/check
import { mkdir, rm, writeFile, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { serve, launch, ROOT } from './teaser-lib.mjs';
const OUT = `${ROOT}/tools/teaser-output`, AUDIO = `${ROOT}/tools/teaser-audio/teaser-audio-mix.wav`;
const at = process.argv.find((a) => a.startsWith('--at='))?.slice(5).split(',').map((s) => Math.round(s * 30));
const dir = at ? `${OUT}/check` : `${OUT}/frames`, ext = at ? 'png' : 'jpg', workers = at ? 1 : 4;
const list = at ?? [...Array(1200).keys()];
const ff = (args, o = {}) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { maxBuffer: 1 << 28, ...o }); if (r.status) throw new Error(String(r.stderr)); return r.stdout; };
// mouth and eyes follow the real laugh: loudness per video frame of the last 2.8 s
const pcm = ff(['-ss', '37.2', '-t', '2.8', '-i', AUDIO, '-ac', '1', '-ar', '30000', '-f', 's16le', '-']);
const env = {}; let max = 1;
for (let f = 0; f < 84; f++) { let e = 0; for (let i = 0; i < 1000; i++) { const p = (f * 1000 + i) * 2; if (p + 1 < pcm.length) e += pcm.readInt16LE(p) ** 2; } env[1116 + f] = Math.sqrt(e); max = Math.max(max, Math.sqrt(e)); }
for (const k in env) env[k] = Math.round((env[k] / max) * 100) / 100;
await rm(dir, { recursive: true, force: true }); await mkdir(dir, { recursive: true });
const server = await serve({ port: 4190, bake: 8, onPost: (u, buf) => writeFile(`${dir}/${u.pathname.split('/').pop().padStart(4, '0')}.${ext}`, buf) });
const t0 = Date.now();
await Promise.all([...Array(workers).keys()].map(async (w) => {
  const edge = await launch({ width: 1080, height: 1920, dsf: 1, debugPort: 9360 + w });
  try {
    await edge.send('Page.navigate', { url: 'http://127.0.0.1:4190/tools/teaser-compose.html' });
    for (let i = 0; i < 100 && !(await edge.run('Boolean(window.__ready)').catch(() => false)); i++) await new Promise((r) => setTimeout(r, 100));
    await edge.run(`__init(${JSON.stringify(env)})`);
    const n = Math.ceil(list.length / workers);
    for (const f of list.slice(w * n, (w + 1) * n)) await edge.run(`__frame(${f}, '${at ? 'image/png' : 'image/jpeg'}')`);
  } finally { await edge.close(); }
})).finally(() => server.close());
console.log('rendered', list.length, 'frames in', Math.round((Date.now() - t0) / 1000), 's');
if (!at) {
  const mp4 = `${OUT}/oops-haunted-hotel-teaser-1080p.mp4`;
  ff(['-framerate', '30', '-i', `${dir}/%04d.jpg`, '-i', AUDIO, '-vf', 'scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd,format=yuv420p', '-c:v', 'libx264', '-crf', '15', '-preset', 'medium', '-profile:v', 'high', '-level', '4.2',
    '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-t', '40', '-movflags', '+faststart', mp4]);
  console.log(mp4, ((await stat(mp4)).size / 1048576).toFixed(1), 'MB', Math.round((Date.now() - t0) / 1000), 's total');
}
