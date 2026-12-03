# Spec — Fase 3: Mis Listas

**Versión:** `v0.4.0` · **Estado:** decisiones del dueño registradas (02-12-2026) · listo para implementar

## Problema

Hasta la fase 2, Verteles solo conoce una Lista: la de Chile, fija en el código. Quien quiere los Canales de otra Lista no puede usar la app. Tampoco puede sacar de la vista los Canales que nunca mira (el Zapping pasa por todos), y en el Selector *Listas* y *Ajustes* siguen deshabilitados.

## Solución

Que el espectador arme sus propias Listas, sin salir de la app y en las tres formas de uso (ADR-0012):

- **Agregar una Lista por URL** en el televisor (con su teclado en pantalla o un teclado conectado), el teléfono y el computador. La app parte con la Lista de Chile y cada quien agrega la que quiera, sea o no de un país; desde `v0.4.1`, **Listas sugeridas por país** (iptv-org) ofrece una Lista por país sin escribir la URL.
- **Cambiar la Lista activa** (queda activa y sintoniza su Canal 1), **eliminar** y **actualizar** Listas.
- **Favoritos globales**, uno solo para todas las Listas, claramente separado de la Lista activa.
- **Opciones del canal** (Favorito, Ocultar) sin tecla de color, y **Ocultar Canales** con devolución desde **Ajustes**.

Diseño: [`docs/design/guia-visual.md`](../design/guia-visual.md) (*Archivo ámbar*) y las pantallas aprobadas en [`docs/design/fase-3/`](../design/fase-3/); reutilizan el Panel, las filas y el foco del Selector.

### Pantallas aprobadas

| Pantalla | Imagen |
|---|---|
| Televisor · Selector (★ Favoritos, divisor, Lista activa y sus Grupos, Listas y Ajustes) | [`01-tv-selector.png`](../design/fase-3/01-tv-selector.png) |
| Televisor · Opciones del canal (▶ sobre un Canal) | [`01b-tv-canal-opciones.png`](../design/fase-3/01b-tv-canal-opciones.png) |
| Televisor · Mis Listas (panel completo) | [`02-tv-listas.png`](../design/fase-3/02-tv-listas.png) |
| Televisor · Opciones de una Lista (Actualizar, Eliminar) | [`02b-tv-listas-opciones.png`](../design/fase-3/02b-tv-listas-opciones.png) |
| Televisor · Agregar por URL (URL y nombre) | [`03-tv-agregar.png`](../design/fase-3/03-tv-agregar.png) |
| Televisor · Agregar por URL con error | [`04-tv-agregar-error.png`](../design/fase-3/04-tv-agregar-error.png) |
| Televisor · Mis Listas con *Explorar listas* y *Agregar por URL* (02-12-2026, reemplaza a la fila *+ Agregar lista* de 02 y 03) | [`a-tv-mislistas.png`](../design/fase-3/explorar/a-tv-mislistas.png) |
| Televisor · Explorar listas (catálogo por país) | [`b-tv-catalogo.png`](../design/fase-3/explorar/b-tv-catalogo.png) |
| Televisor · Agregar por URL (sin botón de catálogo) | [`c-tv-url.png`](../design/fase-3/explorar/c-tv-url.png) |
| Teléfono · Hoja Mis Listas con las dos entradas | [`d-phone-lista.png`](../design/fase-3/explorar/d-phone-lista.png) |
| Teléfono · Explorar listas | [`e-phone-catalogo.png`](../design/fase-3/explorar/e-phone-catalogo.png) |
| Teléfono · Agregar por URL | [`f-phone-url.png`](../design/fase-3/explorar/f-phone-url.png) |
| Televisor · Confirmar eliminar | [`05-tv-eliminar.png`](../design/fase-3/05-tv-eliminar.png) |
| Televisor · Ajustes | [`06-tv-ajustes.png`](../design/fase-3/06-tv-ajustes.png) |
| Televisor · Favoritos (con el nombre de la Lista bajo cada Canal) | [`10-tv-favoritos.png`](../design/fase-3/10-tv-favoritos.png) |
| Teléfono · fila `LISTA: CHILE ▾` con ▲ ▼ y chip ★ Favoritos | [`07-phone-lista.png`](../design/fase-3/07-phone-lista.png) |
| Teléfono · hoja de opciones del canal (pulsación larga) | [`07b-phone-canal-opciones.png`](../design/fase-3/07b-phone-canal-opciones.png) |
| Teléfono · hoja de Listas | [`08-phone-sheet.png`](../design/fase-3/08-phone-sheet.png) |
| Teléfono · Favoritos | [`09-phone-favoritos.png`](../design/fase-3/09-phone-favoritos.png) |

