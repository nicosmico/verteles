# 05 — Eliminar y actualizar Listas

**Tipo:** AFK · **Depende de:** 02, 04 · **Issue:** pendiente

## Qué construir

- **Acciones de una Lista guardada**: con el control, ▶ sobre la fila abre **Actualizar ahora** y **Eliminar**; en teléfono y puntero, botones en la fila.
- **Actualizar**: descarga de nuevo; si cambió, reemplaza la copia y rehace el Selector (la Lista activa, sin mover el Canal en pantalla); si no, avisa "Ya está al día". Falla con aviso, sin tocar la copia.
- **Eliminar**: pide confirmación; borra la Lista, su copia, sus Canales ocultos y sus Favoritos pendientes de completar (los Favoritos con copia se quedan). Si era la activa, pasa a serlo la primera de las otras. **La última Lista no se puede eliminar.**
- Máximo de Listas guardadas (10).

Demo: eliminar la Lista activa y ver cómo la app pasa a otra; actualizar y ver el aviso.

## Criterios de aceptación

- [ ] Unit (TDD): eliminar (activa, no activa, última, inexistente); límite de Listas; actualizar sin cambios y con cambios.
- [ ] E2E teclado: ▶ → Eliminar → confirmar; Actualizar con aviso.
- [ ] E2E teléfono: botones de la fila, confirmación táctil.
- [ ] Al eliminar no queda texto huérfano en `Storage`.
