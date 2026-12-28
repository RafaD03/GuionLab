const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/core.js');
const scriptRender = require('../src/modules/script-render.js');

const {
  PAGE_STEP,
  getScriptStats,
  formatScriptStats,
  computeBlockPageMap,
  computeVisiblePageRange,
  renderPagesHtml,
  renderScriptWindowHtml,
  renderScriptViewHtml,
  renderScriptPrintHtml
} = scriptRender;

test('PAGE_STEP equals sheet height plus container gap', () => {
  assert.equal(PAGE_STEP, 1056 + 36);
  assert.equal(PAGE_STEP, 1092);
});

test('getScriptStats and formatScriptStats compute scenes, words, and pages', () => {
  const emptyStats = getScriptStats([]);
  assert.deepEqual(emptyStats, { scenes: 0, words: 0, pages: 1 });
  assert.equal(formatScriptStats(emptyStats), '~1 pág · 0 escenas · 0 palabras');

  const blocks = [
    { type: 'scene', text: 'INT. CAFÉ - DÍA' },
    { type: 'action', text: 'Ana entra lentamente.' },
    { type: 'character', text: 'Ana' },
    { type: 'dialogue', text: '¿Hay alguien aquí?' },
    { type: 'scene', text: 'EXT. CALLE - NOCHE' },
    { type: 'action', text: 'Llueve fuerte.' }
  ];
  const stats = getScriptStats(blocks);
  assert.equal(stats.scenes, 2);
  assert.equal(stats.words, 17);
  assert.ok(stats.pages >= 1);
  assert.equal(
    formatScriptStats({ scenes: 2, words: 17, pages: 3 }),
    '~3 págs · 2 escenas · 17 palabras'
  );
  assert.equal(
    formatScriptStats({ scenes: 1, words: 5, pages: 1 }),
    '~1 pág · 1 escenas · 5 palabras'
  );
});

test('computeBlockPageMap maps each block index to its page index', () => {
  const pages = [
    [{ index: 0 }, { index: 1 }],
    [{ index: 2 }, { index: 3 }, { index: 4 }],
    [{ index: 5 }]
  ];
  const map = computeBlockPageMap(pages);
  assert.deepEqual(map, [0, 0, 1, 1, 1, 2]);
  assert.deepEqual(computeBlockPageMap([]), []);
});

test('computeVisiblePageRange handles 0-page, 1-page, and 300-page scripts', () => {
  assert.deepEqual(computeVisiblePageRange(0, 100, 0, 800), [0, 0]);
  assert.deepEqual(computeVisiblePageRange(1, 100, 0, 800), [0, 0]);
  assert.deepEqual(computeVisiblePageRange(1, 100, 5000, 800), [0, 0]);

  // 300-page script at top
  const top = computeVisiblePageRange(300, 100, 0, 800);
  assert.equal(top[0], 0);
  assert.equal(top[1], Math.min(299, Math.floor(-100 / PAGE_STEP) - 1 + Math.ceil(800 / PAGE_STEP) + 3));
  assert.ok(top[1] < 10);

  // 300-page script scrolled to page 150
  const scrollY = 100 + 150 * PAGE_STEP;
  const mid = computeVisiblePageRange(300, 100, scrollY, 900);
  assert.equal(mid[0], 149);
  assert.equal(mid[1], 153);

  // 300-page script scrolled past bottom
  const bottom = computeVisiblePageRange(300, 100, 100 + 400 * PAGE_STEP, 800);
  assert.deepEqual(bottom, [299, 299]);
});

