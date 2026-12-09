# App instalable: service worker propio, de lista cerrada, uno por carpeta

La web es también una PWA (fase 4): se instala y arranca sin red. Decidimos escribir **a mano** el manifiesto y un *service worker* de ~80 líneas de JS plano, sin `vite-plugin-pwa` ni Workbox, y que sea **solo del build web** (Tizen no recibe ni un byte).

- **Sin dependencias.** Workbox y los plugins que lo envuelven suman cientos de KiB de código de worker y una configuración mayor que el problema (guardar los archivos de una build y abrir la página). El worker es ES2020 plano, sin módulos, como pide el piso de Chromium 85 (ADR-0002).
- **Lista cerrada.** El worker solo responde (a) la navegación a la página de la app y (b) los archivos de su propia build, cuya lista calcula un plugin de Vite al terminar el build. Todo lo demás (Listas, streams, logos, otros orígenes, otras carpetas del sitio) no pasa por el worker. Se prefirió a "guardar todo lo que no sea stream" porque los streams y las Listas son de terceros y variados: con una lista abierta, el primer formato que no anticipemos acaba en la caché.
- **Un worker por carpeta, con la versión en el nombre de su caché.** GitHub Pages sirve la web en `/verteles/` y cada vista previa en `/verteles/pr-preview/pr-<n>/`, todo en el mismo origen. Cada carpeta registra su propio `./sw.js` (alcance = su carpeta, el navegador usa el alcance más específico) y su caché se llama `verteles@<alcance>@<versión>`, así que un worker solo borra copias de su alcance. El publicado ignora las vistas previas por construcción (no están en su lista).
- **Actualización sin quedarse atrás.** La página va primero a la red (revalidando, con tope de 4 s) y solo usa su copia si falla; el worker nuevo toma el control apenas se instala (`skipWaiting` + `clients.claim`) y borra la copia anterior. La versión del worker es un hash de sus archivos, así que el navegador lo reinstala exactamente cuando cambia algo.
- **Compilado fuera de Tizen.** El registro se invoca desde `main.tsx` detrás de la constante de compilación `__PWA__` (falsa en Tizen). El bundle de Tizen quedó idéntico byte a byte.

Detalle y pruebas: `docs/specs/fase-4-app-instalable.md`.

## Consequences

- Mover o renombrar `sw.js` es una decisión difícil de revertir (los navegadores ya instalados lo siguen buscando en su URL): si hace falta, dejar un `sw.js` que se desregistre.
- Una pestaña abierta durante días a través de una publicación puede no encontrar un archivo cargado perezosamente de la versión anterior; se resuelve al reabrir.
- Con dominio propio o Firebase (después), el alcance seguirá siendo la carpeta del `sw.js`; allí habrá que revisar las cabeceras de caché de `sw.js` e `index.html`.
- Si luego se quiere un aviso de "hay una versión nueva" o un botón *Instalar app*, se agrega encima de este worker sin cambiarlo.
