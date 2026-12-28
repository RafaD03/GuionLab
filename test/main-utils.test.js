const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  safeFileName,
  isValidProjectPath,
  extractProjectArg,
  writeProjectFileAtomic
} = require('../src/main-utils.js');

test('safeFileName strips forbidden chars, trailing dots/spaces, and Windows reserved names', () => {
  assert.equal(safeFileName('Mi:Guion*<>?"|/.  '), 'MiGuion');
  assert.equal(safeFileName('CON'), 'Proyecto');
  assert.equal(safeFileName('prn'), 'Proyecto');
  assert.equal(safeFileName('Aux'), 'Proyecto');
  assert.equal(safeFileName('nul'), 'Proyecto');
  assert.equal(safeFileName('COM1'), 'Proyecto');
  assert.equal(safeFileName('com9'), 'Proyecto');
  assert.equal(safeFileName('LPT1'), 'Proyecto');
  assert.equal(safeFileName('lpt9'), 'Proyecto');
  assert.equal(safeFileName(''), 'Proyecto');
  assert.equal(safeFileName(null), 'Proyecto');
  assert.equal(safeFileName('...  '), 'Proyecto');
  assert.equal(safeFileName('Guion Final'), 'Guion Final');
});

test('isValidProjectPath accepts .guion and .json case-insensitively and rejects others', () => {
  assert.equal(isValidProjectPath('proyecto.guion'), true);
  assert.equal(isValidProjectPath('C:\\docs\\OBRA.GUION'), true);
  assert.equal(isValidProjectPath('/tmp/data.json'), true);
  assert.equal(isValidProjectPath('/tmp/data.JSON'), true);

  assert.equal(isValidProjectPath('proyecto.txt'), false);
  assert.equal(isValidProjectPath('proyecto.guion.bak'), false);
  assert.equal(isValidProjectPath(''), false);
  assert.equal(isValidProjectPath('   '), false);
  assert.equal(isValidProjectPath(null), false);
  assert.equal(isValidProjectPath(123), false);
});

test('extractProjectArg finds the last existing .guion/.json non-flag argument', () => {
  const existing = new Set(['/a/one.guion', '/b/two.JSON']);
  const exists = p => existing.has(p);

  assert.equal(
    extractProjectArg(['electron', '--flag', '/a/one.guion', '/b/two.JSON', '-v'], exists),
    '/b/two.JSON'
  );
  assert.equal(
    extractProjectArg(['electron', '/a/one.guion', '/missing.guion'], exists),
    '/a/one.guion'
  );
  assert.equal(extractProjectArg(['electron', '/a/one.guion'], () => false), null);
  assert.equal(extractProjectArg(['electron', '/a/notes.txt'], () => true), null);
  assert.equal(extractProjectArg(['/a/one.guion'], exists), null); // index 0 ignored
  assert.equal(extractProjectArg(null, exists), null);
});

test('writeProjectFileAtomic writes file atomically and leaves no temp file', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guionlab-atomic-ok-'));
  try {
    const target = path.join(dir, 'obra.guion');
    writeProjectFileAtomic(target, '{"ok":true}');
    assert.equal(fs.readFileSync(target, 'utf8'), '{"ok":true}');
    assert.deepEqual(fs.readdirSync(dir), ['obra.guion']);

    // Overwrite existing file cleanly
    writeProjectFileAtomic(target, '{"ok":2}');
    assert.equal(fs.readFileSync(target, 'utf8'), '{"ok":2}');
    assert.deepEqual(fs.readdirSync(dir), ['obra.guion']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('writeProjectFileAtomic cleans up temp file and rethrows on rename failure', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guionlab-atomic-err-'));
  try {
    const target = path.join(dir, 'obra.guion');
    const failingFs = {
      writeFileSync: fs.writeFileSync,
      existsSync: fs.existsSync,
      unlinkSync: fs.unlinkSync,
      renameSync: () => { throw new Error('EACCES rename failed'); }
    };

    assert.throws(() => writeProjectFileAtomic(target, '{"fail":true}', failingFs), /EACCES rename failed/);
    assert.deepEqual(fs.readdirSync(dir), []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
