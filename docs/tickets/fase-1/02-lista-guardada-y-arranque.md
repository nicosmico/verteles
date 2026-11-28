# 02 — Lista guardada y arranque

**Tipo:** AFK · **Depende de:** —

## Qué construir

`loadPlaylist` (en `ui/` o un módulo de aplicación, con `Storage` y `fetchText` inyectados): devuelve la Lista guardada al instante si existe y la actualiza en segundo plano; sin copia, espera la descarga; sin red y sin copia, da un error tipado. Las pantallas **Cargando la Lista de Chile…** (primera apertura) y **No pudimos cargar los canales** con **Reintentar** según el diseño (lienzo, fila "Estados de la app").

## Criterios de aceptación

- [x] Unit (TDD) con Storage y `fetchText` falsos: con copia no espera a la red; sin copia espera; sin red y sin copia → error; tras descargar, la copia guardada queda actualizada.
- [x] E2E: primera apertura muestra la pantalla de carga y luego sintoniza; reapertura con la red caída sintoniza igual con la copia; sin red y sin copia → Reintentar recupera al volver la red.

## Notas de implementación

- `src/ui/playlist/loadPlaylist.ts`: con copia guardada devuelve sus Canales al instante y la descarga solo la actualiza (`refreshed`: los Canales nuevos si cambió, `null` si no o si falló); sin copia espera la descarga y la guarda; sin red y sin copia, rechaza. Clave en Storage: `playlist:<url>`.
- `src/ui/startup/StartupScreens.tsx`: *Cargando la Lista de Chile…* y *No pudimos cargar los canales* con **Reintentar** enfocado (OK en el control).
- Diagnóstico mantiene su propia medición de descarga (H4): con Lista guardada y la red caída, la app funciona y Diagnóstico informa el fallo.
- Los e2e sirven la Lista desde el fixture: ninguno depende de internet.
