---
trigger: model_decision
description: "Aplicar cuando se vaya a subir la versión de GuionLab, crear un tag o publicar un release en GitHub."
---

# Checklist de publicación de GuionLab

1. Comprobar que todos los sitios de versión coinciden: `package.json`, `package-lock.json` (2 entradas), `src/app.js` (texto "Versión instalada" y pie del launcher), `README.md`, `README-MAC.txt`, `scripts/build-linux-packages.js`. No tocar las claves históricas de `RELEASE_NOTES`.
2. Añadir las notas en español de la versión nueva al objeto `RELEASE_NOTES` de `src/app.js`.
3. Verificar `node --check` en `main.js`, `preload.js`, `src/app.js` y `scripts/*.js`.
4. Commit y push a `main`; crear y empujar el tag `vX.Y.Z`.
5. No quitar `--publish never` de los scripts `dist:*`: el workflow `.github/workflows/release.yml` publica el release con `GITHUB_TOKEN`; si `electron-builder` intenta publicar en los jobs de build falla por falta de `GH_TOKEN`.
6. Tras terminar el workflow, comprobar por la API de GitHub que el release incluya `latest.yml` y `latest-linux.yml` y que sus campos `url`/`path` coincidan con los nombres reales de los artefactos.
