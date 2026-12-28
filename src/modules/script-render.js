(function (root, factory) {
  const core = (typeof module !== 'undefined' && module.exports) ? require('../core.js') : root.GuionCore;
  const exportsObj = factory(core);
  if (typeof module !== 'undefined' && module.exports) module.exports = exportsObj;
  else root.GuionScriptRender = exportsObj;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (core) {
  const {
    esc,
    SCRIPT_TYPES,
    SCRIPT_TYPE_LABELS,
    formatParenthetical,
    getPlaceholderForType,
    paginateScript
  } = core;

  const PAGE_STEP = 1056 + 36; // altura de hoja + gap del contenedor

  function getScriptStats(blocks) {
    const list = blocks || [];
    const scenes = list.filter(b => b.type === 'scene').length;
    let totalWords = 0;
    list.forEach(b => {
      const t = (b.text || '').trim();
      if (t) totalWords += t.split(/\s+/).length;
    });
    const pages = Math.max(1, paginateScript(list).length);
    return { scenes, words: totalWords, pages };
  }

  function formatScriptStats(stats) {
    return `~${stats.pages} ${stats.pages === 1 ? 'pág' : 'págs'} · ${stats.scenes} escenas · ${stats.words} palabras`;
  }

  function computeBlockPageMap(scriptPages) {
    const blockPageMap = [];
    (scriptPages || []).forEach((items, p) => {
      items.forEach(item => {
        blockPageMap[item.index] = p;
      });
    });
    return blockPageMap;
  }

  function computeVisiblePageRange(totalPages, wrapTop, scrollY, innerHeight) {
    if (!totalPages || totalPages <= 0) return [0, 0];
    const first = Math.floor((scrollY - wrapTop) / PAGE_STEP) - 1;
    const span = Math.ceil((innerHeight || 800) / PAGE_STEP) + 3;
    const start = Math.max(0, Math.min(first, totalPages - 1));
    const end = Math.max(start, Math.min(totalPages - 1, first + span));
    return [start, end];
  }

  function renderPagesHtml(paginated, start = 0, end = paginated.length - 1) {
    const totalPages = paginated.length;
    return paginated.slice(start, end + 1).map((pageItems, localIdx) => {
      const pageIdx = start + localIdx;
      const pageNum = pageIdx + 1;
      const blocksHtml = pageItems.map(item => {
        const b = item.block;
        const i = item.index;
        let val = b.text || '';
        if (b.type === 'character') val = val.toUpperCase();
        else if (b.type === 'parenthetical' && val.trim()) val = formatParenthetical(val);
        return `
      <div class="sb-block sb-${b.type}" data-i="${i}" data-type="${b.type}">
        <textarea data-si="${i}" placeholder="${getPlaceholderForType(b.type)}" rows="1">${esc(val)}</textarea>
        <span class="sb-badge">${SCRIPT_TYPE_LABELS[b.type] || b.type}</span>
      </div>`;
      }).join('');

      return `
      <div class="script-page-sheet" data-page="${pageNum}">
        <div class="script-page-header">
          <span class="script-page-num">${pageNum > 1 ? pageNum + '.' : ''}</span>
        </div>
        <div class="script-page-body">
          ${blocksHtml}
        </div>
        <div class="script-page-footer">
          <span>Pág. ${pageNum} de ${totalPages}</span>
        </div>
      </div>
    `;
    }).join('');
  }

  function renderScriptWindowHtml(scriptPages, start, end) {
    const pages = scriptPages || [];
    if (!pages.length) return '';
    const before = start > 0 ? `<div class="script-page-spacer" style="height:${start * PAGE_STEP - 36}px"></div>` : '';
    const afterPages = pages.length - 1 - end;
    const after = afterPages > 0 ? `<div class="script-page-spacer" style="height:${afterPages * PAGE_STEP - 36}px"></div>` : '';
    return before + renderPagesHtml(pages, start, end) + after;
  }

  function renderScriptViewHtml({ S, curScriptBlock, scriptSplit, scriptRefTab, refContentHtml }) {
    const blocks = (S && S.script && S.script.length) ? S.script : [{ type: 'scene', text: '' }];
    const stats = getScriptStats(blocks);
    const activeBlock = blocks[curScriptBlock] || blocks[0];
    const activeType = activeBlock ? activeBlock.type : 'action';

    const pillsHtml = SCRIPT_TYPES.map(st => `
    <button class="${st[0] === activeType ? 'on' : ''}" data-a="setscripttype" data-type="${st[0]}" title="Formatear como ${st[1]} (Tab / Ctrl+1..6)">
      ${st[2]} ${st[1]}
    </button>
  `).join('');

    const refHtml = `
    <div class="ref-pane">
      <div class="ref-head">
        <b>Panel de referencia</b>
        <select class="ref-select" data-a="pickref">
          <option value="chars"${scriptRefTab === 'chars' ? ' selected' : ''}>👤 Personajes (${(S.chars || []).length})</option>
          <option value="world"${scriptRefTab === 'world' ? ' selected' : ''}>🌍 Mundo</option>
          <option value="board"${scriptRefTab === 'board' ? ' selected' : ''}>🎞 Escaleta (${(S.scenes || []).length})</option>
          <option value="treat"${scriptRefTab === 'treat' ? ' selected' : ''}>📖 Tratamiento</option>
          <option value="str"${scriptRefTab === 'str' ? ' selected' : ''}>📐 Estructura</option>
          <option value="locs"${scriptRefTab === 'locs' ? ' selected' : ''}>📍 Lugares (${(S.locs || []).length})</option>
          <option value="notes"${scriptRefTab === 'notes' ? ' selected' : ''}>💡 Notas (${(S.notes || []).length})</option>
          <option value="syn"${scriptRefTab === 'syn' ? ' selected' : ''}>📌 Sinopsis</option>
        </select>
      </div>
      <div class="ref-body">${refContentHtml || ''}</div>
    </div>
  `;

    const statsText = formatScriptStats(stats);

    const html = `
    <div class="script-wrap">
      <div class="script-toolbar">
        <div class="format-pills">
          ${pillsHtml}
        </div>
        <div class="script-tools-right">
          <div class="script-stats">
            <span>${statsText}</span>
          </div>
          <span class="script-overflow-warning" style="display:none"></span>
          ${S.scenes && S.scenes.length && blocks.length <= 1 && !blocks[0].text ? `<button class="btn g sm" data-a="importescaleta" title="Importar escenas de la escaleta">+ Importar escaleta</button>` : ''}
          <button class="btn ${scriptSplit ? '' : 'g'} sm" data-a="togglesplit" title="Mostrar u ocultar panel de referencias lateral">
            ${scriptSplit ? '✕ Cerrar panel' : '◫ Panel de referencias'}
          </button>
          <button class="btn g sm" data-a="togglescriptfs" title="Escribir a pantalla completa sin distracciones">
            ⛶ Pantalla completa
          </button>
        </div>
      </div>
      <div class="script-split-wrap${scriptSplit ? '' : ' no-split'}">
        <div class="script-pages-wrap"></div>
        ${scriptSplit ? refHtml : ''}
      </div>
    </div>
  `;

    return { html, statsText };
  }

  function renderScriptPrintHtml(S) {
    const title = S.cover?.title || 'Guion';
    const author = S.cover?.author || '';
    const contact = S.cover?.contact || '';
    const date = S.cover?.date || '';

    const titlePageHtml = `
    <div class="script-title-page" style="page-break-after:always;break-after:page;width:210mm;height:297mm;min-height:297mm;max-height:297mm;display:flex;flex-direction:column;justify-content:space-between;text-align:center;font-family:'Courier Prime',Courier,monospace;font-size:12pt;font-weight:normal;line-height:1.4;padding:60mm 25.4mm 30mm 38.1mm;box-sizing:border-box;background:#ffffff;color:#000000">
      <div></div>
      <div>
        <div style="font-size:12pt;font-weight:normal;letter-spacing:1px;text-transform:uppercase;margin:0 0 24px;color:#000">${esc(title)}</div>
        ${author ? `<div style="font-size:12pt;font-weight:normal;margin:0 0 12px;color:#000">por</div><div style="font-size:12pt;font-weight:normal;margin:0;color:#000">${esc(author)}</div>` : ''}
      </div>
      <div style="display:flex;justify-content:space-between;text-align:left;font-size:12pt;font-weight:normal;color:#000;padding:0">
        <div>${esc(contact).replace(/\n/g, '<br>')}</div>
        <div style="text-align:right">${esc(date)}</div>
      </div>
    </div>
  `;

    const blocks = S.script && S.script.length ? S.script : [{ type: 'action', text: '' }];
    const paginated = paginateScript(blocks);
    const totalPages = Math.max(1, paginated.length);

    const scriptPagesHtml = paginated.map((pageItems, pageIdx) => {
      const pageNum = pageIdx + 1;
      const blocksHtml = pageItems.map(item => {
        const b = item.block;
        const raw = b.text || '';
        const text = esc(raw);
        if (b.type === 'scene') return `<div style="font-weight:normal;text-transform:uppercase;white-space:pre-wrap;margin-top:22px;margin-bottom:8px;page-break-after:avoid">${esc(raw.toUpperCase())}</div>`;
        if (b.type === 'character') return `<div style="font-weight:normal;text-transform:uppercase;white-space:pre-wrap;margin-left:37%;width:40%;margin-top:14px;margin-bottom:0;page-break-after:avoid">${esc(raw.toUpperCase())}</div>`;
        if (b.type === 'parenthetical') return `<div style="font-weight:normal;white-space:pre-wrap;margin-left:27%;width:36%;margin-bottom:0;page-break-after:avoid">${esc(formatParenthetical(raw))}</div>`;
        if (b.type === 'dialogue') return `<div style="font-weight:normal;white-space:pre-wrap;margin-left:17%;width:62%;margin-bottom:14px">${text}</div>`;
        if (b.type === 'transition') return `<div style="font-weight:normal;text-align:right;white-space:pre-wrap;margin-left:auto;width:40%;text-transform:uppercase;margin-top:16px;margin-bottom:16px">${esc(raw.toUpperCase())}</div>`;
        return `<div style="font-weight:normal;white-space:pre-wrap;margin-bottom:12px">${text}</div>`;
      }).join('');

      return `
      <div class="script-page-sheet" style="page-break-after:${pageNum < totalPages ? 'always' : 'auto'};break-after:${pageNum < totalPages ? 'page' : 'auto'};width:210mm;height:297mm;min-height:297mm;max-height:297mm;padding:25.4mm 25.4mm 25.4mm 38.1mm;box-sizing:border-box;background:#ffffff;color:#000000;overflow:hidden">
        <div style="height:24px;display:flex;justify-content:flex-end;font-size:12pt;font-weight:normal;margin-bottom:8px">
          <span>${pageNum > 1 ? pageNum + '.' : ''}</span>
        </div>
        <div>
          ${blocksHtml}
        </div>
      </div>
    `;
    }).join('');

    return `<div class="script-print-container" style="font-family:'Courier Prime',Courier,monospace;font-size:12pt;line-height:1.25;font-weight:normal;color:#000;background:#ffffff;width:210mm;margin:0 auto">${titlePageHtml}${scriptPagesHtml}</div>`;
  }

  return {
    PAGE_STEP,
    getScriptStats,
    formatScriptStats,
    computeBlockPageMap,
    computeVisiblePageRange,
    renderPagesHtml,
    renderScriptWindowHtml,
    renderScriptViewHtml,
    renderScriptPrintHtml
  };
});
