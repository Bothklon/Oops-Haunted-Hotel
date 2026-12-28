// node tools/teaser-laugh-mix.mjs   puts the recorded devil laugh on the approved 40 s master.
// Inputs in teaser-audio/source are copies of the mastered mix and sfx stem with the old synth laugh. Afterwards run teaser-build.mjs so the mouth follows the new laugh.
// The master stays untouched up to 35.0 s. The low chuckle sits under the logo, the big laugh lands as the eyes open.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const DIR = fileURLToPath(new URL('./teaser-audio/', import.meta.url)), SR = 48000, N = 40 * SR;
const AT = 34.93, SPLIT = 2.1, GAIN = [0.56, 0.68], WET = 0.16, STINGER = 37.2; // clip start on the timeline, gap between the two laughs, gain of each
const read = (f) => {
  const b = fs.readFileSync(DIR + f), o = b.indexOf('data') + 8, n = (b.length - o) >> 2, L = new Float64Array(n), R = new Float64Array(n);
  for (let i = 0; i < n; i++) { L[i] = b.readInt16LE(o + i * 4) / 32768; R[i] = b.readInt16LE(o + i * 4 + 2) / 32768; }
  return [L, R];
};
const write = (f, ch) => {
  const n = ch[0].length, b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) for (const c of [0, 1]) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(ch[c][i] * 32768))), 44 + i * 4 + c * 2);
  fs.writeFileSync(DIR + f, b);
};
const reverb = (x, seed) => { // small dark hall
  const out = new Float64Array(x.length);
  for (const d of [1695, 1760, 1623, 1548, 1390, 1476]) { const buf = new Float64Array(d + seed); let k = 0, lp = 0; for (let i = 0; i < x.length; i++) { const y = buf[k]; lp += (y - lp) * 0.3; buf[k] = x[i] + lp * 0.74; k = (k + 1) % buf.length; out[i] += y / 6; } }
  return out;
};
const master = read('source/master-synth-laugh.wav'), bgm = read('teaser-bgm-only.wav'), sfx = read('source/sfx-synth-laugh.wav'), rec = read('source/devil-laugh-recorded.wav');
const a = Math.round(AT * SR), st = Math.round(STINGER * SR), xf = Math.round(0.12 * SR);
const laugh = [0, 1].map((c) => {
  const dry = new Float64Array(N);
  for (let i = 0; i < rec[c].length; i++) dry[a + i] = rec[c][i] * GAIN[i < SPLIT * SR ? 0 : 1];
  const wet = reverb(dry, c * 25);
  for (let i = 0; i < N; i++) dry[i] = (dry[i] + wet[i] * WET * 2) * Math.min(1, (N - i) / (0.18 * SR));
  return dry;
});
// level of the music stem inside the master just before the old laugh
let xy = 0, xx = 0; for (let i = st - SR * 0.7 | 0; i < st; i++) for (const c of [0, 1]) { xy += master[c][i] * bgm[c][i]; xx += bgm[c][i] ** 2; }
const g = xy / xx, mix = [new Float64Array(N), new Float64Array(N)];
let env = 0;
for (let i = 0; i < N; i++) {
  const p = Math.max(Math.abs(laugh[0][i]), Math.abs(laugh[1][i])); env += (p - env) * (p > env ? 0.003 : 0.00012);
  const k = Math.min(1, Math.max(0, (i - (st - xf)) / xf)), duck = 1 / (1 + env * 0.8);
  for (const c of [0, 1]) { mix[c][i] = (master[c][i] * (1 - k) + bgm[c][i] * g * k) * duck + laugh[c][i]; sfx[c][i] = sfx[c][i] * (1 - k) + laugh[c][i]; }
}
const ff = (...x) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...x]); if (r.status) throw new Error(String(r.stderr)); };
const peak = (ch) => ch.reduce((m, x) => x.reduce((q, v) => Math.max(q, Math.abs(v)), m), 0);
console.log('music gain', g.toFixed(2), 'tail peak dB', (20 * Math.log10(peak(mix.map((x) => x.subarray(a))))).toFixed(2));
write('teaser-audio-mix.wav', mix); write('teaser-laugh-only.wav', laugh.map((x) => x.subarray(a)));
write('teaser-sfx-only.wav', sfx);
ff('-i', DIR + 'teaser-audio-mix.wav', '-b:a', '192k', DIR + 'teaser-audio-mix.mp3');
const map = JSON.parse(fs.readFileSync(DIR + 'teaser-beat-map.json', 'utf8'));
map.sfxEvents = map.sfxEvents.filter((e) => !e.cue.startsWith('devil_evil_laugh'));
map.sfxEvents.push({ timeSec: 35.13, cue: 'devil_evil_laugh_chuckle', beatId: 'close_book_logo' }, { timeSec: 37.25, cue: 'devil_evil_laugh', beatId: 'stinger_devil_laugh' });
fs.writeFileSync(DIR + 'teaser-beat-map.json', JSON.stringify(map, null, 2));
