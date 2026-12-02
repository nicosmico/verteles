# 06 — Ajustes

**Tipo:** AFK · **Depende de:** 04, 05 · **Issue:** [#54](https://github.com/nicosmico/verteles/issues/54)

## Qué construir

Pantalla: [`06-tv-ajustes`](../../design/fase-3/06-tv-ajustes.png). *Ajustes* se habilita y abre un panel completo (◀ vuelve al Selector; Back cierra todo y deja el video; pie: *Back Cerrar todo*):

- **Actualizar listas ahora**: actualiza todas las guardadas, con avance y resultado por Lista, sin bloquear las teclas.
- **Canales ocultos**: por Lista, con la cantidad; entrar muestra sus Canales y OK (o tocar) **devuelve** cada uno. `VirtualList` si pasa de ~30.
- **Acerca de**: versión y Plataforma.

Demo: ocultar tres Canales, abrir Ajustes → Canales ocultos y devolver uno.

## Criterios de aceptación

- [ ] E2E teclado: Ajustes → Canales ocultos → devolver un Canal, que reaparece en el Selector con su Número.
- [ ] *Actualizar listas ahora* muestra el resultado de cada Lista y no bloquea las teclas.
- [ ] Lista de ocultos virtualizada si supera ~30.
- [ ] ◀ vuelve de Canales ocultos a Ajustes y de Ajustes al Selector; Back cierra todo y deja el video.
