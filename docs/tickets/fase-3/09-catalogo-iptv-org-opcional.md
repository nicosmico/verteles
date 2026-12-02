# 09 — Catálogo de Listas sugeridas de iptv-org (opcional)

**Tipo:** AFK · **Depende de:** 02 · **Issue:** [#57](https://github.com/nicosmico/verteles/issues/57)

## Qué construir

**Opcional**: solo si el dueño lo pide tras probar la fase. Si se hace después del lanzamiento, va en un `v0.4.x`.

- En **Agregar lista**, una opción **Listas sugeridas por país** (≈ 250, virtualizada): nombre en español (`Intl.DisplayNames`) y código; OK descarga y agrega `https://iptv-org.github.io/iptv/countries/<cc>.m3u` como cualquier otra Lista (activa, Canal 1).
- Módulo aparte, cargado al abrirlo. No se descarga el índice de iptv-org.
- Se confirma contra el archivo real el formato (`tvg-id`, sufijos `(720p)` y `[Geo-blocked]`) y las cabeceras CORS para la web (ADR-0004); lo que se decida se documenta en la spec. No se filtra contenido para adultos.
- Países ya agregados dicen `AGREGADA`.

## Criterios de aceptación

- [ ] Unit (TDD): URL por país; nombre en español; país ya agregado.
- [ ] E2E (Listas de ejemplo locales): agregar un país desde el catálogo, queda activa.
- [ ] Catálogo virtualizado y fuera del JS inicial; se recorre con ▼ sin saltos en el TV.
- [ ] Spec actualizada con lo confirmado del formato de iptv-org.
