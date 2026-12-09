# Spec — Fase 4: App instalable (PWA)

**Versión:** `v0.5.0` · **Estado:** borrador para visto bueno del dueño · cambio chico a propósito

## Problema

La web de Verteles se usa en el teléfono y el computador (ADR-0010), pero hoy es una pestaña más: hay que buscar la dirección, la barra del navegador le roba pantalla al video, no tiene ícono en el inicio y, sin red, el navegador muestra su página de error aunque la app ya tenga guardada la Lista. El televisor no tiene este problema (la app va empaquetada en el `.wgt`).

## Solución

Que la web sea también una **Progressive Web App**, con lo mínimo que hace falta:

- **Instalable**: un manifiesto y los íconos de la marca para que el navegador ofrezca instalarla en Android y en el computador, y para que en iPhone se pueda agregar al inicio.
- **A pantalla completa**: instalada, abre sin barra del navegador y con su ícono (en iPhone, con las metaetiquetas de Apple).
- **Arranca sin red**: un *service worker* guarda la propia app (HTML, JS, CSS, tipografías e íconos). La Lista ya la guarda la app en IndexedDB (fase 1), así que sin red abre en el último Canal con la Lista guardada.
- **Se actualiza sola**: una versión nueva llega la próxima vez que se abre la app con red; nada queda atascado.

Solo la **versión web**. El build de Tizen no cambia ni un byte.

No hay pantallas nuevas ni avisos de instalación: no se interrumpe al espectador (ver *Preguntas abiertas*).

## Historias

1. Como espectador, quiero instalar Verteles en mi teléfono o computador y abrirla desde su ícono, sin barra del navegador.
2. Como espectador, quiero que la app abra aunque no tenga red, con mis Listas, y que me diga lo que ya dice hoy cuando un Canal no se puede ver.
3. Como espectador, quiero que una versión nueva me llegue sola, sin tener que borrar datos ni reinstalar.
4. Como dueño, quiero que las vistas previas de los PR (`pr-preview/pr-<n>/`) sigan funcionando y que la web publicada nunca las sirva desde su copia guardada.
5. Como dueño, quiero que el build del televisor siga igual de liviano (JS inicial < 60 KiB gzip).

## Comportamiento

| Situación | Comportamiento |
|---|---|
| Primera visita con red | La app abre normal. Cuando termina de cargar (evento `load`) se registra el service worker, que descarga en segundo plano todos los archivos de la build. No retrasa el arranque |
| Visita siguiente con red | La página se pide a la red primero (así siempre es la última versión). Si la red tarda más de 4 s o falla, se abre la copia guardada |
| Sin red, con la app ya visitada | Abre desde la copia guardada, sintoniza el último Canal con la Lista guardada. El Canal no se ve (no hay red) y se muestra el estado que ya existe |
| Sin red y sin visita previa | El navegador muestra su error: no hay nada que guardar todavía |
| Versión nueva publicada | Al abrir con red llega la página nueva. El worker nuevo se instala solo, descarga la build nueva, toma el control sin esperar y borra la copia anterior. Si la red falla a la mitad, el worker nuevo no se instala y sigue la copia vieja completa |
| Streams, Listas, logos y todo lo de otros orígenes | **Nunca** pasan por el worker: va directo a la red como hoy. El worker solo responde las páginas de la app y los archivos de la propia build |
| Instalar en Android / computador | El navegador ofrece instalar (ícono en la barra de Chrome y Edge, menú *Instalar app*). La app abre en ventana propia (`display: standalone`) con el ícono de Verteles; en Android el ícono usa la versión *maskable* |
| Instalar en iPhone | Compartir → *Agregar a inicio*. Abre a pantalla completa con el ícono de Verteles (`apple-touch-icon` y `apple-mobile-web-app-capable`) |
| Vista previa de un PR | Cada vista previa registra **su propio worker**, con alcance solo en su carpeta (`pr-preview/pr-<n>/`). El worker publicado, cuyo alcance es la raíz, ignora esas rutas |
| Build de Tizen | Sin worker, sin manifiesto, sin código de registro |

## Decisiones de implementación

