// Records the real game frame by frame at native 1080x1920.
// node tools/teaser-capture.mjs [clip,clip|all] [--probe]   (--probe keeps 4 frames per clip)
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { serve, launch, ROOT } from './teaser-lib.mjs';

const probe = process.argv.includes('--probe');
const want = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'all';
const slot = Number(process.argv.find((a) => a.startsWith('--slot='))?.slice(7) ?? 0); // run several at once on separate ports
const out = `${ROOT}/tools/teaser-output/${probe ? 'probe' : 'clips'}`;
const server = await serve({ port: 4194 + slot, bake: 7 });
const edge = await launch({ width: 360, height: 640, dsf: 3, debugPort: 9344 + slot, preload: await readFile(`${ROOT}/tools/teaser-page.js`, 'utf8') });
try {
  await edge.send('Page.navigate', { url: `http://127.0.0.1:${4194 + slot}/index.html` });
  await new Promise((r) => setTimeout(r, 1500));
  console.log('boot', JSON.stringify(await edge.run('__rig.boot()')));
  const names = want === 'all' ? await edge.run('Object.keys(__clips)') : want.split(',');
  for (const name of names) {
    const t0 = Date.now();
    const [width, height, deviceScaleFactor] = await edge.run(`__rig.vp('${name}')`);
    await edge.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
    await new Promise((r) => setTimeout(r, 300));
    const n = await edge.run(`__rig.setup('${name}')`);
    if (!probe) await rm(`${out}/${name}`, { recursive: true, force: true });
    await mkdir(`${out}/${name}`, { recursive: true });
    const keep = new Set([0, 1, 2, 3].map((k) => Math.round((k + 0.5) * n / 4)));
    for (let i = 0; i < n; i++) {
      const cap = !probe || keep.has(i);
      await edge.run(`__rig.frame('${name}', ${i}, ${cap})`);
      if (cap) await writeFile(`${out}/${name}/${String(i).padStart(4, '0')}.png`, await edge.shot());
    }
    console.log(name, n, 'frames', Math.round((Date.now() - t0) / 1000), 's');
  }
} finally { await edge.close(); server.close(); }
