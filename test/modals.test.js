const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const modals = require('../src/modules/modals.js');

const {
  RELEASE_NOTES,
  renderCollabCloudGuide,
  renderNewProjectModalHtml,
  renderHelpBody,
  renderHelpModalHtml,
  renderExportModalHtml,
  renderRenameModalHtml,
  renderDeleteProjectModalHtml,
  renderGlobalSearchModalHtml,
  renderWhatsNewModalHtml
} = modals;

describe('RELEASE_NOTES', () => {
  it('contains expected version keys verbatim', () => {
    assert.ok(RELEASE_NOTES['1.7.2']);
    assert.ok(RELEASE_NOTES['1.7.1']);
    assert.ok(RELEASE_NOTES['1.7.0']);
    assert.equal(Array.isArray(RELEASE_NOTES['1.7.2']), true);
    assert.equal(RELEASE_NOTES['1.7.2'].length, 6);
    assert.equal(RELEASE_NOTES['1.7.1'].length, 6);
    assert.equal(RELEASE_NOTES['1.7.0'].length, 4);
  });
});

describe('renderCollabCloudGuide', () => {
  it('renders Google Drive guide by default and for "drive"', () => {
    const htmlDrive = renderCollabCloudGuide('drive');
    const htmlDefault = renderCollabCloudGuide();
    assert.equal(htmlDrive, htmlDefault);
    assert.match(htmlDrive, /Google Drive para ordenadores/);
    assert.match(htmlDrive, /data-a="opendrivedl"/);
    assert.match(htmlDrive, /data-a="opendriveweb"/);
    assert.match(htmlDrive, /drive\.google\.com/);
    assert.match(htmlDrive, /Añadir acceso directo a Mi unidad/);
  });

  it('renders OneDrive guide for "onedrive"', () => {
    const html = renderCollabCloudGuide('onedrive');
    assert.match(html, /Microsoft OneDrive \(Integrado en Windows\)/);
    assert.match(html, /data-a="openonedriveweb"/);
    assert.match(html, /onedrive\.live\.com/);
    assert.match(html, /Agregar acceso directo a Mis archivos/);
  });

  it('renders Dropbox guide for "dropbox"', () => {
    const html = renderCollabCloudGuide('dropbox');
    assert.match(html, /Dropbox para ordenadores/);
    assert.match(html, /data-a="opendropboxdl"/);
    assert.match(html, /data-a="opendropboxweb"/);
    assert.match(html, /dropbox\.com\/install/);
    assert.match(html, /Añadir a Dropbox/);
  });
});

describe('renderNewProjectModalHtml', () => {
  it('renders project mode cards, cloud buttons, and escapes savedWriter', () => {
    const xss = '<script>alert("xss")</script>';
    const html = renderNewProjectModalHtml(xss, 'onedrive');
    assert.match(html, /id="np-title"/);
    assert.match(html, /data-a="pickmode" data-mode="solo" id="mode-solo"/);
    assert.match(html, /data-a="pickmode" data-mode="collab" id="mode-collab"/);
    assert.match(html, /class="sub-btn on" data-a="switchprojcloud" data-cloud="onedrive"/);
    assert.match(html, /class="sub-btn" data-a="switchprojcloud" data-cloud="drive"/);
    assert.match(html, /class="sub-btn" data-a="switchprojcloud" data-cloud="dropbox"/);
    assert.match(html, /Microsoft OneDrive/);
    assert.match(html, /data-a="openhelp"/);
    assert.match(html, /data-a="cancelmodal"/);
    assert.match(html, /data-a="confirmnewproj"/);
    assert.doesNotMatch(html, /<script>/);
    assert.match(html, /&lt;script&gt;alert\(&quot;xss&quot;\)&lt;\/script&gt;/);
  });

  it('handles empty/undefined savedWriter and defaults cloud to drive', () => {
    const html = renderNewProjectModalHtml('', undefined);
    assert.match(html, /id="np-w1" value=""/);
    assert.match(html, /class="sub-btn on" data-a="switchprojcloud" data-cloud="drive"/);
    assert.match(html, /Google Drive para ordenadores/);
  });
});

describe('renderHelpBody', () => {
  it('renders collab tab with active cloud button and sync description', () => {
    const html = renderHelpBody('collab', 'dropbox');
    assert.match(html, /class="sub-btn on" data-a="switchhelpcloud" data-cloud="dropbox"/);
    assert.match(html, /id="help-cloud-guide-content"/);
    assert.match(html, /Dropbox para ordenadores/);
    assert.match(html, /¿Cómo funciona la sincronización en vivo\?/);
  });

  it('renders shortcuts tab with expected sections and hotkeys', () => {
    const html = renderHelpBody('shortcuts');
    assert.match(html, /Proyecto y archivos/);
    assert.match(html, /Exportación PDF/);
    assert.match(html, /Editor de Guion Literario/);
    assert.match(html, /Ctrl \+ S/);
    assert.match(html, /Ctrl \+ F/);
    assert.match(html, /F11/);
    assert.match(html, /Shift \+ Tab/);
  });

  it('renders phases tab with "Viaje del héroe" and without "Harmon"', () => {
    const html = renderHelpBody('phases');
    assert.match(html, /1\. 📁 Proyecto/);
    assert.match(html, /2\. 💡 Desarrollo/);
    assert.match(html, /3\. 🌍 Mundo/);
    assert.match(html, /4\. ✍️ Escritura/);
    assert.match(html, /5\. 📤 Entrega/);
    assert.match(html, /Viaje del héroe/);
    assert.doesNotMatch(html, /Harmon/i);
  });

  it('returns empty string for unknown tab', () => {
    assert.equal(renderHelpBody('unknown'), '');
  });
});

