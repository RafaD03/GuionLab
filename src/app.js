let booted = false;
addEventListener('error', e => {
  const m = document.getElementById('main');
  if (!booted && m) m.textContent = 'Error al iniciar: ' + e.message + ' (línea ' + e.lineno + ')';
});

if (!window.api) window.api = {
  open: async () => null,
  readPath: async () => null,
  showInFolder: async () => false,
  getFileToOpen: async () => null,
  version: async () => null,
  setFullScreen: async () => false,
  unwatch: async () => true,
  write: async () => true,
  writeSync: () => true,
  saveAs: async () => null,
  renameFile: async () => ({ success: false }),
  createInitialProject: async () => ({ success: false }),
  confirmClose: async () => 'dontsave',
  forceClose: () => {},
  onCloseRequested: () => {},
  onExternalChange: () => {},
  onOpenExternalFile: () => {},
  openExternal: async () => false,
  deleteFile: async () => ({ success: false }),
  checkUpdate: async () => ({ status: 'dev' }),
  installUpdateNow: async () => true,
  onUpdateStatus: () => {},
  pdf: async () => { try { window.print(); } catch (x) {} return null; },
  compress: () => null,
  decompress: () => null,
  onMenu: () => {}
};

const {
  uid, esc, safePhoto, safeColor, wc, blank, norm,
  PAL, OLD, OLDL, SECS, HK, ALL, fl, pct, secN,
  TPL, WORLD_TEMPLATES, SCRIPT_TYPES, SCRIPT_TYPE_LABELS, SCENE_TIMES, CHAR_FIELD_LABELS,
  formatParenthetical, getPlaceholderForType, estimateBlockLines, paginateScript,
  getWorldFieldLabel, getBeatLabel, collectSearch: coreCollectSearch, searchSnippet, versionCompare,
  getScriptSuggestions
} = window.GuionCore;

const {
  KEYS, SNAPSHOT_BUDGET, createSnapshotList, readSnapshot: readSnapshotCore,
  upsertRecent, migrateLegacyStorage
} = window.GuionStorage;
const { KEY, KEY_RECENTS, KEY_PROJ, KEY_CONFIG, KEY_LAST_VERSION } = KEYS;

const {
  RELEASE_NOTES, renderCollabCloudGuide, renderNewProjectModalHtml,
  renderHelpBody, renderHelpModalHtml, renderExportModalHtml,
  renderRenameModalHtml, renderDeleteProjectModalHtml,
  renderGlobalSearchModalHtml, renderWhatsNewModalHtml
} = window.GuionModals;

const {
  TABS, PHASES, getPhaseForTab, timeAgo, getFieldValue,
  renderNavBar: renderNavBarHtml, renderLauncher: renderLauncherHtml,
  renderRefContent: renderRefContentHtml, renderTabView
} = window.GuionViews;

const {
  PAGE_STEP, getScriptStats: getScriptStatsFor, formatScriptStats,
  computeBlockPageMap: computeBlockPageMapFor, computeVisiblePageRange,
  renderPagesHtml, renderScriptWindowHtml, renderScriptViewHtml, renderScriptPrintHtml
} = window.GuionScriptRender;

let appVersion = '';

let CFG = { scriptFocusBox: false, theme: 'auto' };
try {
  const sc = localStorage.getItem(KEY_CONFIG);
  if (sc) CFG = { ...CFG, ...JSON.parse(sc) };
} catch (e) {}

