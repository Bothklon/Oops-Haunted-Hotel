/** Cloud save rules against an in-memory server. No real network. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCloudApi, createCloudSync, AUTH_STORAGE_KEY, CLOUD_MARK_KEY } from '../src/cloud/cloud-save.js';
import { createSaveCodec, isRealSave, saveMeta } from '../src/cloud/save-code.js';
import { newGame, setPlayerAvatar, startNewGamePlus } from '../src/logic/economy.js';
import { SAVE_VERSION, migrateV5ToV6, sanitizeState } from '../src/game/save.js';

const cfg = JSON.parse(readFileSync(new URL('../data/balance.json', import.meta.url)));
const codec = createSaveCodec({
  gameId: 'oops-haunted-hotel', version: SAVE_VERSION, migrations: { 5: (d) => migrateV5ToV6(cfg, d) }, sanitize: (d) => sanitizeState(cfg, d),
});
const fresh = () => setPlayerAvatar(newGame(cfg), { name: 'มะลิ' });
const config = { enabled: true, url: 'https://cloud.test', publishableKey: 'k', gameId: 'oops-haunted-hotel', maxSaveChars: 100000 };

function makeServer() {
  const srv = { users: new Map(), rows: new Map(), tokens: new Map(), log: [], down: false, dropAnswer: false, reject: false, n: 0, now: () => 0 };
  const reply = (status, body) => ({ ok: status < 300, status, text: async () => (body === undefined ? '' : JSON.stringify(body)) });
  const login = (user) => {
    srv.n += 1;
    srv.tokens.set(`a${srv.n}`, user.id);
    user.refresh = `r${srv.n}`;
    return { access_token: `a${srv.n}`, refresh_token: user.refresh, expires_in: 3600, user: { id: user.id, email: user.email } };
  };
  srv.fetch = async (url, init) => {
    const u = new URL(url);
    srv.log.push({ method: init.method, path: u.pathname + u.search, body: init.body, keepalive: init.keepalive });
    if (srv.down) throw new TypeError('Failed to fetch');
    const body = init.body ? JSON.parse(init.body) : null;
    if (u.pathname === '/auth/v1/signup') {
      if (srv.users.has(body.email)) return reply(422, { error_code: 'user_already_exists', msg: 'User already registered' });
      const user = { id: `u${srv.users.size + 1}`, email: body.email, password: body.password };
      srv.users.set(body.email, user);
      return reply(200, login(user));
    }
    if (u.pathname === '/auth/v1/token') {
      const user = [...srv.users.values()].find((x) => (body.refresh_token ? x.refresh === body.refresh_token : x.email === body.email && x.password === body.password));
      return user ? reply(200, login(user)) : reply(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
    }
    if (u.pathname === '/auth/v1/logout') return reply(204);
    const uid = srv.tokens.get((init.headers.Authorization || '').replace('Bearer ', ''));
    if (!uid) return reply(401, { message: 'JWT expired' });
    if (srv.reject && init.method !== 'GET') return reply(400, { code: '23514', message: 'violates check constraint' });
    const row = srv.rows.get(uid);
    const stamp = () => { srv.n += 1; return `2026-12-24T10:00:00.${String(srv.n).padStart(6, '0')}+00:00`; };
    if (init.method === 'GET') return reply(200, row ? [row] : []);
    if (init.method === 'DELETE') { srv.rows.delete(uid); return reply(204); }
    if (init.method === 'POST' && row) return reply(409, { code: '23505', message: 'duplicate key' });
    if (init.method === 'PATCH' && (!row || u.searchParams.get('updated_at') !== `eq.${row.updated_at}`)) return reply(200, []);
    const next = { ...(row || {}), ...body, updated_at: stamp() };
    srv.rows.set(uid, next);
    if (srv.dropAnswer) throw new TypeError('Failed to fetch');
    return reply(init.method === 'POST' ? 201 : 200, [{ updated_at: next.updated_at }]);
  };
  return srv;
}

function makeDevice(srv, { night = 1, hasSave = true, clock = { t: 1e6 }, trustLocal = true, store = null } = {}) {
  const map = store || new Map();
  const storage = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
  const dev = { map, clock, state: fresh(), hasSave };
  dev.state.night = night;
  const now = () => clock.t;
  dev.sync = createCloudSync({
    getLocal: () => ({ state: dev.state, hasSave: dev.hasSave }), codec, storage, config, now, trustLocal,
    api: createCloudApi({ appVersion: codec.appVersion, config, storage, fetchImpl: srv.fetch, now, timeoutMs: 500 }),
  });
  dev.phase = () => dev.sync.get().phase;
  dev.play = async (cash) => { dev.state.night += 1; dev.state.wallet.money = cash; dev.sync.touch(); clock.t += 100000; await dev.sync.onNewNight(); };
  return dev;
}
const cloudState = (srv, uid = 'u1') => codec.importCode(srv.rows.get(uid).save_code);
const writes = (srv) => srv.log.filter((l) => /game_saves/.test(l.path) && l.method !== 'GET').length;

test('cloud: first sign up uploads, a new day follows, wrong input never leaves the device', async () => {
  const srv = makeServer();
  const a = makeDevice(srv, { night: 3 });
  assert.equal((await a.sync.signUp('nope', '123456')).code, 'EMAIL');
  assert.equal((await a.sync.signUp('a@b.co', '123')).code, 'PASSWORD');
  assert.equal(srv.log.length, 0);
  await a.sync.signUp(' A@B.co ', 'secret1');
  assert.equal(a.phase(), 'synced');
  assert.equal(cloudState(srv).night, 3);
  await a.play(777);
  assert.equal(cloudState(srv).wallet.money, 777);
  assert.equal([...a.map.values()].join().includes('secret1'), false);
  const b = makeDevice(srv);
  assert.equal((await b.sync.signIn('a@b.co', 'wrong-pass')).code, 'LOGIN');
  assert.equal(b.phase(), 'signed_out');
  assert.equal((await b.sync.signUp('a@b.co', 'secret1')).code, 'TAKEN');
});

test('cloud: a second device asks first, and an old device never overwrites newer progress', async () => {
  const srv = makeServer();
  const a = makeDevice(srv, { night: 5 });
  await a.sync.signUp('a@b.co', 'secret1');
  const b = makeDevice(srv, { hasSave: false });
  const before = writes(srv);
  await b.sync.signIn('a@b.co', 'secret1');
  assert.equal(b.phase(), 'conflict');
  assert.equal(b.sync.get().cloud.recommended, 'cloud');
  assert.equal(writes(srv), before);
  assert.equal(b.sync.takeCloud((s) => { b.state = s; b.hasSave = true; }), true);
  assert.equal(b.state.night, 5);
  await b.play(9000);
  assert.equal(cloudState(srv).wallet.money, 9000);
  await a.play(1);
  assert.equal(a.phase(), 'conflict');
  assert.equal(cloudState(srv).wallet.money, 9000);
  await a.play(2);
  assert.equal(cloudState(srv).wallet.money, 9000);
  await a.sync.keepLocal();
  assert.equal(a.phase(), 'synced');
  assert.equal(cloudState(srv).wallet.money, 2);
});

test('cloud: reset or import stops the sync until the player chooses', async () => {
  const srv = makeServer();
  const a = makeDevice(srv, { night: 40 });
  await a.sync.signUp('a@b.co', 'secret1');
  a.state = fresh();
  a.hasSave = false;
  await a.sync.forget();
  assert.equal(a.phase(), 'conflict');
  a.hasSave = true;
  await a.play(5);
  a.clock.t += 100000;
  await a.sync.onHide();
  assert.equal(cloudState(srv).night, 40);
});

test('cloud: a restart continues by itself, a lost or restored local save asks', async () => {
  const srv = makeServer();
  const a = makeDevice(srv, { night: 6 });
  await a.sync.signUp('a@b.co', 'secret1');
  const again = makeDevice(srv, { night: 7, store: a.map });
  await again.sync.start();
  assert.equal(again.phase(), 'synced');
  assert.equal(again.sync.get().dirty, true);
  for (const opts of [{ night: 1, hasSave: false }, { night: 6, trustLocal: false }, { night: 5 }]) {
    const lost = makeDevice(srv, { ...opts, store: new Map(a.map) });
    lost.state.wallet.money = 3;
    await lost.sync.start();
    assert.equal(lost.phase(), 'conflict', JSON.stringify(opts));
  }
});

test('cloud: offline keeps the game going, a lost answer is not a conflict', async () => {
  const srv = makeServer();
  const a = makeDevice(srv, { night: 2 });
  await a.sync.signUp('a@b.co', 'secret1');
  srv.down = true;
  await a.play(10);
  assert.equal(a.phase(), 'synced');
  assert.equal(a.sync.get().dirty, true);
  assert.ok(a.sync.get().error);
  srv.down = false;
  srv.dropAnswer = true;
  await a.play(11);
  srv.dropAnswer = false;
  await a.play(12);
  await a.play(13);
  assert.equal(a.phase(), 'synced');
  assert.equal(cloudState(srv).wallet.money, 13);
  assert.equal(a.sync.get().error, '');
});

test('cloud: expired login refreshes, a dead login asks again, sign out is this browser only', async () => {
  const srv = makeServer();
  const a = makeDevice(srv, { night: 2 });
  await a.sync.signUp('a@b.co', 'secret1');
  a.clock.t += 3600 * 1000;
  await a.play(50);
  assert.equal(cloudState(srv).wallet.money, 50);
  srv.tokens.clear();
  await a.play(51);
  assert.equal(cloudState(srv).wallet.money, 51);
  srv.down = true;
  a.clock.t += 3600 * 1000;
  await a.play(52);
  assert.equal(a.phase(), 'synced');
  srv.down = false;
  [...srv.users.values()][0].refresh = 'gone';
  await a.play(53);
  assert.equal(a.phase(), 'signed_out');
  assert.equal(a.map.has(AUTH_STORAGE_KEY), false);
  await a.sync.signIn('a@b.co', 'secret1');
  assert.equal(a.phase(), 'synced');
  await a.sync.signOut();
  assert.ok(srv.log.at(-1).path.includes('logout?scope=local'));
});

test('cloud: another account does not get this game by itself, delete stops the sync, refused saves say so', async () => {
  const srv = makeServer();
  const a = makeDevice(srv, { night: 2 });
  await a.sync.signUp('a@b.co', 'secret1');
  await a.sync.signOut();
  await a.sync.signUp('c@d.co', 'secret1');
  assert.equal(a.phase(), 'empty');
  await a.play(5);
  assert.equal(srv.rows.has('u2'), false);
  a.clock.t += 20000;
  await a.sync.syncNow();
  assert.equal(srv.rows.has('u2'), true);
  await a.sync.deleteCloud();
  await a.play(6);
  assert.equal(srv.rows.has('u2'), false);
  assert.equal(a.map.has(CLOUD_MARK_KEY), false);
  srv.reject = true;
  a.clock.t += 20000;
  assert.equal((await a.sync.syncNow()).code, 'REJECTED');
  assert.equal(a.sync.get().phase, 'empty');
});

test('cloud: a save from a newer game is neither opened nor replaced', async () => {
  const srv = makeServer();
  const a = makeDevice(srv, { night: 2 });
  await a.sync.signUp('a@b.co', 'secret1');
  srv.rows.set('u1', { ...srv.rows.get('u1'), app_version: '99.0.0', save_code: 'OOPSV1.e30', updated_at: 'x' });
  await a.play(5);
  assert.equal(a.phase(), 'conflict');
  assert.equal(a.sync.takeCloud(() => {}), false);
  assert.equal((await a.sync.keepLocal()).ok, false);
  assert.equal(srv.rows.get('u1').app_version, '99.0.0');
});

test('cloud: a device that cannot store the cloud save keeps asking', async () => {
  const srv = makeServer();
  const a = makeDevice(srv, { night: 5 });
  await a.sync.signUp('a@b.co', 'secret1');
  const b = makeDevice(srv, { hasSave: false });
  await b.sync.signIn('a@b.co', 'secret1');
  assert.equal(b.sync.takeCloud(() => false), false);
  assert.equal(b.phase(), 'conflict');
});

test('cloud: every request names this game, never another one', async () => {
  const srv = makeServer();
  const a = makeDevice(srv, { night: 5 });
  await a.sync.signUp('a@b.co', 'secret1');
  await a.play(5);
  await a.sync.deleteCloud();
  const calls = srv.log.filter((l) => /game_saves/.test(l.path));
  assert.ok(calls.length >= 4);
  for (const c of calls) assert.match(c.method === 'POST' ? c.body : c.path, /oops-haunted-hotel/);
});

test('cloud: a new round is ahead of any night of the round before', async () => {
  const done = (s) => ({ ...s, meta: { ...s.meta, finished: 1 } }); // the round is over
  const late = done({ ...fresh(), night: 300 });
  const next = startNewGamePlus(cfg, late);
  assert.equal(next.night, 0);
  assert.ok(saveMeta(next).progress > saveMeta(late).progress);
  const srv = makeServer();
  const a = makeDevice(srv, { night: 300 });
  await a.sync.signUp('a@b.co', 'secret1');
  a.state = startNewGamePlus(cfg, done(a.state));
  await a.play(9);
  assert.equal(a.phase(), 'synced');
  assert.equal(cloudState(srv).meta.cycle, 1);
});

test('save code: round trip keeps the hotel, old versions migrate, bad or newer codes are refused', () => {
  const s = sanitizeState(cfg, { ...fresh(), night: 12, wallet: { money: 4321, fear: 77 } });
  assert.deepEqual(codec.importCode(codec.exportCode(s)), s);
  assert.equal(saveMeta(s).name, 'มะลิ');
  const code = (box) => `OOPSV1.${Buffer.from(JSON.stringify(box)).toString('base64url')}`;
  assert.equal(codec.importCode(code({ v: 5, game: 'oops-haunted-hotel', data: { ...s, ghostGear: undefined } })).night, 12);
  assert.equal(codec.importCode(code({ v: SAVE_VERSION + 1, game: 'oops-haunted-hotel', data: s })), null);
  assert.equal(codec.importCode(code({ v: SAVE_VERSION, game: 'doc-make-it-wild', data: s })), null);
  for (const bad of ['', null, 'OOPSV1.', 'OOPSV1.%%%', 'DMIWV1.e30']) assert.equal(codec.importCode(bad), null);
  const m = saveMeta({ night: NaN, wallet: { money: Infinity } });
  assert.ok(Object.values(m).every((v) => typeof v === 'string' || Number.isFinite(v)));
});

test('save code: only a signed or played hotel counts as a save', () => {
  assert.equal(isRealSave(newGame(cfg)), false);
  assert.equal(isRealSave(fresh()), true);
  assert.equal(isRealSave({ night: 4 }), true);
});
