# 06 — La app usa `chile.m3u` y migra sin pérdida

**Tipo:** AFK · **Depende de:** 02, 05 · **Issue:** pendiente

## Qué construir

Lo que el espectador nota: la Lista de Chile es la nueva, y no pierde nada al actualizar.

- `suggested.ts`: *Chile* pasa a `https://nicosmico.github.io/verteles/chile/chile.m3u`, con la URL de Alplox como **respaldo** (con el filtro `CL`). Si `chile.m3u` no baja y no hay copia, se usa el respaldo, y la app sigue como hoy.
- **Migración** en `library.ts`: la Lista de Chile conserva su `id` (la URL de Alplox) y cambia su `url`; así Favoritos (`listId`), Canales ocultos (`hidden:<id>`) y la Lista activa siguen apuntando bien. Quien eliminó Chile no la recupera; instalaciones nuevas empiezan con la URL nueva.
- La copia guardada es por `url`: tras actualizar, la primera apertura sintoniza el último Canal con sus Fuentes ya guardadas y baja el archivo; sin red, usa la copia antigua de Alplox; cuando la nueva está lista, borra la antigua.
- Diagnóstico muestra de dónde vino la Lista activa (`chile.m3u` o respaldo).
- Las claves coinciden con las de hoy (ticket 01), así que nada de lo guardado por clave se rompe.

Demo: con el estado de `v0.4.0` (Favorito, Canal oculto, último Canal) abrir la versión nueva y ver los tres intactos con ≈ 270 Canales; apagar la red de `chile.m3u` y ver que entra el respaldo.

## Criterios de aceptación

- [ ] Unit (TDD): lectura del registro de `v0.4.x` (misma `id`, nueva `url`, con `respaldo`); Chile eliminada sigue eliminada; instalación nueva; límite de 10 Listas intacto.
- [ ] E2E (Listas de ejemplo locales): estado antiguo con Favorito, Canal oculto y último Canal → tras migrar los tres siguen; `chile.m3u` caído → entra el respaldo y se ve igual que hoy; Actualizar funciona con ambas rutas.
- [ ] Sin cambio en el tamaño del JS inicial (< 60 KiB gzip).
- [ ] Apertura → video sin cambio frente a `v0.4.0` en el emulador/medición local.

## Notas

- Se prueba también en el emulador de Tizen: la descarga desde el `.wgt` no tiene CORS (ADR-0004) y el manifiesto ya permite cualquier origen (`<access origin="*">`).