test('renderPagesHtml preserves Spanish badges, uppercase character, parenthetical formatting, and escapes XSS', () => {
  const blocks = [
    { type: 'scene', text: 'INT. LAB <script>alert(1)</script> - DÍA' },
    { type: 'character', text: 'ana <b>' },
    { type: 'parenthetical', text: 'susurra "bajo"' },
    { type: 'dialogue', text: 'Hola & adiós <img src=x onerror=alert(1)>' },
    { type: 'action', text: 'Silencio.' },
    { type: 'transition', text: 'CORTE A:' }
  ];
  const paginated = core.paginateScript(blocks);
  const html = renderPagesHtml(paginated);

  // Spanish badges
  assert.ok(html.includes('<span class="sb-badge">Escena</span>'));
  assert.ok(html.includes('<span class="sb-badge">Personaje</span>'));
  assert.ok(html.includes('<span class="sb-badge">Acotación</span>'));
  assert.ok(html.includes('<span class="sb-badge">Diálogo</span>'));
  assert.ok(html.includes('<span class="sb-badge">Acción</span>'));
  assert.ok(html.includes('<span class="sb-badge">Transición</span>'));

  // Character uppercased & escaped
  assert.ok(html.includes('ANA &lt;B&gt;'));
  // Parenthetical formatted & escaped
  assert.ok(html.includes('(susurra &quot;bajo&quot;)'));
  // XSS escaped everywhere
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('Hola &amp; adiós &lt;img src=x onerror=alert(1)&gt;'));
  // Page 1 header has empty page number, footer says "Pág. 1 de 1"
  assert.ok(html.includes('data-page="1"'));
  assert.ok(html.includes('<span>Pág. 1 de 1</span>'));
});

test('renderPagesHtml numbers pages > 1 correctly', () => {
  const blocks = [];
  for (let i = 0; i < 60; i++) {
    blocks.push({ type: 'action', text: `Línea de acción número ${i} con algo de texto extra para ocupar espacio en la página.` });
  }
  const paginated = core.paginateScript(blocks);
  assert.ok(paginated.length >= 2);
  const html = renderPagesHtml(paginated, 0, paginated.length - 1);
  assert.ok(html.includes('<span class="script-page-num"></span>'));
  assert.ok(html.includes('<span class="script-page-num">2.</span>'));
  assert.ok(html.includes(`Pág. 2 de ${paginated.length}`));
});

test('renderScriptWindowHtml renders spacers before and after visible window', () => {
  const pages = Array.from({ length: 10 }, (_, idx) => [
    { index: idx, block: { type: 'action', text: `Página ${idx + 1}` } }
  ]);

  // Empty
  assert.equal(renderScriptWindowHtml([], 0, 0), '');

  // Middle window (pages 3..5): 3 pages before, 4 pages after
  const midHtml = renderScriptWindowHtml(pages, 3, 5);
  assert.ok(midHtml.startsWith(`<div class="script-page-spacer" style="height:${3 * PAGE_STEP - 36}px"></div>`));
  assert.ok(midHtml.endsWith(`<div class="script-page-spacer" style="height:${4 * PAGE_STEP - 36}px"></div>`));
  assert.ok(midHtml.includes('data-page="4"'));
  assert.ok(midHtml.includes('data-page="6"'));
  assert.ok(!midHtml.includes('data-page="1"'));
  assert.ok(!midHtml.includes('data-page="10"'));

  // Start window: no leading spacer, trailing spacer present
  const startHtml = renderScriptWindowHtml(pages, 0, 2);
  assert.ok(!startHtml.startsWith('<div class="script-page-spacer"'));
  assert.ok(startHtml.endsWith(`<div class="script-page-spacer" style="height:${7 * PAGE_STEP - 36}px"></div>`));

  // End window: leading spacer present, no trailing spacer
  const endHtml = renderScriptWindowHtml(pages, 8, 9);
  assert.ok(endHtml.startsWith(`<div class="script-page-spacer" style="height:${8 * PAGE_STEP - 36}px"></div>`));
  assert.ok(!endHtml.endsWith('px"></div>'));
});

