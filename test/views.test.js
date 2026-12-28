const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/core.js');
const views = require('../src/modules/views.js');

const validPhoto = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function makeProject(overrides = {}) {
  return Object.assign(core.blank(), overrides);
}

test('TABS, PHASES and getPhaseForTab', () => {
  assert.ok(Array.isArray(views.TABS) && views.TABS.length === 13);
  assert.ok(Array.isArray(views.PHASES) && views.PHASES.length === 5);

  assert.equal(views.getPhaseForTab('cover').id, 'project');
  assert.equal(views.getPhaseForTab('vers').id, 'project');
  assert.equal(views.getPhaseForTab('config').id, 'project');
  assert.equal(views.getPhaseForTab('syn').id, 'dev');
  assert.equal(views.getPhaseForTab('str').id, 'dev');
  assert.equal(views.getPhaseForTab('notes').id, 'dev');
  assert.equal(views.getPhaseForTab('world').id, 'world');
  assert.equal(views.getPhaseForTab('chars').id, 'world');
  assert.equal(views.getPhaseForTab('locs').id, 'world');
  assert.equal(views.getPhaseForTab('board').id, 'write');
  assert.equal(views.getPhaseForTab('treat').id, 'write');
  assert.equal(views.getPhaseForTab('script').id, 'write');
  assert.equal(views.getPhaseForTab('dos').id, 'output');
  assert.equal(views.getPhaseForTab('unknown').id, 'project');
});

test('timeAgo formats relative timestamps deterministically', () => {
  const now = 1_700_000_000_000;
  assert.equal(views.timeAgo(null, now), 'Fecha desconocida');
  assert.equal(views.timeAgo(0, now), 'Fecha desconocida');
  assert.equal(views.timeAgo(now - 30_000, now), 'Hace un momento');
  assert.equal(views.timeAgo(now - 5 * 60_000, now), 'Hace 5 min');
  assert.equal(views.timeAgo(now - 3 * 3600_000, now), 'Hace 3 h');
  assert.equal(views.timeAgo(now - 24 * 3600_000, now), 'Hace 1 día');
  assert.equal(views.timeAgo(now - 4 * 24 * 3600_000, now), 'Hace 4 días');
  const older = now - 10 * 24 * 3600_000;
  const formatted = views.timeAgo(older, now);
  assert.match(formatted, /2023/);
});

test('getFieldValue resolves nested paths safely', () => {
  const S = makeProject({ cover: { title: 'Eclipse' }, world: { geo_where: 'Marte' } });
  assert.equal(views.getFieldValue(S, 'cover.title'), 'Eclipse');
  assert.equal(views.getFieldValue(S, 'world.geo_where'), 'Marte');
  assert.equal(views.getFieldValue(S, 'cover.missing'), '');
  assert.equal(views.getFieldValue(S, 'nope.deep.path'), '');
});

test('renderNavBar hides in launcher/no-project and renders phase badges with counts', () => {
  const S = makeProject({
    chars: [{ id: '1', name: 'Ana', a: {} }, { id: '2', name: 'Leo', a: {} }],
    locs: [{ kind: 'INT.', name: 'Café' }],
    scenes: [{ head: 'INT. CAFÉ', sum: '' }, { head: 'EXT. CALLE', sum: '' }, { head: 'INT. CASA', sum: '' }],
    notes: [{ t: 'Idea', b: '' }],
    vers: [{ l: 'v1', d: 'hoy' }, { l: 'v2', d: 'ayer' }]
  });

  assert.equal(views.renderNavBar({ inLauncher: true, currentId: 'p1', tab: 'cover', S }), '');
  assert.equal(views.renderNavBar({ inLauncher: false, currentId: null, tab: 'cover', S }), '');
  assert.equal(views.renderNavBar({ inLauncher: false, currentId: null, tab: 'config', S }), '');

  const worldNav = views.renderNavBar({ inLauncher: false, currentId: 'p1', tab: 'chars', S });
  assert.match(worldNav, /class="phase-bar"/);
  assert.match(worldNav, /class="sub-bar"/);
  assert.match(worldNav, /Personajes \(2\)/);
  assert.match(worldNav, /Localizaciones \(1\)/);
  assert.match(worldNav, /data-a="openexportmodal"/);

  const writeNav = views.renderNavBar({ inLauncher: false, currentId: 'p1', tab: 'board', S });
  assert.match(writeNav, /Escaleta \(3\)/);

  const devNav = views.renderNavBar({ inLauncher: false, currentId: 'p1', tab: 'notes', S });
  assert.match(devNav, /Notas \(1\)/);

  const projNav = views.renderNavBar({ inLauncher: false, currentId: 'p1', tab: 'vers', S });
  assert.match(projNav, /Historial \(2\)/);

  const outputNav = views.renderNavBar({ inLauncher: false, currentId: 'p1', tab: 'dos', S });
  assert.match(outputNav, /class="phase-bar"/);
  assert.doesNotMatch(outputNav, /class="sub-bar"/);
});

