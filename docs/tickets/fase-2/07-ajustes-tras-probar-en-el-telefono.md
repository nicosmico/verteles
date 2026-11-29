# 07 — Ajustes tras probar en el teléfono

**Tipo:** AFK · **Depende de:** 01–05 · **Issue:** [#39](https://github.com/nicosmico/verteles/issues/39)

El dueño del TV probó la v0.3.0 en el teléfono (web) e hizo tres observaciones.

## Qué construir

1. **El Número no se repite.** El Banner muestra solo el nombre; el Número queda en la franja (`CANAL 001`).
2. **Favoritos se marca sin ocupar espacio.** Con Favoritos como Lista activa, la ★ sale del nombre: la franja dice `★ FAVORITO 01` en vez de `CANAL 001`.
3. **Scroll nativo en la web.** En el teléfono y con mouse, las listas de Canales usan el scroll del navegador (con inercia en el teléfono, rueda y barra en el computador), sin dejar de dibujar solo las filas visibles. En el TV siguen moviéndose por el foco, sin leer el layout (ADR-0008).
4. **Espaciado parejo en el teléfono vertical:**
   - las secciones (video, Banner, botones, Grupos) van separadas por `--space-4`, y la lista queda a `--space-3` de sus chips;
   - la lista se alinea con los mismos bordes que el resto;
   - la pastilla de sonido baja a la esquina inferior izquierda del video, para no tapar la tarjeta *Canal no disponible*.

## Criterios de aceptación

- [x] El nombre del Banner no lleva el Número; la franja lo muestra, y con Favoritos dice `★ FAVORITO NN`.
- [x] La lista del teléfono y la del Selector con mouse se desplazan con el scroll nativo; la rueda funciona y solo hay unas pocas filas en el DOM.
- [x] En el TV, el Selector no cambia: se mueve por foco.
- [x] En el teléfono vertical, el espaciado y la alineación son parejos, medidos en el navegador.
- [x] E2E en verde: las aserciones del nombre leen ahora el Número en la franja (`banner-number`).

## Notas de implementación

- **`VirtualList`** tiene un modo `native` (y `fill`, para ocupar el alto del contenedor):
  - el navegador desplaza la caja y las filas visibles se calculan desde `scrollTop` en el evento `scroll`;
  - `first` y `focused` solo llevan una fila a la vista;
  - los efectos se filtran con `createMemo`, porque reaccionar a cada cambio de la vista devolvía el scroll arriba al pasar el mouse.
- El modo `native` se activa en `PhoneChannelList` siempre y en `ChannelSelector` cuando hay puntero. En Tizen no cambia nada.
- En el Banner, el Número va en `[data-testid="banner-number"]`, que usan los e2e (59 aserciones actualizadas).
- La pastilla de sonido ya no captura toques (`pointer-events: none`). Cualquier toque en la pantalla activa el sonido, y en su nueva posición tapaba el inicio de un deslizamiento sobre el video.
