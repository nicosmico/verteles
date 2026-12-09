# 02 — Arranca sin red y se actualiza sola (service worker)

**Tipo:** AFK · **Depende de:** 01 · **Issue:** pendiente

## Qué construir

- `src/platform/web/sw.js` (plano, ES2020): guarda todos los archivos de la build al instalarse; responde la navegación a la app (primero la red, con tope de 4 s y copia de respaldo) y los archivos guardados; nada más. `skipWaiting` + `clients.claim` y borra solo las cachés viejas de su alcance.
- Plugin de Vite (solo build web): calcula la lista de archivos y la versión (hash del contenido) y escribe `dist/sw.js`.
- `src/platform/web/serviceWorker.ts` registra `./sw.js` con `scope: './'` y `updateViaCache: 'none'` en `load`; el adaptador web lo llama desde el gancho opcional `PlatformAdapter.launched()`, que Tizen no define.
- Previews de PR: cada una registra su worker con el alcance de su carpeta; el publicado ignora `pr-preview/`.

Demo: abrir la web, ponerla en modo avión, recargar: abre en el último Canal con la Lista guardada.

## Criterios de aceptación

- [ ] Unit del plugin: lista de archivos y versión.
- [ ] Unit del worker real con `caches`/`fetch` falsos: responde página y archivos de la build; no responde Listas, streams, otros orígenes, no-GET ni `pr-preview/`; usa la copia sin red, con red lenta o con error; `activate` limpia solo su alcance.
- [ ] E2E (servidor propio bajo `/verteles/` y `/verteles/pr-preview/pr-7/`): se registra con el alcance correcto; la vista previa registra el suyo; primera visita, servidor apagado, recarga: abre y sintoniza el Canal guardado.
- [ ] E2E de actualización: una build nueva llega al abrir con red y es la copia sin red después.
- [ ] La caché del worker contiene solo archivos de la build.
- [ ] `dist-tizen` sin `sw.js` ni código de registro; `npm run size` con Tizen ≤ 60 KiB gzip.