test('renderLauncher handles empty state, cards, search box, and XSS escaping', () => {
  const emptyHtml = views.renderLauncher([], '2.3.4');
  assert.match(emptyHtml, /¡Bienvenido a GuionLab!/);
  assert.match(emptyHtml, /id="launcher-version">v2\.3\.4</);
  assert.doesNotMatch(emptyHtml, /id="search-proj"/);

  const projects = [
    {
      id: 'id-"<xss>',
      title: '<script>alert(1)</script>',
      author: 'Ana & <b>Luis</b>',
      genre: 'Thriller "Negro"',
      scenes: 1,
      chars: 2,
      path: 'C:\\docs\\<evil>.guion',
      collab: true,
      updatedAt: Date.now()
    },
    { id: 'p2', title: 'Borrador', scenes: 3, chars: 1, path: '', updatedAt: Date.now() - 120_000 },
    { id: 'p3', title: 'Tercero', updatedAt: Date.now() }
  ];
  const html = views.renderLauncher(projects, '1.0.0');
  assert.match(html, /id="search-proj"/);
  assert.match(html, /Archivo \.guion/);
  assert.match(html, /Borrador local/);
  assert.match(html, /Colaborativo/);
  assert.match(html, /1 escena · 2 personajes/);
  assert.match(html, /3 escenas · 1 personaje/);
  assert.match(html, /data-a="showfolder"/);
  assert.match(html, /data-a="savedrafttofile"/);
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /Ana &amp; &lt;b&gt;Luis&lt;\/b&gt;/);
  assert.match(html, /C:\\docs\\&lt;evil&gt;\.guion/);
  assert.match(html, /data-id="id-&quot;&lt;xss&gt;"/);
});

