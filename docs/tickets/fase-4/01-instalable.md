# 01 — Instalable: manifiesto, íconos y metaetiquetas

**Tipo:** AFK · **Depende de:** — · **Issue:** pendiente

## Qué construir

Que el navegador ofrezca instalar la web y que instalada abra con su ícono y a pantalla completa, **solo en el build web**:

- `public/manifest.webmanifest` (nombre, `start_url` y `scope` relativos, `display: standalone`, colores de la marca, íconos 192 y 512 `any` y uno `maskable`). Sin `id`.
- `public/icon-maskable-512.png`, generado con `scripts/brand-icons.mjs` desde `docs/design/icono-app.svg`.
- Un plugin de Vite que, solo fuera de Tizen, agrega al `index.html` el `<link rel="manifest">`, `theme-color` y las metaetiquetas de iOS (`apple-mobile-web-app-capable`, `-title`, `-status-bar-style`).

Demo: Chrome → DevTools → Application → Manifest sin errores y "Installable" (cuando el 02 agrega el worker).

## Criterios de aceptación

- [ ] Unit: el manifiesto es JSON válido, con rutas relativas, `display: standalone`, íconos 192/512 `any` y uno `maskable`, que existen y miden lo que declaran.
- [ ] E2E web: la página enlaza el manifiesto (que responde), tiene `apple-mobile-web-app-capable` y `apple-touch-icon`.
- [ ] E2E: `dist-tizen` no tiene manifiesto ni sus etiquetas.
- [ ] `npm run size`: Tizen sin cambio.
