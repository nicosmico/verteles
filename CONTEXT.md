# Verteles

Reproductor de TV en vivo (IPTV) para televisores y web, para uso personal. Reproduce Canales definidos en Listas M3U; no hay servidor propio.

> Glosario del dominio. Los términos van en español; entre paréntesis, el nombre que usa el código (inglés).

## Language

### Listas

**Lista** (`Playlist`):
Un conjunto ordenado de Canales que se puede activar. Hay dos tipos: Lista importada y Favoritos.
_Avoid_: playlist (en la UI), fuente

**Lista importada** (`ImportedPlaylist`):
Una Lista que se obtiene de un archivo M3U en una URL y que se puede volver a descargar.
_Avoid_: M3U (para referirse a la lista ya agregada)

**Favoritos** (`Favorites`):
La Lista que arma el usuario marcando Canales de cualquier Lista importada, en el orden en que los marcó. Es **una sola para todas las Listas** y no forma parte de la Lista activa. Cada Favorito recuerda su Lista (el mismo Canal en dos Listas son dos Favoritos) y se reproduce sin cambiar la Lista activa; eliminar una Lista elimina sus Favoritos. Guarda una **copia mínima** de cada Canal (nombre, logo, Grupo, Fuentes), así que se reproduce sin cargar su Lista; la copia se actualiza cuando el Canal aparece en la Lista activa. Las filas de Favoritos muestran el nombre de su Lista, pequeño, bajo el nombre del Canal.
_Avoid_: favoritos como filtro

**Lista activa** (`activePlaylist`):
La Lista que se está viendo (al inicio, *Verteles Chile*; el usuario puede agregar otras y cambiarla). Siempre hay exactamente una. El Zapping recorre su Alcance del Zapping, que puede ser un Grupo suyo o Favoritos.

**Verteles Chile** (`VERTELES_CHILE`):
La Lista de Chile que arma Verteles: un job diario une las Listas de origen (Alplox, iptv-org, Free-TV), numera seguido desde el 1 con los Canales principales primero y publica `chile.m3u` en GitHub Pages. Es la única Lista que viene cargada. Lleva el nombre de la app para no confundirse con sus Listas de origen. Antes de `v0.6.0` se llamaba *Chile* y era la de Alplox. Al actualizar, la Lista de Chile de quien ya tenía la app **conserva su `id`** (la URL de Alplox, de donde cuelgan Favoritos, Canales ocultos y la Lista activa) y solo cambia su `url` y su nombre; su copia guardada antigua se sigue usando hasta que baja `chile.m3u` (sin red, se queda con ella) y entonces se borra. No hay Lista de respaldo: sin copia y sin red, el error de siempre con Reintentar. En la web, las Fuentes que el archivo marca `verteles-cors="1"` (el navegador puede leerlas) van primero dentro de su Canal; el televisor ignora la marca.
_Avoid_: Lista de Alplox, Chile (a secas)

**Lista de origen** (`ChileOrigin`):
Una Lista pública de la que se arma Verteles Chile (`data/chile/origenes.json`), con un interruptor interno `activa`, su prioridad y su licencia. No la ve el espectador. Cada descarga buena queda como su **última copia buena** (`origenes/<id>.m3u`, junto al informe); si la descarga falla, el job usa esa copia y el informe la marca como `copiaVieja`.
_Avoid_: fuente (una Fuente es la URL de stream de un Canal)

**Prueba de Fuentes** (`ProbeOutcome`, `SourceHealth`):
Lo que el job aprende de cada Fuente al pedirle su manifiesto desde fuera de Chile: `ok` (responde), `geo` (403 / 451 o página de bloqueo: se trata como desconocida, sin castigo) o `falla` (timeout, 404, 410, DNS, cuerpo que no es M3U). El informe guarda las **fallas seguidas** de cada Fuente y si el navegador podría leerla (`cors`); con 3 fallas seguidas la Fuente pasa al final de su Canal. Solo reordena: nunca elimina una Fuente.
_Avoid_: ping, health check, Fuente muerta

