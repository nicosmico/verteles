# 03 — Favoritos entre Listas

**Tipo:** AFK · **Depende de:** 02 · **Issue:** pendiente

## Qué construir

Que Favoritos sobreviva al cambio de Lista (pregunta 3 de la spec).

- Cada Favorito guarda su Identidad de canal y una **copia mínima** del Canal (nombre, logo, Fuentes). Resolver Favoritos ya no necesita la Lista a la que pertenecen.
- La copia se actualiza cuando el Canal aparece en la Lista activa. Los Favoritos de la fase 2 (solo claves) siguen valiendo y se completan al verse el Canal; mientras no estén completos, no se muestran, pero no se borran.
- Marcar y desmarcar funcionan desde cualquier Lista. El grupo *Favoritos* y su numeración (★ 1…) no cambian.
- Sintonizar un Favorito de otra Lista no cambia la Lista activa.

Demo: marcar un Canal en Chile, activar otra Lista, abrir Favoritos y ver (y reproducir) el Canal.

## Criterios de aceptación

- [ ] Unit (TDD): Favorito de otra Lista se resuelve con su copia; la copia se actualiza; migración de claves de la fase 2; Favorito sin copia no se muestra ni se borra.
- [ ] E2E: marcar en una Lista, cambiar de Lista, el Favorito sigue en Favoritos y se reproduce.
- [ ] El tamaño guardado por Favorito es pequeño (sin copiar la Lista entera).
