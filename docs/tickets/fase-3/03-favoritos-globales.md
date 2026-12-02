# 03 — Favoritos globales

**Tipo:** AFK · **Depende de:** 02 · **Issue:** [#51](https://github.com/nicosmico/verteles/issues/51)

## Qué construir

Un solo Favoritos para todas las Listas, separado de la Lista activa. Pantallas: [`10-tv-favoritos`](../../design/fase-3/10-tv-favoritos.png) y [`09-phone-favoritos`](../../design/fase-3/09-phone-favoritos.png).

- Cada Favorito guarda su Lista, su Identidad de canal y una **copia mínima** del Canal (nombre, logo, Fuentes): se reproduce sin cargar su Lista. La clave es (Lista, Canal): el mismo Canal en dos Listas son dos Favoritos. La copia se actualiza cuando el Canal aparece en la Lista activa.
- Los Favoritos de la fase 2 (solo claves) se migran a Chile y se completan al verse el Canal; mientras no estén completos no se muestran, pero no se borran.
- Las filas de Favoritos muestran el nombre de la Lista, pequeño, bajo el nombre del Canal. Numeración ★ 1… como hasta ahora.
- Sintonizar un Favorito no cambia la Lista activa. Marcar y desmarcar siguen funcionando desde cualquier Lista.
- Eliminar una Lista (ticket 04) borrará sus Favoritos: aquí se deja la operación y el conteo en el dominio.

Demo: marcar un Canal en Chile, activar otra Lista, abrir ★ Favoritos y ver (y reproducir) el Canal con "Chile" bajo su nombre.

## Criterios de aceptación

- [x] Unit (TDD): clave (Lista, Canal); mismo Canal en dos Listas = dos Favoritos; Favorito de otra Lista se resuelve con su copia; la copia se actualiza; migración de la fase 2; sin copia no se muestra ni se borra; borrar los de una Lista devuelve cuántos eran.
- [x] E2E: marcar en una Lista, cambiar de Lista, el Favorito sigue, muestra su Lista y se reproduce sin cambiar la Lista activa.
- [x] El tamaño guardado por Favorito es pequeño (sin copiar la Lista entera).