## Historias

1. Como espectador, quiero agregar una Lista pegando o escribiendo su URL, también en el televisor.
2. Como espectador, quiero que al elegir una Lista se active y empiece a reproducir su Canal 1.
3. Como espectador, quiero eliminar una Lista que ya no uso y actualizarla cuando cambió.
4. Como espectador, quiero tener un solo Favoritos para todas mis Listas y saber de qué Lista es cada Canal.
5. Como espectador, quiero ocultar los Canales que no veo, para que el Selector y el Zapping no pasen por ellos, y poder devolverlos.
6. Como espectador, quiero que el televisor no se trabe al agregar o abrir una Lista grande.
7. Como espectador, quiero que todo esto se pueda hacer con el control remoto, con el dedo o con el mouse.

## Comportamiento

| Situación | Comportamiento |
|---|---|
| Primera apertura | La app parte con la Lista de Chile agregada y activa. Quien ya tenía la app no pierde nada |
| Columna de Grupos (televisor) | De arriba abajo: **★ Favoritos**, divisor, el **nombre de la Lista activa** como título pequeño con sus Grupos debajo (*Todos*, *Noticias*…), y al fondo **Listas** y **Ajustes** |
| Teléfono | Una fila con `LISTA: CHILE ▾` a la izquierda y ▲ (Anterior) ▼ (Siguiente) compactos a la derecha; los botones grandes Anterior/Siguiente desaparecen. Bajo ella, los chips: **★ Favoritos**, un divisor vertical y los chips de la Lista activa |
| Favoritos | Es **uno solo para todas las Listas** y no es parte de la Lista activa; la interfaz lo separa (divisor). Sus filas muestran el nombre de la Lista, pequeño, bajo el nombre del Canal |
| Favorito y Lista | Cada Favorito recuerda su Lista: el mismo Canal en dos Listas son dos Favoritos. Sintonizar un Favorito no cambia la Lista activa |
| *Listas* en el Selector | OK abre **Mis Listas**, que ocupa **todo el panel** del Selector (sin columna izquierda): las Listas guardadas (la activa dice `ACTIVA`, con su cantidad de Canales) y, después de ellas, dos entradas: **Explorar listas** (*Elige un país y mira sus canales*) y **Agregar por URL** (*Si tienes el enlace de una lista*). ◀ vuelve al Selector; Back cierra todo y deja el video |
| OK sobre una Lista | La hace activa y sintoniza **su Canal 1** de inmediato; el Alcance del Zapping vuelve a *Todos* |
| Opciones de una Lista | ▶ sobre la fila las abre: **Actualizar** y **Eliminar**. ◀ las cierra (un paso atrás); Back cierra todo |
| **Explorar listas** | Panel completo con los ≈ 250 países (ticket 09), abierto directo desde Mis Listas. OK sobre un país lo agrega y lo activa. ◀ vuelve a Mis Listas; Back cierra todo |
| **Agregar por URL** | Panel completo con el campo de URL y el nombre. En el televisor, el campo abre el **teclado en pantalla del televisor** (o un teclado conectado); en teléfono y computador, el teclado del sistema. El nombre se propone a partir de la URL y es editable |
| URL no válida o inaccesible | Se muestra el error ("No se pudo descargar la lista" o "El archivo no es una lista M3U") y **no se guarda nada** |
| Descarga lenta | La fila dice `DESCARGANDO…`; el video, el Selector y las teclas siguen respondiendo |
| Eliminar una Lista | Siempre con **confirmación en panel completo**; dice cuántos **Favoritos** se van con ella y borra su copia, sus Canales ocultos y esos Favoritos. Cualquier Lista se puede eliminar, también Chile, **pero nunca la última**. Los botones van lado a lado, **[Eliminar] [Cancelar]**, con el foco en Cancelar: ◀ ▶ pasan de uno a otro, OK confirma y **Back = Cancelar** (vuelve a Mis Listas, no cierra todo; pie: *◀▶ Elegir · OK Confirmar · Back Cancelar*). Si era la activa, pasa a serlo la primera de las otras y sintoniza su Canal 1 |
| Máximo de Listas | 10. Con 10, las dos entradas (Explorar listas y Agregar por URL) desaparecen y en su lugar dice "Llegaste al máximo de 10 listas." |
| Opciones del canal (televisor) | Con foco en un Canal, ▶ abre **★ Agregar a Favoritos / Quitar de Favoritos** y **Ocultar canal**. ◀ cierra el menú; Back cierra todo. No hay tecla amarilla. La **pulsación larga de OK** queda como atajo oculto para Favorito |
| Opciones del canal (teléfono) | **Pulsación larga** sobre la fila abre una hoja inferior con Favoritos / Ocultar; la ★ sigue en cada fila. Con puntero, ★ y ⊘ aparecen al pasar el mouse |
| Hoja de Listas (teléfono) | `LISTA ▾` abre una hoja inferior con las Listas, **Explorar listas**, **Agregar por URL** y las opciones de cada Lista |
| Back (televisor) | **Cierra todo de una vez y deja el video** (Selector, Listas, Ajustes, menús de opciones), como la lista de canales propia del televisor. ◀ es el paso atrás dentro del menú: cierra las opciones, vuelve a los Grupos, o deja Listas/Ajustes y vuelve al Selector. **Excepciones**: en la confirmación de eliminar, Back = Cancelar (vuelve a Mis Listas; es una pregunta destructiva y los botones van lado a lado con ◀ ▶). En Agregar por URL, Back primero cierra el teclado en pantalla (comportamiento del sistema) y luego cancela el formulario y vuelve a Listas, para no perder por accidente una URL a medio escribir. Los pies del televisor dicen "Back Cerrar todo" (en el formulario y en la confirmación, "Back Cancelar") |
| Canal oculto | No aparece en el Selector ni en el Zapping ni se salta a él con los números. **Conserva su Número de canal** (quedan huecos). Se recupera en **Ajustes → Canales ocultos** |
| Ocultar el Canal en pantalla | Sigue en pantalla; el próximo Zapping parte de su posición |
| Ajustes | Panel completo. Contiene **Actualizar listas ahora**, **Canales ocultos** y **Acerca de** (versión y Plataforma) |
| Actualización | Solo la Lista activa se actualiza al abrir la app; las demás, desde *Actualizar* (en sus opciones o en Ajustes) |
| Contenido | La app **no filtra contenido para adultos**: cada quien es responsable de lo que carga |

