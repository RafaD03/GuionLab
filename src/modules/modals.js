(function (root, factory) {
  const core = (typeof module !== 'undefined' && module.exports) ? require('../core.js') : root.GuionCore;
  const exportsObj = factory(core);
  if (typeof module !== 'undefined' && module.exports) module.exports = exportsObj;
  else root.GuionModals = exportsObj;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (core) {
  const { esc } = core;

  // Notas que se muestran la primera vez que se abre una versión nueva.
  // Añade aquí un bloque cada vez que subas la versión.
  const RELEASE_NOTES = {
    '1.7.2': [
      'Corregida la desincronización de bloques al pulsar Enter en el editor de guion y mejorado el cálculo de saltos de página con líneas largas.',
      'Autocompletado mejorado en el guion: sugiere personajes escritos en el propio guion (sin ficha) y momentos del día (- DÍA, - NOCHE, etc.).',
      'Los PDF de guion y dossier ahora conservan los saltos de línea manuales y la portada del dossier tiene margen interior limpio.',
      'Búsqueda global (Ctrl + F) con nombres legibles en español y salto automático a la plantilla de estructura correspondiente.',
      'Modo pantalla completa del guion conectado a F11, etiquetas de bloque en español y diálogo de cierre solo cuando hay cambios sin guardar.',
      'Instancia única, apertura directa de archivos .guion, sincronización de archivos mejorada y paquetes de Linux y macOS corregidos.'
    ],
    '1.7.1': [
      'Navegación reorganizada en cinco fases: Proyecto, Desarrollo, Mundo, Escritura y Entrega.',
      'Las biografías del dossier y del PDF ahora tienen aspecto de ficha de personaje.',
      'Autocompletado de localizaciones y personajes mientras escribes el guion.',
      'Búsqueda global con Ctrl + F en todo el proyecto.',
      'Corregido el fondo oscuro en la exportación PDF.',
      'Preparada la actualización automática también para Linux mediante AppImage.'
    ],
    '1.7.0': [
      'Bordes rectos en toda la interfaz.',
      'Paginación bajo demanda: solo se dibujan las páginas visibles, ideal para guiones largos.',
      'Historial de versiones comprimido, con aviso si una hoja se desborda.',
      'Escritura atómica de archivos y varias correcciones de estabilidad.'
    ]
  };

  function renderCollabCloudGuide(cloud) {
    if (cloud === 'onedrive') {
      return `
      <div style="background:rgba(0,120,212,0.08);border:1px solid rgba(0,120,212,0.25);border-radius:3px;padding:12px 14px;margin-bottom:14px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:6px">
          <b style="font-size:13px;color:var(--ink);display:flex;align-items:center;gap:6px">
            <span>🟦</span> Microsoft OneDrive (Integrado en Windows)
          </b>
          <button class="btn sm" data-a="openonedriveweb" style="padding:4px 10px;font-size:12px;background:#0078d4;border-color:#0078d4;color:#fff" title="Abrir OneDrive web">
            Abrir OneDrive web ↗
          </button>
        </div>
        <span class="mu" style="font-size:12px;line-height:1.45;display:block">
          OneDrive viene preinstalado en Windows. Solo necesitas haber iniciado sesión con tu cuenta de Microsoft en el PC.
          <br><span style="font-size:11px;opacity:0.85">Web oficial: <a href="https://onedrive.live.com" data-a="openonedriveweb" style="color:inherit;text-decoration:underline">onedrive.live.com</a></span>
        </span>
      </div>

      <div style="background:var(--sf);border:1px solid var(--ln);border-radius:3px;padding:12px 14px;margin-bottom:14px">
        <b style="font-size:12px;color:var(--ink);display:block;margin-bottom:8px">📖 Pasos para colaborar con OneDrive:</b>
        <div style="display:flex;flex-direction:column;gap:10px;font-size:12px;color:var(--mu);line-height:1.55">
          <div>
            <b style="color:var(--ink)">1️⃣ Si tú creas el proyecto:</b>
            <ol style="margin:2px 0 0;padding-left:18px">
              <li>Pulsa <b>Crear proyecto</b> y guarda con <kbd>Ctrl + S</kbd>. GuionLab te sugerirá tu carpeta de <b>OneDrive</b>.</li>
              <li>Haz clic derecho sobre esa carpeta en tu explorador o en <a href="https://onedrive.live.com" data-a="openonedriveweb" style="color:var(--ac);text-decoration:underline">onedrive.live.com</a> y dale a <b>Compartir</b> con el correo de tu compañero (con permiso de <b>Edición</b>).</li>
            </ol>
          </div>
          <div style="border-top:1px solid var(--ln);padding-top:8px">
            <b style="color:var(--ink)">⭐ 2️⃣ Si tu compañero lo ha creado y te lo comparte (¡Paso imprescindible!):</b>
            <ol style="margin:2px 0 0;padding-left:18px">
              <li>Abre tu navegador, entra en <a href="https://onedrive.live.com" data-a="openonedriveweb" style="color:var(--ac);text-decoration:underline">onedrive.live.com</a> y ve a la sección <b>«Compartido»</b> (Shared).</li>
              <li>Selecciona la carpeta compartida y haz clic arriba en <b>«Agregar acceso directo a Mis archivos»</b>.<br>
                <i style="color:var(--ink);font-size:11px">⚠️ Este paso hace que OneDrive de Windows descargue la carpeta a tu disco duro.</i>
              </li>
              <li>En GuionLab pulsa <b>«Abrir archivo…»</b> (<kbd>Ctrl + O</kbd>), navega a tu carpeta de OneDrive y abre el <code>.guion</code>.</li>
            </ol>
          </div>
        </div>
      </div>
    `;
    }

    if (cloud === 'dropbox') {
      return `
      <div style="background:rgba(0,97,254,0.08);border:1px solid rgba(0,97,254,0.25);border-radius:3px;padding:12px 14px;margin-bottom:14px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:6px">
          <b style="font-size:13px;color:var(--ink);display:flex;align-items:center;gap:6px">
            <span>📦</span> Dropbox para ordenadores
          </b>
          <button class="btn sm" data-a="opendropboxdl" style="padding:4px 10px;font-size:12px;background:#0061fe;border-color:#0061fe;color:#fff" title="Abrir página oficial de descarga">
            Descargar Dropbox ↗
          </button>
        </div>
        <span class="mu" style="font-size:12px;line-height:1.45;display:block">
          Ambos guionistas necesitáis tener instalada la aplicación oficial de Dropbox en vuestros ordenadores.
          <br><span style="font-size:11px;opacity:0.85">Enlace oficial seguro: <a href="https://www.dropbox.com/install" data-a="opendropboxdl" style="color:inherit;text-decoration:underline">dropbox.com/install</a></span>
        </span>
      </div>

      <div style="background:var(--sf);border:1px solid var(--ln);border-radius:3px;padding:12px 14px;margin-bottom:14px">
        <b style="font-size:12px;color:var(--ink);display:block;margin-bottom:8px">📖 Pasos para colaborar con Dropbox:</b>
        <div style="display:flex;flex-direction:column;gap:10px;font-size:12px;color:var(--mu);line-height:1.55">
          <div>
            <b style="color:var(--ink)">1️⃣ Si tú creas el proyecto:</b>
            <ol style="margin:2px 0 0;padding-left:18px">
              <li>Pulsa <b>Crear proyecto</b> y guarda con <kbd>Ctrl + S</kbd> dentro de tu carpeta de <b>Dropbox</b>.</li>
              <li>Haz clic derecho sobre la carpeta en el Explorador o en <a href="https://dropbox.com" data-a="opendropboxweb" style="color:var(--ac);text-decoration:underline">dropbox.com</a> y dale a <b>Compartir</b> con tu compañero (permiso «Puede editar»).</li>
            </ol>
          </div>
          <div style="border-top:1px solid var(--ln);padding-top:8px">
            <b style="color:var(--ink)">⭐ 2️⃣ Si tu compañero lo ha creado y te lo comparte:</b>
            <ol style="margin:2px 0 0;padding-left:18px">
              <li>Abre la invitación en tu correo o en <a href="https://dropbox.com" data-a="opendropboxweb" style="color:var(--ac);text-decoration:underline">dropbox.com</a> y pulsa <b>«Añadir a Dropbox»</b>.</li>
              <li>Dropbox sincronizará automáticamente la carpeta en tu disco local (<code>C:\\Usuarios\\...\\Dropbox</code>).</li>
              <li>En GuionLab pulsa <b>«Abrir archivo…»</b> (<kbd>Ctrl + O</kbd>), navega a tu carpeta de Dropbox y abre el <code>.guion</code>.</li>
            </ol>
          </div>
        </div>
      </div>
    `;
    }

    // Google Drive
    return `
    <div style="background:var(--ac-glow);border:1px solid var(--ac);border-radius:3px;padding:12px 14px;margin-bottom:14px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:6px">
        <b style="font-size:13px;color:var(--ink);display:flex;align-items:center;gap:6px">
          <span>☁️</span> Google Drive para ordenadores
        </b>
        <button class="btn sm" data-a="opendrivedl" style="padding:4px 10px;font-size:12px" title="Abrir página oficial de descarga">
          Descargar Google Drive ↗
        </button>
      </div>
      <span class="mu" style="font-size:12px;line-height:1.45;display:block">
        Para sincronizar automáticamente y sin líos, ambos guionistas necesitáis tener instalada la aplicación oficial de Google Drive en el ordenador.
        <br><span style="font-size:11px;opacity:0.85">Enlace oficial seguro: <a href="https://www.google.com/drive/download/" data-a="opendrivedl" style="color:inherit;text-decoration:underline">google.com/drive/download</a></span>
      </span>
    </div>

    <div style="background:var(--sf);border:1px solid var(--ln);border-radius:3px;padding:12px 14px;margin-bottom:14px">
      <b style="font-size:12px;color:var(--ink);display:block;margin-bottom:8px">📖 Pasos para colaborar con Google Drive:</b>
      <div style="display:flex;flex-direction:column;gap:10px;font-size:12px;color:var(--mu);line-height:1.55">
        <div>
          <b style="color:var(--ink)">1️⃣ Si tú creas el proyecto:</b>
          <ol style="margin:2px 0 0;padding-left:18px">
            <li>Pulsa <b>Crear proyecto</b> y guarda con <kbd>Ctrl + S</kbd>. GuionLab te recomendará tu carpeta de <b>Google Drive</b>.</li>
            <li>Entra en Google Drive y comparte la carpeta del guion con el correo de tu compañero (como <b>Editor</b>).</li>
          </ol>
        </div>
        <div style="border-top:1px solid var(--ln);padding-top:8px">
          <b style="color:var(--ink)">⭐ 2️⃣ Si tu compañero ya lo ha creado y te lo ha compartido (¡Paso imprescindible!):</b>
          <ol style="margin:2px 0 0;padding-left:18px">
            <li>Entra en <a href="https://drive.google.com" data-a="opendriveweb" style="color:var(--ac);text-decoration:underline">drive.google.com</a> y ve a <b>«Compartido conmigo»</b>.</li>
            <li>Haz <b>clic derecho sobre la carpeta</b> y selecciona <b>«Añadir acceso directo a Mi unidad»</b> (imprescindible para que se descargue a tu disco duro).</li>
            <li>¡Listo! Cierra esta ventana y en GuionLab pulsa <b>«Abrir archivo…»</b> (<kbd>Ctrl + O</kbd>) para abrir el <code>.guion</code> desde tu carpeta de Google Drive.</li>
          </ol>
        </div>
      </div>
    </div>
  `;
  }

  function renderNewProjectModalHtml(savedWriter, currentNewProjCloud = 'drive') {
    return `
    <div class="modal-card">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">
        <h2 style="margin:0">Nuevo proyecto</h2>
        <button class="btn g sm" data-a="cancelmodal" style="padding:4px 8px;font-size:13px">✕</button>
      </div>
      <p class="sub">Elige cómo vas a escribir tu guion para configurar el entorno de trabajo.</p>

      <div class="fl" style="margin-bottom:18px">
        <input id="np-title" value="Nuevo proyecto" placeholder="Título provisional">
        <label>Título del proyecto</label>
      </div>

      <b style="display:block;font-size:12px;margin-bottom:8px" class="mu">MODALIDAD DE TRABAJO</b>
      <div class="mode-cards">
        <div class="mode-card selected" data-a="pickmode" data-mode="solo" id="mode-solo">
          <span class="mode-card-icon">👤</span>
          <span class="mode-card-title">Individual</span>
          <span class="mode-card-desc">Escribirás tú solo. Se guardará por defecto en Documentos/GuionLab.</span>
        </div>
        <div class="mode-card" data-a="pickmode" data-mode="collab" id="mode-collab">
          <span class="mode-card-icon">👥</span>
          <span class="mode-card-title">Colaborativo</span>
          <span class="mode-card-desc">Para 2 personas. Compatible con Google Drive, OneDrive y Dropbox.</span>
        </div>
      </div>

      <div id="collab-fields" style="display:none;background:var(--bg);border:1px solid var(--ln);border-radius:3px;padding:16px;margin-bottom:18px">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;gap:8px;flex-wrap:wrap">
          <b style="font-size:11px;color:var(--mu)">ELIGE TU SERVICIO EN LA NUBE:</b>
          <div style="display:flex;gap:4px">
            <button class="sub-btn${currentNewProjCloud === 'drive' ? ' on' : ''}" data-a="switchprojcloud" data-cloud="drive" style="padding:3px 10px;font-size:11px">☁️ Google Drive</button>
            <button class="sub-btn${currentNewProjCloud === 'onedrive' ? ' on' : ''}" data-a="switchprojcloud" data-cloud="onedrive" style="padding:3px 10px;font-size:11px">🟦 OneDrive</button>
            <button class="sub-btn${currentNewProjCloud === 'dropbox' ? ' on' : ''}" data-a="switchprojcloud" data-cloud="dropbox" style="padding:3px 10px;font-size:11px">📦 Dropbox</button>
          </div>
        </div>

        <div id="collab-cloud-guide-container">
          ${renderCollabCloudGuide(currentNewProjCloud)}
        </div>

        <div style="margin-top:2px;margin-bottom:14px;font-size:11px;color:var(--mu);text-align:right">
          <span>💡 Consulta la guía completa en </span><a href="#" data-a="openhelp" style="color:var(--ac);font-weight:600;text-decoration:underline">❓ Ayuda</a><span> en cualquier momento.</span>
        </div>

        <div class="fl" style="margin-bottom:12px">
          <input id="np-w1" value="${esc(savedWriter)}" placeholder="Ej. Rafa">
          <label>Tu nombre o firma</label>
        </div>
        <div class="fl">
          <input id="np-w2" placeholder="Ej. Carlos (opcional)">
          <label>Nombre de tu co-guionista</label>
        </div>
      </div>

      <div class="row" style="justify-content:flex-end;gap:10px;margin-top:20px">
        <button class="btn g" data-a="cancelmodal">Cancelar</button>
        <button class="btn" data-a="confirmnewproj">Crear proyecto</button>
      </div>
    </div>
  `;
  }

  function renderHelpBody(helpTab, currentHelpCloud = 'drive') {
    if (helpTab === 'collab') {
      return `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;gap:8px;background:var(--bg);padding:8px 12px;border-radius:3px;border:1px solid var(--ln);flex-wrap:wrap">
        <b style="font-size:12px;color:var(--ink)">Elige tu servicio de almacenamiento en la nube:</b>
        <div style="display:flex;gap:6px">
          <button class="sub-btn${currentHelpCloud === 'drive' ? ' on' : ''}" data-a="switchhelpcloud" data-cloud="drive">☁️ Google Drive</button>
          <button class="sub-btn${currentHelpCloud === 'onedrive' ? ' on' : ''}" data-a="switchhelpcloud" data-cloud="onedrive">🟦 OneDrive</button>
          <button class="sub-btn${currentHelpCloud === 'dropbox' ? ' on' : ''}" data-a="switchhelpcloud" data-cloud="dropbox">📦 Dropbox</button>
        </div>
      </div>

      <div id="help-cloud-guide-content">
        ${renderCollabCloudGuide(currentHelpCloud)}
      </div>

      <div style="background:var(--bg);border:1px solid var(--ln);border-radius:3px;padding:14px;margin-top:12px">
        <b style="color:var(--ink);font-size:13px;display:block;margin-bottom:6px">🔄 ¿Cómo funciona la sincronización en vivo?</b>
        <p style="margin:0;font-size:12px;color:var(--mu);line-height:1.6">
          Funciona exactamente igual con <b>Google Drive</b>, <b>OneDrive</b> o <b>Dropbox</b>: cada vez que cualquiera de los dos guarda (<kbd>Ctrl + S</kbd>), GuionLab detecta el cambio en el archivo compartido en menos de 1 segundo y muestra un aviso amarillo arriba:
          <i>«Cambios detectados en el archivo compartido»</i>.<br>
          Al pulsar <b>«Recargar cambios ahora»</b>, GuionLab guarda automáticamente una copia de seguridad en tu pestaña de <b>Historial</b> y recarga la pantalla con el texto más nuevo de tu compañero. ¡Cero riesgos de perder trabajo!
        </p>
      </div>
    `;
    } else if (helpTab === 'shortcuts') {
      return `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        <div style="background:var(--bg);border:1px solid var(--ln);border-radius:3px;padding:12px 14px">
          <b style="color:var(--ink);font-size:13px;display:block;margin-bottom:8px">📁 Proyecto y archivos</b>
          <table style="width:100%;font-size:12px;line-height:1.8;color:var(--mu)">
            <tr><td><kbd>Ctrl + S</kbd></td><td>Guardar cambios</td></tr>
            <tr><td><kbd>Ctrl + Shift + S</kbd></td><td>Guardar como…</td></tr>
            <tr><td><kbd>Ctrl + N</kbd></td><td>Nuevo proyecto</td></tr>
            <tr><td><kbd>Ctrl + O</kbd></td><td>Abrir archivo .guion</td></tr>
            <tr><td><kbd>Ctrl + Shift + H</kbd></td><td>Mis proyectos</td></tr>
            <tr><td><kbd>Ctrl + F</kbd></td><td>Buscar en todo el proyecto</td></tr>
            <tr><td><kbd>F1</kbd></td><td>Abrir esta ayuda</td></tr>
          </table>
        </div>

        <div style="background:var(--bg);border:1px solid var(--ln);border-radius:3px;padding:12px 14px">
          <b style="color:var(--ink);font-size:13px;display:block;margin-bottom:8px">📄 Exportación PDF</b>
          <table style="width:100%;font-size:12px;line-height:1.8;color:var(--mu)">
            <tr><td><kbd>Ctrl + Shift + P</kbd></td><td>Exportar Guion literario PDF</td></tr>
            <tr><td><kbd>Ctrl + P</kbd></td><td>Exportar Dossier completo PDF</td></tr>
            <tr><td><kbd>F11</kbd></td><td>Modo pantalla completa</td></tr>
            <tr><td><kbd>Esc</kbd></td><td>Salir de pantalla completa / Cerrar ayuda</td></tr>
          </table>
        </div>
      </div>

      <div style="background:var(--bg);border:1px solid var(--ln);border-radius:3px;padding:12px 14px;margin-top:12px">
        <b style="color:var(--ink);font-size:13px;display:block;margin-bottom:8px">✍️ Editor de Guion Literario</b>
        <table style="width:100%;font-size:12px;line-height:1.8;color:var(--mu)">
          <tr><td style="width:140px"><kbd>Tab</kbd></td><td>Ciclar tipo de bloque (Escena ➔ Acción ➔ Personaje ➔ Diálogo ➔ Acotación ➔ Transición)</td></tr>
          <tr><td><kbd>Shift + Tab</kbd></td><td>Ciclar tipo de bloque hacia atrás</td></tr>
          <tr><td><kbd>Ctrl + 1</kbd> a <kbd>6</kbd></td><td>Asignar tipo directo: 1 Escena, 2 Acción, 3 Personaje, 4 Diálogo, 5 Acotación, 6 Transición</td></tr>
          <tr><td><kbd>Enter</kbd> tras Personaje</td><td>Crea automáticamente el bloque de Diálogo debajo</td></tr>
          <tr><td><kbd>Enter</kbd> dos veces</td><td>Termina el diálogo y crea un nuevo bloque de Acción</td></tr>
        </table>
      </div>
    `;
    } else if (helpTab === 'phases') {
      return `
      <div style="display:flex;flex-direction:column;gap:10px">
        <div style="background:var(--bg);border:1px solid var(--ln);border-radius:3px;padding:10px 14px">
          <b style="color:var(--ink);font-size:13px">1. 📁 Proyecto (Portada, Historial, Ajustes)</b>
          <p style="margin:2px 0 0;font-size:12px;color:var(--mu)">Datos de portada, instantáneas de respaldo y ajustes del proyecto (individual o colaborativo). Los ajustes globales siguen en la cabecera.</p>
        </div>
        <div style="background:var(--bg);border:1px solid var(--ln);border-radius:3px;padding:10px 14px">
          <b style="color:var(--ink);font-size:13px">2. 💡 Desarrollo (Sinopsis, Estructura, Notas)</b>
          <p style="margin:2px 0 0;font-size:12px;color:var(--mu)">Define el título, logline, sinopsis completa, la estructura dramática (Tres actos, Save the Cat o Viaje del héroe) y tus notas de desarrollo.</p>
        </div>
        <div style="background:var(--bg);border:1px solid var(--ln);border-radius:3px;padding:10px 14px">
          <b style="color:var(--ink);font-size:13px">3. 🌍 Mundo (Lógica del mundo, Personajes, Localizaciones)</b>
          <p style="margin:2px 0 0;font-size:12px;color:var(--mu)">Worldbuilding completo (geografía, sociedad, política, economía, magia y tecnología), fichas tridimensionales de personajes y catálogo de lugares.</p>
        </div>
        <div style="background:var(--bg);border:1px solid var(--ln);border-radius:3px;padding:10px 14px">
          <b style="color:var(--ink);font-size:13px">4. ✍️ Escritura (Escaleta, Tratamiento, Guion)</b>
          <p style="margin:2px 0 0;font-size:12px;color:var(--mu)">Secuencia cada escena en tarjetas reordenables, desarróllala en prosa y escribe el guion con formato profesional estándar.</p>
        </div>
        <div style="background:var(--bg);border:1px solid var(--ln);border-radius:3px;padding:10px 14px">
          <b style="color:var(--ink);font-size:13px">5. 📤 Entrega (Dossier)</b>
          <p style="margin:2px 0 0;font-size:12px;color:var(--mu)">Consulta el dossier de venta completo (incluyendo el mundo) y expórtalo en PDF desde el botón «Exportar».</p>
        </div>
      </div>
    `;
    }
    return '';
  }

  function renderHelpModalHtml(currentHelpTab = 'collab', currentHelpCloud = 'drive') {
    const tab = currentHelpTab || 'collab';
    const cloud = currentHelpCloud || 'drive';
    return `
    <div class="modal-card wide">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px">
        <div>
          <h2 style="margin:0;font-size:20px;display:flex;align-items:center;gap:8px">
            <span>❓</span> Ayuda y Guía de GuionLab
          </h2>
          <p class="sub" style="margin:2px 0 0;font-size:13px">Todo lo que necesitas saber para escribir individualmente o a 4 manos.</p>
        </div>
        <button class="btn g sm" data-a="cancelmodal" style="padding:6px 10px;font-size:14px;line-height:1">✕</button>
      </div>

      <div style="display:flex;gap:6px;margin-bottom:16px;border-bottom:1px solid var(--ln);padding-bottom:10px">
        <button class="sub-btn${tab === 'collab' ? ' on' : ''}" data-a="switchhelptab" data-tab="collab">
          👥 Modo Colaborativo
        </button>
        <button class="sub-btn${tab === 'shortcuts' ? ' on' : ''}" data-a="switchhelptab" data-tab="shortcuts">
          ⌨️ Atajos de teclado
        </button>
        <button class="sub-btn${tab === 'phases' ? ' on' : ''}" data-a="switchhelptab" data-tab="phases">
          🎬 Fases de escritura
        </button>
      </div>

      <div id="help-content-pane">
        ${renderHelpBody(tab, cloud)}
      </div>

      <div class="row" style="justify-content:flex-end;margin-top:20px">
        <button class="btn" data-a="cancelmodal">Cerrar ayuda</button>
      </div>
    </div>
  `;
  }

  function renderExportModalHtml() {
    return `
    <div class="modal-card" style="max-width:560px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px">
        <div>
          <h2 style="margin:0;font-size:20px;display:flex;align-items:center;gap:8px">
            <span>📤</span> Exportar a PDF
          </h2>
          <p class="sub" style="margin:2px 0 0;font-size:13px">Elige qué documento deseas generar:</p>
        </div>
        <button class="btn g sm" data-a="cancelmodal" style="padding:6px 10px;font-size:14px;line-height:1">✕</button>
      </div>

      <div style="display:flex;flex-direction:column;gap:12px;margin:18px 0">
        <div class="export-opt-card" data-a="doexportscript">
          <div style="font-size:32px;flex:none">✍️</div>
          <div style="flex:1">
            <b style="font-size:15px;color:var(--ink);display:block;margin-bottom:3px">Solo el Guion Literario</b>
            <span class="mu" style="font-size:12.5px;line-height:1.45;display:block">
              Guion en formato estándar de la industria (Courier Prime 12pt, márgenes profesionales, números de página y portada).
            </span>
          </div>
          <button class="btn sm" data-a="doexportscript" style="flex:none">Exportar Guion →</button>
        </div>

        <div class="export-opt-card" data-a="doexportdossier">
          <div style="font-size:32px;flex:none">📋</div>
          <div style="flex:1">
            <b style="font-size:15px;color:var(--ink);display:block;margin-bottom:3px">Dossier Completo de Venta</b>
            <span class="mu" style="font-size:12.5px;line-height:1.45;display:block">
              Dossier completo (portada, logline, sinopsis, la lógica del mundo, personajes, localizaciones, escaleta y tratamiento).
            </span>
          </div>
          <button class="btn g sm" data-a="doexportdossier" style="flex:none">Exportar Dossier →</button>
        </div>
      </div>

      <div class="row" style="justify-content:flex-end;margin-top:10px">
        <button class="btn g" data-a="cancelmodal">Cancelar</button>
      </div>
    </div>
  `;
  }

  function renderRenameModalHtml(item) {
    const currentTitle = item.title || 'Proyecto sin título';
    const hasPath = !!item.path;

    return `
    <div class="modal-card">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
        <h2 style="margin:0;font-size:18px">✏️ Renombrar proyecto</h2>
        <button class="btn g sm" data-a="cancelmodal" style="padding:4px 8px;font-size:13px">✕</button>
      </div>
      <p class="sub" style="margin-bottom:14px">
        ${hasPath ? 'Cambia el título del proyecto y el nombre de su archivo físico en disco.' : 'Cambia el título de este borrador local.'}
      </p>

      <div class="fl" style="margin-bottom:14px">
        <input id="rename-title" value="${esc(currentTitle)}" placeholder="Nuevo título del proyecto">
        <label>Título del proyecto</label>
      </div>

      ${hasPath ? `
        <div style="background:var(--bg);border:1px solid var(--ln);border-radius:3px;padding:10px 12px;margin-bottom:18px;font-size:12px">
          <span style="color:var(--mu);display:block;margin-bottom:2px">Archivo en disco actual:</span>
          <code style="word-break:break-all;color:var(--ink)">${esc(item.path)}</code>
        </div>
      ` : ''}

      <div class="row" style="justify-content:flex-end;gap:10px">
        <button class="btn g" data-a="cancelmodal">Cancelar</button>
        <button class="btn" data-a="confirmrenameproj" data-id="${esc(item.id)}">Renombrar</button>
      </div>
    </div>
  `;
  }

  function renderDeleteProjectModalHtml(item) {
    const title = item.title || 'Proyecto sin título';
    const hasPath = !!item.path;

    return `
    <div class="modal-card" style="max-width:520px">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">
        <div style="display:flex;align-items:center;gap:12px">
          <div style="width:42px;height:42px;border-radius:3px;background:rgba(224,86,74,0.15);border:1px solid rgba(224,86,74,0.35);display:flex;align-items:center;justify-content:center;font-size:22px;flex:none">
            🗑️
          </div>
          <div>
            <h2 style="margin:0;font-size:18px;color:var(--ink)">Eliminar proyecto</h2>
            <span class="mu" style="font-size:13px">Aviso de eliminación del almacenamiento</span>
          </div>
        </div>
        <button class="btn g sm" data-a="cancelmodal" style="padding:4px 8px;font-size:13px">✕</button>
      </div>

      <div style="background:var(--bg);border:1px solid var(--ln);border-radius:3px;padding:12px 16px;margin-bottom:14px">
        <b style="font-size:16px;color:var(--ink);display:block;margin-bottom:3px">«${esc(title)}»</b>
        ${hasPath ? `
          <div style="font-size:12px;color:var(--mu);font-family:monospace;word-break:break-all">
            📁 ${esc(item.path)}
          </div>
        ` : `
          <div style="font-size:13px;color:var(--mu)">
            📝 Borrador guardado localmente en este equipo.
          </div>
        `}
      </div>

      <div style="background:rgba(224,86,74,0.08);border-left:3px solid #e0564a;border-radius:3px;padding:12px 14px;margin-bottom:20px;font-size:13px;line-height:1.5;color:var(--ink)">
        <b>⚠️ ¿Estás seguro de que quieres continuar?</b><br>
        ${hasPath ?
          'Si confirmas, el archivo se <b>eliminará de tu almacenamiento</b> (disco de tu ordenador o carpeta sincronizada en Drive / Dropbox / OneDrive) y desaparecerá de la lista de GuionLab.' :
          'Si confirmas, este borrador local se <b>eliminará permanentemente del almacenamiento</b> de tu equipo.'}
      </div>

      <div style="display:flex;justify-content:flex-end;gap:10px">
        <button class="btn g" data-a="cancelmodal">Cancelar</button>
        <button class="btn" data-a="confirmdelproj" data-id="${esc(item.id)}" style="background:#e0564a;border-color:#e0564a;color:#fff">
          Sí, eliminar del almacenamiento
        </button>
      </div>
    </div>
  `;
  }

  function renderGlobalSearchModalHtml() {
    return `
    <div class="modal-card wide">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px">
        <h2 style="margin:0;font-size:19px">🔍 Buscar en el proyecto</h2>
        <button class="btn g sm" data-a="cancelmodal" style="padding:5px 9px">✕</button>
      </div>
      <input id="gsearch" placeholder="Buscar en personajes, mundo, escaleta, guion…" autocomplete="off">
      <div id="gresults"></div>
      <p class="mu" style="font-size:12px;margin:10px 0 0">Ctrl + F para volver a abrir · Esc para cerrar</p>
    </div>`;
  }

  function renderWhatsNewModalHtml(current, versions) {
    const html = versions && versions.length ? versions.map(v => {
      const notes = RELEASE_NOTES[v] || ['Cambios varios y correcciones.'];
      return `<h3 style="font-size:15px;margin:16px 0 4px;color:var(--ac)">Versión ${esc(v)}</h3><ul style="margin:0;padding-left:20px;color:var(--ink);font-size:13.5px;line-height:1.6">${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>`;
    }).join('') : `<ul style="margin:0;padding-left:20px"><li>Actualizado a la versión ${esc(current)}. Consulta los cambios en GitHub Releases.</li></ul>`;

    return `
    <div class="modal-card wide">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px">
        <div>
          <h2 style="margin:0;font-size:20px">🎉 Novedades de GuionLab</h2>
          <p class="sub" style="margin:2px 0 0">Ahora tienes la versión <b>${esc(current)}</b>. Esto es lo que ha cambiado.</p>
        </div>
        <button class="btn g sm" data-a="cancelmodal" style="padding:5px 9px">✕</button>
      </div>
      <div style="margin-top:6px">${html}</div>
      <div class="row" style="justify-content:flex-end;gap:8px;margin-top:20px">
        <button class="btn g" data-a="openreleasepage">Ver en GitHub ↗</button>
        <button class="btn" data-a="cancelmodal">Entendido</button>
      </div>
    </div>`;
  }

  return {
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
  };
});