test('renderScriptViewHtml preserves toolbar, pills, split pane, ref select, and importescaleta button', () => {
  const S = {
    script: [{ id: 'b1', type: 'scene', text: '' }],
    scenes: [{ head: 'INT. CASA - DÍA', sum: 'Inicio' }],
    chars: [{ name: 'Ana' }, { name: 'Luis' }],
    locs: [{ kind: 'INT.', name: 'CASA' }],
    notes: []
  };

  const splitRes = renderScriptViewHtml({
    S,
    curScriptBlock: 0,
    scriptSplit: true,
    scriptRefTab: 'board',
    refContentHtml: '<div class="ref-custom">Ref</div>'
  });

  assert.equal(splitRes.statsText, '~1 pág · 1 escenas · 0 palabras');
  assert.ok(splitRes.html.includes('data-a="setscripttype" data-type="scene"'));
  assert.ok(splitRes.html.includes('class="on" data-a="setscripttype" data-type="scene"'));
  assert.ok(splitRes.html.includes('data-a="importescaleta"'));
  assert.ok(splitRes.html.includes('✕ Cerrar panel'));
  assert.ok(splitRes.html.includes('class="script-split-wrap"'));
  assert.ok(splitRes.html.includes('class="ref-select" data-a="pickref"'));
  assert.ok(splitRes.html.includes('<option value="chars">👤 Personajes (2)</option>'));
  assert.ok(splitRes.html.includes('<option value="board" selected>🎞 Escaleta (1)</option>'));
  assert.ok(splitRes.html.includes('<div class="ref-custom">Ref</div>'));
  assert.ok(splitRes.html.includes('data-a="togglescriptfs"'));

  const noSplitRes = renderScriptViewHtml({
    S: { ...S, script: [{ id: 'b1', type: 'dialogue', text: 'Hola mundo' }] },
    curScriptBlock: 0,
    scriptSplit: false,
    scriptRefTab: 'chars',
    refContentHtml: '<div>ignored</div>'
  });
  assert.equal(noSplitRes.statsText, '~1 pág · 0 escenas · 2 palabras');
  assert.ok(noSplitRes.html.includes('◫ Panel de referencias'));
  assert.ok(noSplitRes.html.includes('class="script-split-wrap no-split"'));
  assert.ok(!noSplitRes.html.includes('class="ref-pane"'));
  assert.ok(!noSplitRes.html.includes('data-a="importescaleta"'));
  assert.ok(noSplitRes.html.includes('class="on" data-a="setscripttype" data-type="dialogue"'));
});

test('renderScriptPrintHtml renders title page, Courier Prime 12pt, white-space:pre-wrap, page breaks, and escapes XSS', () => {
  const S = {
    cover: {
      title: 'Mi <Guion>',
      author: 'Ana "Autora"',
      contact: 'ana@example.com\nMadrid',
      date: '2026'
    },
    script: [
      { type: 'scene', text: 'INT. CAFÉ <script> - DÍA' },
      { type: 'action', text: 'Acción con   espacios.' },
      { type: 'character', text: 'ana' },
      { type: 'parenthetical', text: 'rápido' },
      { type: 'dialogue', text: 'Hola & adiós.' },
      { type: 'transition', text: 'corte a:' }
    ]
  };

  const html = renderScriptPrintHtml(S);
  assert.ok(html.includes('class="script-print-container"'));
  assert.ok(html.includes("font-family:'Courier Prime',Courier,monospace;font-size:12pt"));
  assert.ok(html.includes('class="script-title-page"'));
  assert.ok(html.includes('page-break-after:always;break-after:page'));
  assert.ok(html.includes('Mi &lt;Guion&gt;'));
  assert.ok(html.includes('por'));
  assert.ok(html.includes('Ana &quot;Autora&quot;'));
  assert.ok(html.includes('ana@example.com<br>Madrid'));
  assert.ok(html.includes('2026'));

  // Blocks have white-space:pre-wrap and proper escaping/casing
  assert.ok(html.includes('white-space:pre-wrap'));
  assert.ok(html.includes('INT. CAFÉ &lt;SCRIPT&gt; - DÍA'));
  assert.ok(html.includes('ANA'));
  assert.ok(html.includes('(rápido)'));
  assert.ok(html.includes('Hola &amp; adiós.'));
  assert.ok(html.includes('CORTE A:'));
  assert.ok(!html.includes('<script>'));
});
