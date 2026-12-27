const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/core.js');

test('esc escapa HTML peligroso y tolera null/undefined', () => {
  assert.equal(core.esc('<script>"\'&</script>'), '&lt;script&gt;&quot;&#39;&amp;&lt;/script&gt;');
  assert.equal(core.esc(null), '');
  assert.equal(core.esc(undefined), '');
});

test('safePhoto solo acepta data-URI base64 de imágenes válidas', () => {
  const ok = 'data:image/png;base64,iVBORw0KGgo=';
  assert.equal(core.safePhoto(ok), ok);
  assert.equal(core.safePhoto('data:image/svg+xml;base64,PHN2Zz4='), '');
  assert.equal(core.safePhoto('https://example.com/a.png'), '');
  assert.equal(core.safePhoto('javascript:alert(1)'), '');
  assert.equal(core.safePhoto(null), '');
});

test('safeColor valida hex y devuelve color por defecto si no es válido', () => {
  assert.equal(core.safeColor('#ff00aa'), '#ff00aa');
  assert.equal(core.safeColor('red'), '#3f7be0');
  assert.equal(core.safeColor('#fff; background:url(x)'), '#3f7be0');
});

test('norm sanea entradas corruptas y migra personajes v1', () => {
  const clean = core.norm(null);
  assert.equal(clean.tpl, '3');
  assert.equal(clean.worldMode, 'fantasy');
  assert.equal(clean.script.length, 1);
  assert.equal(clean.script[0].type, 'scene');

  const migrated = core.norm({
    tpl: 'invalida',
    worldMode: 'desconocido',
    chars: [{
      id: 'c!@#1',
      name: 'Elena',
      color: 'javascript:x',
      photo: 'http://evil.test/x.png',
      a: { n: 'Elena Ruiz', pe: 'Valiente', cl: 'Clase media' }
    }],
    script: [
      { id: 'b 1', type: 'desconocido', text: 123 },
      null
    ],
    vers: [
      { l: 'v1', d: 'hoy', s: 'gz:abc' },
      { l: 'v0', d: 'ayer', s: { cover: { title: 'Antiguo' } } }
    ]
  });

  assert.equal(migrated.tpl, '3');
  assert.equal(migrated.worldMode, 'fantasy');
  assert.equal(migrated.chars[0].id, 'c1');
  assert.equal(migrated.chars[0].color, '#3f7be0');
  assert.equal(migrated.chars[0].photo, '');
  assert.equal(migrated.chars[0].v, 2);
  assert.equal(migrated.chars[0].a.nreal, 'Elena Ruiz');
  assert.equal(migrated.chars[0].a.pers, 'Valiente');
  assert.match(migrated.chars[0].a.legacy, /Clase social/);
  assert.equal(migrated.script[0].type, 'action');
  assert.equal(migrated.script[0].text, '123');
  assert.equal(migrated.vers[0].s, 'gz:abc');
  assert.deepEqual(migrated.vers[1].s, { cover: { title: 'Antiguo' } });
});

test('formatParenthetical añade paréntesis solo si faltan', () => {
  assert.equal(core.formatParenthetical('susurrando'), '(susurrando)');
  assert.equal(core.formatParenthetical('(en voz baja)'), '(en voz baja)');
  assert.equal(core.formatParenthetical('   '), '');
});

test('estimateBlockLines calcula correctamente bloques largos y multilínea', () => {
  const single = core.estimateBlockLines({ type: 'action', text: 'Hola mundo' });
  assert.equal(single, 2); // 1 línea + 1 espaciado

  const multiline = core.estimateBlockLines({
    type: 'action',
    text: 'A'.repeat(180) + '\n' + 'B'.repeat(120)
  });
  assert.equal(multiline, 6); // 3 líneas + 2 líneas + 1 espaciado

  const dialogue = core.estimateBlockLines({
    type: 'dialogue',
    text: 'X'.repeat(70)
  });
  assert.equal(dialogue, 3); // ceil(70/35) = 2 + 1 espaciado
});

