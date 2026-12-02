# 02 — Catálogo de países y Lista activa (televisor)

**Tipo:** AFK · **Depende de:** 01 · **Issue:** pendiente

## Qué construir

La rebanada central de la fase, con control remoto: agregar la Lista de un país y verla.

- **Registro de Listas** (`domain/playlist/library.ts`, puro): Listas guardadas (`id` = URL, nombre, País opcional), la Lista activa y las operaciones agregar y activar. En `Storage` (`playlists`, `activePlaylist`). Sin registro, es `[CHILE]` activa: quien ya tenía la app no pierde nada.
- **Catálogo** (`domain/playlist/suggested.ts`, módulo aparte, cargado al abrirlo): códigos de país → URL `https://iptv-org.github.io/iptv/countries/<cc>.m3u`; nombre en español con `Intl.DisplayNames`. Se **confirma contra el archivo real** el formato de la Lista (`tvg-id`, nombres con calidad `(720p)` y `[Geo-blocked]`, cabeceras CORS para la web) y si trae contenido para adultos (pregunta 10 de la spec); lo que se decida se documenta en la spec.
- **Selector**: *Listas* se habilita y abre **Mis Listas** (panel con las Listas guardadas, `ACTIVA` y cantidad de Canales, y la fila **Agregar Lista**). OK sobre una Lista la activa y vuelve al Selector. **Agregar Lista** abre el catálogo (virtualizado, ≈ 250 filas): OK sobre un país descarga, agrega y activa; la fila dice `DESCARGANDO…` y `AGREGADA`. Errores con aviso y reintento.
- Al cambiar de Lista, el Alcance del Zapping vuelve a *Todos*; el Canal en pantalla sigue hasta que se elija otro; el Selector parte en el Canal 1. El encabezado del Selector y Diagnóstico muestran la Lista activa.
- La app reabre en la Lista activa (copia guardada primero, como en la fase 1).

Demo (televisor o teclado en la web): OK → Listas → Agregar Lista → un país → los Canales de ese país en el Selector, y al reabrir sigue ahí.

## Criterios de aceptación

- [ ] Unit (TDD): `library` (agregar, activar, migración desde el estado sin registro); catálogo (URL por país, nombre en español); Alcance de Zapping al cambiar de Lista.
- [ ] E2E (Listas de ejemplo servidas localmente): agregar un país, queda activa, el Selector muestra sus Canales, se recuerda al reabrir; una descarga fallida muestra el aviso y no agrega nada.
- [ ] E2E Tizen: *Listas* abre Mis Listas y se agrega un país con el control.
- [ ] El catálogo está virtualizado y no entra al JS inicial.
- [ ] Spec actualizada con lo confirmado del formato de iptv-org y el contenido para adultos.