## Decisiones de implementación

- **Registro de Listas** (`domain/playlist/library.ts`, puro): la lista ordenada de Listas guardadas (`{ id, name, url }`), la Lista activa y las operaciones agregar, eliminar, activar y renombrar el propuesto. El `id` es la URL. Se guarda en `Storage` (`playlists`, `activePlaylist`). Sin registro, es `[CHILE]` (migración sin pérdida). El texto de cada Lista sigue en `playlist:<url>` (como en la fase 1). Máximo 10.
- **Nombre propuesto** (`domain/playlist/name.ts`, puro): sale del host y de la ruta de la URL; el usuario lo edita antes de guardar.
- **Validación**: `http` o `https`; descarga con tope de tamaño (p. ej. 10 MB) y cancelación (`AbortController`); debe traer al menos un Canal. Los errores se dicen sin hablar de CORS (ADR-0004): "No se pudo descargar la lista" / "El archivo no es una lista M3U".
- **Parseo sin congelar el televisor** (ticket 01): `importPlaylist` pasa a una versión **por tandas** que cede el hilo cada ~200 entradas (`MessageChannel`/`setTimeout`, inyectado para testear). Se prefiere a un Web Worker: suma un segundo bundle al presupuesto de JS, copiar los Canales entre hilos tiene costo, y el televisor ya muestra el Canal con AVPlay detrás de la página. Si la medición en el TV con miles de Canales no cumple los umbrales, se evalúa el Worker. El filtro por País pasa a ser opcional (solo lo usa la Lista de Chile).
- **Favoritos globales** (`domain/favorites`): una sola lista ordenada de entradas `{ listaId, channelKey, copia mínima del Canal (nombre, logo, Fuentes) }`. La clave de un Favorito es (Lista, Identidad de canal). La copia permite reproducirlo sin cargar su Lista y se actualiza cuando el Canal aparece en la Lista activa. Los Favoritos de la fase 2 (solo claves) se migran a la Lista que había entonces (Chile) y se completan al verse. Eliminar una Lista elimina sus Favoritos.
- **Canales ocultos** (`domain/playlist/hidden.ts`, puro): conjunto de Identidades de canal por Lista, en `Storage` (`hidden:<id>`). Se aplican al armar el Selector y el Alcance del Zapping; el Número de canal no cambia.
- **Opciones del canal**: un menú pequeño dentro del panel, con foco explícito (ADR-0008); ▶ lo abre, ◀ lo cierra. La pulsación larga de OK reutiliza la detección de tecla sostenida; sin tecla amarilla. Back cierra todo y deja el video; ◀ es el paso atrás (excepción: en Agregar lista, Back cierra el teclado y luego cancela el formulario).
- **Teclado en pantalla del televisor**: el campo de URL es un `<input>` real; en Tizen, enfocarlo y pulsar OK abre el teclado del televisor (o acepta un teclado conectado). El ticket 02 valida en el equipo que el `input` recibe foco con el control remoto y que el valor llega a la app; si el teclado no aparece, se deja constancia y se decide con el dueño.
- **Alcance del Zapping y último Canal**: al cambiar de Lista el Alcance vuelve a *Todos*; `lastChannel` sigue guardando el Canal entero.
- **UI**: *Mis Listas*, *Explorar listas*, *Agregar por URL*, la confirmación y *Ajustes* son vistas de panel completo con `focusMap` y `VirtualList` donde corresponda (ADR-0008). Teléfono: hojas inferiores. JS inicial sin cambio (60 KiB gzip): las vistas nuevas se cargan al abrirlas. Vale para la web; en Tizen el build es un único IIFE, así que el catálogo de iptv-org va dentro del JS inicial (medido +3,5 KiB gzip: 49,8 de 60).

