(function (root, factory) {
  const core = (typeof module !== 'undefined' && module.exports) ? require('../core.js') : root.GuionCore;
  const exportsObj = factory(core);
  if (typeof module !== 'undefined' && module.exports) module.exports = exportsObj;
  else root.GuionStorage = exportsObj;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (core) {
  const KEYS = {
    KEY: 'guion-studio-v1',
    KEY_RECENTS: 'guion-studio-recents',
    KEY_PROJ: 'guion-proj-',
    KEY_CONFIG: 'guion-studio-config',
    KEY_LAST_VERSION: 'guionlab-last-version'
  };

  const SNAPSHOT_BUDGET = 3 * 1024 * 1024; // tope de instantáneas dentro del .guion
  const MAX_SNAPSHOTS = 20;

  function createSnapshotList(S, label, compressFn, dateStr) {
    const base = S && typeof S === 'object' ? S : {};
    const prevVers = Array.isArray(base.vers) ? base.vers : [];
    const raw = JSON.stringify({ ...base, vers: [] });
    let s = raw;
    try {
      const gz = typeof compressFn === 'function' ? compressFn(raw) : null;
      if (gz) s = 'gz:' + gz;
    } catch (e) {}

    const d = dateStr !== undefined
      ? dateStr
      : new Date().toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' });

    const candidates = [{ l: label, d, s }, ...prevVers].slice(0, MAX_SNAPSHOTS);

    // Conserva las más recientes sin pasar del presupuesto (evita superar la
    // cuota de localStorage y hace que guardar siga siendo rápido).
    let total = 0;
    const kept = [];
    for (const v of candidates) {
      const size = v && typeof v.s === 'string' ? v.s.length : 0;
      if (kept.length && total + size > SNAPSHOT_BUDGET) break;
      kept.push(v);
      total += size;
    }
    return kept;
  }

  function readSnapshot(s, decompressFn) {
    if (typeof s === 'string') {
      if (s.startsWith('gz:')) {
        try {
          return typeof decompressFn === 'function' ? decompressFn(s.slice(3)) : null;
        } catch (e) {
          return null;
        }
      }
      return s;
    }
    return s && typeof s === 'object' ? JSON.stringify(s) : null;
  }

  function upsertRecent(list, entry, now = Date.now()) {
    const base = Array.isArray(list) ? list : [];
    if (!entry || !entry.id) return base.slice();
    const updated = { ...entry, updatedAt: now };
    let found = false;
    const next = base.map(item => {
      if (item && item.id === entry.id) {
        found = true;
        return { ...item, ...updated };
      }
      return item;
    });
    if (!found) {
      next.unshift(updated);
    }
    next.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    return next;
  }

  function getRecentsFrom(storageLike) {
    try {
      const raw = storageLike.getItem(KEYS.KEY_RECENTS);
      const parsed = JSON.parse(raw || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function migrateLegacyStorage(storageLike, uidFn, now = Date.now()) {
    if (!storageLike || typeof storageLike.getItem !== 'function' || typeof storageLike.setItem !== 'function') {
      return [];
    }
    let list = getRecentsFrom(storageLike);
    if (!list.length) {
      try {
        const old = storageLike.getItem(KEYS.KEY);
        if (old) {
          const o = JSON.parse(old);
          const pth = storageLike.getItem(KEYS.KEY + '-path') || null;
          const hasOldContent = o && (
            (o.cover && o.cover.title) ||
            (o.scenes && o.scenes.length) ||
            (o.chars && o.chars.length) ||
            o.treat ||
            o.syn
          );
          if (hasOldContent) {
            const makeId = typeof uidFn === 'function'
              ? uidFn
              : (core && typeof core.uid === 'function' ? core.uid : () => Math.random().toString(36).slice(2, 10));
            const id = makeId();
            storageLike.setItem(KEYS.KEY_PROJ + id, old);
            list = [{
              id,
              title: (o.cover && o.cover.title) || 'Mi guion',
              author: (o.cover && o.cover.author) || '',
              genre: (o.cover && o.cover.genre) || '',
              path: pth,
              updatedAt: now,
              scenes: (o.scenes || []).length,
              chars: (o.chars || []).length
            }];
            try {
              storageLike.setItem(KEYS.KEY_RECENTS, JSON.stringify(list));
            } catch (e) {}
          }
        }
      } catch (e) {}
    }
    return list;
  }

  return {
    KEYS,
    SNAPSHOT_BUDGET,
    createSnapshotList,
    readSnapshot,
    upsertRecent,
    migrateLegacyStorage
  };
});