function applyConfig() {
  document.body.classList.toggle('hide-script-focus-box', !CFG.scriptFocusBox);
  if (CFG.theme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
  } else if (CFG.theme === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
  try { localStorage.setItem(KEY_CONFIG, JSON.stringify(CFG)); } catch (e) {}
}

const $ = s => document.querySelector(s), M = $('#main');
const st = m => $('#st').textContent = m;
const collectSearch = q => coreCollectSearch(S, q);
const renderNavBar = () => renderNavBarHtml({ inLauncher, currentId, tab, S });
const renderLauncher = () => renderLauncherHtml(getRecents(), appVersion);
const renderRefContent = () => renderRefContentHtml(S, scriptRefTab);
const getScriptStats = () => getScriptStatsFor(S.script);

function getRecents() {
  try {
    const r = JSON.parse(localStorage.getItem(KEY_RECENTS) || '[]');
    return Array.isArray(r) ? r : [];
  } catch (e) {
    return [];
  }
}

function saveRecents(list) {
  try { localStorage.setItem(KEY_RECENTS, JSON.stringify(list)); } catch (e) {}
}

function initStorage() {
  return migrateLegacyStorage(localStorage, uid);
}

function updateCurrentInRecents() {
  if (!currentId) return;
  const list = upsertRecent(getRecents(), {
    id: currentId,
    title: (S.cover && S.cover.title) || 'Proyecto sin título',
    author: (S.cover && S.cover.author) || '',
    genre: (S.cover && S.cover.genre) || '',
    path: filePath || null,
    collab: Boolean(S.collab),
    scenes: (S.scenes || []).length,
    chars: (S.chars || []).length
  });
  saveRecents(list);
}

let inLauncher = true;
let currentId = null;
let S = blank();
let tab = 'cover';
let phaseLastTab = {
  project: 'cover',
  dev: 'syn',
  world: 'world',
  write: 'script',
  output: 'dos'
};
let cur = null;
let tm = null;
let dr = null;
let arm = null;
let filePath = null;
let pending = false;
let op = {};
let searchFilter = '';
let isNewDraftThisSession = false;
let skipFileSaveOnExit = false;
let isDirty = false;

// Screenplay state
let curScriptBlock = 0;
let scriptSplit = false;
let scriptRefTab = 'chars';
let isScriptFs = false;
let paginationSig = '';
let paginateTimer = null;
let scriptPages = [[]];
let blockPageMap = [];
let renderedStart = 0;
let renderedEnd = -1;
let scrollRaf = null;
let suggest = null;
let searchResults = [];

let storageFull = false;

function persist(sync, saveToDisk = false) {
  if (inLauncher || !currentId) return;
  const j = JSON.stringify(S);
  try {
    localStorage.setItem(KEY_PROJ + currentId, j);
    storageFull = false;
  } catch (e) {
    storageFull = true;
  }
  updateCurrentInRecents();

  if (!filePath) {
    st(storageFull ? '⚠ Memoria interna llena: guarda en un archivo con Ctrl+S' : 'Borrador local · guarda con Ctrl+S');
    return;
  }

  if (!saveToDisk) {
    st('Cambios sin guardar · Ctrl+S');
    return;
  }

  if (skipFileSaveOnExit) return;

  try {
    if (sync) {
      const ok = api.writeSync(j, filePath);
      if (ok) {
        isDirty = false;
        st('Guardado ✓');
      } else {
        st('⚠ No se pudo guardar el archivo');
      }
    } else {
      api.write(j, filePath).then(ok => {
        if (ok) {
          isDirty = false;
          st('Guardado ✓');
        } else {
          st('⚠ No se pudo guardar el archivo');
        }
      });
    }
  } catch (e) {
    st('⚠ No se pudo guardar el archivo');
  }
}

function save() {
  if (inLauncher) return;
  isDirty = true;
  st('Guardando…');
  pending = true;
  clearTimeout(tm);
  tm = setTimeout(() => {
    pending = false;
    persist(false, true);
  }, 750);
}

addEventListener('beforeunload', () => {
  if (pending && !skipFileSaveOnExit) persist(true, true);
});

const hasData = () => JSON.stringify({ ...S, vers: [] }) != JSON.stringify(blank());

function setTtl() {
  if (inLauncher) {
    $('#ttl').textContent = '';
    document.title = 'GuionLab — Mis Proyectos';
    return;
  }
  if (!currentId && tab === 'config') {
    $('#ttl').textContent = ' · Ajustes';
    document.title = 'Ajustes — GuionLab';
    return;
  }
  const t = S.cover?.title || 'Proyecto sin título';
  const badge = S.collab ? ' (Colaborativo)' : '';
  $('#ttl').innerHTML = ' · ' + esc(t) + (S.collab ? ' <span class="collab-badge">👥 Colaborativo</span>' : '');
  document.title = t + badge + ' — GuionLab';
}

async function handleTitleRename(newTitle) {
  const trimmed = (newTitle || '').trim();
  if (!trimmed) return;
  if (!filePath) {
    updateCurrentInRecents();
    return;
  }

  const currentFileName = filePath.split(/[\\/]/).pop();
  const currentBaseName = currentFileName.replace(/\.(guion|json)$/i, '');
  const safeNew = trimmed.replace(/[\\/:*?"<>|]/g, '').trim();

  if (!safeNew || safeNew.toLowerCase() === currentBaseName.toLowerCase()) {
    return;
  }

  if (window.api && api.renameFile) {
    try {
      const res = await api.renameFile(filePath, safeNew);
      if (res && res.success && res.newPath) {
        filePath = res.newPath;
        updateCurrentInRecents();
        setTtl();
        st('Archivo renombrado a ' + safeNew + '.guion ✓');
      } else if (res && res.error) {
        st('⚠ ' + res.error);
        alert('No se pudo renombrar el archivo en disco:\n' + res.error);
      }
    } catch (err) {
      console.error('Error al renombrar archivo:', err);
    }
  }
}

async function openRecent(id) {
  if (!inLauncher && currentId && pending) persist(true, true);
  const list = getRecents();
  const item = list.find(x => x.id === id);
  if (!item) return;

  if (item.path) {
    const r = await api.readPath(item.path);
    if (r && r.data) {
      currentId = id;
      isNewDraftThisSession = false;
      isDirty = false;
      S = norm({ ...blank(), ...r.data });
      filePath = item.path;
      inLauncher = false;
      tab = 'cover';
      cur = null;
      updateCurrentInRecents();
      render();
      st('Listo');
      return;
    } else {
      if (confirm(`No se pudo encontrar el archivo en:\n${item.path}\n\n¿Quieres quitar este proyecto de la lista?`)) {
        removeRecent(id);
      }
      return;
    }
  } else {
    const raw = localStorage.getItem(KEY_PROJ + id);
    if (raw) {
      try {
        currentId = id;
        isNewDraftThisSession = false;
        isDirty = false;
        S = norm({ ...blank(), ...JSON.parse(raw) });
        filePath = null;
        inLauncher = false;
        tab = 'cover';
        cur = null;
        updateCurrentInRecents();
        render();
        st('Borrador local · guarda con Ctrl+S');
        return;
      } catch (e) {}
    }
    alert('No se encontraron datos para este borrador local.');
  }
}

let currentNewProjCloud = 'drive';
let currentHelpTab = 'collab';
let currentHelpCloud = 'drive';

function showNewProjectModal() {
  const modal = $('#modal-container');
  if (!modal) {
    createNewProject();
    return;
  }
  let savedWriter = '';
  try { savedWriter = localStorage.getItem('guionlab-writer-name') || ''; } catch (e) {}
  modal.innerHTML = renderNewProjectModalHtml(savedWriter, currentNewProjCloud);
  modal.style.display = 'flex';

  const titleInput = $('#np-title');
  if (titleInput) {
    titleInput.focus();
    titleInput.select();
  }
}

function showHelpModal(initialTab = 'collab', initialCloud = currentHelpCloud) {
  const modal = $('#modal-container');
  if (!modal) return;
  currentHelpTab = initialTab || currentHelpTab || 'collab';
  if (initialCloud) currentHelpCloud = initialCloud;

  const contentPane = $('#help-content-pane');
  if (contentPane && modal.style.display !== 'none') {
    modal.querySelectorAll('[data-a="switchhelptab"]').forEach(b => {
      b.classList.toggle('on', b.dataset.tab === currentHelpTab);
    });
    contentPane.innerHTML = renderHelpBody(currentHelpTab, currentHelpCloud);
    return;
  }

  modal.innerHTML = renderHelpModalHtml(currentHelpTab, currentHelpCloud);
  modal.style.display = 'flex';
}

function showExportModal() {
  const modal = $('#modal-container');
  if (!modal) return;
  modal.innerHTML = renderExportModalHtml();
  modal.style.display = 'flex';
}

function showRenameModal(item) {
  const modal = $('#modal-container');
  if (!modal) return;
  modal.innerHTML = renderRenameModalHtml(item);
  modal.style.display = 'flex';

  const inp = $('#rename-title');
  if (inp) {
    inp.focus();
    inp.select();
  }
}

async function createNewProject(opts = {}) {
  if (!inLauncher && currentId && pending) persist(true, true);
  currentId = uid();
  isNewDraftThisSession = false;
  isDirty = false;
  S = blank();
  const initialTitle = (opts.title || 'Nuevo proyecto').trim() || 'Nuevo proyecto';
  S.cover = { title: initialTitle };
  S.collab = Boolean(opts.collab);
  if (opts.writers && opts.writers.length) {
    S.writers = opts.writers;
    S.cover.author = opts.writers.join(' & ');
  }
  filePath = null;

  if (window.api && api.createInitialProject) {
    try {
      const res = await api.createInitialProject(initialTitle, S.collab, JSON.stringify(S));
      if (res && res.success && res.path) {
        filePath = res.path;
      }
    } catch (e) {
      console.error('Error al crear archivo inicial:', e);
    }
  }

  inLauncher = false;
  tab = 'cover';
  cur = null;
  persist(true, !!filePath);
  render();
  if (filePath) {
    st('Guardado en ' + (S.collab ? 'carpeta compartida' : 'Documentos/GuionLab') + ' ✓');
  } else {
    st('Borrador local · guarda con Ctrl+S');
  }
}

function goHome() {
  clearTimeout(tm);
  if (!inLauncher && currentId) {
    pending = false;
    persist(true, true);
  }
  if (isScriptFs) toggleScriptFs(false);
  if (api.unwatch) api.unwatch();
  const b = $('#collab-banner');
  if (b) b.style.display = 'none';
  inLauncher = true;
  currentId = null;
  filePath = null;
  S = blank();
  cur = null;
  curScriptBlock = 0;
  isDirty = false;
  pending = false;
  arm = null;
  render();
}

function removeRecent(id) {
  const list = getRecents().filter(x => x.id !== id);
  saveRecents(list);
  try { localStorage.removeItem(KEY_PROJ + id); } catch (e) {}
  if (currentId === id) {
    currentId = null;
    S = blank();
    isDirty = false;
  }
  render();
}

function showDeleteProjectModal(id) {
  const item = getRecents().find(x => x.id === id);
  if (!item) return;
  const modal = $('#modal-container');
  if (!modal) return;
  modal.innerHTML = renderDeleteProjectModalHtml(item);
  modal.style.display = 'flex';
}

async function fOpen() {
  if (!inLauncher && currentId && pending) persist(true, true);
  const r = await api.open();
  if (!r) return;
  if (!r.data || !r.data.cover) {
    st('⚠ El archivo no es un proyecto válido');
    alert('El archivo no es un proyecto válido de GuionLab.');
    return;
  }
  const list = getRecents();
  const exist = list.find(x => x.path === r.path);
  currentId = exist ? exist.id : uid();
  isNewDraftThisSession = false;
  isDirty = false;
  S = norm({ ...blank(), ...r.data });
  filePath = r.path;
  inLauncher = false;
  tab = 'cover';
  cur = null;
  persist(true, false);
  render();
  st('Listo');
}

async function fSaveAs() {
  const p = await api.saveAs(JSON.stringify(S), S.cover?.title || 'Mi guion', Boolean(S.collab));
  if (p) {
    filePath = p;
    isNewDraftThisSession = false;
    isDirty = false;
    persist(true, true);
    render();
    return p;
  }
  return null;
}

async function fSave() {
  if (!filePath) return fSaveAs();
  persist(true, true);
  render();
  return filePath;
}

// Fuerza un lienzo blanco durante la exportación, incluso si el motor de PDF
// aplicara estilos de pantalla en vez de @media print.
function beginPrintStyles() {
  const root = document.documentElement;
  const saved = {
    theme: root.getAttribute('data-theme'),
    html: root.getAttribute('style') || '',
    body: document.body.getAttribute('style') || ''
  };
  root.setAttribute('data-theme', 'light');
  root.style.background = '#ffffff';
  root.style.color = '#000000';
  document.body.style.background = '#ffffff';
  document.body.style.color = '#000000';
  return saved;
}

function endPrintStyles(saved) {
  const root = document.documentElement;
  if (saved.html) root.setAttribute('style', saved.html);
  else root.removeAttribute('style');
  if (saved.body) document.body.setAttribute('style', saved.body);
  else document.body.removeAttribute('style');
  if (saved.theme) root.setAttribute('data-theme', saved.theme);
  else root.removeAttribute('data-theme');
}

async function fPdf() {
  const t = tab;
  tab = 'dos';
  const savedPrint = beginPrintStyles();
  document.body.classList.add('printing-dossier');
  render();
  let p = null;
  try {
    await new Promise(r => setTimeout(r, 200));
    p = await api.pdf(S.cover?.title || 'Proyecto', 'dossier');
  } finally {
    document.body.classList.remove('printing-dossier');
    endPrintStyles(savedPrint);
    tab = t;
    render();
  }
  st(p ? 'Dossier PDF exportado ✓' : '');
}

const g = p => getFieldValue(S, p);
function setP(p, v) {
  const k = p.split('.');
  let o = S;
  while (k.length > 1) {
    const n = k.shift();
    o = o[n] == null ? (o[n] = {}) : o[n];
  }
  o[k[0]] = v;
}

function computeBlockPageMap() {
  blockPageMap = computeBlockPageMapFor(scriptPages);
}

function syncPaginationState() {
  scriptPages = paginateScript(S.script);
  paginationSig = scriptPages.map(p => p.length).join(',');
  computeBlockPageMap();
}

function visiblePageRange() {
  if (!scriptPages.length) return [0, 0];
  const wrap = M.querySelector('.script-pages-wrap');
  if (!wrap) return [0, Math.min(4, scriptPages.length - 1)];
  const wrapTop = wrap.getBoundingClientRect().top + window.scrollY;
  return computeVisiblePageRange(scriptPages.length, wrapTop, window.scrollY, window.innerHeight);
}

function updateScriptStats() {
  const statsTxt = formatScriptStats(getScriptStats());
  const stEl = document.querySelector('.script-stats span');
  if (stEl) stEl.textContent = statsTxt;
  const fsStats = $('#fs-stats');
  if (fsStats) fsStats.textContent = statsTxt;
}

let overflowTimer = null;
function flagOverflowingPages() {
  let bad = 0;
  M.querySelectorAll('.script-page-body').forEach(body => {
    const sheet = body.closest('.script-page-sheet');
    const overflow = body.scrollHeight > body.clientHeight + 2;
    if (sheet) sheet.classList.toggle('page-overflow', overflow);
    if (overflow) bad++;
  });
  const warn = document.querySelector('.script-overflow-warning');
  if (warn) {
    warn.style.display = bad ? 'inline' : 'none';
    warn.textContent = bad ? `⚠ ${bad} página${bad > 1 ? 's' : ''} con texto recortado` : '';
  }
}

// Solo genera las hojas visibles (más un margen). El resto se sustituye por
// separadores de la misma altura para no perder la posición de desplazamiento.
function renderScriptWindow(targetBlockIndex, cursorOffset = 0, doFocus = true) {
  clearTimeout(paginateTimer);
  const wrap = M.querySelector('.script-pages-wrap');
  if (!wrap) {
    render();
    if (typeof targetBlockIndex === 'number') focusScriptBlock(targetBlockIndex, cursorOffset);
    return;
  }

  syncPaginationState();
  let [start, end] = visiblePageRange();
  if (typeof targetBlockIndex === 'number') {
    const p = blockPageMap[targetBlockIndex] || 0;
    if (p < start || p > end) {
      start = Math.max(0, p - 1);
      end = Math.min(scriptPages.length - 1, p + 1);
    }
  }

  wrap.innerHTML = renderScriptWindowHtml(scriptPages, start, end);
  renderedStart = start;
  renderedEnd = end;
  updateScriptStats();
  flagOverflowingPages();

  if (doFocus && typeof targetBlockIndex === 'number') focusScriptBlock(targetBlockIndex, cursorOffset);
}

function refreshScriptPages(targetBlockIndex, cursorOffset = 0) {
  hideSuggest();
  renderScriptWindow(targetBlockIndex, cursorOffset);
}

function onScriptScroll() {
  const raf = window.requestAnimationFrame || (fn => setTimeout(fn, 16));
  if (scrollRaf) return;
  scrollRaf = raf(() => {
    scrollRaf = null;
    hideSuggest();
    if (inLauncher || tab !== 'script' || !currentId) return;
    const wrap = M.querySelector('.script-pages-wrap');
    if (!wrap) return;
    const [start, end] = visiblePageRange();
    if (start === renderedStart && end === renderedEnd) return;

    // Si hay un bloque con el foco, mantenlo en la ventana y conserva el cursor.
    const active = document.activeElement;
    const activeIdx = active && active.dataset && active.dataset.si != null ? +active.dataset.si : null;
    if (activeIdx != null) {
      const p = blockPageMap[activeIdx];
      if (p >= start && p <= end) return;
      renderScriptWindow(activeIdx, active.selectionStart || 0);
      return;
    }
    renderScriptWindow();
  });
}
window.addEventListener('scroll', onScriptScroll, { passive: true });

function renderScriptView() {
  if (!S.script || !S.script.length) {
    S.script = [{ id: uid(), type: 'scene', text: '' }];
  }
  const { html, statsText } = renderScriptViewHtml({
    S,
    curScriptBlock,
    scriptSplit,
    scriptRefTab,
    refContentHtml: renderRefContent()
  });
  const fsStats = $('#fs-stats');
  if (fsStats) fsStats.textContent = statsText;
  return html;
}

function setScriptBlockType(i, type) {
  if (!S.script[i]) return;
  const taEl = M.querySelector(`textarea[data-si="${i}"]`);
  const pos = taEl ? taEl.selectionStart : S.script[i].text.length;
  if (type === 'character' && S.script[i].text) {
    S.script[i].text = S.script[i].text.toUpperCase();
  } else if (type === 'parenthetical' && S.script[i].text.trim()) {
    S.script[i].text = formatParenthetical(S.script[i].text);
  }
  S.script[i].type = type;
  curScriptBlock = i;
  save();
  // Cambiar el tipo cambia también la altura estimada del bloque: hay que
  // recalcular la paginación, no solo la clase visual del bloque.
  refreshScriptPages(i, pos);
}

function focusScriptBlock(idx, pos) {
  if (typeof idx !== 'number') return;
  if (!M.querySelector(`textarea[data-si="${idx}"]`)) {
    // El bloque está en una página no renderizada: la incorpora a la ventana.
    renderScriptWindow(idx, pos, false);
  }
  setTimeout(() => {
    const ta = M.querySelector(`textarea[data-si="${idx}"]`);
    if (ta) {
      ta.focus();
      if (typeof pos === 'number') {
        ta.selectionStart = ta.selectionEnd = Math.min(pos, ta.value.length);
      }
      ta.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, 10);
}

function hideSuggest() {
  suggest = null;
  const el = $('#script-suggest');
  if (el) { el.style.display = 'none'; el.innerHTML = ''; }
}

function paintSuggest(anchor) {
  const el = $('#script-suggest');
  if (!el || !suggest || !anchor) return;
  el.innerHTML = suggest.items.map((x, i) => `<div class="ss-item${i === suggest.active ? ' active' : ''}" data-i="${i}">${esc(x)}</div>`).join('') + '<div class="ss-hint">↑↓ elegir · Enter/Tab aplicar · Esc cerrar</div>';
  const r = anchor.getBoundingClientRect();
  el.style.display = 'block';
  el.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 392)) + 'px';
  el.style.top = Math.min(r.bottom + 4, window.innerHeight - 170) + 'px';
}

function maybeSuggest(t, idx) {
  if (!t || !S.script[idx]) return hideSuggest();
  const items = getScriptSuggestions(S, idx, t.value);
  if (!items.length) return hideSuggest();
  suggest = { idx, items, active: 0 };
  paintSuggest(t);
}

function acceptSuggestion(idx, value) {
  if (typeof value !== 'string') return;
  S.script[idx].text = value;
  hideSuggest();
  save();
  refreshScriptPages(idx, value.length);
}

function initSuggest() {
  const el = $('#script-suggest');
  if (!el) return;
  el.addEventListener('mousedown', e => { if (e.target.classList.contains('ss-item')) e.preventDefault(); });
  el.addEventListener('click', e => {
    const item = e.target.closest('.ss-item');
    if (!item || !suggest) return;
    acceptSuggestion(suggest.idx, suggest.items[+item.dataset.i]);
  });
}

initSuggest();

let scriptFsNative = false;

function toggleScriptFs(force, withNative = false) {
  const next = typeof force === 'boolean' ? force : !isScriptFs;
  if (next === isScriptFs) return;
  isScriptFs = next;
  document.body.classList.toggle('is-script-fullscreen', isScriptFs);
  const fsBar = $('#fs-bar');
  if (fsBar) fsBar.style.display = isScriptFs ? 'inline-flex' : 'none';
  if (isScriptFs) {
    const stats = getScriptStats();
    const fsStats = $('#fs-stats');
    if (fsStats) fsStats.textContent = `~${stats.pages} pág · ${stats.scenes} escenas · ${stats.words} palabras`;
    if (withNative && api.setFullScreen) {
      scriptFsNative = true;
      api.setFullScreen(true);
    }
  } else if (scriptFsNative && api.setFullScreen) {
    scriptFsNative = false;
    api.setFullScreen(false);
  }
}

function importEscaletaToScript() {
  if (!S.scenes || !S.scenes.length) {
    alert('No hay escenas en la escaleta para importar.');
    return;
  }
  if (S.script && S.script.length > 1 && !confirm('¿Añadir las escenas de la escaleta al guion?')) {
    return;
  }
  const newBlocks = [];
  S.scenes.forEach(s => {
    if (s.head) newBlocks.push({ id: uid(), type: 'scene', text: s.head.toUpperCase() });
    if (s.sum) newBlocks.push({ id: uid(), type: 'action', text: s.sum });
  });
  if (newBlocks.length) {
    if (S.script.length === 1 && !S.script[0].text) {
      S.script = newBlocks;
    } else {
      S.script = S.script.concat(newBlocks);
    }
    save();
    render();
    st('Escaleta importada al guion ✓');
  }
}

async function fPdfScript() {
  const title = S.cover?.title || 'Guion';
  const savedPrint = beginPrintStyles();
  document.body.classList.add('printing-script');
  M.innerHTML = renderScriptPrintHtml(S);

  st('Generando PDF del guion…');
  let p = null;
  try {
    await new Promise(r => setTimeout(r, 250));
    p = await api.pdf(title, 'guion');
  } finally {
    document.body.classList.remove('printing-script');
    endPrintStyles(savedPrint);
    render();
  }
  st(p ? 'PDF del guion exportado ✓' : '');
}

function cc() {
  const c = S.chars[cur];
  if (!c) return;
  M.querySelectorAll('[data-nm]').forEach(e => e.textContent = S.chars[e.dataset.nm].name || 'Sin nombre');
  M.querySelectorAll('[data-av]').forEach(e => e.style.background = safeColor(S.chars[e.dataset.av]?.color));
  M.querySelectorAll('[data-pg]').forEach(e => e.textContent = pct(S.chars[e.dataset.pg]));
  M.querySelectorAll('[data-cn]').forEach(e => e.textContent = secN(c, e.dataset.cn) + ' de ' + SECS.find(x => x[0] == e.dataset.cn)[2].length);
}

function cnt() {
  document.querySelectorAll('[data-c]').forEach(e => {
    const v = g(e.dataset.c);
    e.textContent = e.dataset.u == 'w' ? wc(v) + ' palabras' : v.length + ' caracteres';
  });
}

function render() {
  hideSuggest();
  if (tab !== 'script' && isScriptFs) toggleScriptFs(false);
  const btnHome = $('#btn-back');
  const nav = $('#nav');
  const cfgBtn = $('#btn-top-cfg');
  const searchBtn = $('#btn-top-search');
  if (cfgBtn) cfgBtn.className = tab === 'config' ? 'btn sm' : 'btn g sm';
  if (searchBtn) searchBtn.style.display = (inLauncher || !currentId) ? 'none' : '';
  document.body.classList.toggle('in-launcher', inLauncher);

  if (inLauncher) {
    if (btnHome) btnHome.style.display = 'none';
    if (nav) nav.innerHTML = '';
    $('#ttl').textContent = '';
    document.title = 'GuionLab — Mis Proyectos';
    const rec = getRecents();
    st(rec.length ? `${rec.length} proyecto${rec.length === 1 ? '' : 's'}` : '');
    M.className = 'launcher-view';
    M.innerHTML = renderLauncher();
    const si = $('#search-proj');
    if (si) {
      si.addEventListener('input', e => {
        const q = e.target.value.toLowerCase().trim();
        let vis = 0;
        M.querySelectorAll('.pc-card').forEach(card => {
          const match = !q || (card.dataset.search || '').includes(q);
          card.style.display = match ? '' : 'none';
          if (match) vis++;
        });
        const noRes = $('#no-search-results');
        if (noRes) noRes.style.display = (vis === 0 && q) ? 'block' : 'none';
      });
    }
    return;
  }

  if (!currentId && tab !== 'config') {
    inLauncher = true;
    render();
    return;
  }

  if (btnHome) btnHome.style.display = 'inline-flex';
  if (nav) {
    nav.innerHTML = renderNavBar();
  }
  M.className = tab == 'script' ? ('script' + (scriptSplit ? '' : ' no-split')) : tab;
  if (tab === 'chars' && (cur == null || cur >= S.chars.length)) {
    cur = S.chars.length ? 0 : null;
  }
  let lastWriterName = '';
  try { lastWriterName = localStorage.getItem('guionlab-writer-name') || ''; } catch (e) {}
  M.innerHTML = renderTabView(tab, {
    S, cur, op, CFG, currentId, appVersion, lastWriterName, renderScriptView
  });
  setTtl();
  cnt();
  updateHeaderHeight();
  if (tab === 'script') renderScriptWindow();
}

function updateHeaderHeight() {
  const headerEl = document.querySelector('header');
  if (headerEl) {
    const h = headerEl.offsetHeight;
    if (h) {
      document.documentElement.style.setProperty('--header-height', h + 'px');
    }
  }
}
window.addEventListener('resize', () => { updateHeaderHeight(); onScriptScroll(); });

function mv(a, b) {
  if (b < 0 || b >= S.scenes.length || a == b) return;
  const x = S.scenes.splice(a, 1)[0];
  S.scenes.splice(b, 0, x);
  save();
  render();
}

function snap(l) {
  S.vers = createSnapshotList(S, l, api.compress);
}

function readSnapshot(s) {
  return readSnapshotCore(s, api.decompress);
}

function deleteCharIndex(idx) {
  if (idx == null || idx < 0 || idx >= S.chars.length) return;
  const c = S.chars[idx];
  const name = (c.name || '').trim() ? `"${c.name.trim()}"` : 'este personaje';
  if (confirm(`¿Estás seguro de que quieres eliminar ${name}? Esta acción no se puede deshacer.`)) {
    const id = c.id;
    S.chars.splice(idx, 1);
    S.chars.forEach(x => x.rel = (x.rel || []).filter(r => r.to != id));
    if (cur === idx) {
      cur = S.chars.length ? Math.min(idx, S.chars.length - 1) : null;
    } else if (cur > idx) {
      cur--;
    }
    save();
    render();
  }
}

function showGlobalSearch() {
  const modal = $('#modal-container');
  if (!modal) return;
  modal.innerHTML = renderGlobalSearchModalHtml();
  modal.style.display = 'flex';
  const inp = $('#gsearch');
  if (inp) { inp.focus(); inp.select(); }
  renderSearchResults();
}

function renderSearchResults() {
  const inp = $('#gsearch'), box = $('#gresults');
  if (!inp || !box) return;
  const q = inp.value.trim();
  searchResults = [];
  if (q.length < 2) {
    box.innerHTML = '<p class="mu">Escribe al menos 2 caracteres…</p>';
    return;
  }
  searchResults = collectSearch(q);
  if (!searchResults.length) {
    box.innerHTML = '<p class="mu">Sin resultados para «' + esc(q) + '».</p>';
    return;
  }
  box.innerHTML = searchResults.map((r, i) => `<button class="btn g sres" data-a="searchresult" data-i="${i}"><b>${esc(r.section)}</b> · ${esc(r.label)}<span>${searchSnippet(r.text, q)}</span></button>`).join('');
}

function showWhatsNew(current, versions) {
  const modal = $('#modal-container');
  if (!modal) return;
  modal.innerHTML = renderWhatsNewModalHtml(current, versions);
  modal.style.display = 'flex';
}

async function checkWhatsNew() {
  try {
    if (!api.version) return;
    const current = await api.version();
    if (!current || current === '0.0.0') return;
    let last = null;
    try { last = localStorage.getItem(KEY_LAST_VERSION); } catch (e) {}
    try { localStorage.setItem(KEY_LAST_VERSION, current); } catch (e) {}
    if (!last || last === current) return;
    const versions = Object.keys(RELEASE_NOTES)
      .filter(v => versionCompare(v, last) > 0 && versionCompare(v, current) <= 0)
      .sort((a, b) => -versionCompare(a, b));
    showWhatsNew(current, versions);
  } catch (e) {}
}

const A = {
  gohome() { goHome(); return false; },
  globalsearch() { showGlobalSearch(); return false; },
  openreleasepage() {
    if (api.openExternal) api.openExternal('https://github.com/RafaD03/GuionLab/releases/latest');
    return false;
  },
  whatsnew() {
    const keys = Object.keys(RELEASE_NOTES).sort((a, b) => -versionCompare(a, b));
    showWhatsNew(appVersion || keys[0] || '', keys);
    return false;
  },
  searchresult(i) {
    const r = searchResults[i];
    if (!r) return false;
    const modal = $('#modal-container');
    if (modal) modal.style.display = 'none';
    tab = r.tab;
    const p = getPhaseForTab(tab);
    if (p) phaseLastTab[p.id] = tab;
    if (r.tab === 'chars' && r.charIdx != null) cur = r.charIdx;
    if (r.tab === 'str' && r.tpl && TPL[r.tpl]) S.tpl = r.tpl;
    render();
    if (r.tab === 'script' && r.idx != null) focusScriptBlock(r.idx, 0);
    return false;
  },
  newproj() { showNewProjectModal(); return false; },
  cancelmodal() {
    const modal = $('#modal-container');
    if (modal) modal.style.display = 'none';
    return false;
  },
  pickmode(i, t) {
    const mode = t.dataset.mode;
    const cardSolo = $('#mode-solo');
    const cardCollab = $('#mode-collab');
    const collabFields = $('#collab-fields');
    if (mode === 'collab') {
      if (cardSolo) cardSolo.classList.remove('selected');
      if (cardCollab) cardCollab.classList.add('selected');
      if (collabFields) collabFields.style.display = 'block';
      const w1 = $('#np-w1');
      if (w1 && !w1.value) w1.focus();
    } else {
      if (cardSolo) cardSolo.classList.add('selected');
      if (cardCollab) cardCollab.classList.remove('selected');
      if (collabFields) collabFields.style.display = 'none';
    }
    return false;
  },
  async confirmnewproj() {
    const title = ($('#np-title') ? $('#np-title').value.trim() : '') || 'Nuevo proyecto';
    const isCollab = $('#mode-collab') && $('#mode-collab').classList.contains('selected');
    const w1 = $('#np-w1') ? $('#np-w1').value.trim() : '';
    const w2 = $('#np-w2') ? $('#np-w2').value.trim() : '';

    if (w1) {
      try { localStorage.setItem('guionlab-writer-name', w1); } catch (e) {}
    }

    const modal = $('#modal-container');
    if (modal) modal.style.display = 'none';

    await createNewProject({
      title,
      collab: isCollab,
      writers: [w1, w2].filter(Boolean)
    });
    return false;
  },
  setmode(i, t) {
    S.collab = (t.dataset.v === 'collab');
    persist(true, true);
    render();
    st(S.collab ? 'Cambiado a Modo Colaborativo 👥' : 'Cambiado a Modo Individual 👤');
    return false;
  },
  reloadcollab() {
    reloadExternalFile();
    return false;
  },
  dismisscollab() {
    const b = $('#collab-banner');
    if (b) b.style.display = 'none';
    return false;
  },
  installupdatenow() {
    if (window.api && api.installUpdateNow) api.installUpdateNow();
    return false;
  },
  dismissupdatebanner() {
    const b = $('#update-banner');
    if (b) b.style.display = 'none';
    return false;
  },
  checkupdatebtn() {
    const cfgSt = $('#cfg-update-status');
    if (cfgSt) cfgSt.textContent = 'Buscando actualizaciones en GitHub…';
    if (window.api && api.checkUpdate) api.checkUpdate();
    return false;
  },
  opendrivedl() {
    if (window.api && api.openExternal) api.openExternal('https://www.google.com/drive/download/');
    return false;
  },
  opendriveweb() {
    if (window.api && api.openExternal) api.openExternal('https://drive.google.com');
    return false;
  },
  openonedriveweb() {
    if (window.api && api.openExternal) api.openExternal('https://onedrive.live.com');
    return false;
  },
  opendropboxdl() {
    if (window.api && api.openExternal) api.openExternal('https://www.dropbox.com/install');
    return false;
  },
  opendropboxweb() {
    if (window.api && api.openExternal) api.openExternal('https://dropbox.com');
    return false;
  },
  openhelp() {
    showHelpModal('collab');
    return false;
  },
  switchhelptab(i, t) {
    if (t.dataset.tab) showHelpModal(t.dataset.tab);
    return false;
  },
  switchhelpcloud(i, t) {
    const cloud = t.dataset.cloud;
    if (!cloud) return false;
    currentHelpCloud = cloud;
    const c = $('#help-cloud-guide-content');
    if (c) c.innerHTML = renderCollabCloudGuide(cloud);
    const parent = t.parentElement;
    if (parent) {
      parent.querySelectorAll('[data-a="switchhelpcloud"]').forEach(b => {
        b.classList.toggle('on', b.dataset.cloud === cloud);
      });
    }
    return false;
  },
  switchprojcloud(i, t) {
    const cloud = t.dataset.cloud;
    if (!cloud) return false;
    currentNewProjCloud = cloud;
    const c = $('#collab-cloud-guide-container');
    if (c) c.innerHTML = renderCollabCloudGuide(cloud);
    const parent = t.parentElement;
    if (parent) {
      parent.querySelectorAll('[data-a="switchprojcloud"]').forEach(b => {
        b.classList.toggle('on', b.dataset.cloud === cloud);
      });
    }
    return false;
  },
  delproj(i, t) {
    const id = t.dataset.id;
    if (id) showDeleteProjectModal(id);
    return false;
  },
  async confirmdelproj(i, t) {
    const id = t.dataset.id;
    if (!id) return false;
    const modal = $('#modal-container');
    if (modal) modal.style.display = 'none';

    const list = getRecents();
    const item = list.find(x => x.id === id);
    let deletionFailed = false;
    if (item && item.path && window.api && window.api.deleteFile) {
      try {
        const res = await api.deleteFile(item.path);
        if (res && res.error) {
          deletionFailed = true;
          alert('No se pudo eliminar el archivo físico: ' + res.error);
        }
      } catch (err) {
        deletionFailed = true;
        console.error('Error al borrar archivo físico:', err);
      }
    }

    removeRecent(id);
    st(deletionFailed ? 'Proyecto quitado de la lista; el archivo sigue en disco' : '🗑️ Proyecto eliminado del almacenamiento');
    return false;
  },
  showfolder(i, t) {
    if (t.dataset.path) api.showInFolder(t.dataset.path);
    return false;
  },
  renameproj(i, t) {
    const id = t.dataset.id;
    if (!id) return false;
    const list = getRecents();
    const item = list.find(x => x.id === id);
    if (!item) return false;
    showRenameModal(item);
    return false;
  },
  async confirmrenameproj(i, t) {
    const id = t.dataset.id;
    if (!id) return false;
    const input = $('#rename-title');
    const newTitle = (input ? input.value : '').trim();
    if (!newTitle) {
      alert('Introduce un título válido.');
      return false;
    }

    const modal = $('#modal-container');
    if (modal) modal.style.display = 'none';

    const list = getRecents();
    const item = list.find(x => x.id === id);
    if (!item) return false;

    if (item.path && window.api && window.api.renameFile) {
      try {
        const res = await api.renameFile(item.path, newTitle);
        if (res && res.success && res.newPath) {
          item.path = res.newPath;
          item.title = newTitle;
          try {
            const watchOpt = { watch: currentId === id };
            const r = await api.readPath(res.newPath, watchOpt);
            if (r && r.data) {
              const data = r.data;
              if (!data.cover) data.cover = {};
              data.cover.title = newTitle;
              await api.write(JSON.stringify(data), res.newPath, watchOpt);
            }
          } catch (e) {}

          if (currentId === id) {
            S.cover.title = newTitle;
            filePath = res.newPath;
            setTtl();
          }
          item.updatedAt = Date.now();
          saveRecents(list);
          st('Proyecto y archivo renombrados con éxito ✓');
        } else if (res && res.error) {
          alert('No se pudo renombrar el archivo en disco:\n' + res.error);
          return false;
        }
      } catch (err) {
        alert('Error al renombrar: ' + err.message);
        return false;
      }
    } else {
      item.title = newTitle;
      try {
        const raw = localStorage.getItem(KEY_PROJ + id);
        if (raw) {
          const data = JSON.parse(raw);
          if (!data.cover) data.cover = {};
          data.cover.title = newTitle;
          localStorage.setItem(KEY_PROJ + id, JSON.stringify(data));
        }
      } catch (e) {}
      if (currentId === id) {
        S.cover.title = newTitle;
        setTtl();
      }
      item.updatedAt = Date.now();
      saveRecents(list);
      st('Título actualizado con éxito ✓');
    }

    render();
    return false;
  },
  async savedrafttofile(i, t) {
    const id = t.dataset.id;
    if (!id) return false;
    const list = getRecents();
    const item = list.find(x => x.id === id);
    if (!item) return false;

    let projectData = null;
    if (currentId === id) {
      projectData = S;
    } else {
      const raw = localStorage.getItem(KEY_PROJ + id);
      if (raw) {
        try { projectData = JSON.parse(raw); } catch (e) {}
      }
    }
    if (!projectData) {
      alert('No se encontraron datos para este borrador.');
      return false;
    }

    const p = await api.saveAs(JSON.stringify(projectData), item.title || 'Mi guion', Boolean(item.collab));
    if (p) {
      item.path = p;
      item.updatedAt = Date.now();
      saveRecents(list);
      if (currentId === id) {
        filePath = p;
        isNewDraftThisSession = false;
        isDirty = false;
      }
      render();
      st('Borrador guardado como archivo .guion ✓');
    }
    return false;
  },
  openproj(i, t) {
    const id = t.dataset.id;
    if (id) openRecent(id);
    return false;
  },
  addc() {
    S.chars.push({ id: uid(), v: 2, name: '', a: {}, rel: [], color: PAL[S.chars.length % PAL.length] });
    cur = S.chars.length - 1;
    scrollTo({ top: 0, behavior: 'smooth' });
  },
  pick(i) {
    cur = i;
    scrollTo({ top: 0, behavior: 'smooth' });
  },
  delc() {
    deleteCharIndex(cur);
    return false;
  },
  addr() { S.chars[cur].rel.push({ to: '', kind: 'Amistad', note: '' }); },
  delr(i) { S.chars[cur].rel.splice(i, 1); },
  addph() { $('#pf').click(); return false; },
  delph() { S.chars[cur].photo = ''; },
  jump(i, t) {
    const d = M.querySelector('[data-sec="' + t.dataset.v + '"]');
    if (d) {
      d.open = true;
      op[t.dataset.v] = true;
      const header = document.querySelector('header');
      const hH = header ? header.offsetHeight : 50;
      const y = d.getBoundingClientRect().top + window.scrollY - hH - 16;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    }
    return false;
  },
  setworldmode(i, t) {
    const m = t.dataset.mode;
    if (m === 'fantasy' || m === 'realistic') {
      S.worldMode = m;
      save();
      render();
    }
    return false;
  },
  addl() { S.locs.push({ kind: 'INT.', name: '', desc: '', note: '' }); },
  dell(i) { S.locs.splice(i, 1); },
  adds() { S.scenes.push({ head: '', sum: '' }); },
  dels(i) { S.scenes.splice(i, 1); },
  up(i) { mv(i, i - 1); },
  dn(i) { mv(i, i + 1); },
  addn() { S.notes.push({ t: '', b: '' }); },
  deln(i) { S.notes.splice(i, 1); },
  sv() { snap($('#vl').value || 'Versión sin nombre'); },
  delv(i) { S.vers.splice(i, 1); },
  rv(i) {
    const v = S.vers[i];
    if (!v) return;
    let data = null;
    try {
      const raw = readSnapshot(v.s);
      if (raw) data = JSON.parse(raw);
    } catch (e) {}
    if (!data || typeof data !== 'object') {
      alert('Esta versión no contiene una instantánea válida y no se puede restaurar.');
      return;
    }
    snap('Antes de restaurar');
    const vers = S.vers;
    S = norm({ ...blank(), ...data, vers });
    cur = null;
    curScriptBlock = 0;
  },
  tpl(i, t) { S.tpl = t.dataset.v; },
  skel() {
    S.treat += (S.treat ? '\n\n' : '') + S.scenes.map((s, i) => `${i + 1}. ${s.head || ''}${s.sum ? ': ' + s.sum : ''}`).join('\n\n');
  },
  fopen() { fOpen(); return false; },
  fsave() { fSave(); return false; },
  fsaveas() { fSaveAs(); return false; },
  pr() { showExportModal(); return false; },
  openexportmodal() { showExportModal(); return false; },
  doexportscript() {
    const modal = $('#modal-container');
    if (modal) modal.style.display = 'none';
    fPdfScript();
    return false;
  },
  doexportdossier() {
    const modal = $('#modal-container');
    if (modal) modal.style.display = 'none';
    fPdf();
    return false;
  },
  togglesplit() { scriptSplit = !scriptSplit; render(); return false; },
  togglescriptfs() { toggleScriptFs(); return false; },
  exportscriptpdf() { fPdfScript(); return false; },
  importescaleta() { importEscaletaToScript(); return false; },
  setscripttype(i, t) { setScriptBlockType(curScriptBlock, t.dataset.type); return false; },
  togglefocusbox(i, t) {
    CFG.scriptFocusBox = t.checked;
    applyConfig();
    return false;
  },
  openconfig() {
    inLauncher = false;
    tab = 'config';
    render();
    return false;
  },
  settheme(i, t) {
    CFG.theme = t.dataset.v || 'auto';
    applyConfig();
    render();
    return false;
  },
  pickphase(i, t) {
    const pid = t.dataset.phase;
    const targetPhase = PHASES.find(p => p.id === pid);
    if (targetPhase) {
      tab = phaseLastTab[pid] || targetPhase.tabs[0][0];
      render();
      scrollTo(0, 0);
    }
    return false;
  }
};

api.onMenu(c => {
  if (c == 'home') goHome();
  else if (c == 'new') showNewProjectModal();
  else if (c == 'open') fOpen();
  else if (c == 'save' && !inLauncher && currentId) fSave();
  else if (c == 'saveas' && !inLauncher && currentId) fSaveAs();
  else if (c == 'pdf' && !inLauncher && currentId) fPdf();
  else if (c == 'pdf-script' && !inLauncher && currentId) fPdfScript();
  else if (c == 'fullscreen') {
    if (!inLauncher && currentId && tab === 'script') toggleScriptFs(undefined, true);
    else if (api.setFullScreen) api.setFullScreen();
  }
  else if (c == 'config') {
    inLauncher = false;
    tab = 'config';
    render();
  }
  else if (c == 'help') {
    showHelpModal();
  }
});

async function reloadExternalFile() {
  const b = $('#collab-banner');
  if (b) b.style.display = 'none';
  if (!filePath) return;

  const r = await api.readPath(filePath);
  if (r && r.data) {
    snap('Antes de recargar cambios de compañero');
    const vers = S.vers;
    S = norm({ ...blank(), ...r.data, vers });
    isDirty = false;
    curScriptBlock = 0;
    persist(true, false);
    render();
    st('Guion recargado con los últimos cambios del archivo ✓');
  } else {
    alert('No se pudo recargar el archivo en disco.');
  }
}

if (api.onExternalChange) {
  api.onExternalChange(d => {
    if (inLauncher || !filePath) return;
    const b = $('#collab-banner');
    if (b) {
      b.style.display = 'flex';
      st('⚠ Cambios detectados en el archivo en disco');
    }
  });
}

if (api.onUpdateStatus) {
  api.onUpdateStatus(data => {
    if (!data) return;
    if (data.status === 'ready') {
      const b = $('#update-banner');
      if (b) {
        const titleEl = $('#update-banner-title');
        if (titleEl) titleEl.textContent = `¡GuionLab v${data.version || ''} listo para instalar!`;
        b.style.display = 'flex';
      }
      const cfgSt = $('#cfg-update-status');
      if (cfgSt) cfgSt.textContent = `🎉 ¡Versión v${data.version || ''} lista para instalar!`;
      st(`¡Actualización v${data.version || ''} lista!`);
    } else if (data.status === 'downloading') {
      const cfgSt = $('#cfg-update-status');
      if (cfgSt) cfgSt.textContent = `Descargando actualización: ${data.percent || 0}%…`;
      st(`Descargando actualización: ${data.percent || 0}%…`);
    } else if (data.status === 'available') {
      const cfgSt = $('#cfg-update-status');
      if (cfgSt) cfgSt.textContent = `Nueva versión v${data.version || ''} encontrada. Descargando…`;
      st(`Nueva versión v${data.version || ''} encontrada`);
    } else if (data.status === 'not-available') {
      const cfgSt = $('#cfg-update-status');
      if (cfgSt) cfgSt.textContent = '✓ GuionLab está actualizado a la última versión.';
      st('GuionLab al día ✓');
    } else if (data.status === 'error') {
      const cfgSt = $('#cfg-update-status');
      if (cfgSt) cfgSt.textContent = 'No se pudo conectar con el servidor de actualizaciones.';
    }
  });
}

if (api.onCloseRequested) {
  api.onCloseRequested(async () => {
    if (inLauncher || !currentId) {
      api.forceClose();
      return;
    }

    const isDraft = !filePath;
    if (!isDraft && !isDirty && !pending) {
      api.forceClose();
      return;
    }

    const projectTitle = S?.cover?.title || (isDraft ? 'Nuevo proyecto' : 'Proyecto sin título');

    const action = await api.confirmClose({
      isDraft,
      title: projectTitle,
      filePath
    });

    if (action === 'save') {
      clearTimeout(tm);
      pending = false;
      if (filePath) {
        skipFileSaveOnExit = false;
        persist(true, true);
      }
      api.forceClose();
    } else if (action === 'saveas') {
      clearTimeout(tm);
      pending = false;
      const savedPath = await fSaveAs();
      if (savedPath) {
        api.forceClose();
      }
    } else if (action === 'dontsave') {
      clearTimeout(tm);
      pending = false;
      skipFileSaveOnExit = true;
      if (isNewDraftThisSession && currentId) {
        removeRecent(currentId);
      }
      api.forceClose();
    }
  });
}

document.addEventListener('click', e => {
  const t = e.target.closest('[data-t],[data-a],[data-phase],.pc-card,.mode-card');
  if (!t) return;

  // Los enlaces de las guías abren el navegador vía API: evita además
  // que el propio <a> intente navegar dentro de la aplicación.
  if (t.tagName === 'A') e.preventDefault();

  const modeCard = t.closest('.mode-card');
  if (modeCard) {
    A.pickmode(null, modeCard);
    return;
  }

  if (t.classList.contains('pc-card') && !e.target.closest('button')) {
    const id = t.dataset.id;
    if (id) openRecent(id);
    return;
  }

  const phaseBtn = t.closest('[data-phase]');
  if (phaseBtn) {
    const pid = phaseBtn.dataset.phase;
    const targetPhase = PHASES.find(p => p.id === pid);
    if (targetPhase) {
      tab = phaseLastTab[pid] || targetPhase.tabs[0][0];
      render();
      scrollTo(0, 0);
    }
    return;
  }

  if (t.dataset.t) {
    if (!currentId && t.dataset.t !== 'config') return;
    tab = t.dataset.t;
    const p = getPhaseForTab(tab);
    if (p) phaseLastTab[p.id] = tab;
    render();
    scrollTo(0, 0);
    return;
  }

  const a = t.dataset.a, i = +t.dataset.i;
  if (!a || typeof A[a] !== 'function') return;

  if (/^(del|rv)/.test(a) && a !== 'delc' && a !== 'delproj') {
    const armKey = a + (t.dataset.id || i);
    if (arm != armKey) {
      arm = armKey;
      const o = t.textContent;
      t.textContent = '¿Seguro?';
      setTimeout(() => {
        if (arm == armKey) {
          arm = null;
          t.textContent = o;
        }
      }, 3000);
      return;
    }
  }

  arm = null;
  if (A[a](i, t) !== false) {
    save();
    render();
  }
});

M.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset && t.dataset.si != null) {
    const idx = +t.dataset.si;
    if (S.script[idx]) {
      if (S.script[idx].type === 'character') {
        const start = t.selectionStart, end = t.selectionEnd;
        t.value = t.value.toUpperCase();
        t.setSelectionRange(start, end);
      }
      S.script[idx].text = t.value;
      save();
      const stats = getScriptStats();
      const txt = `~${stats.pages} pág · ${stats.scenes} escenas · ${stats.words} palabras`;
      const stEl = document.querySelector('.script-stats span');
      if (stEl) stEl.textContent = txt;
      const fsStats = $('#fs-stats');
      if (fsStats) fsStats.textContent = txt;
      // Si el texto ha cambiado los saltos de página, regenera las hojas
      // tras una pausa breve para no perder el cursor en cada pulsación.
      const sig = paginateScript(S.script).map(p => p.length).join(',');
      if (sig !== paginationSig) {
        const pos = t.selectionStart;
        clearTimeout(paginateTimer);
        paginateTimer = setTimeout(() => refreshScriptPages(idx, pos), 600);
      }
      clearTimeout(overflowTimer);
      overflowTimer = setTimeout(flagOverflowingPages, 300);
      maybeSuggest(t, idx);
    }
    return;
  }
  const p = t.dataset.k;
  if (!p) return;
  setP(p, t.value);
  if (p == 'cover.title') setTtl();
  if (p.startsWith('chars.')) cc();
  cnt();
  save();
});

