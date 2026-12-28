const test = require('node:test');
const assert = require('node:assert/strict');
const {
  KEYS,
  SNAPSHOT_BUDGET,
  createSnapshotList,
  readSnapshot,
  upsertRecent,
  migrateLegacyStorage
} = require('../src/modules/storage.js');

function createMockStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); },
    _dump() { return Object.fromEntries(map.entries()); }
  };
}

test('KEYS and SNAPSHOT_BUDGET match app constants', () => {
  assert.deepEqual(KEYS, {
    KEY: 'guion-studio-v1',
    KEY_RECENTS: 'guion-studio-recents',
    KEY_PROJ: 'guion-proj-',
    KEY_CONFIG: 'guion-studio-config',
    KEY_LAST_VERSION: 'guionlab-last-version'
  });
  assert.equal(SNAPSHOT_BUDGET, 3 * 1024 * 1024);
});

test('createSnapshotList creates raw JSON snapshot without mutating S.vers', () => {
  const oldVers = [{ l: 'v0', d: '1 ene', s: '{"a":0}' }];
  const S = { cover: { title: 'Mi peli' }, scenes: [{ id: '1' }], vers: oldVers };
  const result = createSnapshotList(S, 'Borrador 1', null, '28 dic 2026');

  assert.equal(result.length, 2);
  assert.equal(result[0].l, 'Borrador 1');
  assert.equal(result[0].d, '28 dic 2026');
  assert.deepEqual(JSON.parse(result[0].s), { cover: { title: 'Mi peli' }, scenes: [{ id: '1' }], vers: [] });
  assert.deepEqual(result[1], oldVers[0]);
  // Original S.vers must not be mutated
  assert.equal(S.vers.length, 1);
  assert.equal(S.vers[0].l, 'v0');
});

test('createSnapshotList prefixes gz: when compressFn returns truthy and falls back on error/null', () => {
  const S = { cover: { title: 'Comprimido' }, vers: [] };

  const compressed = createSnapshotList(S, 'gz', raw => 'BASE64:' + raw.length, 'fecha');
  assert.equal(compressed[0].s, 'gz:BASE64:' + JSON.stringify({ cover: { title: 'Comprimido' }, vers: [] }).length);

  const nullFallback = createSnapshotList(S, 'null', () => null, 'fecha');
  assert.equal(nullFallback[0].s.startsWith('gz:'), false);
  assert.equal(JSON.parse(nullFallback[0].s).cover.title, 'Comprimido');

  const throwFallback = createSnapshotList(S, 'err', () => { throw new Error('boom'); }, 'fecha');
  assert.equal(throwFallback[0].s.startsWith('gz:'), false);
  assert.equal(JSON.parse(throwFallback[0].s).cover.title, 'Comprimido');
});

test('createSnapshotList caps at 20 entries', () => {
  const prevVers = Array.from({ length: 25 }, (_, i) => ({ l: `v${i}`, d: 'd', s: '{"x":1}' }));
  const S = { cover: { title: 'Many' }, vers: prevVers };
  const result = createSnapshotList(S, 'newest', null, 'now');

  assert.equal(result.length, 20);
  assert.equal(result[0].l, 'newest');
  assert.equal(result[19].l, 'v18');
});

test('createSnapshotList enforces SNAPSHOT_BUDGET but always keeps at least newest entry', () => {
  const big = 'x'.repeat(2 * 1024 * 1024);
  const S1 = { cover: { title: 'Big' }, vers: [{ l: 'old', d: 'd', s: big }] };
  const res1 = createSnapshotList(S1, 'new', () => big, 'now');
  assert.equal(res1.length, 1);
  assert.equal(res1[0].l, 'new');

  // Single entry exceeding budget is still kept
  const huge = 'y'.repeat(SNAPSHOT_BUDGET + 500);
  const S2 = { cover: { title: 'Huge' }, vers: [{ l: 'old', d: 'd', s: 'small' }] };
  const res2 = createSnapshotList(S2, 'huge', () => huge, 'now');
  assert.equal(res2.length, 1);
  assert.equal(res2[0].l, 'huge');
  assert.equal(res2[0].s, 'gz:' + huge);
});

