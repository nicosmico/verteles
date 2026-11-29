# 05 — Selector en el teléfono y con puntero

**Tipo:** AFK · **Depende de:** 02, 03 · **Issue:** [#33](https://github.com/nicosmico/verteles/issues/33)

## Qué construir

- **Teléfono vertical:** la lista vive siempre bajo el video, debajo del Banner y de Anterior/Siguiente:
  - chips de Grupos deslizables (incluido Favoritos);
  - filas tocables con Número, logo, nombre y ★;
  - lista virtualizada.
- **Puntero y teléfono horizontal:** la barra de controles suma el botón **Canales**, que abre el Selector del ticket 02.
  - Con el mouse: clic en una fila sintoniza, la rueda desplaza, y cada fila muestra ★ al pasar el puntero.
  - Con el dedo: un toque sintoniza.
- El hover usa el mismo estilo que el foco (fila ámbar). Los objetivos táctiles miden al menos 44 px CSS.

## Criterios de aceptación

- [x] E2E teléfono vertical: tocar una fila sintoniza; un chip filtra por Grupo; la ★ marca un Favorito.
- [x] E2E puntero: el botón Canales abre el Selector; un clic en una fila sintoniza; la ★ marca un Favorito.
- [x] Objetivos táctiles ≥ 44 px CSS; lista virtualizada.

## Notas de implementación

- **Modelo compartido**: el teléfono vertical y el Selector del televisor usan `selectorModel`, así que la regla "desde Favoritos la Lista activa es Favoritos; desde Todos o un Grupo, la Lista importada" es la misma. Métodos nuevos, con tests unitarios: `selectGroup`, `tuneRow`, `focusRow`, `scrollTo`, `setVisibleRows` y `reveal`. `setFavorites` ahora conserva el desplazamiento en vez de volver arriba. La lógica de la rueda está en `list/wheel.ts` (con test).
- **Teléfono vertical** (`selector/PhoneChannelList`): chips de Grupos (botones con `aria-pressed`, deslizables con `overflow-x`) y una `VirtualList` de filas de 96 px de lienzo (≈ 52 px CSS). La lista ocupa el resto de la pantalla: cuántas filas caben se mide con un `ResizeObserver` (solo al cambiar el tamaño, nunca en una tecla) y se renderiza una fila más, cortada por el borde. Cuando cambia el Canal en pantalla (Siguiente, deslizar sobre el video), la lista se desplaza para mostrarlo (`reveal`). Arrastrar la lista la desplaza; un arrastre ya no cuenta como toque de fila (`VirtualList` ignora el clic si el puntero se movió más de 10 px).
- **Puntero y teléfono horizontal**: el botón **Canales** (`aria-label="Canales"`) abre el mismo `ChannelSelector`. En el Selector, clic en un Grupo lo selecciona, clic en una fila sintoniza y cierra, la rueda desplaza (un paso son dos filas), ✕ (`aria-label="Cerrar"`) cierra, y un clic o toque en el video junto al panel también cierra. La barra de controles se oculta mientras el Selector está abierto.
- **Hover = foco**: pasar el mouse por una fila mueve el foco del modelo a esa fila, así que hay una sola fila ámbar. Los Grupos usan `:hover` con el mismo relleno ámbar. La ★ de una fila aparece al pasar el puntero; con el dedo siempre está visible; una fila Favorita muestra su ★ ámbar llena.
- **Toque horizontal**: los 44 px CSS en un teléfono de lado equivalen a unos 130 px de lienzo (escala ≈ 0,36), así que con el dedo las filas miden 132 px (6 filas), los Grupos también (la columna se desplaza) y el pie de teclas se oculta. El token `--touch-tap` (132 px) reemplaza el 132 suelto de `Controls`.
- **Sin cambios para el control remoto**: en modo `remote` la ★ y ✕ no se dibujan (`display: none`), el texto de Favoritos vacío es el de siempre, y en Tizen (`platform.pointerInput` falso) el DOM del Selector no incluye botones (test en `tizen.spec.ts`). Con mouse o dedo el texto de Favoritos vacío cambia a "Haz clic en ★…" / "Toca ★…".
- **Fuera de alcance**: no se agregó "mantener presionado" sobre una fila táctil (el ticket pide solo ★), por eso el texto del teléfono dice "Toca ★ en un canal para agregarlo aquí." y no menciona mantener presionado.
- **Tests E2E**: `e2e/phone-list.spec.ts` (teléfono vertical y de lado, táctil) y `e2e/pointer-selector.spec.ts` (escritorio con mouse). El helper `swipe` pasó a `e2e/support.ts`. En los tests, el chip "Favoritos" se busca con `exact: true`, porque "Agregar a Favoritos" también contiene la palabra.
