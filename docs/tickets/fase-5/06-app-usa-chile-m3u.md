# 06 — Verteles Chile: la app usa `chile.m3u` y migra sin pérdida

**Tipo:** AFK · **Depende de:** 02, 05 · **Issue:** [#83](https://github.com/nicosmico/verteles/issues/83)

## Qué construir

Lo que el espectador nota: la Lista se llama *Verteles Chile*, es la nueva, y no pierde nada al actualizar.

- `suggested.ts`: *Chile* pasa a llamarse **Verteles Chile** y a `https://nicosmico.github.io/verteles/chile/chile.m3u`. Es la única Lista que viene cargada. Sin Lista de respaldo: si `chile.m3u` no baja, se usa la copia guardada; sin copia (instalación nueva sin red), el error de siempre con Reintentar.
- **Migración** en `library.ts`: la Lista de Chile conserva su `id` (la URL de Alplox) y cambia su `url` y su nombre (a *Verteles Chile*, salvo que el espectador lo haya cambiado); así Favoritos (`listId`), Canales ocultos (`hidden:<id>`) y la Lista activa siguen apuntando bien. Quien eliminó Chile no la recupera; instalaciones nuevas empiezan con la URL nueva.
- La copia guardada es por `url`: tras actualizar, la primera apertura sintoniza el último Canal con sus Fuentes ya guardadas y baja el archivo; sin red, sigue con la copia antigua; cuando la nueva está lista, borra la antigua.
- Las claves coinciden con las de hoy (ticket 01), así que nada de lo guardado por clave se rompe.

Demo: con el estado de `v0.4.x` (Favorito, Canal oculto, último Canal) abrir la versión nueva y ver *Verteles Chile* con los tres intactos y ≈ 270 Canales; apagar la red de `chile.m3u` y ver que sigue la copia guardada.

## Criterios de aceptación

- [x] Unit (TDD): lectura del registro de `v0.4.x` (misma `id`, nueva `url`, nombre *Verteles Chile*; un nombre cambiado por el espectador se respeta); Chile eliminada sigue eliminada; instalación nueva; límite de 10 Listas intacto.
- [x] E2E (Listas de ejemplo locales): estado antiguo con Favorito, Canal oculto y último Canal → tras migrar los tres siguen; `chile.m3u` caído → sigue la copia guardada; Actualizar baja el archivo nuevo.
- [x] Sin cambio en el tamaño del JS inicial (< 60 KiB gzip): web 40,4 → 40,8 KiB, Tizen 51,0 → 51,4 KiB.
- [ ] Apertura → video sin cambio frente a `v0.4.0` en el emulador/medición local.

## Notas

- **Orden con CORS (solo web).** El importador acepta `corsFirst`: con él, las Fuentes marcadas `verteles-cors="1"` pasan delante de las otras de su Canal (cada grupo en el orden del archivo); la Fuente recordada sigue yendo primero porque la pone el sintonizador. La web lo activa y el televisor no. Una Lista sin la marca no cambia.
- **Copia que se mudó.** Una Lista cuyo `id` es distinto de su `url` guarda su copia vieja en `playlist:<id>` (`previousUrl` en `library.ts`): se usa mientras no haya copia de la `url` nueva y se borra cuando la nueva queda guardada (o al eliminar la Lista).
- Se prueba también en el emulador de Tizen: la descarga desde el `.wgt` no tiene CORS (ADR-0004) y el manifiesto ya permite cualquier origen (`<access origin="*">`).