**Agregar por URL** (`AddPlaylist`):
El formulario de panel completo, abierto desde la entrada *Agregar por URL* (*Si tienes el enlace de una lista*) de Mis Listas: campo de URL y nombre (propuesto desde la URL, editable). Si la Lista se descarga y trae al menos un Canal, se guarda y pasa a ser la Lista activa; si no, dice "No se pudo descargar la lista" o "El archivo no es una lista M3U" y no guarda nada. En el televisor Back lo cancela y vuelve a Mis Listas.
_Avoid_: importar, nueva lista, Agregar lista (el nombre antiguo de la fila y del formulario)

**Explorar listas** (`ExploreLists`):
La entrada de Mis Listas (*Elige un país y mira sus canales*) que abre el catálogo de Listas sugeridas por país, en un panel completo (hoja inferior en el teléfono). OK sobre un país lo agrega y lo activa; ◀ vuelve a Mis Listas.
_Avoid_: Listas sugeridas (como nombre de la vista), catálogo (en la UI)

**Lista sugerida** (`SuggestedPlaylist`):
Una Lista importada que la app ofrece lista para agregar: Verteles Chile, que viene agregada y activa, y las **Listas sugeridas por país** de iptv-org (una por país, ≈ 250), que se eligen desde *Explorar listas*, se descargan de `iptv-org.github.io` y quedan como cualquier Lista (nombre: el país en español). Los países ya agregados dicen `AGREGADA`; uno sin Lista dice "Este país no tiene canales en el catálogo". Al importarlas, el Canal pierde los sufijos de calidad y banderas (`(1080p)`, `[Geo-blocked]`), sus calidades son Fuentes de un solo Canal y los Grupos salen en español.
_Avoid_: lista por defecto, preset

**Mis Listas** (`MyPlaylists`):
La vista de panel completo, abierta desde *Listas* en el Selector, con las Listas guardadas (máximo 10), las dos entradas **Explorar listas** y **Agregar por URL** (no se ofrecen con 10 Listas) y las opciones de cada una (Actualizar, Eliminar). Elegir una Lista la activa y sintoniza su Canal 1. ▶ sobre una Lista abre sus opciones: **Actualizar** (la descarga de nuevo; si no cambió dice "Ya está al día"; si falla, conserva la copia anterior y lo dice) y **Eliminar** (confirmación de panel completo que dice cuántos Favoritos se van; borra la Lista, su copia, sus Canales ocultos y esos Favoritos). Cualquiera se puede eliminar, menos la última; si era la Lista activa, pasa a serlo la primera de las otras y sintoniza su Canal 1. Solo la Lista activa se actualiza al abrir la app. Con el puntero, cada Lista tiene un ⋯ (y la fila hace hover = foco) y la vista tiene ‹ (un paso atrás) y ✕ (cierra todo; Esc también); en el teléfono vertical no hay panel: Mis Listas es una **Hoja inferior** que se abre con *LISTA: <nombre> ▾* (ver Hoja inferior).
_Avoid_: biblioteca, gestor de listas

**Hoja inferior** (`BottomSheet`):
El panel que sube desde abajo en el teléfono vertical, en lugar de las vistas de panel completo. Hay dos: **Mis Listas** (las Listas, *Explorar listas* y *Agregar por URL* (este con campos nativos y el teclado del sistema), el ⋯ de cada Lista con Actualizar y Eliminar —la confirmación reemplaza el contenido de la hoja— y una entrada *Ajustes* que abre las mismas tres entradas de Ajustes dentro de la hoja) y **Opciones del canal**. Se cierra tocando fuera, deslizando hacia abajo, con Back del navegador o Esc, y al elegir algo. La fila *LISTA: <nombre> ▾* con los compactos ▲ (Anterior) ▼ (Siguiente) va bajo el Banner y reemplaza a los botones grandes; el chip ★ Favoritos va separado de los de la Lista por un divisor vertical.
_Avoid_: modal, menú desplegable