## Decisiones de testing

Seams (TDD):

- **Unit**:
  - `library`: agregar, eliminar (activa, última, inexistente), activar, tope de 10, migración desde el estado sin registro.
  - Parser por tandas: mismo resultado que el parser actual con Listas de ejemplo; cede el hilo con un planificador falso; filtro por País opcional.
  - Nombre propuesto y validación de URL (esquema, vacía, repetida, sin Canales).
  - `favorites`: clave (Lista, Canal); el mismo Canal en dos Listas son dos Favoritos; copia que se actualiza; borrar una Lista borra sus Favoritos y devuelve cuántos; migración de la fase 2.
  - `hidden`: ocultar, devolver, por Lista, efecto en Selector y Zapping, Número intacto.
- **E2E web** (con Listas de ejemplo servidas localmente, sin red):
  - Agregar por URL (válida, inválida, caída), queda activa y sintoniza su Canal 1; se recuerda al reabrir.
  - Cambiar de Lista; los Favoritos siguen y muestran su Lista.
  - Eliminar con confirmación (con el conteo de Favoritos); la última no se puede.
  - Opciones del canal con ▶ y ◀; Back cierra todo y deja el video; en Agregar por URL, Back cierra el teclado y luego cancela; ocultar y devolver desde Ajustes.
  - Teléfono vertical: `LISTA ▾`, hoja de Listas, pulsación larga, ★ Favoritos separado.
  - Puntero: Listas y Ajustes desde el panel.
- **E2E Tizen**: *Listas* abre Mis Listas; el campo de URL abre el teclado del televisor; ▶ abre las Opciones del canal.
- **En el televisor (HITL)**: agregar una Lista grande sin que se trabe el video ni las teclas, recorrer sus Canales manteniendo ▼, escribir una URL con el teclado del televisor.

## Fuera de alcance

- Filtrar contenido para adultos del catálogo de iptv-org (decisión del dueño: no se filtra). Pasar Listas del teléfono al televisor con un QR sigue en "Después" del roadmap.
- Reordenar Listas o Canales, carpetas, renombrar una Lista ya guardada.
- Sincronizar Listas entre dispositivos (cada dispositivo guarda las suyas).
- Listas con usuario y contraseña, Xtream Codes, EPG.
- Combinar varias Listas en una sola vista.
- Filtrar contenido para adultos.

## Formato de iptv-org (confirmado 02-12-2026)

Listas sugeridas por país (ticket 09). Lo que se confirmó contra los archivos reales y cómo lo usa la app:

- **URL por país**: `https://iptv-org.github.io/iptv/countries/<cc>.m3u`, con `cc` en minúscula (ISO 3166 alpha-2; iptv-org usa `uk` para el Reino Unido y tiene Kosovo, `xk`). Los mismos archivos están en `raw.githubusercontent.com/iptv-org/iptv/gh-pages/countries/<cc>.m3u`. GitHub Pages responde `Access-Control-Allow-Origin: *`, así que la web los descarga directo (ADR-0004). La app usa la URL de `iptv-org.github.io`.
- **Índice de países**: la API de iptv-org trae 250 países (`name` en inglés, `code` en mayúscula, `languages`, `flag`). No se descarga: los 250 códigos van dentro del módulo del catálogo y los nombres salen en español de `Intl.DisplayNames(['es'], { type: 'region' })` (si el navegador no lo tiene, se muestra el código). Orden alfabético por nombre en español; si `navigator.language` trae región (`es-CL`), ese país va primero como "Sugerida".
- **Archivos** (`cl.m3u`: 220 entradas, 45 KB; `us.m3u`: 1512 entradas, 340 KB): `#EXTINF:-1 tvg-id="13C.cl@SD" tvg-logo="https://…png" group-title="Culture",13C (1080p)` y luego la URL. A veces traen `http-referrer` y `http-user-agent`: se ignoran, porque ni los navegadores ni AVPlay pueden fijar esas cabeceras de forma fiable; un Canal que las exija puede no reproducir.
- **Nombres**: llevan sufijos de calidad `(1080p)`, `(720p)`, `(576p)`, `(480p)`, `(360p)` y banderas `[Geo-blocked]`, `[Not 24/7]`, `[Not 24/7;Geo-blocked]`. Varias entradas pueden compartir nombre con calidades distintas.
- **Grupos** (`group-title`): categorías en inglés (General, News, Sports, Movies, Music, Kids, Undefined…). Si trae varias separadas por `;`, se usa la primera.
- **Países sin Lista**: el archivo puede no existir (404) o venir vacío. La app dice "Este país no tiene canales en el catálogo" y no agrega nada.

Tratamiento al importar (solo Listas con host `iptv-org.github.io`; la Lista de Chile queda igual):

- El nombre del Canal se muestra sin los sufijos de calidad ni las banderas.
- Identidad de canal: el `tvg-id` sin el `@SD`/`@HD`/`@FHD`/`@UHD`/`@4K` final (o el nombre limpio si no hay `tvg-id`). Así el mismo Canal en varias calidades es **un** Canal con varias Fuentes (ADR-0009), ordenadas de mejor calidad a peor y con las `[Geo-blocked]` al final. Cambio de identidad (v0.4.1): una Lista de iptv-org agregada a mano antes de esa versión perdería sus Favoritos y Ocultos, porque el sufijo `@SD` ya no forma parte de la Identidad; es aceptable (aún no hay usuarios reales).
- Los Grupos se traducen (News → Noticias, Sports → Deportes, Movies → Películas, Music → Música, Kids → Infantil, Entertainment → Entretenimiento, Documentary → Documentales, Religious → Religión, Undefined → Otros…); lo desconocido queda como viene.
- No se filtra contenido para adultos (decisión del dueño).

## Criterios de salida (televisor real)

| | Umbral |
|---|---|
| Agregar una Lista grande (miles de Canales) | Ningún cuadro > 100 ms mientras se descarga y se parsea; las teclas responden |
| Abrir la app con la Lista activa guardada | Sin cambio frente a la fase 2 (apertura → video) |
| Recorrer el Selector de esa Lista manteniendo ▼ | ≥ 50 FPS de promedio; ningún cuadro > 100 ms |
| Escribir una URL con el teclado del televisor | Funciona con el control real |
| Opciones del canal (▶), ◀, Back cierra todo y en el formulario cierra el teclado y cancela | Funcionan en el control real |
| JS inicial | < 60 KiB gzip |

## Tickets