M.addEventListener('focusout', e => {
  const t = e.target;
  if (t && t.dataset && t.dataset.k === 'cover.title') {
    handleTitleRename(t.value);
  }
  if (t.dataset && t.dataset.si != null) {
    hideSuggest();
    const idx = +t.dataset.si;
    const b = S.script[idx];
    if (b) {
      if (b.type === 'character') {
        b.text = b.text.toUpperCase();
        t.value = b.text;
      } else if (b.type === 'parenthetical' && b.text.trim()) {
        b.text = formatParenthetical(b.text);
        t.value = b.text;
      }
      save();
    }
  }
});

M.addEventListener('keydown', e => {
  const t = e.target;
  if (t && t.dataset && t.dataset.k === 'cover.title' && e.key === 'Enter') {
    e.preventDefault();
    t.blur();
    return;
  }
  if (!t.dataset || t.dataset.si == null) return;
  const i = +t.dataset.si;
  const block = S.script[i];
  if (!block) return;

  if (suggest && suggest.idx === i) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); e.stopPropagation();
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      suggest.active = (suggest.active + dir + suggest.items.length) % suggest.items.length;
      paintSuggest(t);
      return;
    }
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault(); e.stopPropagation();
      acceptSuggestion(i, suggest.items[suggest.active]);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      hideSuggest();
      return;
    }
  }

  if (e.ctrlKey && !e.shiftKey && !e.altKey) {
    const num = parseInt(e.key, 10);
    if (num >= 1 && num <= 6) {
      e.preventDefault();
      setScriptBlockType(i, SCRIPT_TYPES[num - 1][0]);
      return;
    }
  }

  if (e.key === 'Tab') {
    e.preventDefault();
    if (block.type === 'parenthetical' && t.value.trim()) {
      t.value = formatParenthetical(t.value);
      block.text = t.value;
    } else if (block.type === 'character' && t.value) {
      t.value = t.value.toUpperCase();
      block.text = t.value;
    }
    const order = ['scene', 'action', 'character', 'dialogue', 'parenthetical', 'transition'];
    const curIdx = order.indexOf(block.type);
    const nextIdx = e.shiftKey ? (curIdx - 1 + order.length) % order.length : (curIdx + 1) % order.length;
    setScriptBlockType(i, order[nextIdx]);
    return;
  }

  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    if (block.type === 'parenthetical' && t.value.trim()) {
      t.value = formatParenthetical(t.value);
      block.text = t.value;
    } else if (block.type === 'character' && t.value) {
      t.value = t.value.toUpperCase();
      block.text = t.value;
    }
    let nextType = 'action';
    if (block.type === 'scene') nextType = 'action';
    else if (block.type === 'action') nextType = 'action';
    else if (block.type === 'character') nextType = 'dialogue';
    else if (block.type === 'parenthetical') nextType = 'dialogue';
    else if (block.type === 'dialogue') nextType = 'action';
    else if (block.type === 'transition') nextType = 'scene';

    const pos = t.selectionStart;
    const full = t.value;
    const before = full.slice(0, pos);
    const after = full.slice(pos);

    block.text = before;
    t.value = before;

    const newBlock = { id: uid(), type: nextType, text: after };
    S.script.splice(i + 1, 0, newBlock);
    curScriptBlock = i + 1;
    save();

    const currentBlockEl = t.closest('.sb-block');
    const currentSheet = currentBlockEl ? currentBlockEl.closest('.script-page-sheet') : null;
    const wrap = M.querySelector('.script-pages-wrap');

    if (currentBlockEl && currentSheet && wrap) {
      const sheetBlocks = currentSheet.querySelectorAll('.sb-block');
      let sheetLines = 0;
      sheetBlocks.forEach(el => {
        const idx = +el.dataset.i;
        if (S.script[idx]) sheetLines += estimateBlockLines(S.script[idx]);
      });
      sheetLines += estimateBlockLines(newBlock);

      const body = currentSheet.querySelector('.script-page-body');
      const isPixelOverflow = body && (body.scrollHeight + 32 > body.clientHeight);

      if (sheetLines <= 48 && !isPixelOverflow && nextType !== 'scene') {
        // Desplazar los índices existentes ANTES de insertar el nuevo bloque
        // para no dejar dos bloques con el mismo data-i.
        const allBlocks = wrap.querySelectorAll('.sb-block');
        allBlocks.forEach(bEl => {
          const idx = +bEl.dataset.i;
          if (idx >= i + 1) {
            bEl.dataset.i = idx + 1;
            const bTa = bEl.querySelector('textarea');
            if (bTa) bTa.dataset.si = idx + 1;
          }
        });

        const newEl = document.createElement('div');
        newEl.className = `sb-block sb-${nextType}`;
        newEl.dataset.i = i + 1;
        newEl.dataset.type = nextType;
        newEl.innerHTML = `<textarea data-si="${i + 1}" placeholder="${getPlaceholderForType(nextType)}" rows="1">${esc(after)}</textarea><span class="sb-badge">${SCRIPT_TYPE_LABELS[nextType] || nextType}</span>`;
        currentBlockEl.after(newEl);
        syncPaginationState();

        document.querySelectorAll('.format-pills button').forEach(btn => {
          btn.classList.toggle('on', btn.dataset.type === nextType);
        });

        const stats = getScriptStats();
        const txt = `~${stats.pages} ${stats.pages === 1 ? 'pág' : 'págs'} · ${stats.scenes} escenas · ${stats.words} palabras`;
        const stEl = document.querySelector('.script-stats span');
        if (stEl) stEl.textContent = txt;
        const fsStats = $('#fs-stats');
        if (fsStats) fsStats.textContent = txt;

        focusScriptBlock(i + 1, 0);
        return;
      }
    }

    refreshScriptPages(i + 1, 0);
    return;
  }

  if (e.key === 'Backspace' && t.selectionStart === 0 && t.selectionEnd === 0) {
    if (S.script.length > 1 && i > 0) {
      e.preventDefault();
      const prevBlock = S.script[i - 1];
      const prevLen = prevBlock.text.length;
      prevBlock.text += block.text;
      S.script.splice(i, 1);
      curScriptBlock = i - 1;
      save();

      const currentBlockEl = t.closest('.sb-block');
      const currentSheet = currentBlockEl ? currentBlockEl.closest('.script-page-sheet') : null;
      const wrap = M.querySelector('.script-pages-wrap');
      const prevTa = wrap ? wrap.querySelector(`textarea[data-si="${i - 1}"]`) : null;
      const prevSheet = prevTa ? prevTa.closest('.script-page-sheet') : null;

      if (currentBlockEl && currentSheet && prevSheet === currentSheet && wrap && prevTa) {
        prevTa.value = prevBlock.text;
        currentBlockEl.remove();

        const allBlocks = wrap.querySelectorAll('.sb-block');
        allBlocks.forEach(bEl => {
          const idx = +bEl.dataset.i;
          if (idx > i) {
            bEl.dataset.i = idx - 1;
            const bTa = bEl.querySelector('textarea');
            if (bTa) bTa.dataset.si = idx - 1;
          }
        });
        syncPaginationState();

        const stats = getScriptStats();
        const txt = `~${stats.pages} ${stats.pages === 1 ? 'pág' : 'págs'} · ${stats.scenes} escenas · ${stats.words} palabras`;
        const stEl = document.querySelector('.script-stats span');
        if (stEl) stEl.textContent = txt;
        const fsStats = $('#fs-stats');
        if (fsStats) fsStats.textContent = txt;

        focusScriptBlock(i - 1, prevLen);
        return;
      }

      refreshScriptPages(i - 1, prevLen);
      return;
    }
  }

  if (e.key === 'ArrowUp' && t.selectionStart === 0 && i > 0) {
    e.preventDefault();
    focusScriptBlock(i - 1, S.script[i - 1].text.length);
  } else if (e.key === 'ArrowDown' && t.selectionStart === t.value.length && i < S.script.length - 1) {
    e.preventDefault();
    focusScriptBlock(i + 1, 0);
  }
});

