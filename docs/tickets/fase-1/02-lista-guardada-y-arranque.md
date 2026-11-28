# 02 — Lista guardada y arranque

**Tipo:** AFK · **Depende de:** —

## Qué construir

`loadPlaylist` (en `ui/` o un módulo de aplicación, con `Storage` y `fetchText` inyectados): devuelve la Lista guardada al instante si existe y la actualiza en segundo plano; sin copia, espera la descarga; sin red y sin copia, da un error tipado. Las pantallas **Cargando la Lista de Chile…** (primera apertura) y **No pudimos cargar los canales** con **Reintentar** según el diseño (lienzo, fila "Estados de la app").

## Criterios de aceptación

- [ ] Unit (TDD) con Storage y `fetchText` falsos: con copia no espera a la red; sin copia espera; sin red y sin copia → error; tras descargar, la copia guardada queda actualizada.
- [ ] E2E: primera apertura muestra la pantalla de carga y luego sintoniza; reapertura con la red caída sintoniza igual con la copia; sin red y sin copia → Reintentar recupera al volver la red.
