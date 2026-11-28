# 04 — Tres formas de uso

**Tipo:** AFK · **Depende de:** 03

## Qué construir

ADR-0012 aplicado a Ver TV: `ui/input/inputMode.ts` (evento → `remote | pointer | touch`; Tizen siempre `remote`), barra de controles con puntero (▲▼, sonido, pantalla completa; se oculta con el cursor tras 3 s), toque (tocar el video muestra/oculta controles; deslizar ▲▼ cambia de Canal) y teléfono vertical (video arriba; Banner como tarjeta y botones Anterior/Siguiente debajo). Objetivos táctiles ≥ 44 px; hover con el estilo del foco.

**Del ticket 03:** Ver TV muestra la ayuda de teclas según `platform.pointerInput` y, en la web, dos botones *Anterior / Siguiente* provisorios (`zapButtons` en `src/ui/tv/TvScreen.tsx`). Este ticket los reemplaza: la ayuda de teclas sigue a la forma de uso `remote` (también el teclado en la web) y los botones pasan a la barra de puntero y al teléfono vertical.

## Criterios de aceptación

- [ ] Unit (TDD): `inputMode` para cada evento y para Tizen.
- [ ] E2E puntero: mover el mouse muestra la barra; 3 s quieto la oculta; una tecla la oculta.
- [ ] E2E teléfono vertical: Siguiente cambia Canal; deslizar ▲ cambia Canal; tocar el video muestra los controles.
- [ ] E2E Tizen: sin barra ni botones.