Ver [`docs/tickets/fase-3/`](../tickets/fase-3/README.md). Issue de la fase: [#48](https://github.com/nicosmico/verteles/issues/48).

## Decisiones del dueño (02-12-2026)

1. **Agregar por URL en las tres formas de uso.** En el televisor, el campo abre el teclado en pantalla del propio televisor (o un teclado conectado).
2. **Sin catálogo por ahora.** La app parte con la Lista de Chile y cada quien agrega cualquier Lista por URL (no necesariamente de un país). El catálogo de iptv-org pasó a ser el último ticket de la fase (09); el dueño lo pidió para `v0.4.1`.
3. **Un Favoritos global compartido por todas las Listas**, y la interfaz deja claro que no es parte de la Lista activa: en el televisor, la columna de Grupos es "★ Favoritos", un divisor, el nombre de la Lista activa como título pequeño con sus Grupos, y después Listas y Ajustes; en el teléfono, el chip ★ Favoritos va separado por un divisor vertical de los chips de la Lista. Las filas de Favoritos muestran el nombre de la Lista, pequeño, bajo el nombre del Canal. Cada Favorito recuerda su Lista (el mismo Canal en dos Listas son dos Favoritos). Eliminar una Lista elimina sus Favoritos y la confirmación dice cuántos.
4. **Elegir una Lista la hace activa y sintoniza su Canal 1 de inmediato.**
5. **Listas, Explorar listas, Agregar por URL, la confirmación de eliminar y Ajustes ocupan cada una todo el panel del Selector** (sin columna izquierda). ◀ vuelve al Selector. Opciones de una Lista (Actualizar, Eliminar): ▶ las abre; ◀ las cierra.
6. **Opciones del canal en el televisor**: con foco en un Canal, ▶ abre "★ Agregar a / Quitar de Favoritos" y "Ocultar canal"; ◀ cierra. Sin tecla amarilla. La pulsación larga de OK queda como atajo oculto para Favorito.
7. **Teléfono**: los botones grandes Anterior/Siguiente desaparecen; una fila con "LISTA: CHILE ▾" a la izquierda y ▲ (Anterior) ▼ (Siguiente) compactos a la derecha. La pulsación larga sobre un Canal abre una hoja inferior con Favoritos / Ocultar; la ★ sigue en cada fila. "LISTA ▾" abre una hoja inferior con las Listas, "Explorar listas", "Agregar por URL" y las opciones de cada Lista.
8. **Nombre de una Lista nueva**: propuesto desde la URL y editable. URL inválida o inaccesible: se muestra el error ("No se pudo descargar la lista" / "El archivo no es una lista M3U") y no se guarda.
9. **Los Canales ocultos conservan su Número** (quedan huecos); se recuperan en Ajustes → Canales ocultos.
10. **Cualquier Lista se puede eliminar, incluso Chile, pero nunca la última**, siempre con confirmación. Máximo 10 Listas. Solo la Lista activa se actualiza al abrir la app; Ajustes tiene "Actualizar listas ahora", "Canales ocultos" y "Acerca de".
11. **Sin filtro de contenido para adultos**: cada usuario es responsable de lo que carga.
12. **Back cierra todo y deja el video** (Selector, Listas, Ajustes, menús de opciones), como la lista de canales propia del televisor. **◀ es el paso atrás** dentro del menú (cerrar opciones, volver a los Grupos, salir de Listas o Ajustes al Selector). Esto reemplaza la última frase de la decisión 6 y el "Back vuelve al Selector" de la decisión 5. **Excepción, el formulario Agregar por URL**: Back primero cierra el teclado en pantalla (comportamiento del sistema) y luego cancela el formulario y vuelve a Listas, para no perder por accidente una URL a medio escribir. Los pies de pantalla del televisor dicen "Back Cerrar todo" (en el formulario, "Back Cancelar").
13. **Explorar listas y Agregar por URL son dos entradas separadas** (02-12-2026, aprobado por el dueño con las maquetas `explorar/a…f`): el catálogo ya no está escondido como un botón dentro del formulario de URL. Después de las Listas, Mis Listas (panel del televisor, puntero y hoja del teléfono) ofrece **Explorar listas** (*Elige un país y mira sus canales*, ícono de globo), que abre el catálogo directo, y **Agregar por URL** (*Si tienes el enlace de una lista*, ícono de enlace), que abre el formulario de URL y nombre sin botón de catálogo. El orden de foco en el televisor es Listas, Explorar listas, Agregar por URL. ◀ desde el catálogo o el formulario vuelve un paso a Mis Listas; Back cierra todo (en el formulario, cancela). El encabezado del catálogo dice "Explorar listas" (antes "Listas sugeridas"). Con 10 Listas, ninguna de las dos entradas se ofrece.
