# GuionLab Studio — contexto del proyecto

Aplicación de escritorio para guionistas, en **español**, construida con **Electron 45 + HTML/CSS/JS sin framework**. Versión actual: **1.7.2**. Repositorio: `RafaD03/GuionLab` (rama `main`).

## Arquitectura

| Archivo | Papel |
|---|---|
| `main.js` | Proceso principal: instancia única, ventana, menú nativo, IPC (`file:*`, `app:*`, `pdf:export`, `snapshot:*Sync`, `app:version`, `app:setFullScreen`), `fs.watch` sobre el directorio padre para sincronización colaborativa, `open-file` (macOS), autoUpdater con GitHub Releases. Usa helpers puros de `src/main-utils.js`. |
| `src/main-utils.js` | Utilidades puras del proceso principal: sanitización de nombres (`safeFileName`), validación de rutas `.guion`/`.json`, extracción de argumentos y escritura atómica (`writeProjectFileAtomic`). |
| `preload.js` | `contextBridge.exposeInMainWorld('api', ...)`: única superficie entre renderer y main. `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. |
| `src/index.html` | Esqueleto HTML de la interfaz (~50 líneas). Carga `styles.css`, `core.js`, `modules/*.js` y `app.js`. |
| `src/styles.css` | Toda la hoja de estilos (temas claro/oscuro, editor de guion, `@media print` y fichas de personaje). |
| `src/core.js` | Módulo universal (navegador + Node): constantes de dominio (`TPL`, `SECS`, `WORLD_TEMPLATES`), `norm()`, paginación, búsqueda global y autocompletado. |
| `src/modules/storage.js` | Claves de `localStorage`, gestión de proyectos recientes, migración legacy y compresión/presupuesto de snapshots (`SNAPSHOT_BUDGET = 3 MB`). |
| `src/modules/modals.js` | `RELEASE_NOTES` y plantillas HTML puras para todos los modales (nuevo proyecto, ayuda, guías de nube, exportar, renombrar, eliminar, búsqueda global, novedades). |
| `src/modules/views.js` | `TABS`, `PHASES`, barra de navegación, launcher, panel de referencia y renderizadores de pestañas (`cover`, `syn`, `str`, `world`, `chars`, `locs`, `board`, `treat`, `notes`, `vers`, `dos`, `config`). |
| `src/modules/script-render.js` | Estadísticas de guion, paginación virtualizada (`PAGE_STEP`, spacers), renderizado de páginas del editor y HTML imprimible de `fPdfScript()`. |
| `src/app.js` | Orquestación de interfaz, estado `S`, `persist()`/`save()`, `A` (acciones delegadas), eventos de teclado/arrastre y ciclo de vida IPC. |
| `test/*.test.js` | Suite de pruebas unitarias con `node --test` (0 dependencias) cubriendo `core`, `storage`, `modals`, `views`, `script-render` y `main-utils`. |
| `scripts/build-linux-packages.js` | Genera `.deb` y paquete universal `.tar.gz` a partir de `dist/linux-unpacked`; depende de `tar`. |
| `scripts/generate-long-script.js` | Generador de `.guion` sintético para pruebas de rendimiento (`npm run gen:long -- 300`). |
| `.github/workflows/release.yml` | Al empujar un tag `v*`: verifica sintaxis, ejecuta `npm test`, valida coincidencia de versión, compila Windows, Ubuntu y macOS, y sube artefactos + `latest*.yml`. |

## Convenciones importantes

- **Interfaz en español**, bordes rectos (2–4 px), sin librerías de UI ni bundler.
- El archivo `.guion` es **JSON autocontenido y portable**; nunca añadir dependencias de ficheros externos para guardar un proyecto.
- **IDs internos de pestañas** (`cover`, `syn`, `str`, `notes`, `world`, `chars`, `locs`, `board`, `treat`, `script`, `dos`, `vers`, `config`) se usan en `V[tab]()`, `data-t`, `phaseLastTab` y atajos: **no renombrarlos** al cambiar etiquetas o fases.
- Todo HTML dinámico pasa por `esc()`; imágenes de personaje validadas por `safePhoto()` (solo data-URI de imagen); colores por `safeColor()`.
- Escritura de proyectos siempre vía `writeProjectFile()` (temporal + `rename`), nunca `writeFileSync` directo sobre el `.guion`.
- Versiones: instantáneas comprimidas con zlib (`gz:` + base64) con presupuesto de 3 MB (`SNAPSHOT_BUDGET`). `norm()` debe seguir aceptando JSON plano y comprimido.
- Paginación del guion **virtualizada**: solo se renderizan las páginas visibles (`renderScriptWindow`), el resto son `.script-page-spacer` de `PAGE_STEP = 1056 + 36` px. Al tocar esto, verificar foco, cursor y salto a bloques no renderizados (`focusScriptBlock`).

## Verificación

Antes de dar por terminado un cambio:

1. `npm test` (ejecuta `node --test` sobre `test/*.test.js`) y `node --check main.js`, `preload.js`, `src/main-utils.js`, `src/core.js`, `src/modules/*.js`, `src/app.js`, `scripts/*.js`.
2. Prueba real: lanzar Electron (`npm start`) y comprobar la pantalla afectada; se puede automatizar con `--remote-debugging-port` y CDP (`Runtime.evaluate`, `Page.captureScreenshot`, `Emulation.setEmulatedMedia`).
3. Para pruebas de carga: `npm run gen:long -- 300` y abrir el `.guion` generado.

## Publicar una versión

1. Subir versión en `package.json`, `package-lock.json`, `README.md` y `README-MAC.txt` (`src/app.js` y `scripts/build-linux-packages.js` leen la versión automáticamente).
2. Añadir las notas de la versión nueva en `RELEASE_NOTES` (`src/modules/modals.js`); se muestran la primera vez que se abre tras actualizar.
3. Commit + push a `main`, luego `git tag vX.Y.Z && git push origin vX.Y.Z`.
4. Los scripts de build llevan `--publish never` para que `electron-builder` no intente publicar sin token; el job `release` del workflow publica los assets.
5. Verificar que el release contenga `latest.yml` (Windows) y `latest-linux.yml` (AppImage) con URLs que coincidan con los artefactos reales.

Más detalle en `README.md`.
