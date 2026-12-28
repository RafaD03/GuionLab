(function (root, factory) {
  const core = (typeof module !== 'undefined' && module.exports) ? require('../core.js') : root.GuionCore;
  const exportsObj = factory(core);
  if (typeof module !== 'undefined' && module.exports) module.exports = exportsObj;
  else root.GuionViews = exportsObj;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (core) {
  const {
    esc, safePhoto, safeColor, SECS, fl, pct, secN, TPL, WORLD_TEMPLATES
  } = core;

  const TABS = [
    ['cover', 'Portada'],
    ['syn', 'Sinopsis'],
    ['str', 'Estructura'],
    ['notes', 'Notas'],
    ['world', 'Mundo'],
    ['chars', 'Personajes'],
    ['locs', 'Localizaciones'],
    ['board', 'Escaleta'],
    ['treat', 'Tratamiento'],
    ['script', 'Guion'],
    ['dos', 'Dossier'],
    ['vers', 'Historial'],
    ['config', 'Ajustes']
  ];

  const PHASES = [
    {
      id: 'project',
      name: 'Proyecto',
      icon: '📁',
      tabs: [
        ['cover', 'Portada'],
        ['vers', 'Historial'],
        ['config', 'Ajustes']
      ]
    },
    {
      id: 'dev',
      name: 'Desarrollo',
      icon: '💡',
      tabs: [
        ['syn', 'Sinopsis'],
        ['str', 'Estructura'],
        ['notes', 'Notas']
      ]
    },
    {
      id: 'world',
      name: 'Mundo',
      icon: '🌍',
      tabs: [
        ['world', 'Mundo'],
        ['chars', 'Personajes'],
        ['locs', 'Localizaciones']
      ]
    },
    {
      id: 'write',
      name: 'Escritura',
      icon: '✍️',
      tabs: [
        ['board', 'Escaleta'],
        ['treat', 'Tratamiento'],
        ['script', 'Guion']
      ]
    },
    {
      id: 'output',
      name: 'Entrega',
      icon: '📤',
      tabs: [
        ['dos', 'Dossier']
      ]
    }
  ];

  function getPhaseForTab(t) {
    for (const p of PHASES) {
      if (p.tabs.some(x => x[0] === t)) return p;
    }
    return PHASES[0];
  }

  function timeAgo(ts, now = Date.now()) {
    if (!ts) return 'Fecha desconocida';
    const diff = now - ts;
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'Hace un momento';
    if (m < 60) return `Hace ${m} min`;
    const h = Math.floor(m / 60);
    if (h < 24) return `Hace ${h} h`;
    const d = Math.floor(h / 24);
    if (d < 7) return `Hace ${d} día${d > 1 ? 's' : ''}`;
    return new Date(ts).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function getFieldValue(S, p) {
    return p.split('.').reduce((o, k) => o == null ? o : o[k], S) || '';
  }

  function renderNavBar({ inLauncher, currentId, tab, S } = {}) {
    if (inLauncher || (!currentId && tab !== 'config')) return '';
    if (tab === 'config' && !currentId) return '';

    const activePhase = getPhaseForTab(tab);

    const phaseBtnsHtml = PHASES.map(p => {
      const isActive = p.id === activePhase.id;
      return `
      <button class="phase-btn${isActive ? ' on' : ''}" data-a="pickphase" data-phase="${p.id}" title="${p.name}">
        <span>${p.icon}</span>
        <span>${p.name}</span>
      </button>
    `;
    }).join('');

    let subBtnsHtml = '';
    if (activePhase.tabs.length > 1) {
      subBtnsHtml = activePhase.tabs.map(tb => {
        const isTabActive = tb[0] === tab;
        let countBadge = '';
        if (tb[0] === 'chars') countBadge = ` (${(S.chars || []).length})`;
        else if (tb[0] === 'locs') countBadge = ` (${(S.locs || []).length})`;
        else if (tb[0] === 'board') countBadge = ` (${(S.scenes || []).length})`;
        else if (tb[0] === 'notes') countBadge = ` (${(S.notes || []).length})`;
        else if (tb[0] === 'vers') countBadge = ` (${(S.vers || []).length})`;

        return `
        <button class="sub-btn${isTabActive ? ' on' : ''}" data-t="${tb[0]}" title="${tb[1]}">
          ${tb[1]}${countBadge}
        </button>
      `;
      }).join('');
    }

    return `
    <div class="phase-bar" style="display:flex;align-items:center;justify-content:space-between;gap:12px">
      <div style="display:flex;gap:6px;overflow-x:auto">${phaseBtnsHtml}</div>
      <button class="btn sm" data-a="openexportmodal" title="Exportar Guion o Dossier en PDF" style="flex:none;margin-left:auto;display:inline-flex;align-items:center;gap:6px;padding:6px 14px;font-weight:600">
        <span>📤</span> Exportar
      </button>
    </div>
    ${subBtnsHtml ? `<div class="sub-bar">${subBtnsHtml}</div>` : ''}
  `;
  }

  function renderLauncher(list, appVersion) {
    const items = Array.isArray(list) ? list : [];
    let cardsHtml = '';
    if (items.length) {
      cardsHtml = '<div class="pc-list">' + items.map(item => {
        const isSaved = !!item.path;
        const badge = isSaved ? '<span class="pc-badge saved">Archivo .guion</span>' : '<span class="pc-badge">Borrador local</span>';
        const collabBadge = item.collab ? '<span class="pc-badge" style="background:var(--ac-glow);color:var(--ink);border:1px solid var(--ac)">👥 Colaborativo</span>' : '';
        const metaParts = [];
        if (item.author) metaParts.push('Por ' + esc(item.author));
        if (item.genre) metaParts.push(esc(item.genre));
        if (item.scenes) metaParts.push(item.scenes + ' ' + (item.scenes === 1 ? 'escena' : 'escenas'));
        if (item.chars) metaParts.push(item.chars + ' ' + (item.chars === 1 ? 'personaje' : 'personajes'));
        const metaLine = metaParts.length ? `<div class="pc-meta">${metaParts.join(' · ')}</div>` : '';
        const dateTxt = 'Modificado ' + timeAgo(item.updatedAt);
        const pathTxt = item.path
          ? `<span class="pc-path" title="${esc(item.path)}">📄 ${esc(item.path)}</span>`
          : '<span class="pc-path" title="Borrador guardado en la memoria interna de la aplicación (LocalStorage). Usa «Guardar archivo» para exportarlo a tu disco.">💾 Memoria interna de la app (Borrador)</span>';
        const searchTerms = esc(((item.title || '') + ' ' + (item.genre || '') + ' ' + (item.author || '')).toLowerCase());

        return `<div class="pc-card" data-a="openproj" data-id="${esc(item.id)}" data-search="${searchTerms}">
        <div class="pc-top">
          <h2 class="pc-title">${esc(item.title || 'Proyecto sin título')}</h2>
          <div style="display:flex;gap:6px">${collabBadge}${badge}</div>
        </div>
        ${metaLine}
        <div class="pc-bot">
          <span>${dateTxt} · ${pathTxt}</span>
          <div class="pc-btns">
            <button class="btn sm" data-a="openproj" data-id="${esc(item.id)}">Abrir</button>
            <button class="btn g sm" data-a="renameproj" data-id="${esc(item.id)}" title="Cambiar título del proyecto y renombrar archivo físico en disco">✏️ Renombrar</button>
            ${item.path ? `<button class="btn g sm" data-a="showfolder" data-path="${esc(item.path)}" title="Ver archivo en el Explorador">Carpeta</button>` : `<button class="btn g sm" data-a="savedrafttofile" data-id="${esc(item.id)}" title="Guardar este borrador como archivo .guion físico en tu disco">💾 Guardar archivo</button>`}
            <button class="btn g sm" data-a="delproj" data-id="${esc(item.id)}" title="Eliminar proyecto del almacenamiento">🗑️ Eliminar</button>
          </div>
        </div>
      </div>`;
      }).join('') + '<p id="no-search-results" class="mu" style="display:none;text-align:center;padding:36px">No se encontraron proyectos con ese texto.</p></div>';
    } else {
      cardsHtml = `<div class="l-empty">
      <h2>¡Bienvenido a GuionLab!</h2>
      <p>Crea tu primer guion o abre un proyecto existente desde tu ordenador.</p>
      <button class="btn" data-a="newproj"><strong>+ Crear mi primer proyecto</strong></button>
    </div>`;
    }

    const searchHtml = items.length > 2 ? `<div class="l-search"><input type="search" id="search-proj" placeholder="Buscar proyecto por título, género o autor…"></div>` : '';

    return `<div class="launcher">
    <div class="l-hero">
      <div class="l-hero-brand">
        <div class="l-hero-logo-box">
          <img src="icon.png" alt="GuionLab" class="l-hero-logo">
        </div>
        <div class="l-hero-text">
          <div class="l-hero-title-row">
            <h1 class="l-app-title">GuionLab</h1>
            <span class="brand-badge l-hero-badge">STUDIO</span>
          </div>
          <p class="l-hero-subtitle">Preproducción y escritura cinematográfica profesional</p>
        </div>
      </div>
    </div>

    <div class="l-head">
      <div>
        <h2 class="l-sec-title">Mis Proyectos</h2>
        <p class="sub" style="margin:0">Elige un proyecto para continuar escribiendo o empieza uno nuevo.</p>
      </div>
      <div class="l-actions">
        <button class="btn" data-a="newproj"><strong>+ Nuevo proyecto</strong></button>
        <button class="btn g" data-a="fopen">📂 Abrir archivo…</button>
        <button class="btn g" data-a="openhelp">❓ Ayuda</button>
      </div>
    </div>
    ${searchHtml}
    ${cardsHtml}

    <div class="launcher-footer">
      <span class="lf-left">Developed by Rafa Dobón</span>
      <span class="lf-right" id="launcher-version">${appVersion ? 'v' + esc(appVersion) : ''}</span>
    </div>
  </div>`;
  }

  function renderRefContent(S, scriptRefTab) {
    if (scriptRefTab === 'chars') {
      if (!S.chars || !S.chars.length) return '<p class="mu">Aún no hay personajes en este proyecto.</p>';
      return S.chars.map(c => `
      <div class="card" style="font-size:13px">
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:6px">
          <span class="av" style="background:${safeColor(c.color)};width:26px;height:26px;font-size:12px">${safePhoto(c.photo) ? `<img src="${safePhoto(c.photo)}">` : esc((c.name || '?').charAt(0).toUpperCase())}</span>
          <b>${esc(c.name || 'Sin nombre')}</b>
          <span class="mu" style="font-size:12px">${esc(c.a?.role || '')}</span>
        </div>
        ${c.a?.one ? `<p style="margin:4px 0"><b>En una línea:</b> ${esc(c.a.one)}</p>` : ''}
        ${c.a?.pers ? `<p style="margin:4px 0"><b>Personalidad:</b> ${esc(c.a.pers)}</p>` : ''}
        ${c.a?.habla ? `<p style="margin:4px 0"><b>Forma de hablar:</b> ${esc(c.a.habla)}</p>` : ''}
        ${c.a?.need ? `<p style="margin:4px 0"><b>Necesidad:</b> ${esc(c.a.need)}</p>` : ''}
        ${c.a?.free ? `<p style="margin:4px 0;white-space:pre-wrap"><b>Notas libres:</b> ${esc(c.a.free)}</p>` : ''}
      </div>
    `).join('');
    }
    if (scriptRefTab === 'board') {
      if (!S.scenes || !S.scenes.length) return '<p class="mu">Aún no hay escenas en la escaleta.</p>';
      return S.scenes.map((s, i) => `
      <div class="card" style="font-size:13px">
        <b>${i + 1}. ${esc(s.head || 'Sin encabezado')}</b>
        <p style="margin:4px 0 0" class="mu">${esc(s.sum || '')}</p>
      </div>
    `).join('');
    }
    if (scriptRefTab === 'treat') {
      if (!S.treat) return '<p class="mu">No hay texto en el tratamiento todavía.</p>';
      return `<div class="card pre" style="font-size:13px;white-space:pre-wrap">${esc(S.treat)}</div>`;
    }
    if (scriptRefTab === 'str') {
      const tpl = TPL[S.tpl] || TPL['3'];
      const bs = tpl[1];
      const beats = S.beats || {};
      return bs.map((b, i) => b[0] == '#' ? `<h4 style="font-size:14px;margin:12px 0 4px;color:var(--ac)">${esc(b.slice(1))}</h4>` : `
      <div class="card" style="font-size:13px">
        <b>${esc(b)}</b>
        <p style="margin:4px 0 0" class="mu">${esc(beats[S.tpl + '-' + i] || 'Sin definir')}</p>
      </div>
    `).join('');
    }
    if (scriptRefTab === 'locs') {
      if (!S.locs || !S.locs.length) return '<p class="mu">No hay localizaciones creadas.</p>';
      return S.locs.map(l => `
      <div class="card" style="font-size:13px">
        <b>${esc(l.kind + ' ' + l.name)}</b>
        ${l.desc ? `<p style="margin:4px 0 0" class="mu">${esc(l.desc)}</p>` : ''}
      </div>
    `).join('');
    }
    if (scriptRefTab === 'notes') {
      if (!S.notes || !S.notes.length) return '<p class="mu">No hay notas creadas.</p>';
      return S.notes.map(n => `
      <div class="card" style="font-size:13px">
        <b>${esc(n.t || 'Nota')}</b>
        <p style="margin:4px 0 0;white-space:pre-wrap" class="mu">${esc(n.b || '')}</p>
      </div>
    `).join('');
    }
    if (scriptRefTab === 'world') {
      const mode = S.worldMode === 'realistic' ? 'realistic' : 'fantasy';
      const currentTpl = WORLD_TEMPLATES[mode] || WORLD_TEMPLATES.fantasy;
      const entries = currentTpl.sections.map(s => {
        const filled = s.fields.filter(([fid]) => S.world && S.world[fid] && S.world[fid].trim());
        if (!filled.length) return '';
        return `
        <div class="card" style="font-size:13px;margin-bottom:8px">
          <b>${s.icon} ${s.title}</b>
          ${filled.map(([fid, title]) => `<div style="margin-top:6px"><b>${title}</b><p style="margin:2px 0 0;white-space:pre-wrap" class="mu">${esc(S.world[fid])}</p></div>`).join('')}
        </div>
      `;
      }).filter(Boolean);
      if (S.world && S.world.free && S.world.free.trim()) {
        entries.push(`
        <div class="card" style="font-size:13px;margin-bottom:8px">
          <b>📝 Construcción libre del mundo</b>
          <p style="margin:4px 0 0;white-space:pre-wrap" class="mu">${esc(S.world.free)}</p>
        </div>
      `);
      }
      if (!entries.length) return '<p class="mu">Aún no has añadido datos en la pestaña Mundo.</p>';
      return entries.join('');
    }
    if (scriptRefTab === 'syn') {
      return `
      <div class="card" style="font-size:13px">
        <b>Tagline:</b>
        <p class="mu" style="font-style:italic;margin:4px 0 8px">«${esc(S.tag || 'Sin tagline')}»</p>
        <b>Sinopsis:</b>
        <p class="mu" style="white-space:pre-wrap;margin:4px 0 0">${esc(S.syn || 'Sin sinopsis')}</p>
      </div>
    `;
    }
    return '';
  }

  function renderTabView(tab, ctx = {}) {
    const {
      S, cur, op = {}, CFG = {}, currentId, appVersion, lastWriterName, renderScriptView
    } = ctx;

    const g = p => getFieldValue(S, p);
    const f = (p, l, t, ph) => '<div class="fl">' + (t == 'ta' ? `<textarea rows="1" data-k="${p}" placeholder="${esc(ph || ' ')}">${esc(g(p))}</textarea>` : `<input data-k="${p}" value="${esc(g(p))}" placeholder="${esc(ph || ' ')}">`) + `<label>${l}</label></div>`;
    const sel = (p, l, o) => `<div class="fl"><select data-k="${p}">${o.map(x => `<option${x == (g(p) || o[0]) ? ' selected' : ''}>${x}</option>`).join('')}</select><label>${l}</label></div>`;
    const head = (t, s) => `<h1>${t}</h1><p class="sub">${s}</p>`;

    const V = {
      cover: () => head('Portada', 'Los datos de tu proyecto. Aparecen en el dossier.') +
        f('cover.title', 'Título') + f('cover.author', 'Autor o autora') + f('cover.genre', 'Género y tono', '', 'Ej.: thriller psicológico, comedia negra') + f('cover.contact', 'Contacto', '', 'Correo o teléfono') + f('cover.date', 'Fecha o versión', '', 'Ej.: Borrador 1, octubre 2026'),
      syn: () => head('Sinopsis', 'El tagline vende la película en una frase. La sinopsis cuenta la historia completa, final incluido.') + f('tag', 'Tagline', '', 'Una frase corta y con gancho') + '<span class="mu" data-c="tag"></span>' + f('syn', 'Sinopsis', 'ta', 'Protagonista, conflicto, giro y final. Entre 150 y 300 palabras.') + '<span class="mu" data-c="syn" data-u="w"></span>',
      str: () => {
        const bs = TPL[S.tpl][1];
        return head('Estructura', 'Elige una plantilla y coloca los giros de tu historia en cada punto.') + '<div class="row">' + Object.entries(TPL).map(([k, v]) => `<button class="btn ${k == S.tpl ? '' : 'g'}" data-a="tpl" data-v="${k}">${v[0]}</button>`).join('') + '</div>' + bs.map((b, i) => b[0] == '#' ? `<h2>${b.slice(1)}</h2>` : f('beats.' + S.tpl + '-' + i, b, 'ta')).join('');
      },
      world: () => {
        const mode = S.worldMode === 'realistic' ? 'realistic' : 'fantasy';
        const currentTpl = WORLD_TEMPLATES[mode] || WORLD_TEMPLATES.fantasy;
        const h = head('Mundo', 'La lógica y coherencia interna de tu universo narrativo. Responde solo lo que necesites para tu historia.');
        const modeSwitcher = `
      <div class="card" style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px;flex-wrap:wrap;padding:12px 16px">
        <div>
          <b style="font-size:14px;color:var(--ink);display:flex;align-items:center;gap:6px">
            <span>${currentTpl.icon}</span> Enfoque de mundo: ${currentTpl.name}
          </b>
          <span class="mu" style="font-size:12px;display:block;margin-top:2px">
            Cambia entre fantasía/ciencia ficción y realismo cuando quieras. Tus textos se conservan intactos.
          </span>
        </div>
        <div style="display:flex;gap:6px;flex:none">
          <button class="btn sm ${mode === 'fantasy' ? '' : 'g'}" data-a="setworldmode" data-mode="fantasy">
            ✨ Fantasía / Sci-Fi
          </button>
          <button class="btn sm ${mode === 'realistic' ? '' : 'g'}" data-a="setworldmode" data-mode="realistic">
            🏢 Realista / Histórico
          </button>
        </div>
      </div>
    `;
        const nav = '<div class="row jn" style="margin-bottom:14px">' + currentTpl.sections.map(s =>
          `<button class="btn g sm" data-a="jump" data-v="world_${s.id}">${s.icon} ${s.title.replace(/^\d+\.\s*/, '')}</button>`
        ).join('') + `<button class="btn g sm" data-a="jump" data-v="world_free">📝 Construcción libre</button></div>`;

        const cards = currentTpl.sections.map(s => {
          const isOpen = op['world_' + s.id] !== false;
          const fieldsHtml = s.fields.map(([fid, title, placeholder]) => {
            return f('world.' + fid, title, 'ta', placeholder);
          }).join('');

          return `
        <details class="card sec" data-sec="world_${s.id}"${isOpen ? ' open' : ''}>
          <summary>
            <span style="font-weight:700;display:flex;align-items:center;gap:8px">
              <span>${s.icon}</span> <span>${s.title}</span>
            </span>
          </summary>
          <div style="padding-top:10px">
            ${fieldsHtml}
          </div>
        </details>
      `;
        }).join('');

        const freeCard = `
      <details class="card sec" data-sec="world_free"${op['world_free'] !== false ? ' open' : ''}>
        <summary>
          <span style="font-weight:700;display:flex;align-items:center;gap:8px">
            <span>📝</span> <span>Construcción libre y notas del mundo</span>
          </span>
        </summary>
        <div style="padding-top:10px">
          <p class="mu" style="font-size:13px;margin:0 0 10px">
            Espacio abierto para volcar información a granel, cronologías, documentos de lore o desarrollar tu universo narrativo a tu propio estilo, sin tener que responder a las preguntas guiadas.
          </p>
          ${f('world.free', 'Construcción libre / Información a granel', 'ta', 'Escribe aquí tu worldbuilding libremente: historia previa del mundo, enciclopedia, eventos clave, reglas o apuntes a granel…').replace('<textarea', '<textarea style="min-height:180px"')}
        </div>
      </details>
    `;

        return h + modeSwitcher + nav + cards + freeCard;
      },
      chars: () => {
        let cIdx = (cur == null || cur >= S.chars.length) ? (S.chars.length ? 0 : null) : cur;
        const av = (c, i) => `<span class="av" data-av="${i}" style="background:${safeColor(c.color)}">${safePhoto(c.photo) ? `<img src="${safePhoto(c.photo)}" alt="">` : esc((c.name || '?').trim().charAt(0).toUpperCase() || '?')}</span>`;
        const side = '<div class="side">' + S.chars.map((c, i) => `<button class="ci${i == cIdx ? ' on' : ''}" data-a="pick" data-i="${i}" title="Clic para seleccionar · Clic derecho para eliminar">${av(c, i)}<span class="cn"><b data-nm="${i}">${esc(c.name || 'Sin nombre')}</b><span class="mu">${fl(c, 'role') ? esc(c.a.role) + ' · ' : ''}<span data-pg="${i}">${pct(c)}</span> %</span></span></button>`).join('') + '<button class="btn g" data-a="addc">+ Personaje</button></div>';
        const c = S.chars[cIdx], h = head('Personajes', 'Una ficha completa por personaje. Responde solo lo que necesites: cada sección se puede plegar.');
        if (!c) return h + `<div class="cl">${side}<p class="mu">Aún no hay personajes. Crea el primero con el botón de la izquierda.</p></div>`;
        const P = 'chars.' + cIdx + '.', ROLES = ['Indefinido', 'Protagonista', 'Antagonista', 'Secundario', 'Mentor', 'Aliado', 'Interés romántico', 'Figurante'], GEN = ['Indefinido', 'Mujer', 'Hombre', 'No binario', 'Otro'], RK = ['Amistad', 'Familia', 'Pareja', 'Aliado', 'Mentor', 'Rival', 'Enemigo', 'Otro'];
        const sec = (k, t, body, n) => `<details class="card sec" data-sec="${k}"${(k == 'leg' ? op[k] === true : op[k] !== false) ? ' open' : ''}><summary><span>${t}</span>${n ? `<span class="mu" data-cn="${k}">${secN(c, k)} de ${n}</span>` : ''}</summary>${body}</details>`;
        const oth = S.chars.filter(x => x != c), by = oth.filter(x => (x.rel || []).some(r => r.to == c.id)).map(x => esc(x.name || 'Sin nombre') + ' (' + esc(x.rel.find(r => r.to == c.id).kind) + ')');
        const relB = oth.length ? (c.rel || []).map((r, k) => `<div class="rr"><div class="fl"><select data-k="${P}rel.${k}.to"><option value="">Elegir personaje…</option>${oth.map(o => `<option value="${esc(o.id)}"${o.id == r.to ? ' selected' : ''}>${esc(o.name || 'Sin nombre')}</option>`).join('')}</select><label>Relación con</label></div>${sel(P + 'rel.' + k + '.kind', 'Tipo', RK)}${f(P + 'rel.' + k + '.note', 'Cómo es esta relación')}<button class="btn g" data-a="delr" data-i="${k}">✕</button></div>`).join('') + '<p><button class="btn g" data-a="addr">+ Relación con otro personaje</button></p>' + (by.length ? `<p class="mu">También aparece en las relaciones de: ${by.join(', ')}</p>` : '') : '<p class="mu">Crea otro personaje para poder relacionarlos entre sí.</p>';
        const ph = `<div class="ph">${safePhoto(c.photo) ? `<img src="${safePhoto(c.photo)}" alt="">` : '<svg viewBox="0 0 24 24" width="64" height="64" fill="currentColor"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z"/></svg>'}<button class="btn g sm" data-a="addph">${safePhoto(c.photo) ? 'Cambiar foto' : 'Añadir fotografía +'}</button>${safePhoto(c.photo) ? '<button class="btn g sm" data-a="delph">Quitar</button>' : ''}<input type="file" id="pf" accept="image/*" hidden></div>`;
        const top = `<div class="card"><div class="hg"><div><div class="fl"><input data-k="${P}name" value="${esc(c.name)}" placeholder=" " style="padding-right:48px"><label>Nombre</label><input type="color" class="cdot" data-k="${P}color" value="${safeColor(c.color)}" title="Color del personaje"></div><div class="trio">${sel(P + 'a.role', 'Rol en la historia', ROLES)}${f(P + 'a.age', 'Edad')}${sel(P + 'a.gender', 'Género', GEN)}</div>${f(P + 'a.one', 'Descripción en una línea')}${f(P + 'a.long', 'Descripción extensa', 'ta')}${f(P + 'a.dream', 'Dreamcast', 'ta', 'Actores o actrices que lo interpretarían')}</div>${ph}</div></div>`;
        const freeCard = `
      <details class="card sec" data-sec="char_free"${op['char_free'] !== false ? ' open' : ''}>
        <summary>
          <span style="font-weight:700;display:flex;align-items:center;gap:8px">
            <span>📝</span> <span>Construcción libre y notas del personaje</span>
          </span>
        </summary>
        <div style="padding-top:10px">
          <p class="mu" style="font-size:13px;margin:0 0 10px">
            Espacio abierto para volcar información a granel sobre este personaje, monólogos, trasfondo, anécdotas o tu propia ficha personalizada sin tener que responder a las preguntas guiadas.
          </p>
          ${f(P + 'a.free', 'Construcción libre / Información a granel del personaje', 'ta', 'Escribe aquí libremente todo lo que quieras sobre el personaje: trasfondo, voz, anécdotas, psicología o tu propia ficha a tu manera…').replace('<textarea', '<textarea style="min-height:180px"')}
        </div>
      </details>
    `;
        const body = SECS.map(x => sec(x[0], x[1], (x[0] == 'rel' ? relB : '') + x[2].map(q => f(P + 'a.' + q[0], q[1], 'ta')).join(''), x[2].length)).join('');
        const nav = '<div class="row jn">' +
          `<button class="btn g sm" data-a="jump" data-v="char_free">📝 Libre</button>` +
          SECS.map(x => `<button class="btn g sm" data-a="jump" data-v="${x[0]}">${x[1]}</button>`).join('') +
          '</div>';
        return h + nav + `<div class="cl">${side}<div>${top}${freeCard}${body}${(c.a && c.a.legacy) ? sec('leg', 'Notas del formato anterior', f(P + 'a.legacy', 'Notas migradas', 'ta'), 0) : ''}<p><button class="btn g" data-a="delc">Eliminar personaje</button></p></div></div>`;
      },
      locs: () => head('Localizaciones', 'Una ficha por lugar. Sus nombres salen como sugerencias al escribir los encabezados de la escaleta.') + S.locs.map((l, i) => `<div class="card"><div class="row"><select data-k="locs.${i}.kind" style="width:auto">${['INT.', 'EXT.', 'INT./EXT.'].map(o => `<option${o == l.kind ? ' selected' : ''}>${o}</option>`).join('')}</select><input data-k="locs.${i}.name" value="${esc(l.name)}" placeholder="Nombre del lugar" style="flex:1"><button class="btn g" data-a="dell" data-i="${i}">✕</button></div>` + f(`locs.${i}.desc`, 'Descripción y atmósfera', 'ta') + f(`locs.${i}.note`, 'Notas de producción o escenas donde aparece', 'ta') + '</div>').join('') + '<button class="btn" data-a="addl">+ Localización</button>',
      board: () => head('Escaleta', `${S.scenes.length} escenas. Arrastra el asa o usa las flechas para reordenar.`) + `<datalist id="dl">${S.locs.filter(l => l.name).map(l => `<option value="${esc((l.kind + ' ' + l.name).toUpperCase())}">`).join('')}</datalist>` + S.scenes.map((s, i) => `<div class="card sc" data-i="${i}"><span class="hd" draggable="true" data-dr="${i}" title="Arrastrar">⠿ ${i + 1}</span><div><input list="dl" data-k="scenes.${i}.head" value="${esc(s.head)}" placeholder="INT. CAFÉ – DÍA"><textarea data-k="scenes.${i}.sum" placeholder="¿Qué ocurre y qué cambia en la escena?" style="margin-top:6px">${esc(s.sum)}</textarea></div><div class="col"><button class="btn g" data-a="up" data-i="${i}">↑</button><button class="btn g" data-a="dn" data-i="${i}">↓</button><button class="btn g" data-a="dels" data-i="${i}">✕</button></div></div>`).join('') + '<button class="btn" data-a="adds">+ Escena</button>',
      treat: () => head('Tratamiento', 'La historia completa en prosa y en presente, de principio a fin, final incluido. Poco diálogo: cuenta lo que se ve y se siente.') + f('treat', 'Tratamiento', 'ta', 'Empieza aquí…').replace('<textarea', '<textarea style="min-height:60vh"') + '<p class="row"><span class="mu" data-c="treat" data-u="w"></span><button class="btn g" data-a="skel">Añadir la escaleta como esqueleto</button></p>',
      script: () => (typeof renderScriptView === 'function' ? renderScriptView() : ''),
      notes: () => head('Notas', 'Ideas sueltas, notas de investigación y apuntes creativos para el desarrollo de tu historia.') +
        (!S.notes.length ? '<p class="mu" style="margin-bottom:16px">Aún no hay notas. Crea tu primera nota con el botón de abajo.</p>' : '') +
        S.notes.map((n, i) => `<div class="card"><div class="row"><input data-k="notes.${i}.t" value="${esc(n.t)}" placeholder="Título de la nota" style="flex:1"><button class="btn g" data-a="deln" data-i="${i}" title="Eliminar nota">✕</button></div><textarea data-k="notes.${i}.b" placeholder="Escribe aquí tu nota, idea, referencia…" style="margin-top:8px">${esc(n.b)}</textarea></div>`).join('') +
        '<button class="btn" data-a="addn">+ Nueva nota</button>',
      vers: () => head('Historial', 'Guarda instantáneas completas de tu proyecto para experimentar sin miedo y poder volver atrás.') +
        (S.collab ?
          `<div class="card" style="margin-bottom:14px;background:var(--ac-glow);border-left:3px solid var(--ac)">
        <b style="font-size:14px;color:var(--ink)">👥 Versiones colaborativas</b><br>
        <span class="mu" style="font-size:13px;display:block;margin-top:2px">
          Guarda versiones identificadas con tu nombre para que tu compañero sepa qué cambios hiciste y cuándo.
        </span>
      </div>` : '') +
        `<div class="card" style="margin-bottom:20px">
      <b style="font-size:15px;display:block;margin-bottom:4px">Guardar versión actual</b>
      <span class="mu" style="font-size:13px;display:block;margin-bottom:12px">
        Crea un punto de restauración con todo el contenido actual del proyecto (guion, personajes, escaleta, notas).
      </span>
      <div class="row">
        <input id="vl" placeholder="${S.collab ? 'Ej. Revisión ' + esc(lastWriterName || 'Rafa') + ' - Nuevas escenas' : 'Nombre de la versión, p. ej. Borrador 1, Antes de cambiar final…'}" style="flex:1">
        <button class="btn" data-a="sv">Guardar versión</button>
      </div>
    </div>` +
        '<h2>Historial de versiones</h2>' +
        (!S.vers.length ? '<p class="mu">Aún no has guardado ninguna versión de este proyecto.</p>' :
          S.vers.map((v, i) => `<div class="card row" style="align-items:center;margin-bottom:10px"><div style="flex:1"><b style="font-size:15px">${esc(v.l)}</b><br><span class="mu" style="font-size:13px">Guardada el ${esc(v.d)}</span></div><button class="btn g" data-a="rv" data-i="${i}" title="Restaurar el proyecto a esta versión">Restaurar</button><button class="btn g" data-a="delv" data-i="${i}" title="Eliminar del historial">✕</button></div>`).join('')),
      dos: () => {
        const c = S.cover || {}, P = s => `<p class="pre">${esc(s)}</p>`, L = S.locs.filter(l => l.name);
        const mode = S.worldMode === 'realistic' ? 'realistic' : 'fantasy';
        const currentTpl = WORLD_TEMPLATES[mode] || WORLD_TEMPLATES.fantasy;
        const worldEntries = currentTpl.sections.map(s => {
          const filled = s.fields.filter(([fid]) => S.world && S.world[fid] && S.world[fid].trim());
          if (!filled.length) return '';
          return `<h3>${s.title}</h3>` + filled.map(([fid, title]) => `<p class="pre"><b>${title}</b><br>${esc(S.world[fid])}</p>`).join('');
        }).filter(Boolean);
        if (S.world && S.world.free && S.world.free.trim()) {
          worldEntries.push('<h3>Construcción libre y notas del mundo</h3>' + P(S.world.free));
        }
        const worldDossierHtml = worldEntries.length ? (`<h2>Lógica del Mundo (${currentTpl.name})</h2>` + worldEntries.join('')) : '';

        return '<div class="np"><h1>Dossier</h1><p class="sub">Todo el proyecto en una vista para imprimir o consultar.</p></div>' + `<section class="dc"><div class="big">${esc(c.title || 'Sin título')}</div>` + [c.genre, c.author, c.contact, c.date].filter(Boolean).map(x => `<div class="mu">${esc(x)}</div>`).join('') + '</section>'
          + (S.tag ? `<p class="tag">«${esc(S.tag)}»</p>` : '') + (S.syn ? '<h2>Sinopsis</h2>' + P(S.syn) : '')
          + worldDossierHtml
          + (S.chars.length ? '<h2>Personajes</h2>' + S.chars.map(ch => {
            const a = ch.a || {};
            const q = (k, l) => fl(ch, k) ? `<p><b>${l}:</b> ${esc(a[k])}</p>` : '';
            const nm = id => { const o = S.chars.find(x => x.id == id); return o ? esc(o.name || 'Sin nombre') : ''; };
            const rs = (ch.rel || []).filter(r => nm(r.to));
            const meta = [a.role, a.age && 'Edad ' + a.age, a.gender].filter(x => x && x != 'Indefinido').map(esc).join(' · ');
            const intro = [['one', 'En una línea'], ['long', 'Descripción'], ['dream', 'Dreamcast']].map(x => q(x[0], x[1])).join('');
            const secs = SECS.map(x => {
              let body = x[2].map(z => q(z[0], z[1])).join('');
              if (x[0] === 'rel' && rs.length) body += rs.map(r => `<p><b>${nm(r.to)}</b> · ${esc(r.kind)}${r.note ? '<br>' + esc(r.note) : ''}</p>`).join('');
              if (!body.trim()) return '';
              const full = ['fis', 'vida', 'hist'].indexOf(x[0]) !== -1;
              return `<section class="cs-sec${full ? ' full' : ''}"><div class="cs-sec-head">${x[1]}</div><div class="cs-body">${body}</div></section>`;
            }).join('');
            const extra = (a.free ? `<section class="cs-sec full"><div class="cs-sec-head">Construcción libre y notas del personaje</div><div class="cs-body pre">${esc(a.free)}</div></section>` : '') + (fl(ch, 'legacy') ? `<section class="cs-sec full"><div class="cs-sec-head">Notas del formato anterior</div><div class="cs-body pre">${esc(a.legacy)}</div></section>` : '');
            return `<div class="card char-sheet">`
              + (safePhoto(ch.photo) ? `<img class="dph" src="${safePhoto(ch.photo)}" alt="">` : '')
              + `<div class="cs-top"><h3 class="cs-name">${esc(ch.name || 'Sin nombre')}</h3>${meta ? `<div class="cs-meta">${meta}</div>` : ''}</div>`
              + (intro ? `<div class="cs-intro">${intro}</div>` : '')
              + `<div class="cs-grid">${secs}${extra}</div></div>`;
          }).join('') : '')
          + (L.length ? '<h2>Localizaciones</h2>' + L.map(l => `<p class="pre"><b>${esc(l.kind + ' ' + l.name)}</b><br>${esc(l.desc)}</p>`).join('') : '')
          + (S.scenes.length ? '<h2>Escaleta</h2><ol>' + S.scenes.map(s => `<li><b>${esc(s.head)}</b> ${esc(s.sum)}</li>`).join('') + '</ol>' : '')
          + (S.treat ? '<h2>Tratamiento</h2>' + P(S.treat) : '');
      },
      config: () => head('Ajustes', 'Opciones generales y preferencias visuales de la aplicación.') +
        (currentId ?
          `<div class="card" style="display:flex;justify-content:space-between;align-items:center;padding:18px 20px;gap:20px;margin-bottom:14px">
        <div style="flex:1">
          <b style="font-size:16px;display:block;margin-bottom:4px">Modalidad de trabajo del proyecto</b>
          <span class="mu" style="font-size:14px;line-height:1.4;display:block">
            ${S.collab ? '👥 <b>Modo Colaborativo activo:</b> Sincronización en vivo con Google Drive, OneDrive o Dropbox para escribir a 4 manos.' : '👤 <b>Modo Individual activo:</b> Proyecto para escribir en solitario en este equipo.'}
          </span>
        </div>
        <div class="row" style="gap:6px;flex:none">
          <button class="btn sm ${S.collab ? 'g' : ''}" data-a="setmode" data-v="solo">👤 Individual</button>
          <button class="btn sm ${S.collab ? '' : 'g'}" data-a="setmode" data-v="collab">👥 Colaborativo</button>
        </div>
      </div>` :
          `<div class="card" style="display:flex;justify-content:space-between;align-items:center;padding:18px 20px;gap:20px;margin-bottom:14px">
        <div style="flex:1">
          <b style="font-size:16px;display:block;margin-bottom:4px">Modalidad de trabajo</b>
          <span class="mu" style="font-size:14px;line-height:1.4;display:block">
            Abre un proyecto para cambiar su modalidad entre Individual o Colaborativo (a 4 manos con Drive, OneDrive o Dropbox).
          </span>
        </div>
      </div>`
        ) +
        `<div class="card" style="display:flex;justify-content:space-between;align-items:center;padding:18px 20px;gap:20px;margin-bottom:14px">
      <div style="flex:1">
        <b style="font-size:16px;display:block;margin-bottom:4px">Tema de la interfaz</b>
        <span class="mu" style="font-size:14px;line-height:1.4;display:block">
          Elige entre modo claro, modo oscuro o seguir automáticamente la configuración de tu sistema operativo.
        </span>
      </div>
      <div class="row" style="gap:6px;flex:none">
        <button class="btn sm ${CFG.theme === 'light' ? '' : 'g'}" data-a="settheme" data-v="light" title="Fijar modo claro siempre">☀ Claro</button>
        <button class="btn sm ${CFG.theme === 'dark' ? '' : 'g'}" data-a="settheme" data-v="dark" title="Fijar modo oscuro siempre">🌙 Oscuro</button>
        <button class="btn sm ${(!CFG.theme || CFG.theme === 'auto') ? '' : 'g'}" data-a="settheme" data-v="auto" title="Seguir la preferencia del sistema operativo">💻 Automático</button>
      </div>
    </div>` +
        `<div class="card" style="display:flex;justify-content:space-between;align-items:center;padding:18px 20px;gap:20px">
      <div style="flex:1">
        <b style="font-size:16px;display:block;margin-bottom:4px">Recuadro de enfoque en el guion</b>
        <span class="mu" style="font-size:14px;line-height:1.4;display:block">
          Muestra un recuadro sombreado sobre la línea activa y la etiqueta del tipo de bloque (ESCENA, ACCIÓN, PERSONAJE...) mientras escribes. Si lo desactivas, la hoja se ve completamente limpia como en una máquina de escribir.
        </span>
      </div>
      <label class="switch" title="Activar / Desactivar recuadro">
        <input type="checkbox" id="cfg-focusbox" ${CFG.scriptFocusBox ? 'checked' : ''} data-a="togglefocusbox">
        <span class="slider"></span>
      </label>
    </div>` +
        `<div class="card" style="display:flex;justify-content:space-between;align-items:center;padding:18px 20px;gap:20px;margin-top:14px">
      <div style="flex:1">
        <b style="font-size:16px;display:block;margin-bottom:4px">Actualizaciones automáticas</b>
        <span class="mu" style="font-size:14px;line-height:1.4;display:block">
          Versión instalada: <b id="cfg-app-version">${appVersion ? 'v' + esc(appVersion) : '…'}</b> · Conectado con GitHub Releases.
          <span id="cfg-update-status" style="display:block;margin-top:4px;color:var(--ac);font-weight:600"></span>
        </span>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;flex:none">
        <button class="btn g sm" data-a="checkupdatebtn" style="padding:8px 14px;font-weight:600">🔍 Buscar actualizaciones</button>
        <button class="btn g sm" data-a="whatsnew" style="padding:6px 14px">📋 Ver novedades</button>
      </div>
    </div>`
    };

    return V[tab] ? V[tab]() : '';
  }

  return {
    TABS,
    PHASES,
    getPhaseForTab,
    timeAgo,
    getFieldValue,
    renderNavBar,
    renderLauncher,
    renderRefContent,
    renderTabView
  };
});