describe('renderHelpModalHtml', () => {
  it('marks active tab and embeds help body', () => {
    const html = renderHelpModalHtml('phases', 'drive');
    assert.match(html, /class="modal-card wide"/);
    assert.match(html, /class="sub-btn on" data-a="switchhelptab" data-tab="phases"/);
    assert.match(html, /class="sub-btn" data-a="switchhelptab" data-tab="collab"/);
    assert.match(html, /class="sub-btn" data-a="switchhelptab" data-tab="shortcuts"/);
    assert.match(html, /id="help-content-pane"/);
    assert.match(html, /Viaje del héroe/);
    assert.doesNotMatch(html, /Harmon/i);
  });

  it('defaults to collab tab and drive cloud', () => {
    const html = renderHelpModalHtml();
    assert.match(html, /class="sub-btn on" data-a="switchhelptab" data-tab="collab"/);
    assert.match(html, /Google Drive para ordenadores/);
  });
});

describe('renderExportModalHtml', () => {
  it('renders script and dossier export options', () => {
    const html = renderExportModalHtml();
    assert.match(html, /Exportar a PDF/);
    assert.match(html, /data-a="doexportscript"/);
    assert.match(html, /data-a="doexportdossier"/);
    assert.match(html, /Solo el Guion Literario/);
    assert.match(html, /Dossier Completo de Venta/);
    assert.match(html, /data-a="cancelmodal"/);
  });
});

describe('renderRenameModalHtml', () => {
  it('renders local draft rename modal without path block', () => {
    const html = renderRenameModalHtml({ id: 'abc', title: 'Mi borrador' });
    assert.match(html, /Cambia el título de este borrador local\./);
    assert.match(html, /id="rename-title" value="Mi borrador"/);
    assert.doesNotMatch(html, /Archivo en disco actual:/);
    assert.match(html, /data-a="confirmrenameproj" data-id="abc"/);
  });

  it('renders file-backed rename modal with path block and XSS escaping', () => {
    const html = renderRenameModalHtml({
      id: 'id" onclick="x',
      title: '<b>Título</b>',
      path: 'C:\\Users\\test\\<img src=x onerror=alert(1)>.guion'
    });
    assert.match(html, /Cambia el título del proyecto y el nombre de su archivo físico en disco\./);
    assert.match(html, /Archivo en disco actual:/);
    assert.match(html, /&lt;b&gt;Título&lt;\/b&gt;/);
    assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;\.guion/);
    assert.match(html, /data-id="id&quot; onclick=&quot;x"/);
    assert.doesNotMatch(html, /<img/);
    assert.doesNotMatch(html, /<b>Título<\/b>/);
  });

  it('falls back to "Proyecto sin título" when title is missing', () => {
    const html = renderRenameModalHtml({ id: '1' });
    assert.match(html, /value="Proyecto sin título"/);
  });
});

describe('renderDeleteProjectModalHtml', () => {
  it('renders local draft delete modal', () => {
    const html = renderDeleteProjectModalHtml({ id: 'loc1', title: 'Borrador' });
    assert.match(html, /«Borrador»/);
    assert.match(html, /Borrador guardado localmente en este equipo\./);
    assert.match(html, /eliminará permanentemente del almacenamiento/);
    assert.match(html, /data-a="confirmdelproj" data-id="loc1"/);
  });

  it('renders file-backed delete modal and escapes XSS payloads', () => {
    const html = renderDeleteProjectModalHtml({
      id: 'f1"><x>',
      title: '<script>evil()</script>',
      path: 'C:\\Drive\\<svg onload=1>.guion'
    });
    assert.match(html, /«&lt;script&gt;evil\(\)&lt;\/script&gt;»/);
    assert.match(html, /&lt;svg onload=1&gt;\.guion/);
    assert.match(html, /disco de tu ordenador o carpeta sincronizada en Drive \/ Dropbox \/ OneDrive/);
    assert.match(html, /data-id="f1&quot;&gt;&lt;x&gt;"/);
    assert.doesNotMatch(html, /<script>/);
    assert.doesNotMatch(html, /<svg/);
  });

  it('falls back to "Proyecto sin título" when title is missing', () => {
    const html = renderDeleteProjectModalHtml({ id: '1' });
    assert.match(html, /«Proyecto sin título»/);
  });
});

describe('renderGlobalSearchModalHtml', () => {
  it('renders search input, results container, and shortcut hint', () => {
    const html = renderGlobalSearchModalHtml();
    assert.match(html, /Buscar en el proyecto/);
    assert.match(html, /id="gsearch"/);
    assert.match(html, /id="gresults"/);
    assert.match(html, /Ctrl \+ F para volver a abrir · Esc para cerrar/);
    assert.match(html, /data-a="cancelmodal"/);
  });
});

describe('renderWhatsNewModalHtml', () => {
  it('renders release notes for known versions and fallback for unknown version', () => {
    const html = renderWhatsNewModalHtml('1.7.2', ['1.7.2', '9.9.9']);
    assert.match(html, /Versión 1\.7\.2/);
    assert.match(html, /Corregida la desincronización de bloques al pulsar Enter/);
    assert.match(html, /Versión 9\.9\.9/);
    assert.match(html, /Cambios varios y correcciones\./);
    assert.match(html, /data-a="openreleasepage"/);
    assert.match(html, /data-a="cancelmodal"/);
  });

  it('renders fallback message when versions is empty and escapes current version', () => {
    const html = renderWhatsNewModalHtml('<img src=x>', []);
    assert.match(html, /Actualizado a la versión &lt;img src=x&gt;\. Consulta los cambios en GitHub Releases\./);
    assert.doesNotMatch(html, /<img/);
  });
});