test('paginateScript respeta límite de líneas y mantiene unidos personaje y diálogo', () => {
  const blocks = [];
  // Llenamos 45 líneas de acción (15 bloques * 3 líneas cada uno)
  for (let i = 0; i < 15; i++) {
    blocks.push({ id: 'a' + i, type: 'action', text: 'A'.repeat(100) }); // 2 líneas + 1 = 3
  }
  blocks.push({ id: 'c1', type: 'character', text: 'ANA' }); // 2 líneas
  blocks.push({ id: 'd1', type: 'dialogue', text: 'Hola, esto debería pasar junto con ANA a la página 2.' }); // 3 líneas

  const pages = core.paginateScript(blocks);
  assert.equal(pages.length, 2);
  assert.equal(pages[1][0].block.id, 'c1');
  assert.equal(pages[1][1].block.id, 'd1');
});

test('versionCompare ordena versiones semánticas correctamente', () => {
  assert.equal(core.versionCompare('1.7.1', '1.7.0'), 1);
  assert.equal(core.versionCompare('1.7.1', '1.7.1'), 0);
  assert.equal(core.versionCompare('1.7.1', '1.10.0'), -1);
  assert.equal(core.versionCompare('2.0.0', '1.99.99'), 1);
});

test('collectSearch devuelve etiquetas legibles en español en todas las secciones', () => {
  const S = core.norm({
    cover: { title: 'La señal' },
    beats: { '3-1': 'Amanecer en la ciudad' },
    worldMode: 'fantasy',
    world: { geo_where: 'Estación orbital' },
    chars: [{ id: 'c1', v: 2, name: 'Elena', a: { pers: 'Valiente' }, rel: [] }],
    locs: [{ kind: 'INT.', name: 'Laboratorio', desc: 'Luces frías', note: '' }],
    script: [
      { id: 'b0', type: 'scene', text: 'INT. LABORATORIO - NOCHE' },
      { id: 'b1', type: 'dialogue', text: '¿Has oído la señal?' }
    ]
  });

  const beatHit = core.collectSearch(S, 'Amanecer')[0];
  assert.equal(beatHit.section, 'Estructura');
  assert.equal(beatHit.label, 'Tres actos · Imagen inicial');
  assert.equal(beatHit.tpl, '3');

  const worldHit = core.collectSearch(S, 'orbital')[0];
  assert.equal(worldHit.section, 'Mundo');
  assert.match(worldHit.label, /Dónde y cuándo/);

  const charHit = core.collectSearch(S, 'Valiente')[0];
  assert.equal(charHit.label, 'Elena · Personalidad');

  const scriptHit = core.collectSearch(S, 'oído')[0];
  assert.equal(scriptHit.label, 'Diálogo 2');
});

test('getScriptSuggestions sugiere personajes de fichas y del propio guion sin duplicados', () => {
  const S = core.norm({
    chars: [{ id: 'c1', v: 2, name: 'Ana', a: {}, rel: [] }],
    script: [
      { id: 'b0', type: 'character', text: 'CARLOS' },
      { id: 'b1', type: 'character', text: 'ANA' },
      { id: 'b2', type: 'character', text: '' }
    ]
  });

  const all = core.getScriptSuggestions(S, 2, '');
  assert.deepEqual(all, ['ANA', 'CARLOS']);

  const filtered = core.getScriptSuggestions(S, 2, 'car');
  assert.deepEqual(filtered, ['CARLOS']);
});

test('getScriptSuggestions sugiere localizaciones, escenas previas y momentos del día', () => {
  const S = core.norm({
    locs: [{ kind: 'INT.', name: 'Café', desc: '', note: '' }],
    script: [
      { id: 'b0', type: 'scene', text: 'EXT. PLAZA - NOCHE' },
      { id: 'b1', type: 'scene', text: '' }
    ]
  });

  const initial = core.getScriptSuggestions(S, 1, 'INT.');
  assert.ok(initial.includes('INT. CAFÉ'));

  const withTimePrompt = core.getScriptSuggestions(S, 1, 'INT. CAFÉ');
  assert.ok(withTimePrompt.includes('INT. CAFÉ - DÍA'));
  assert.ok(withTimePrompt.includes('INT. CAFÉ - NOCHE'));

  const afterDash = core.getScriptSuggestions(S, 1, 'INT. CAFÉ - N');
  assert.deepEqual(afterDash, ['INT. CAFÉ - NOCHE']);
});