M.addEventListener('focusin', e => {
  const t = e.target;
  if (t.dataset && t.dataset.si != null) {
    curScriptBlock = +t.dataset.si;
    const block = S.script[curScriptBlock];
    if (block) {
      document.querySelectorAll('.format-pills button').forEach(btn => {
        btn.classList.toggle('on', btn.dataset.type === block.type);
      });
    }
  }
});

M.addEventListener('dragstart', e => {
  const h = e.target.closest('[data-dr]');
  if (h) {
    dr = +h.dataset.dr;
    e.dataTransfer.setData('text/plain', 's');
    e.dataTransfer.setDragImage(h.closest('.card'), 10, 10);
  }
});

M.addEventListener('dragover', e => {
  if (dr != null && e.target.closest('.sc')) e.preventDefault();
});

M.addEventListener('drop', e => {
  const c = e.target.closest('.sc');
  if (c && dr != null) {
    e.preventDefault();
    const a = dr;
    dr = null;
    mv(a, +c.dataset.i);
  }
});

M.addEventListener('toggle', e => {
  const d = e.target;
  if (d.dataset && d.dataset.sec) op[d.dataset.sec] = d.open;
}, true);

M.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset && t.dataset.a === 'pickref') {
    scriptRefTab = t.value;
    const refBody = M.querySelector('.ref-body');
    if (refBody) refBody.innerHTML = renderRefContent();
    return;
  }
  if (t.id != 'pf' || !t.files[0]) return;
  const r = new FileReader();
  r.onload = () => {
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, 400 / Math.max(im.width, im.height)), cv = document.createElement('canvas');
      cv.width = Math.round(im.width * k);
      cv.height = Math.round(im.height * k);
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      S.chars[cur].photo = cv.toDataURL('image/jpeg', .82);
      save();
      render();
    };
    im.src = r.result;
  };
  r.readAsDataURL(t.files[0]);
});

