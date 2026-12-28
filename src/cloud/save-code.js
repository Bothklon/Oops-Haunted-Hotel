// Pure: turns the hotel state into one line of text for the cloud, and back through the normal migrations and sanitizer.
import { createStorage } from '../../engine/storage.js';

export const SAVE_CODE_PREFIX = 'OOPSV1.';

function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function fromBase64Url(code) {
  const bin = atob(code.replaceAll('-', '+').replaceAll('_', '/'));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

const int = (v, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(0, Math.floor(v))) : 0);

/** What the player sees when choosing between two saves. progress orders them: a later round always beats a later night. */
export function saveMeta(state) {
  const night = int(state?.night, 1e7);
  const cycle = int(state?.meta?.cycle, 99);
  return {
    name: String(state?.playerAvatar?.name || 'ผู้จัดการ').slice(0, 40),
    night: night + 1,
    cycle,
    seals: int(state?.seals, 99),
    week: Math.floor(night / 7) + 1,
    cash: int(state?.wallet?.money, 2e9),
    progress: cycle * 1e8 + night,
  };
}

/** storageOptions: the same { gameId, version, migrations, sanitize } the local save uses. */
export function createSaveCodec(storageOptions) {
  const { gameId, version } = storageOptions;
  return {
    appVersion: `1.${version}.0`, // follows the save version, so an old game never opens or replaces a newer save
    exportCode: (state) => SAVE_CODE_PREFIX + toBase64Url(JSON.stringify({ v: version, game: gameId, data: state })),
    importCode(code) {
      const text = String(code || '').trim();
      if (!text.startsWith(SAVE_CODE_PREFIX)) return null;
      try {
        const raw = fromBase64Url(text.slice(SAVE_CODE_PREFIX.length));
        return createStorage({ ...storageOptions, backend: { getItem: () => raw, setItem() {}, removeItem() {} } }).load();
      } catch { return null; }
    },
  };
}

/** A save worth keeping: the contract is signed, or it is an old save from before the manager had a face. */
export const isRealSave = (state) => Boolean(state?.playerAvatar?.created || state?.night > 0 || state?.meta?.cycle > 0);
