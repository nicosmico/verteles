# Spec — Fase 3: Mis Listas

**Versión:** `v0.4.0` · **Estado:** borrador para revisión (02-12-2026)

## Problema

Hasta la fase 2, Verteles solo conoce una Lista: la de Chile, fija en el código. Quien vive en otro país, o quiere los Canales de otra Lista, no puede usar la app. Tampoco puede sacar de la vista los Canales que nunca mira (el Zapping pasa por todos), y en el Selector *Listas* y *Ajustes* siguen deshabilitados.

## Solución

Que el espectador arme sus propias Listas, sin salir de la app y en las tres formas de uso (ADR-0012):

- **Catálogo de Listas sugeridas**: una por país, de [iptv-org](https://github.com/iptv-org/iptv). Se elige un país y la Lista queda agregada.
- **Agregar por URL**: pegar la dirección de cualquier M3U (teléfono y computador; ver "Fuera de alcance" para el televisor).
- **Cambiar la Lista activa**, **eliminar** y **actualizar** Listas.
- **Ocultar Canales** de una Lista, y devolverlos desde **Ajustes**.
- **Favoritos** que sobreviven al cambio de Lista.

Diseño: [`docs/design/guia-visual.md`](../design/guia-visual.md) (*Archivo ámbar*); las pantallas nuevas reutilizan el Panel, las filas y el foco del Selector.

## Historias

1. Como espectador, quiero agregar la Lista de mi país desde un catálogo, sin buscar ni escribir direcciones.
2. Como espectador, quiero cambiar la Lista activa y que el Selector, el Zapping y los Números pasen a ser los de esa Lista.
3. Como espectador, quiero agregar una Lista por su URL desde el teléfono o el computador.
4. Como espectador, quiero eliminar una Lista que ya no uso y actualizarla cuando cambió.
5. Como espectador, quiero ocultar los Canales que no veo, para que el Selector y el Zapping no pasen por ellos, y poder devolverlos.
6. Como espectador, quiero que mis Favoritos sigan ahí aunque cambie de Lista.
7. Como espectador, quiero que el televisor no se trabe ni se ponga lento al agregar o abrir una Lista grande.
8. Como espectador, quiero que todo esto se pueda hacer con el control remoto, con el dedo o con el mouse.

## Comportamiento

| Situación | Comportamiento |
|---|---|
| *Listas* en el Selector | Se habilita. OK abre **Mis Listas**: un panel (mismo lugar y estilo que el Selector) con las Listas guardadas (la activa dice `ACTIVA`, con su cantidad de Canales) y, al final, la fila **Agregar Lista** |
| OK sobre una Lista guardada | La activa y vuelve al Selector con esa Lista. El Canal que se estaba viendo sigue en pantalla hasta que se elija otro; el foco del Selector parte en el Canal 1 |
| ▶ sobre una Lista guardada | Abre sus acciones: **Actualizar ahora** y **Eliminar** (con confirmación) |
| **Agregar Lista** | Abre el **catálogo de países** (≈ 250, virtualizado): fila con nombre en español y código. OK sobre un país descarga y agrega su Lista, la activa y avisa "Lista de Chile agregada · 214 Canales" |
| País ya agregado | La fila dice `AGREGADA`; OK la activa |
| Descarga que falla | Aviso en el panel ("No se pudo descargar la Lista"); no se agrega nada. Reintentar con OK |
| Descarga lenta | Fila con `DESCARGANDO…`; el video, el Selector y las teclas siguen respondiendo |
| Agregar por URL (teléfono y puntero) | **Agregar Lista** ofrece, además del catálogo, un campo "Dirección de la Lista (M3U)". Valida que sea `http(s)` y que traiga al menos un Canal; el nombre se pide o se toma del host |
| Agregar por URL en el televisor | No se ofrece: la fila no aparece y el panel dice "Para agregar una dirección, usa el teléfono o el computador" (las Listas viven en cada dispositivo; ver "Preguntas abiertas") |
| Eliminar la Lista activa | Pasa a ser activa la primera de las otras. La última Lista no se puede eliminar |
| Lista activa distinta | El Alcance del Zapping vuelve a *Todos* (los Grupos son de cada Lista). Si el Canal en pantalla no está en la Lista, ▲▼ parte desde su Canal 1 |
| Favoritos | Siguen siendo los mismos al cambiar de Lista: se reproducen aunque su Lista no sea la activa. Se marcan igual que antes, desde cualquier Lista |
| Ocultar un Canal (televisor) | Tecla **amarilla** sobre un Canal del Selector. Aviso "Canal oculto · Ajustes lo devuelve" |
| Ocultar un Canal (teléfono y puntero) | Botón ⊘ en cada fila (en el puntero aparece al pasar el mouse, como la ★) |
| Canal oculto | No aparece en el Selector ni en el Zapping ni se salta a él con los números; conserva su Número de canal (la numeración de la Lista no cambia) |
| Ocultar el Canal en pantalla | Sigue en pantalla; el próximo Zapping parte desde su posición |
| Ajustes | Se habilita. Contiene: **Canales ocultos** (por Lista, con botón para devolverlos), **Actualizar Listas ahora** y **Acerca de** (versión y Plataforma) |
| Apertura de la app | Carga la Lista activa desde la copia guardada y la actualiza en segundo plano, como hoy. Las otras Listas no se tocan hasta activarlas o actualizarlas |
| Primera apertura tras actualizar la app | La Lista de Chile sigue agregada y activa; nada se pierde |

## Decisiones de implementación

- **Registro de Listas** (`domain/playlist/library.ts`, puro): la lista ordenada de Listas guardadas (`{ id, name, url, country? }`), la Lista activa y las operaciones agregar, eliminar y activar. El `id` es la URL. Se guarda en `Storage` (`playlists`, `activePlaylist`). Si no hay registro, es `[CHILE]` (migración sin pérdida). El texto de cada Lista sigue en `playlist:<url>` (como en la fase 1).
- **Catálogo** (`domain/playlist/suggested.ts`): una tabla de códigos de país; la URL de cada una es `https://iptv-org.github.io/iptv/countries/<cc>.m3u` y el nombre en español sale de `Intl.DisplayNames` (Chromium ≥ 81, dentro del piso de ADR-0002). Va en un módulo que se carga al abrir *Agregar Lista*, fuera del JS inicial. **No se descarga el índice de iptv-org** (`index.country.m3u` junta todos los países y pesa varios MB). No se pudo confirmar en esta sesión el formato de `api/countries.json` ni la respuesta de un `<cc>.m3u` (la red está bloqueada para `iptv-org.github.io`); se confirma en el ticket 02 contra el archivo real, incluidas las cabeceras CORS que necesita la web (ADR-0004).
- **Formato de las Listas de iptv-org**: traen `tvg-id`, `tvg-logo` y `group-title`, pero sus nombres no llevan la etiqueta `[CL]` de la Lista de Chile, así que el filtro por País de `importPlaylist` pasa a ser opcional (solo lo usa la Lista de Chile). Los nombres traen sufijos de calidad (`(720p)`) y de estado (`[Geo-blocked]`); el ticket 02 decide con datos reales si se muestran o se limpian.
- **Parseo sin congelar el televisor** (ticket 01): `importPlaylist` pasa a una versión **por tandas** que cede el hilo cada ~200 entradas (`MessageChannel`/`setTimeout`, inyectado para testear). Se prefiere a un Web Worker: los Workers existen en Chromium 85, pero suman un segundo bundle al presupuesto de JS, copiar los Canales entre hilos tiene costo, y el televisor ya muestra el Canal con AVPlay detrás de la página. Si la medición en el TV con una Lista de miles de Canales no cumple los umbrales, se evalúa el Worker. Tope de tamaño de descarga (p. ej. 10 MB) para no llenar la memoria.
- **Descargas**: la Lista activa se refresca al abrir, como hoy; las otras, al activarlas o desde *Actualizar*. Una descarga en curso se puede cancelar (`AbortController`).
- **Favoritos entre Listas**: cada Favorito guarda su Identidad de canal y una copia mínima del Canal (nombre, logo, Fuentes), para reproducirlo sin cargar su Lista. La copia se actualiza cuando el Canal aparece en la Lista activa. Los Favoritos guardados en la fase 2 (solo claves) siguen valiendo y se completan al verse. Ver pregunta 3.
- **Canales ocultos** (`domain/playlist/hidden.ts`, puro): conjunto de Identidades de canal por Lista, en `Storage` (`hidden:<id>`). Se aplican al armar el Selector y el Alcance del Zapping; el Número de canal no cambia (pregunta 4).
- **Alcance del Zapping y último Canal**: al cambiar de Lista el Alcance vuelve a *Todos*; `lastChannel` sigue guardando el Canal entero (fase 1), así que la app reabre donde estaba aunque la Lista cambie.
- **Teclas de color**: `Yellow` ya existe en `RemoteKey`. En el teclado, una tecla equivalente (a definir en el ticket 07, junto a F4/`?`).
- **UI**: *Mis Listas* y el catálogo son vistas del mismo panel que el Selector, con `focusMap` y `VirtualList` (ADR-0008). Teléfono vertical: un botón con el nombre de la Lista sobre los chips de Grupos abre una hoja a pantalla completa con el mismo contenido; Ajustes, un ícono ⚙ al lado. Puntero y teléfono horizontal: *Listas* y *Ajustes* del panel, con mouse y dedo.
- Presupuesto de JS inicial sin cambio (60 KiB gzip): el catálogo, Mis Listas y Ajustes se cargan al abrirlos.

## Decisiones de testing

Seams (TDD):

- **Unit**:
  - `library`: agregar, eliminar (activa, última, inexistente), activar, migración desde el estado sin registro.
  - Parser por tandas: mismo resultado que el parser actual con Listas de ejemplo; cede el hilo con un planificador falso; filtro por País opcional; Lista de iptv-org de ejemplo (fixture).
  - `hidden`: ocultar, devolver, por Lista, efecto en Selector y Zapping, Número intacto.
  - `favorites`: Favorito de otra Lista se resuelve con su copia; la copia se actualiza.
  - Validación de URL (`http(s)`, vacía, sin Canales).
- **E2E web** (con Listas de ejemplo servidas localmente, sin red):
  - Agregar un país desde el catálogo, quedar activa, el Selector muestra sus Canales; recordarla al reabrir.
  - Cambiar a otra Lista y volver; los Favoritos siguen.
  - Eliminar una Lista; la última no se puede.
  - Ocultar un Canal y devolverlo desde Ajustes.
  - Teléfono vertical: la hoja de Listas, agregar por URL (válida e inválida), ocultar con ⊘.
  - Puntero: Listas y Ajustes desde el panel.
- **E2E Tizen**: *Listas* abre Mis Listas; agregar un país; tecla amarilla oculta; no hay campo de URL.
- **En el televisor (HITL)**: agregar una Lista grande sin que se trabe el video ni las teclas, recorrer un país con miles de Canales manteniendo ▼, comodidad del catálogo con el control.

## Fuera de alcance

- Escribir una URL con el control remoto: el teclado en pantalla es de la fase 8 (Buscar). Pasar Listas del teléfono al televisor con un **QR** está en "Después" del roadmap y no se adelanta. Mientras tanto, el televisor usa el catálogo.
- Reordenar Listas o Canales (Números a gusto), renombrar Listas, carpetas.
- Sincronizar Listas entre dispositivos (cada dispositivo guarda las suyas).
- Listas con usuario y contraseña, Xtream Codes, EPG.
- Combinar varias Listas en una sola vista.
- Una Lista con Canales de varios países filtrados por el usuario (más allá del catálogo por país).

## Criterios de salida (televisor real)

| | Umbral |
|---|---|
| Agregar una Lista grande (miles de Canales) | Ningún cuadro > 100 ms mientras se descarga y se parsea; las teclas responden |
| Abrir la app con la Lista activa guardada | Sin cambio frente a la fase 2 (apertura → video) |
| Recorrer el Selector de esa Lista manteniendo ▼ | ≥ 50 FPS de promedio; ningún cuadro > 100 ms |
| Catálogo de países | Se recorre manteniendo ▼ sin saltos |
| Ocultar con la tecla amarilla y volver a verlo desde Ajustes | Funciona en el control real |
| JS inicial | < 60 KiB gzip |

## Tickets

Ver [`docs/tickets/fase-3/`](../tickets/fase-3/README.md). Issue de la fase: pendiente.

## Preguntas abiertas para el dueño

1. **¿Cómo se agregan Listas por URL si el televisor no puede escribir?** Recomiendo: el televisor usa solo el catálogo; teléfono y computador agregan por URL. Las Listas viven en cada dispositivo, así que lo agregado por URL en el teléfono **no** llega al televisor hasta el QR (roadmap, "Después").
2. **¿Qué trae el catálogo?** Recomiendo un país por Lista con la URL de iptv-org y los nombres en español generados por el navegador, sin descargar ningún índice. Chile seguirá agregada por defecto con la Lista de Alplox; si además se agrega la de iptv-org, se muestra como "Chile · iptv-org".
3. **¿Los Favoritos se ven desde cualquier Lista?** Recomiendo que sí: cada Favorito guarda una copia mínima del Canal y se reproduce aunque su Lista no sea la activa. La alternativa más simple (mostrar solo los que están en la Lista activa) hace que Favoritos parezca vacío al cambiar de Lista.
4. **¿Qué pasa con los Números al ocultar un Canal?** Recomiendo que los Números **no cambien** (quedan huecos): lo que el espectador memorizó sigue valiendo y ocultar no mueve nada. Los números de un Canal oculto responden "no existe".
5. **¿Con qué tecla se oculta un Canal en el televisor?** Recomiendo la tecla amarilla (la roja y la verde quedan libres para otras fases); en teléfono y puntero, un botón ⊘ en la fila. Se devuelven desde *Ajustes → Canales ocultos*. Sin confirmación al ocultar.
6. **¿Se puede eliminar la Lista de Chile?** Recomiendo que sí (es una Lista como las demás), pero nunca la última. Se pide confirmación al eliminar.
7. **¿Cuántas Listas y cuánto se refrescan?** Recomiendo un máximo de 10 Listas guardadas; solo la activa se refresca al abrir la app (las otras, al activarlas o con *Actualizar*), para no gastar red ni memoria en el televisor.
8. **¿Qué lleva Ajustes en esta fase?** Recomiendo lo mínimo: Canales ocultos, Actualizar Listas ahora y Acerca de (versión y Plataforma). Idioma, calidad y otras opciones quedan para cuando haya una necesidad real.
9. **¿Al cambiar de Lista, el Canal que se ve se corta?** Recomiendo que no: sigue en pantalla hasta que se elija otro (el Selector abre en el Canal 1 de la Lista nueva). La alternativa es sintonizar el Canal 1 de inmediato.
10. **¿Hace falta filtrar contenido para adultos?** No pude confirmar en esta sesión si las Listas por país de iptv-org lo excluyen (el proyecto los separa en un archivo aparte). Recomiendo verificarlo en el ticket 02 con el archivo real y, si aparece, ocultar ese Grupo al agregar.