**Ajustes** (`Settings`):
La vista de panel completo, abierta desde *Ajustes* en el Selector (última entrada de la columna de Grupos). Tiene tres entradas: **Canales ocultos** (los de la Lista activa, con su Número de canal; OK en uno lo **muestra** de nuevo y reaparece en su lugar; sin ninguno dice "No tienes canales ocultos"), **Actualizar listas ahora** (actualiza todas las Listas guardadas una tras otra, con avance "Actualizando 2 de 3…" y el resultado de cada una; las teclas siguen libres y una que falla conserva su copia) y **Acerca de** (nombre, versión, Plataforma y la línea "Verteles es un reproductor de IPTV; cada persona es responsable de las Listas que carga."). ◀ es un paso atrás (vista → Ajustes → Selector); Back cierra todo.
_Avoid_: configuración, preferencias

### Canales

**Canal** (`Channel`):
Una señal en vivo con nombre, logo opcional, Grupo opcional y una o más Fuentes. Dos entradas del M3U con el mismo nombre (salvo el sufijo `(n)`) y el mismo país son el mismo Canal.
_Avoid_: stream, señal

**Fuente** (`Source`):
Una URL de stream que reproduce un Canal. Un Canal prueba sus Fuentes en orden hasta que una funciona.
_Avoid_: stream alternativo, mirror, link

**Identidad de canal** (`channelKey`):
Lo que reconoce a un Canal aunque su Lista se vuelva a descargar: su `tvg-id` si lo trae; si no, su nombre normalizado más su país.
_Avoid_: id (a secas)

**Número de canal** (`channelNumber`):
El número con que se sintoniza un Canal con las teclas 0–9. Si la Lista trae `tvg-chno`, es ese (puede haber huecos, y los Canales van ordenados por número; si dos piden el mismo, gana el primero y el otro va después del número más alto, igual que uno sin número); si no, es la posición del Canal en su Lista, empezando en 1. En *Verteles Chile* sale de la **numeración estable** (`data/chile/numeracion.json`): un Canal nunca cambia de número, un número nunca se reutiliza y el de un Canal que desaparece queda reservado hasta que vuelva.
_Avoid_: LCN, dial

**Grupo** (`Group`):
Una categoría de Canales tal como la declara la Lista (por ejemplo `news`), mostrada con su nombre en español cuando se conoce.
_Avoid_: categoría, género

**Canal oculto** (`hiddenChannel`):
Un Canal que el usuario sacó de la vista de una Lista: no aparece en el Selector ni en el Zapping ni se salta a él con los números, pero **conserva su Número de canal** (quedan huecos). Se oculta por Lista (`hidden:<id>`) y se devuelve desde Ajustes → Canales ocultos. Si el Canal oculto es un **Favorito**, el Favorito se queda en Favoritos; si es el que se está viendo, sigue reproduciéndose y el Zapping continúa desde su lugar. Teclear su número dice "No existe el canal N".
_Avoid_: borrado, bloqueado

**Opciones del canal** (`ChannelOptions`):
El menú pequeño de un Canal: ★ Agregar a / Quitar de Favoritos, Ocultar canal y, solo para el Canal que está en pantalla y tiene 2 o más Fuentes, *Probar otra fuente (2 de 3)*. En el televisor se abre con ▶ sobre el Canal (◀ lo cierra, OK elige, Back cierra todo; la pulsación larga de OK es un atajo oculto para Favorito, que no aparece en la ayuda de teclas). Dentro de Favoritos solo ofrece *Quitar de Favoritos*; en el teléfono vertical se abre con pulsación larga sobre la fila, en una Hoja inferior (la ★ sigue en la fila). Con el puntero se abre con el ⋯ de la fila (al pasar el mouse) o con clic derecho, en un menú en el centro de la columna que se cierra al hacer clic fuera; en el teléfono horizontal, con pulsación larga. No hay tecla de color.
_Avoid_: menú contextual, tecla amarilla

