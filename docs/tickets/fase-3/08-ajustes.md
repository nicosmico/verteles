# 08 — Ajustes

**Tipo:** AFK · **Depende de:** 05, 07 · **Issue:** pendiente

## Qué construir

*Ajustes* se habilita en el Selector (y como ⚙ en el teléfono vertical). Contenido mínimo (pregunta 8 de la spec):

- **Canales ocultos**: por Lista, con la cantidad; entrar muestra sus Canales y OK (o tocar) **devuelve** cada uno.
- **Actualizar Listas ahora**: actualiza todas las guardadas, con avance y resultado por Lista.
- **Acerca de**: versión, Plataforma y de dónde salen las Listas sugeridas (iptv-org).

Es una vista más del mismo panel (focusMap, `VirtualList` en la lista de ocultos si pasa de ~30).

Demo: ocultar tres Canales, abrir Ajustes → Canales ocultos y devolver uno.

## Criterios de aceptación

- [ ] E2E teclado: Ajustes → Canales ocultos → devolver un Canal, que reaparece en el Selector.
- [ ] E2E teléfono y puntero: lo mismo, con toque y mouse.
- [ ] *Actualizar Listas ahora* muestra el resultado de cada Lista y no bloquea las teclas.
- [ ] Lista de ocultos virtualizada si supera ~30.
