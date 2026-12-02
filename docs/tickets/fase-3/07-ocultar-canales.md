# 07 — Ocultar Canales

**Tipo:** AFK · **Depende de:** 02 · **Issue:** pendiente

## Qué construir

- `domain/playlist/hidden.ts` (puro): Identidades de canal ocultas **por Lista**, en `Storage` (`hidden:<id>`).
- Un Canal oculto no aparece en el Selector, no entra al Zapping y los números del control no saltan a él. **Su Número de canal no cambia** (quedan huecos; pregunta 4 de la spec). Favoritos no se ve afectado por ocultar en una Lista.
- **Control remoto**: tecla amarilla sobre un Canal del Selector lo oculta, con el aviso "Canal oculto · Ajustes lo devuelve". En el teclado, una tecla equivalente (se define junto a F4 y `?`).
- **Teléfono y puntero**: botón ⊘ en la fila (con puntero, al pasar el mouse, como la ★; con el dedo, siempre visible).
- Ocultar el Canal en pantalla no lo corta; el próximo Zapping parte de su posición.
- La ayuda de teclas del pie del Selector suma la tecla amarilla.

Demo: ocultar un Canal desde el Selector y ver que el Zapping pasa de largo.

## Criterios de aceptación

- [ ] Unit (TDD): ocultar y devolver; por Lista; efecto en Selector, Zapping y números; Número intacto; Canal oculto que desaparece de la Lista.
- [ ] E2E teclado: la tecla oculta, el Zapping lo salta, el número de un Canal oculto da "No existe".
- [ ] E2E teléfono: ⊘ oculta.
- [ ] E2E Tizen: la tecla amarilla oculta.
- [ ] La ayuda de teclas del Selector sigue en una sola línea.
