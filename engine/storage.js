// PaperCut Core: versioned save with automatic pre-migration backup.
// The backend (getItem/setItem/removeItem) is injected.
export function createStorage({ backend, gameId, version, migrations = {}, sanitize, maxBytes = 50000 }) {
  const key = `papercut:${gameId}`;
  return {
    load() {
      try {
        const raw = backend.getItem(key);
        if (!raw) return null;
        const box = JSON.parse(raw);
        if (!box || box.game !== gameId || typeof box.v !== 'number' || box.v > version) return null;
        let data = box.data;
        if (box.v < version) {
          const backupKey = `${key}:backup-v${box.v}`;
          try { if (!backend.getItem(backupKey)) backend.setItem(backupKey, raw); } catch { /* ignore backup quota */ }
          for (let v = box.v; v < version; v++) {
            if (typeof migrations[v] !== 'function') return null;
            data = migrations[v](data);
          }
        }
        return sanitize(data);
      } catch { return null; }
    },
    save(data) {
      try {
        const text = JSON.stringify({ v: version, game: gameId, data });
        if (text.length > maxBytes) return false;
        backend.setItem(key, text);
        return true;
      } catch { return false; }
    },
    clear() { try { backend.removeItem(key); } catch { /* storage blocked */ } },
  };
}