document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'f') {
    e.preventDefault();
    if (inLauncher || !currentId) return;
    const inp = $('#gsearch');
    if (inp) { inp.focus(); inp.select(); }
    else showGlobalSearch();
    return;
  }
  if (e.key === 'Escape') {
    const modal = $('#modal-container');
    if (modal && modal.style.display !== 'none') {
      modal.style.display = 'none';
      return;
    }
    if (isScriptFs) {
      toggleScriptFs();
    }
  } else if (e.key === 'F1') {
    e.preventDefault();
    showHelpModal();
  }
});

const modalContainer = $('#modal-container');
if (modalContainer) {
  modalContainer.addEventListener('click', e => {
    if (e.target === modalContainer) modalContainer.style.display = 'none';
  });
  modalContainer.addEventListener('input', e => {
    if (e.target && e.target.id === 'gsearch') renderSearchResults();
  });
}

document.addEventListener('contextmenu', e => {
  const ci = e.target.closest('.side .ci');
  if (ci && ci.dataset.i != null) {
    e.preventDefault();
    deleteCharIndex(+ci.dataset.i);
  }
});

// Initialization
initStorage();
applyConfig();

function openLoadedProject(f) {
  if (!f || !f.data) return false;
  if (!inLauncher && currentId && pending) {
    clearTimeout(tm);
    pending = false;
    persist(true, true);
  }
  const list = getRecents();
  const exist = list.find(x => x.path === f.path);
  currentId = exist ? exist.id : uid();
  isNewDraftThisSession = false;
  isDirty = false;
  S = norm({ ...blank(), ...f.data });
  filePath = f.path;
  inLauncher = false;
  tab = 'cover';
  cur = null;
  curScriptBlock = 0;
  updateCurrentInRecents();
  persist(true, false);
  render();
  st('Listo');
  return true;
}

if (window.api && api.onOpenExternalFile) {
  api.onOpenExternalFile(f => openLoadedProject(f));
}

if (window.api && api.version) {
  api.version().then(v => {
    if (!v) return;
    appVersion = v;
    const lv = $('#launcher-version');
    if (lv) lv.textContent = 'v' + v;
    const cv = $('#cfg-app-version');
    if (cv) cv.textContent = 'v' + v;
  }).catch(() => {});
}

if (window.api && api.getFileToOpen) {
  api.getFileToOpen().then(f => {
    if (!openLoadedProject(f)) render();
  }).catch(() => render());
} else {
  render();
}

booted = true;
setTimeout(checkWhatsNew, 500);
