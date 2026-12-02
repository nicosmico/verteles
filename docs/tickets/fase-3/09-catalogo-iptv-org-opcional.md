# 09 — Catálogo de Listas sugeridas de iptv-org

**Tipo:** AFK · **Depende de:** 02 · **Issue:** [#57](https://github.com/nicosmico/verteles/issues/57)

## Qué construir

El dueño lo pidió tras el lanzamiento de `v0.4.0`: va en `v0.4.1`.

- Una entrada **Explorar listas** en Mis Listas (≈ 250 países, virtualizada; ver la nota del 02-12-2026): nombre en español (`Intl.DisplayNames`) y código; OK descarga y agrega `https://iptv-org.github.io/iptv/countries/<cc>.m3u` como cualquier otra Lista (activa, Canal 1).
- Módulo aparte, cargado al abrirlo. No se descarga el índice de iptv-org.
- Se confirma contra el archivo real el formato (`tvg-id`, sufijos `(720p)` y `[Geo-blocked]`) y las cabeceras CORS para la web (ADR-0004); lo que se decida se documenta en la spec. No se filtra contenido para adultos.
- Países ya agregados dicen `AGREGADA`. Un país sin Lista (404 o vacía) dice "Este país no tiene canales en el catálogo".
- Para estas Listas, el Canal se muestra sin sufijos de calidad ni banderas, el mismo Canal en varias calidades es uno con varias Fuentes (mejor primero) y los Grupos salen en español.

## Criterios de aceptación

- [x] Unit (TDD): URL por país; nombre en español; país ya agregado.
- [x] E2E (Listas de ejemplo locales): agregar un país desde el catálogo, queda activa.
- [x] Catálogo virtualizado y fuera del JS inicial (en la web; en Tizen el build es un único IIFE: medido +3,5 KiB gzip, 49,8 de 60); se recorre con ▼ sin saltos en el TV.
- [x] Spec actualizada con lo confirmado del formato de iptv-org.

## Notas

- **Rediseño del 02-12-2026 (aprobado por el dueño):** el catálogo ya no es un botón dentro de *Agregar lista*. Mis Listas tiene dos entradas separadas tras las Listas: **Explorar listas** (*Elige un país y mira sus canales*), que abre el catálogo directo, y **Agregar por URL** (*Si tienes el enlace de una lista*), que abre el formulario sin botón de catálogo. ◀ del catálogo vuelve a Mis Listas, y el encabezado dice "Explorar listas". Maquetas: [`docs/design/fase-3/explorar/`](../../design/fase-3/explorar/).
- **Corrección del 02-12-2026 (teléfono):** la hoja del catálogo dibujaba solo las primeras filas al deslizar (Safari no resuelve `height: 100%` dentro de un elemento flex sin alto, así que la lista crecía a las 250 filas y no se desplazaba; además dibujaba un número fijo de filas). `VirtualList` con `fill` ahora se encoge dentro de la columna flex y mide su alto. Hay e2e que desliza hasta la mitad y el final.

- Si ya existe una Lista con el nombre del país (la de Chile por defecto), el país no se sugiere primero y se guarda como "<País> (iptv-org)".
- Cambio de identidad: para las Listas de iptv-org se quitó el sufijo de calidad (`@SD`) de la Identidad de canal. Una Lista de iptv-org agregada a mano antes de `v0.4.1` perdería sus Favoritos y Ocultos. Es aceptable (aún no hay usuarios reales) y queda documentado.
