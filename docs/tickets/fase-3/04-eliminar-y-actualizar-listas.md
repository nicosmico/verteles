# 04 — Eliminar y actualizar Listas

**Tipo:** AFK · **Depende de:** 02, 03 · **Issue:** [#52](https://github.com/nicosmico/verteles/issues/52)

## Qué construir

Pantallas: [`02b-tv-listas-opciones`](../../design/fase-3/02b-tv-listas-opciones.png) y [`05-tv-eliminar`](../../design/fase-3/05-tv-eliminar.png).

- **Opciones de una Lista**: en Mis Listas, ▶ sobre la fila abre **Actualizar** y **Eliminar**; ◀ las cierra; Back cierra todo y deja el video.
- **Actualizar**: descarga de nuevo; si cambió, reemplaza la copia y rehace el Selector (si es la activa, sin mover el Canal en pantalla); si no, avisa "Ya está al día". Si falla, avisa sin tocar la copia.
- **Eliminar**: confirmación en **panel completo** que dice cuántos Favoritos se van con la Lista. Borra la Lista, su copia, sus Canales ocultos y sus Favoritos. Cualquier Lista, incluida Chile, **menos la última**. Si era la activa, pasa a serlo la primera de las otras y sintoniza su Canal 1. Los botones van lado a lado **[Eliminar] [Cancelar]** con el foco en Cancelar: ◀ ▶ pasan de uno a otro y OK confirma; **Back = Cancelar** (vuelve a Mis Listas, no cierra todo; pie: *◀▶ Elegir · OK Confirmar · Back Cancelar*). Nota: antes ◀ cancelaba y Eliminar quedaba inalcanzable con el control remoto.
- Solo la Lista activa se actualiza al abrir la app (las demás, desde aquí o desde Ajustes).

Demo: eliminar la Lista activa y ver cómo la app pasa a otra; actualizar y ver el aviso.

## Criterios de aceptación

- [x] Unit (TDD): eliminar (activa, no activa, última, Chile, inexistente); Favoritos y ocultos de la Lista se van; actualizar sin cambios y con cambios.
- [x] E2E teclado: ▶ → Eliminar → confirmación con el conteo de Favoritos → confirmar; ◀ cierra las opciones y Back cierra todo y deja el video; Actualizar con aviso.
- [x] La última Lista no ofrece Eliminar.
- [x] Al eliminar no queda texto huérfano en `Storage`.