test('readSnapshot handles gz:, plain JSON, legacy objects, and invalid inputs', () => {
  assert.equal(readSnapshot('gz:abc123', payload => `decoded:${payload}`), 'decoded:abc123');
  assert.equal(readSnapshot('gz:abc123', null), null);
  assert.equal(readSnapshot('gz:abc123', () => { throw new Error('corrupt'); }), null);

  assert.equal(readSnapshot('{"cover":{}}', () => 'unused'), '{"cover":{}}');
  assert.equal(readSnapshot({ legacy: true }), '{"legacy":true}');

  assert.equal(readSnapshot(null), null);
  assert.equal(readSnapshot(undefined), null);
  assert.equal(readSnapshot(42), null);
});

test('upsertRecent inserts, updates without mutating input, and sorts descending by updatedAt', () => {
  const initial = [
    { id: 'a', title: 'A', updatedAt: 100 },
    { id: 'b', title: 'B', updatedAt: 200 }
  ];

  const inserted = upsertRecent(initial, { id: 'c', title: 'C' }, 150);
  assert.deepEqual(inserted.map(x => x.id), ['b', 'c', 'a']);
  assert.equal(initial.length, 2);

  const updated = upsertRecent(inserted, { id: 'a', title: 'A2', path: '/tmp/a.guion' }, 300);
  assert.deepEqual(updated.map(x => x.id), ['a', 'b', 'c']);
  assert.equal(updated[0].title, 'A2');
  assert.equal(updated[0].path, '/tmp/a.guion');
  assert.equal(updated[0].updatedAt, 300);
  // Previous entry was not mutated
  assert.equal(initial[0].title, 'A');
  assert.equal(initial[0].updatedAt, 100);
});

test('migrateLegacyStorage migrates legacy key when recents is empty and has content', () => {
  const legacyProject = {
    cover: { title: 'Proyecto Legacy', author: 'Ana', genre: 'Drama' },
    scenes: [{ id: 's1' }, { id: 's2' }],
    chars: [{ id: 'c1' }]
  };
  const storage = createMockStorage({
    [KEYS.KEY]: JSON.stringify(legacyProject),
    [KEYS.KEY + '-path']: '/docs/legacy.guion'
  });

  const list = migrateLegacyStorage(storage, () => 'fixed-id', 123456);
  assert.equal(list.length, 1);
  assert.deepEqual(list[0], {
    id: 'fixed-id',
    title: 'Proyecto Legacy',
    author: 'Ana',
    genre: 'Drama',
    path: '/docs/legacy.guion',
    updatedAt: 123456,
    scenes: 2,
    chars: 1
  });
  assert.equal(storage.getItem(KEYS.KEY_PROJ + 'fixed-id'), JSON.stringify(legacyProject));
  assert.deepEqual(JSON.parse(storage.getItem(KEYS.KEY_RECENTS)), list);
});

test('migrateLegacyStorage defaults title to "Mi guion" when only scenes/syn exist', () => {
  const storage = createMockStorage({
    [KEYS.KEY]: JSON.stringify({ syn: 'Sinopsis inicial' })
  });
  const list = migrateLegacyStorage(storage, () => 'id2', 999);
  assert.equal(list.length, 1);
  assert.equal(list[0].title, 'Mi guion');
  assert.equal(list[0].path, null);
  assert.equal(list[0].scenes, 0);
  assert.equal(list[0].chars, 0);
});

test('migrateLegacyStorage skips migration if recents exists, legacy empty, or JSON invalid', () => {
  const existing = [{ id: 'x', title: 'Existing', updatedAt: 10 }];
  const withRecents = createMockStorage({
    [KEYS.KEY_RECENTS]: JSON.stringify(existing),
    [KEYS.KEY]: JSON.stringify({ cover: { title: 'Should Ignore' } })
  });
  assert.deepEqual(migrateLegacyStorage(withRecents, () => 'nope', 100), existing);
  assert.equal(withRecents.getItem(KEYS.KEY_PROJ + 'nope'), null);

  const emptyLegacy = createMockStorage({
    [KEYS.KEY]: JSON.stringify({ cover: {}, scenes: [], chars: [] })
  });
  assert.deepEqual(migrateLegacyStorage(emptyLegacy, () => 'nope', 100), []);
  assert.equal(emptyLegacy.getItem(KEYS.KEY_RECENTS), null);

  const invalidJson = createMockStorage({
    [KEYS.KEY_RECENTS]: '{bad',
    [KEYS.KEY]: '{also-bad'
  });
  assert.deepEqual(migrateLegacyStorage(invalidJson, () => 'nope', 100), []);
});
