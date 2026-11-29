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

- [ ] Unit (TDD): navegación del Selector sobre `focusMap`: columnas, memoria de posición, foco inicial en el Canal actual y filtro por Grupo.
- [ ] E2E: OK abre en el Canal actual; ▼ + OK sintoniza; un Grupo filtra; Back cierra sin cambiar nada.
- [ ] E2E Tizen: OK abre el Selector.
- [ ] Lista virtualizada, sin lecturas de layout en las teclas, y FPS en Diagnóstico.