**País** (`country`):
El código de país de un Canal, tomado de la etiqueta final de su nombre en el M3U (por ejemplo `[CL]`).

### Reproducción

**Zapping** (`zap`):
Pasar al Canal anterior o siguiente dentro del Alcance del Zapping, dando la vuelta al llegar al final, sin salir de la pantalla completa.
_Avoid_: cambiar de canal (cuando se refiere específicamente a ↑/↓ o CH+/CH−)

**Alcance del Zapping** (`ZapScope`):
Los Canales que recorre el Zapping: el Grupo desde el que el espectador eligió el Canal (*Noticias*, *Música*…), *Todos* (la Lista entera) o *Favoritos*. Se recuerda al reabrir. Dentro de un Grupo el Número de canal sigue siendo el de la Lista; en Favoritos es la posición entre ellos (★ 1…). En Favoritos el Zapping recorre todos los Favoritos en su orden, de cualquier Lista, y cada uno se reproduce desde sus propias Fuentes sin cambiar la Lista activa. Las teclas de número saltan al Número de la Lista completa y devuelven el alcance a *Todos*.
_Avoid_: filtro, lista actual

**Ver TV** (`TvScreen`):
La pantalla principal: el Canal a pantalla completa, con Zapping y el Banner de canal. Abrir la app es ver TV.
_Avoid_: reproductor, player (para la pantalla)

**Banner de canal** (`ChannelBanner`):
El aviso breve que aparece al sintonizar un Canal, con su Número, logo, nombre, Grupo y estado (*En vivo*, *Conectando…*, *Cargando…*, *Sin señal*). Desaparece solo a los 4 s; se queda mientras el Canal conecta, carga, no tiene señal o no está disponible.
_Avoid_: OSD, info bar, playback bar

**Cargando** (`buffering`):
El estado de un Canal que ya se veía y se detiene esperando datos. El Banner lo dice solo si la espera dura más de 500 ms; al volver los datos, vuelve a *En vivo*. La app no ofrece pausa ni «volver al vivo»: si el video queda a más de ~10 s de su posición normal en vivo, salta solo (web).
_Avoid_: buffering (en la UI), diferido, fuera de vivo

**Fuente recordada** (`SourceMemory`):
La Fuente que llegó al primer cuadro de un Canal en este dispositivo. El sintonizador la prueba primero la vez siguiente y, si falla, la olvida y sigue con las demás en el orden de siempre. Se guarda por Lista e Identidad de canal (el mismo Canal en dos Listas son dos entradas), con tope de ≈ 200 (se descartan las más antiguas), y solo cuando cambia. Sirve para cualquier Lista y no tiene pantalla ni ajuste.
_Avoid_: caché de Fuentes, Fuente favorita

**Probar otra fuente** (`nextSourceIndex`, `tune(channel, { from })`):
La opción de Opciones del canal con la que el espectador salta a la Fuente siguiente cuando la que ve «funciona» pero no es el Canal (rayas, barras, una imagen fija), algo que el sintonizador no puede notar. La etiqueta lleva la posición de la Fuente que se va a probar (*2 de 3*; de la última vuelve a la 1) y la numeración es la del Canal en su Lista, no el orden en que el sintonizador las prueba. Cierra el Selector (o la Hoja), sintoniza desde esa Fuente (si falla sigue y da la vuelta, así la que se veía queda al final) y avisa «Fuente 2 de 3». La que llega a su primer cuadro queda como Fuente recordada. Solo se ofrece mientras el Canal no está en *Canal no disponible*.
_Avoid_: cambiar de servidor, siguiente stream

**Sin señal** (`lost`):
El estado de un Canal que se veía y se cortó a mitad de transmisión. La app reintenta sus Fuentes desde la primera; si ninguna responde, pasa a Canal no disponible.
_Avoid_: error de stream, canal caído

