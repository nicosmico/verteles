# Spec — Fase 1: Ver TV

**Versión:** `v0.2.x` · **Estado:** cerrada (28-11-2026), ver [resultados](fase-1-resultados.md)

## Problema

La fase 0 probó en el televisor real que el stack aguanta (zapping 870 ms, lista a 56 FPS, arranque 776 ms), pero la app sigue siendo un spike: tres pantallas de prueba y ninguna forma de simplemente **ver TV**. Además, cada apertura descarga la Lista antes de sintonizar, la web no tiene sonido hasta que el navegador lo permite, y en teléfono y computador no hay controles en pantalla.

> Nota 29-11-2026 (decisión del dueño): el gesto de deslizar sobre el video para cambiar de Canal (historia 6 y siguientes menciones) se quitó. Tocar el video sigue mostrando/ocultando los Controles; el Zapping táctil usa los botones ▲▼.

## Solución

La primera versión para usar de verdad: abrir la app es **ver TV**. Sintoniza de inmediato el último Canal visto (Lista de Chile guardada en el dispositivo), se cambia de Canal con CH± / ▲▼ / botones / deslizar, y el **Banner de canal** con la dirección visual elegida (`docs/design/guia-visual.md`, [lienzo](https://claude.ai/artifact/GKqrF9XPChGnr7BEd2bViz), página 1) informa en cada momento qué se está viendo y en qué estado está. Funciona en las tres formas de uso (ADR-0012).

Las pantallas del spike desaparecen; Diagnóstico queda escondida tras la tecla azul (`?` / F4 en el teclado) para medir cada versión en el televisor.

## Historias

1. Como espectador, al abrir la app quiero ver de inmediato el último Canal que estaba viendo, sin esperar a que se descargue nada.
2. Como espectador, al cambiar de Canal quiero ver al instante su número, logo, nombre y Grupo, aunque el video tarde en llegar.
3. Como espectador, quiero saber si un Canal está conectando o no está disponible, y seguir cambiando de Canal sin quedar atrapado.
4. Como espectador en el televisor, quiero usar solo el control remoto, sin botones que estorben.
5. Como espectador en el computador, quiero controles al mover el mouse que desaparezcan solos (con el cursor) cuando no los uso.
6. Como espectador en el teléfono, quiero tocar el video para ver los controles y deslizar para cambiar de Canal; en vertical, botones Anterior/Siguiente bajo el video.
7. Como espectador web, quiero que el video empiece aunque el navegador bloquee el sonido, y activarlo con un toque.
8. Como espectador nuevo, la primera vez quiero ver que la app está cargando; sin internet y sin Lista guardada, quiero un mensaje claro y poder reintentar.
9. Como dueño del televisor, quiero abrir Diagnóstico con la tecla azul para medir cada versión.
10. Como espectador, quiero reconocer la app por su logo en la fila de apps del televisor y en la pestaña del navegador.

## Comportamiento

| Situación | Comportamiento |
|---|---|
| Apertura con Lista guardada | Sintoniza el último Canal (o el 1) al instante, sin esperar a leer la Lista (el último Canal se guarda completo, ticket 07); actualiza la Lista en segundo plano. Si el Canal ya no existe en la Lista nueva, se queda en el actual hasta el próximo Zapping |
| Primera apertura | Pantalla "Cargando la Lista de Chile…" con el logo |
| Sin internet y sin Lista guardada | "No pudimos cargar los canales" + **Reintentar** (con foco) |
| Zapping | El Banner cambia en el mismo cuadro de la tecla; el video llega después |
| Banner | Visible 4 s tras sintonizar, abrir la app u OK; permanente mientras dice *Conectando…* o *Canal no disponible* |
| Canal no disponible | Banner atenuado + tarjeta central con botón **Reintentar** (sin reintentos automáticos); la app se queda en el Canal. Reintentar vuelve a sintonizar el Canal desde su primera Fuente: con puntero o toque se pulsa; con control remoto sale enfocado y OK lo presiona (en ese estado OK no abre el Selector; ▲▼, CH± y números siguen cambiando de Canal) |
| Back | Primera vez: pastilla "Back · Presiona otra vez para salir"; segunda en 2 s: sale |
| Tecla azul / `?` / F4 | Abre y cierra Diagnóstico |
| Web sin permiso de sonido | Reproduce en silencio + pastilla "Toca para activar el sonido" |

Formas de uso (ADR-0012): control remoto/teclado sin botones y con ayuda de teclas; puntero con barra (▲▼, sonido, pantalla completa) que se oculta con el cursor tras 3 s; toque: tocar el video muestra/oculta controles, deslizar ▲▼ cambia de Canal; teléfono vertical con video arriba y Banner + botones debajo. El botón "Canales" llega en la fase 2.

## Decisiones de implementación

- **Lista guardada**: el texto M3U de la Lista sugerida de Chile se guarda en `Storage` con su fecha. Al abrir: si hay copia, se importa y se sintoniza al instante; la descarga corre en paralelo y, si trae cambios, reemplaza la Lista en memoria y la copia guardada. El orden y la Identidad de canal no cambian, así que el Canal actual sigue siendo válido.
- **Nombres de Grupo**: `domain/playlist/groupLabel.ts` traduce los Grupos conocidos (`news` → Noticias, `general` → General, `music` → Música, `animation` → Animación, `religious` → Religión, `outdoor` → Aire libre, `legislative` → Legislativo, `entertainment` → Entretención, `culture` → Cultura); los desconocidos van con mayúscula inicial.
- **Forma de uso activa**: `ui/input/inputMode.ts`, función pura que pasa de un evento (`key`, `pointer-move`, `touch`) a `remote | pointer | touch`. En Tizen siempre `remote`.
- **Visibilidad del Banner**: lógica pura con reloj inyectado (`ui/tv/bannerVisibility.ts`), igual que el Tuner.
- **Pantalla Ver TV** (`ui/tv/`) reemplaza al Shell del spike; reutiliza Tuner, Player, `zapIndex`, Storage y RemoteKeys de la fase 0. Diagnóstico pasa a `ui/diagnostics/` como capa superpuesta.
- **Fuentes** Big Shoulders Display (900) e Inter (400–600), woff2 propios con subconjunto latino, en el bundle (licencia OFL). Presupuesto de JS inicial sin cambio (60 KiB); las fuentes no cuentan como JS pero se vigila su peso.
- **Marca**: `docs/design/logo.svg` genera el ícono del televisor (`icon.png`), el favicon y el logo de la pantalla de carga.
- **Tokens**: `tokens.css` adopta la paleta pizarra/ámbar/crema y la zona segura del 5 %.
- Sin `backdrop-filter`; animaciones solo de `transform` y `opacity` (≤ 200 ms).

## Decisiones de testing

Seams (TDD):

- **Unit**: `groupLabel`; `inputMode`; `bannerVisibility` (4 s, permanente en conectando/no disponible, reinicio al zapear); política de Lista guardada (`loadPlaylist` con Storage y `fetchText` falsos: con copia sintoniza sin esperar, sin copia espera, sin red y sin copia da error, copia actualizada tras descargar).
- **E2E web** (Playwright): apertura sin Lista → pantalla de carga → Canal 1; reapertura con Lista guardada y red caída → sintoniza igual; sin red y sin Lista → Reintentar funciona; CH+ cambia el Banner al instante; Banner se oculta a los 4 s (reloj de Playwright); Canal no disponible mantiene el Banner; puntero muestra la barra y se oculta; teclado oculta la barra; teléfono vertical: tocar Siguiente cambia Canal; deslizar ▲ cambia Canal; pastilla de sonido; Back dos veces; Diagnóstico con F4.
- **E2E Tizen** (`file://`): arranca en Ver TV sin botones táctiles; tecla azul abre Diagnóstico.
- **En el televisor (HITL)**: zapping con el diseño nuevo, legibilidad desde el sillón, arranque con Lista guardada, ícono en la fila de apps.

## Fuera de alcance

Selector de canales, Favoritos, números del control y botón "Canales" (fase 2); gestión de Listas (fase 3); webOS (fase 4); búsqueda; animación de ondas para Canales de solo audio.

## Criterios de salida (televisor real)

| | Umbral |
|---|---|
| Zapping (tecla → primer cuadro) | Mediana < 1,5 s (fase 0: 870 ms) |
| Feedback del Banner | Cambia en el mismo cuadro de la tecla |
| Apertura con Lista guardada → la app pide el último Canal | < 1 s (cambiado el 28-11-2026: el criterio original, < 2 s hasta el primer cuadro, depende sobre todo del servidor del Canal; ver resultados) |
| JS inicial | < 60 KiB gzip |