test('renderRefContent covers all 8 reference tabs', () => {
  const S = makeProject({
    tag: 'El tiempo se acaba',
    syn: 'Un relojero <pierde> la noción del tiempo.',
    tpl: '3',
    beats: { '3-1': 'Un reloj se detiene.' },
    worldMode: 'fantasy',
    world: { geo_where: 'Isla flotante', free: 'Lore libre' },
    chars: [{ id: 'c1', name: 'Elena', color: 'javascript:alert(1)', photo: 'javascript:bad', a: { role: 'Protagonista', one: 'Ingeniera', pers: 'Curiosa', habla: 'Rápida', need: 'Paz', free: 'Nota' } }],
    locs: [{ kind: 'INT.', name: 'Taller', desc: 'Polvoriento' }],
    scenes: [{ head: 'INT. TALLER', sum: 'Elena abre la caja' }],
    treat: 'Acto primero en presente.',
    notes: [{ t: 'Ref', b: 'Buscar música' }]
  });

  const charsHtml = views.renderRefContent(S, 'chars');
  assert.match(charsHtml, /Elena/);
  assert.match(charsHtml, /En una línea:/);
  assert.match(charsHtml, /Personalidad:/);
  assert.match(charsHtml, /Forma de hablar:/);
  assert.match(charsHtml, /Necesidad:/);
  assert.match(charsHtml, /Notas libres:/);
  assert.match(charsHtml, /#3f7be0/);
  assert.doesNotMatch(charsHtml, /javascript:/);

  assert.match(views.renderRefContent(makeProject(), 'chars'), /Aún no hay personajes/);

  assert.match(views.renderRefContent(S, 'board'), /1\. INT\. TALLER/);
  assert.match(views.renderRefContent(makeProject(), 'board'), /Aún no hay escenas/);

  assert.match(views.renderRefContent(S, 'treat'), /Acto primero en presente\./);
  assert.match(views.renderRefContent(makeProject(), 'treat'), /No hay texto en el tratamiento/);

  const strHtml = views.renderRefContent(S, 'str');
  assert.match(strHtml, /Acto I · Planteamiento/);
  assert.match(strHtml, /Un reloj se detiene\./);
  assert.match(strHtml, /Sin definir/);

  assert.match(views.renderRefContent(S, 'locs'), /INT\. Taller/);
  assert.match(views.renderRefContent(makeProject(), 'locs'), /No hay localizaciones/);

  assert.match(views.renderRefContent(S, 'notes'), /Buscar música/);
  assert.match(views.renderRefContent(makeProject(), 'notes'), /No hay notas/);

  const worldHtml = views.renderRefContent(S, 'world');
  assert.match(worldHtml, /Isla flotante/);
  assert.match(worldHtml, /Lore libre/);
  assert.match(views.renderRefContent(makeProject(), 'world'), /Aún no has añadido datos en la pestaña Mundo/);

  const synHtml = views.renderRefContent(S, 'syn');
  assert.match(synHtml, /El tiempo se acaba/);
  assert.match(synHtml, /&lt;pierde&gt;/);

  assert.equal(views.renderRefContent(S, 'unknown'), '');
});

test('renderTabView covers cover, syn, str, locs, board, treat, script, notes, vers', () => {
  const S = makeProject({
    cover: { title: 'La <Señal>', author: 'Rafa', genre: 'Sci-Fi', contact: 'a@b.c', date: '2026' },
    tag: 'Escucha',
    syn: 'Alguien oye algo.',
    tpl: 'h',
    beats: { 'h-0': 'Pueblo tranquilo' },
    locs: [{ kind: 'EXT.', name: 'Desierto', desc: 'Árido', note: 'Rodar al alba' }],
    scenes: [{ head: 'EXT. DESIERTO – DÍA', sum: 'Llega la nave' }],
    treat: 'Todo empieza en silencio.',
    notes: [{ t: 'Nota 1', b: 'Detalle <importante>' }],
    vers: [{ l: 'Borrador 1', d: '2026-01-01' }],
    collab: true
  });
  const ctx = { S, cur: 0, op: {}, CFG: {}, currentId: 'p1', appVersion: '2.0.0', lastWriterName: 'Marta', renderScriptView: () => '<div id="mock-script">SCRIPT</div>' };

  const cover = views.renderTabView('cover', ctx);
  assert.match(cover, /data-k="cover\.title"/);
  assert.match(cover, /La &lt;Señal&gt;/);

  const syn = views.renderTabView('syn', ctx);
  assert.match(syn, /data-k="tag"/);
  assert.match(syn, /data-c="syn" data-u="w"/);

  const str = views.renderTabView('str', ctx);
  assert.match(str, /data-a="tpl" data-v="h"/);
  assert.match(str, /Pueblo tranquilo/);

  const locs = views.renderTabView('locs', ctx);
  assert.match(locs, /data-k="locs\.0\.name"/);
  assert.match(locs, /data-a="addl"/);

  const board = views.renderTabView('board', ctx);
  assert.match(board, /<datalist id="dl">/);
  assert.match(board, /EXT\. DESIERTO/);
  assert.match(board, /data-a="adds"/);

  const treat = views.renderTabView('treat', ctx);
  assert.match(treat, /min-height:60vh/);
  assert.match(treat, /data-a="skel"/);

  assert.equal(views.renderTabView('script', ctx), '<div id="mock-script">SCRIPT</div>');

  const notes = views.renderTabView('notes', ctx);
  assert.match(notes, /Detalle &lt;importante&gt;/);
  assert.match(notes, /data-a="addn"/);

  const vers = views.renderTabView('vers', ctx);
  assert.match(vers, /Versiones colaborativas/);
  assert.match(vers, /Revisión Marta - Nuevas escenas/);
  assert.match(vers, /Borrador 1/);

  assert.equal(views.renderTabView('nonexistent', ctx), '');
});

test('renderTabView world handles fantasy and realistic modes and unprefixed jump buttons', () => {
  const fantasy = views.renderTabView('world', {
    S: makeProject({ worldMode: 'fantasy', world: { geo_where: 'Nébula' } }),
    op: { world_geo: false }
  });
  assert.match(fantasy, /Fantasía \/ Ciencia Ficción/);
  assert.match(fantasy, /data-a="jump" data-v="world_geo">🏔️ Geografía y entorno físico<\/button>/);
  assert.doesNotMatch(fantasy, /data-v="world_geo">🏔️ 1\./);
  assert.match(fantasy, /data-sec="world_geo">/);
  assert.match(fantasy, /data-sec="world_free" open>/);
  assert.match(fantasy, /Nébula/);

  const realistic = views.renderTabView('world', {
    S: makeProject({ worldMode: 'realistic', world: { soc_daily: 'Turno de noche' } }),
    op: {}
  });
  assert.match(realistic, /Realista \/ Contemporáneo \/ Histórico/);
  assert.match(realistic, /Turno de noche/);
  assert.match(realistic, /data-a="setworldmode" data-mode="realistic"/);
});

test('renderTabView chars normalizes cur, sanitizes photo/color, and renders legacy notes', () => {
  const emptyChars = views.renderTabView('chars', { S: makeProject(), cur: 5, op: {} });
  assert.match(emptyChars, /Aún no hay personajes/);

  const S = makeProject({
    chars: [
      {
        id: 'c1',
        name: 'Clara',
        color: '#e0564a',
        photo: validPhoto,
        rel: [{ to: 'c2', kind: 'Aliado', note: 'Desde niñas' }],
        a: { role: 'Protagonista', age: '32', gender: 'Mujer', one: 'Piloto', legacy: 'Nota vieja' }
      },
      {
        id: 'c2',
        name: 'Hugo <X>',
        color: 'url(evil)',
        photo: 'http://evil.example/x.png',
        rel: [{ to: 'c1', kind: 'Amistad', note: '' }],
        a: { role: 'Secundario' }
      }
    ]
  });

  // Out-of-bounds cur normalizes locally to 0
  const html0 = views.renderTabView('chars', { S, cur: 99, op: { leg: true } });
  assert.match(html0, /data-av="0" style="background:#e0564a"><img src="data:image\/png;base64,/);
  assert.match(html0, /data-av="1" style="background:#3f7be0">H</);
  assert.doesNotMatch(html0, /http:\/\/evil\.example/);
  assert.doesNotMatch(html0, /url\(evil\)/);
  assert.match(html0, /Hugo &lt;X&gt;/);
  assert.match(html0, /data-sec="leg" open/);
  assert.match(html0, /Nota vieja/);
  assert.match(html0, /data-a="jump" data-v="char_free"/);

  // Selecting character 1 shows rejected photo placeholder SVG
  const html1 = views.renderTabView('chars', { S, cur: 1, op: {} });
  assert.match(html1, /Añadir fotografía \+/);
  assert.doesNotMatch(html1, /http:\/\/evil\.example/);
});

test('renderTabView dos renders dossier, character sheet and pre class', () => {
  const S = makeProject({
    cover: { title: 'Proyecto Omega', author: 'Rafa', genre: 'Drama', contact: 'x@y.z', date: '2026' },
    tag: 'Nada es igual',
    syn: 'Línea 1\nLínea 2',
    worldMode: 'realistic',
    world: { geo_where: 'Madrid', free: 'Apuntes del mundo' },
    chars: [{
      id: 'c1',
      name: 'Sofía',
      photo: validPhoto,
      color: '#4fae6b',
      rel: [],
      a: { role: 'Protagonista', age: '28', gender: 'Mujer', one: 'Detective', pers: 'Tenaz', free: 'Libre', legacy: 'Legado' }
    }],
    locs: [{ kind: 'INT.', name: 'Comisaría', desc: 'Luces frías' }],
    scenes: [{ head: 'INT. COMISARÍA – NOCHE', sum: 'Encuentra la pista' }],
    treat: 'Tratamiento completo.'
  });

  const dos = views.renderTabView('dos', { S });
  assert.match(dos, /class="np"/);
  assert.match(dos, /class="big">Proyecto Omega</);
  assert.match(dos, /class="pre">Línea 1\nLínea 2</);
  assert.match(dos, /Lógica del Mundo \(Realista \/ Contemporáneo \/ Histórico\)/);
  assert.match(dos, /class="card char-sheet"/);
  assert.match(dos, /class="dph" src="data:image\/png;base64,/);
  assert.match(dos, /class="cs-name">Sofía</);
  assert.match(dos, /class="cs-meta">Protagonista · Edad 28 · Mujer</);
  assert.match(dos, /class="cs-body pre">Libre</);
  assert.match(dos, /class="cs-body pre">Legado</);
  assert.match(dos, /INT\. Comisaría/);
  assert.match(dos, /INT\. COMISARÍA – NOCHE/);
  assert.match(dos, /Tratamiento completo\./);
});

test('renderTabView config toggles project mode card with and without currentId', () => {
  const S = makeProject({ collab: true });
  const withProj = views.renderTabView('config', {
    S,
    currentId: 'p1',
    CFG: { theme: 'dark', scriptFocusBox: true },
    appVersion: '3.1.0'
  });
  assert.match(withProj, /Modalidad de trabajo del proyecto/);
  assert.match(withProj, /data-a="setmode" data-v="collab"/);
  assert.match(withProj, /id="cfg-focusbox" checked/);
  assert.match(withProj, /id="cfg-app-version">v3\.1\.0</);

  const withoutProj = views.renderTabView('config', {
    S,
    currentId: null,
    CFG: { theme: 'auto', scriptFocusBox: false },
    appVersion: ''
  });
  assert.match(withoutProj, /Abre un proyecto para cambiar su modalidad/);
  assert.doesNotMatch(withoutProj, /data-a="setmode"/);
  assert.match(withoutProj, /id="cfg-app-version">…</);
});