- **Manifiesto a mano, worker a mano, sin dependencias.** Las librerías habituales (`vite-plugin-pwa`, Workbox) traen cientos de KiB de código de worker y de configuración para lo que aquí son ~80 líneas de JS plano y un plugin de Vite de ~40. Menos superficie y menos dependencias, y el worker es ES2020 plano. Si algún día hace falta más (actualización con aviso, caché de imágenes), se reevalúa.
- **Rutas relativas** (`base: './'`): `manifest.webmanifest` usa `start_url: "./"` y `scope: "./"`, que se resuelven contra la carpeta del manifiesto. Así sirve igual en `https://nicosmico.github.io/verteles/` y en `…/pr-preview/pr-<n>/`. No lleva `id`: así cada carpeta es una app distinta y una vista previa no se confunde con la publicada.
- **Íconos**: los de la marca que ya existen (`docs/design/icono-app.svg`, a sangre completa y con el contenido en el 72 % central). `icon-192.png` y `icon-512.png` (`any`) ya están en `public/`; se agrega `icon-maskable-512.png` (mismo dibujo; el contenido cabe dentro de la zona segura del 80 %, así Android puede recortarlo en círculo o gota) generado con `scripts/brand-icons.mjs`. `apple-touch-icon.png` (180) ya existe y ya está enlazado.
- **Solo en el build web**: `public/` es solo del build web (Tizen usa `src/platform/tizen/public`). Las etiquetas `<link rel="manifest">`, `theme-color` y las metaetiquetas de iOS (`apple-mobile-web-app-capable`, `-title`, `-status-bar-style: black`) las agrega un plugin de Vite (`transformIndexHtml`) solo cuando el build no es Tizen. El worker lo escribe el mismo plugin en `dist/sw.js` al cerrar el build web. El registro vive en `src/platform/web/serviceWorker.ts` y lo llama el adaptador web mediante un gancho opcional `PlatformAdapter.launched()` que Tizen no define; `main.tsx` lo invoca detrás de `if (__PWA__)`, una constante de compilación (como `__POINTER_UI__`) que vale `false` en Tizen, así que esa línea ni se compila. Resultado medido: el bundle de Tizen sale **idéntico byte a byte** (169 131 B; 51 419 B gzip). Un test busca `serviceWorker` y `sw.js` en `dist-tizen` y confirma que no hay `sw.js` ni manifiesto.
- **Qué guarda el worker (lista cerrada).** En la instalación guarda **todos los archivos de la build** (la lista la calcula el plugin al terminar el build; excluye `sw.js` y los archivos que empiezan con punto, como `.nojekyll`), con `cache: 'reload'`, en una caché `verteles@<alcance>@<versión>`. La versión es un hash del contenido de esos archivos, así que el `sw.js` cambia (y el navegador lo ve como una versión nueva) solo cuando cambia algo. En `fetch` solo responde: (a) la **navegación a la página de la app** (la raíz del alcance o su `index.html`) y (b) los **GET de la lista de archivos guardados**. Todo lo demás (Listas, streams `.m3u8/.ts/.m4s`, logos, otros orígenes, rutas de `pr-preview/`) no pasa por `respondWith`: el navegador va directo a la red. Que sea una lista cerrada, y no una regla "todo lo que no sea X", es lo que impide por construcción guardar streams o Listas.
- **Estrategia de actualización.** `index.html` va **primero a la red** (con tope de 4 s y volviendo a la copia si falla o si responde con error): así una versión nueva llega apenas se abre con red, sin esperar nada. Esa petición pide revalidar (`cache: 'no-cache'`): GitHub Pages deja que el navegador conserve una página 10 minutos, y sin esto una publicación tardaría tanto en verse. Los archivos con hash (`assets/*`) y el resto de la build salen de la caché de su versión. El worker nuevo usa `skipWaiting()` y `clients.claim()` y en `activate` borra solo las cachés **de su propio alcance** con otra versión (las de otros alcances, por ejemplo las vistas previas, no se tocan: comparten origen). El navegador revisa `sw.js` en cada navegación (`updateViaCache: 'none'`) y como mínimo cada 24 h. Límite conocido: una pestaña que se dejó abierta por días a través de una publicación y abre luego una pantalla cargada perezosamente puede no encontrar su archivo viejo; se arregla al reabrir. La página que sirve la red nunca se guarda: la copia de `index.html` es siempre la de su propia versión, para que la copia sin red sea coherente (HTML y archivos de la misma build).
- **Vistas previas.** El alcance por defecto de un worker es la carpeta de su `sw.js` (`./sw.js` relativo a la página), y el navegador usa el registro de alcance más específico: la vista previa registra el suyo en `pr-preview/pr-<n>/` y deja de depender del publicado. Hace falta registrarlo (en vez de no tener worker en las vistas previas) para poder revisar la PWA en la vista previa del PR. El worker publicado, además, ignora las rutas de `pr-preview/` por ser lista cerrada. Al cerrar el PR la carpeta se borra del sitio; en un navegador que la había visitado queda su worker, inofensivo (sin red a esa carpeta, abriría su copia vieja).
- **Registro**: `navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })` en el evento `load`, sin esperar el resultado ni mostrar errores (si el navegador no lo permite —modo privado, `http` sin `localhost`—, la app funciona igual). No se registra en `vite dev`.
- **Compatibilidad**: el worker es ES2020 plano, sin módulos (un worker de tipo `module` no está en todos los navegadores). La web publicada no corre en el televisor, pero el piso de Chromium 85 (ADR-0002) se respeta igual.
- **Chrome en Android** muestra por su cuenta un aviso de instalación pequeño; no se intercepta `beforeinstallprompt` (ver *Preguntas abiertas*).
- **ADR-0014** registra la decisión (worker propio, sin dependencias, lista cerrada, un worker por alcance).

## Decisiones de testing

Seams (TDD):

