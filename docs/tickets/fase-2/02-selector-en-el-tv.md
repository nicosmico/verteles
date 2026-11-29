# 02 — Selector de canales en el TV

**Tipo:** AFK · **Depende de:** 01 · **Issue:** [#30](https://github.com/nicosmico/verteles/issues/30)

## Qué construir

OK, viendo TV, abre un panel a la izquierda (~55 % del ancho) sobre el video, según la guía visual (*Selector de canales*):

- **Encabezado**: `LISTA DE CHILE · 106 CANALES`.
- **Columna Grupos**: Todos, los Grupos de la Lista y, al final, *Listas* y *Ajustes* deshabilitados hasta la fase 3. *Favoritos* llega con el ticket 03.
- **Columna Canales**: virtualizada, con Número, logo y nombre; el Canal actual dice `VIENDO`.
- **Pie**: la ayuda de teclas.

Navegación:

- El foco empieza en el Canal actual, dentro de *Todos*.
- ▲▼ recorre la columna con foco; ◀ ▶ cambia de columna y cada una recuerda su posición.
- Al enfocar un Grupo, la columna Canales muestra los de ese Grupo.
- OK sintoniza y cierra; Back cierra sin cambiar nada.
- El Zapping sigue recorriendo la Lista completa: los Grupos solo filtran el Selector.

Implementación:

- Usa `focusMap` (ADR-0008) y `VirtualList` de la fase 0. Ninguna tecla lee el layout.
- Diagnóstico vuelve a mostrar FPS y peor cuadro (`frameMeter`) mientras se recorre el Selector.
- Si el JS inicial se acerca al presupuesto, el Selector se carga al primer OK.

## Criterios de aceptación

- [x] Unit (TDD): navegación del Selector sobre `focusMap`: columnas, memoria de posición, foco inicial en el Canal actual y filtro por Grupo.
- [x] E2E: OK abre en el Canal actual; ▼ + OK sintoniza; un Grupo filtra; Back cierra sin cambiar nada.
- [x] E2E Tizen: OK abre el Selector.
- [x] Lista virtualizada, sin lecturas de layout en las teclas, y FPS en Diagnóstico.

## Notas de implementación

- `src/ui/selector/selectorModel.ts`: el Selector sin DOM, sobre `focusMap`. Tiene dos zonas, Grupos y Canales.
  - Abre en *Todos* (o en *Favoritos* desde el ticket 03) con el foco en el Canal actual.
  - Al enfocar un Grupo, la lista de Canales se filtra; el foco va al Canal actual si está en ese Grupo, o al primero.
  - Lleva su propia posición de desplazamiento (`scrollToShow`).
- `focusMap` suma `focus(zone, index)`, `remember(zone, index)` (fija la posición sin mover el foco) e `indexIn(zone)`.
- `src/ui/selector/ChannelSelector.tsx`: solo dibuja la vista.
  - Grupos en monoespaciada, con *Listas* y *Ajustes* deshabilitados.
  - Canales con `VirtualList`: filas de 88 px, 9 visibles, el Número `007`, el logo o su inicial, el nombre y `VIENDO`.
  - El foco se marca con la fila llena de ámbar.
  - Las flechas del pie son SVG.
- `VirtualList` ya no impone el estilo de la fila con foco: lo decide cada lista.
- En Ver TV, OK abre el Selector, que toma las teclas mientras está abierto. La ayuda de teclas dice `OK Canales` y se oculta bajo el Selector.
- Diagnóstico tiene una fila **Selector** con los FPS y el peor cuadro de los últimos 10 s con el Selector abierto (`frameMeter`).