**Forma de uso** (`InputMode`):
Cómo se está usando la app ahora: `remote` (control remoto o teclado), `pointer` (mouse) o `touch` (dedo). Es la del último evento recibido; el televisor siempre está en `remote`. Cada forma de uso decide qué se ve (ayuda de teclas, barra de controles, botones sobre el video). Ver ADR-0012.
_Avoid_: modo de entrada, dispositivo (para la forma de uso)

**Controles** (`Controls`):
Los botones sobre el video de las formas de uso *puntero* y *toque*: ▲▼ (Canal anterior/siguiente), sonido, Ventana flotante (donde el navegador la soporta) y pantalla completa. En pantalla completa aparecen igual, junto con el Banner de canal y el Selector de canales, sobre el video. Con el puntero aparecen al mover el mouse y se ocultan, con el cursor, tras 3 s quieto; con toque, al tocar el video. El control remoto no tiene Controles.
_Avoid_: barra de reproducción, toolbar

**Pantalla completa** (`fullscreen`):
Solo el video ocupa toda la pantalla, no la app. En Android el video gira a horizontal mientras dura (se bloquea la orientación); al salir, el teléfono vuelve a vertical. En iPhone es la pantalla completa propia de Safari para el `<video>`.
_Avoid_: modo cine

**Ventana flotante** (`floating window`, Picture-in-Picture):
El video en una ventanita sobre otras apps. El botón aparece solo donde el navegador la ofrece; nunca en el televisor.
_Avoid_: PiP (en la UI), miniatura

**Selector de canales** (`ChannelPicker`):
El panel superpuesto que se abre con OK para elegir Canal, con una columna de Grupos y otra de Canales. La columna de Grupos muestra ★ Favoritos, un divisor, el nombre de la Lista activa con sus Grupos, y al fondo *Listas* y *Ajustes*. *Listas*, *Agregar lista*, la confirmación de eliminar y *Ajustes* ocupan cada una todo el panel. En el televisor, Back cierra todo y deja el video; ◀ es el paso atrás (excepción: en Agregar lista, Back cierra el teclado y luego cancela).
_Avoid_: sidebar, lista de canales, guía

**Canal no disponible** (`unavailable`):
El estado de un Canal cuando ninguna de sus Fuentes se puede reproducir en la Plataforma actual, sin importar la causa. En la web, si todas fallaron porque el navegador las bloquea (el servidor no envía CORS), la tarjeta dice «Este canal no se puede ver en el navegador» y «Probablemente funciona en la app del televisor.»
_Avoid_: error de stream, canal caído

**Diagnóstico** (`Diagnostics`):
La capa oculta, sobre Ver TV, que muestra versión, Plataforma, Lista y tiempos medidos (arranque, apertura → video, Zapping). Se abre y cierra con la tecla azul (F4 o `?` en el teclado).

### Plataformas

**Plataforma** (`Platform`):
Un entorno donde se distribuye la app: Web, Tizen (Samsung), webOS (LG) o Android TV.
_Avoid_: target, dispositivo

**App instalable** (`InstallableApp`):
La versión web vista como Progressive Web App: se instala en el teléfono o el computador, abre a pantalla completa con su ícono y arranca sin red. Es solo de la Plataforma Web; el televisor no la tiene. Sin red abre en el último Canal con la Lista guardada (la copia de la Lista vive en IndexedDB, no en el worker); los Canales siguen necesitando red.
_Avoid_: PWA (en la UI), app offline

**Copia de la app** (`appCopy`):
Los archivos de la build (página, JS, CSS, tipografías, íconos) que el *service worker* guarda al visitar la web, para abrirla sin red. Es una lista cerrada: nunca guarda Listas, streams ni logos. Se renueva sola con cada versión nueva (la página se pide primero a la red). Cada vista previa de un PR tiene su propia copia, en su carpeta.
_Avoid_: caché de la Lista, modo offline