- **Unit** (vitest):
  - Plugin de build: la lista de archivos (excluye `sw.js`, incluye `index.html`, `assets/*`, íconos y manifiesto, con rutas relativas) y la versión (cambia con el contenido, es estable si no cambia nada).
  - Manifiesto: JSON válido, `start_url` y `scope` relativos, `display: standalone`, íconos 192 y 512 `any` y uno `maskable`, que existen en `public/` y miden lo que declaran.
  - El worker real (`sw.js`), cargado en un contexto de prueba con `caches` y `fetch` falsos: responde la navegación y los archivos de la build; **no** responde Listas, `.m3u8/.ts/.m4s`, otros orígenes, métodos distintos de GET ni rutas de `pr-preview/`; navegación con red devuelve la red, sin red o con red lenta o con error devuelve la copia; `activate` borra las cachés viejas de su alcance y deja las de otros alcances.
- **E2E web** (Playwright, contra un servidor local propio que sirve la build bajo `/verteles/` y `/verteles/pr-preview/pr-7/`, y que el test **apaga** para probar el modo sin red de verdad):
  - La página enlaza el manifiesto, tiene `apple-mobile-web-app-capable` y `apple-touch-icon`, el manifiesto responde y sus íconos existen.
  - El worker se registra con alcance `/verteles/`; la vista previa registra el suyo en su carpeta y no es controlada por el publicado.
  - Primera visita con la Lista guardada, servidor apagado, recarga: la app abre y sintoniza el Canal guardado, desde la copia.
  - Actualización: se cambia la build servida (nuevo `index.html` y `sw.js`), al abrir con red se ve la versión nueva, el worker nuevo toma el control y, con el servidor apagado, la copia es la nueva.
  - Las Listas, los streams y los logos no se guardan: la caché del worker contiene solo archivos de la build.
  - `dist-tizen` no tiene `sw.js`, manifiesto ni código de registro.
  - Los flujos de teléfono (`phone-*.spec.ts`, también en WebKit) corren **sin worker** (`serviceWorkers: 'block'` en el proyecto `iphone`): no tratan de la PWA y su comportamiento no debe depender del tiempo de un worker en un motor que no se puede probar localmente.
- **Presupuesto**: `npm run size` con Tizen ≤ 60 KiB gzip y sin crecer respecto a la fase 3 (50,5 KiB).
- **En teléfonos reales (HITL)**: instalar en un Android con Chrome y en un iPhone con Safari, abrir en modo avión, publicar una versión de prueba y ver que llega. WebKit no prueba esto en CI (sus `service worker` en Playwright no equivalen a instalar).

## Fuera de alcance

- Banner o botón de instalación propio, avisos de "hay una versión nueva", pantalla de "sin conexión".
- Guardar Listas, logos o video sin red (las Listas ya viven en IndexedDB; los Canales necesitan red).
- Notificaciones, sincronización en segundo plano, *shortcuts*, `share_target`, `file_handlers`.
- Registrar la PWA en tiendas (Play Store con TWA, Microsoft Store).
- Dominio propio y Firebase (roadmap "Después"): cuando llegue, el alcance seguirá siendo la carpeta de `sw.js`.

## Criterios de salida

| | Umbral |
|---|---|
| Lighthouse / DevTools → Application → Manifest | Sin errores; "Installable" |
| Abrir sin red tras una visita | La app abre con la Lista guardada en < 2 s en un teléfono de gama media |
| Publicar una versión nueva | Llega en la siguiente apertura con red, sin borrar datos |
| Vista previa de un PR | Funciona y registra su propio worker |
| JS inicial de Tizen | ≤ 60 KiB gzip, sin cambio respecto a la fase 3 |
| Instalar en iPhone y Android | Abre a pantalla completa con su ícono (HITL) |

## Preguntas abiertas

1. **¿Entrada *Instalar app* en Ajustes y una pista en iPhone ("Compartir → Agregar a inicio")?** Recomendación: **no en esta fase.** Chrome y Edge ya ofrecen instalar en su barra y menú, y Safari tiene *Agregar a inicio*; un botón nuestro obligaría a tocar el modelo de foco de Ajustes y las hojas del teléfono, y la fase es chica a propósito. Si el dueño prueba y echa de menos el botón, queda como ticket aparte (04, opcional): capturar `beforeinstallprompt` en el adaptador web y mostrar una fila solo cuando el navegador la ofrezca, y una línea de texto en iPhone (nunca banners ni diálogos).
2. **`display: standalone` o `fullscreen`.** Recomendación: `standalone` (sin barra del navegador pero con la barra de estado del sistema). `fullscreen` esconde también la barra de estado en Android y no existe en iPhone; la pantalla completa del video ya se pide con su botón.
3. **Barra de estado en iPhone**: `black` (el contenido queda debajo de la barra, que es oscura como la marca) en lugar de `black-translucent` (el contenido llega hasta arriba y habría que dejar margen para la muesca). No se pudo verificar en un iPhone real; confirmar en el ticket 03.
4. **¿Las vistas previas registran su worker?** Recomendación (implementada): sí, cada una con su propio alcance, para poder revisar la PWA en el PR. La alternativa (ninguno en previews) es más simple pero deja la PWA sin revisar hasta el merge.

## Tickets

Ver [`docs/tickets/fase-4/`](../tickets/fase-4/README.md).
