# 04 — Tres formas de uso

**Tipo:** AFK · **Depende de:** 03

> Nota 29-11-2026 (decisión del dueño): el deslizar sobre el video para hacer Zapping, y sus tests, se quitaron. Se mantiene tocar el video (con `touch-action: none`).

## Qué construir

ADR-0012 aplicado a Ver TV: `ui/input/inputMode.ts` (evento → `remote | pointer | touch`; Tizen siempre `remote`), barra de controles con puntero (▲▼, sonido, pantalla completa; se oculta con el cursor tras 3 s), toque (tocar el video muestra/oculta controles; deslizar ▲▼ cambia de Canal) y teléfono vertical (video arriba; Banner como tarjeta y botones Anterior/Siguiente debajo). Objetivos táctiles ≥ 44 px; hover con el estilo del foco.

**Del ticket 03:** Ver TV muestra la ayuda de teclas según `platform.pointerInput` y, en la web, dos botones *Anterior / Siguiente* provisorios (`zapButtons` en `src/ui/tv/TvScreen.tsx`). Este ticket los reemplaza: la ayuda de teclas sigue a la forma de uso `remote` (también el teclado en la web) y los botones pasan a la barra de puntero y al teléfono vertical.

## Criterios de aceptación

- [x] Unit (TDD): `inputMode` para cada evento y para Tizen.
- [x] E2E puntero: mover el mouse muestra la barra; 3 s quieto la oculta; una tecla la oculta.
- [x] E2E teléfono vertical: Siguiente cambia Canal; deslizar ▲ cambia Canal; tocar el video muestra los controles.
- [x] E2E Tizen: sin barra ni botones.

## Notas de implementación

- `src/ui/input/inputMode.ts`: `inputMode(evento, plataforma)` es la regla pura (`key` → `remote`, `pointer-move` → `pointer`, `touch` → `touch`; en Tizen siempre `remote`). No recibe la forma de uso actual: el último evento decide, así que no habría qué hacer con ella. Junto a ella, `initialInputMode` (antes de cualquier evento: `touch` si el puntero principal es un dedo, `(pointer: coarse)`; si no, `remote`) y `swipeDirection` (arrastre vertical ≥ 50 px CSS y más vertical que horizontal; arriba = siguiente ▲). Las tres con unit tests.
- `src/ui/input/controlsVisibility.ts`: cuándo se ven los Controles, con reloj inyectado como el Banner. `show()` en cada movimiento del mouse (3 s quieto lo oculta), `hide()` con cualquier tecla, `toggle()` en un toque (lo fija hasta el siguiente toque). Con unit tests.
- `src/ui/input/fullscreen.ts`: Fullscreen API sobre la página entera (los Controles siguen con el video). Sin la API (iPhone) el botón no se dibuja.
- Ver TV escucha `pointermove` (solo `pointerType === 'mouse'`; ignora una posición repetida, que es el navegador reevaluando el hover tras un cambio de layout) y `pointerdown` táctil en `window`, y las teclas por el bus de teclas. Solo registra los de puntero donde `platform.pointerInput`: un control tipo air-mouse del televisor no debe pagar por cada `pointermove` ni cambiar la forma de uso. La forma de uso queda en `data-input` de `[data-testid="tv"]`, y `data-controls` indica si los Controles se ven.
- Control remoto/teclado: ayuda de teclas (ahora según la forma de uso, no según `platform.pointerInput`), sin botones. Puntero: `Controls` (barra abajo al centro, ▲▼ y pantalla completa) y `cursor: none` sobre Ver TV mientras están ocultos. Hover = estilo del foco (fondo elevado y borde interior ámbar, solo con `@media (hover: hover)` para que un toque no lo deje pegado). La tecla azul (Diagnóstico) no pasa por el bus, así que no cambia la forma de uso.
- Toque: los manejadores van en el video (`touch-action: none`): soltar sin moverse más de 12 px alterna los Controles; deslizar ≥ 50 px hace Zapping. Solo se leen coordenadas del evento, ningún layout. Los Controles táctiles no se ocultan solos (la tabla de la guía: otro toque los oculta). En horizontal los botones táctiles miden 132 px de lienzo: el lienzo de 1920 px se dibuja a ~0,36 en un teléfono de lado, y eso da ≥ 44 px CSS.
- Teléfono vertical: video 16:9 arriba (720 × 405 de lienzo), Banner como tarjeta bajo él (siempre visible: `.hidden` no aplica en vertical) y botones grandes *Anterior* / *Siguiente* (Siguiente en ámbar), de 120 px de lienzo (~65 px CSS). Sobre el video, al tocarlo, solo el botón de pantalla completa (88 px de lienzo, 48 px CSS). La orientación se resuelve solo con CSS (`[data-orientation]`): ambos juegos de botones están en el DOM y el que no corresponde queda en `display: none`, así que cada nombre accesible aparece una sola vez. La geometría vive una sola vez en `tokens.css` (`--portrait-video-h`, `--portrait-banner-top`, `--portrait-banner-h`, `--portrait-zap-top`, `--portrait-tap`); el alto fijo del Banner y la posición fija de los botones evitan que salten al cambiar de Canal o de estado.
- Se quitaron los `zapButtons` provisorios; se mantienen los nombres accesibles "Canal anterior" / "Canal siguiente". Flechas e ícono de pantalla completa en SVG (`src/ui/tv/icons.tsx`).
- Corregido de paso (ticket 03): `data-screen='tv'` (todo transparente para AVPlay) se aplicaba también en la web, donde dejaba el fondo blanco alrededor del video en vertical. Ahora solo en Tizen.
- Fuera de este ticket: el botón de sonido (ticket 05) y "Canales" (fase 2) no están en los Controles.
- E2E: `e2e/input.spec.ts` (puntero: barra, 3 s con `page.clock`, cursor, tecla, ▲▼, hover), `e2e/phone.spec.ts` (vertical: botones, orden y tamaño, deslizar con eventos táctiles reales por CDP, arrastre corto, tocar el video; horizontal: Controles táctiles) y `e2e/tizen.spec.ts` (ningún botón ni barra, ni moviendo un puntero).
- Los e2e fijan el puerto 4173 y reutilizan un servidor ya abierto (`reuseExistingServer`): con otro worktree sirviendo ahí corren contra *su* build, y fallan sin pistas claras.
