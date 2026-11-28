# 03 — Pantalla Ver TV y Banner de canal

**Tipo:** AFK · **Depende de:** 01, 02

## Qué construir

La pantalla principal que reemplaza al spike: video a pantalla completa, sintoniza el último Canal (o el 1), Zapping con CH± / ▲▼, y el **Banner de canal** del diseño (logo o inicial, Grupo traducido con línea ámbar, `Número NOMBRE` en Big Shoulders, estado). Estados *Conectando… · Fuente n de m* y *Canal no disponible*. Pastilla "Back · Presiona otra vez para salir". Ayuda de teclas en el televisor. Diagnóstico como capa con tecla azul / F4 / `?`.

- `domain/playlist/groupLabel.ts`: traducción de Grupos.
- `ui/tv/bannerVisibility.ts`: visible 4 s tras sintonizar, abrir u OK; permanente mientras conecta o no está disponible.

**De la revisión del ticket 01:** las fuentes propias no traen `● ○ ▲ ▼`. Dibujar el punto de "En vivo", el círculo de "Conectando…" y las flechas de la ayuda de teclas como elementos (CSS o SVG inline), no como caracteres. Borrar `src/ui/playback/Playback.module.css` del spike, que aún usa el color viejo y peso 700.

## Criterios de aceptación

- [x] Unit (TDD): `groupLabel`; `bannerVisibility` con reloj falso.
- [x] E2E: CH+ actualiza el Banner al instante; el Banner se oculta a los 4 s; Canal no disponible lo mantiene; Back dos veces sale; F4 abre Diagnóstico; reabre en el último Canal.
- [x] E2E Tizen: arranca en Ver TV; tecla azul (406) abre Diagnóstico.
- [x] Las pantallas del spike (Reproducción, Lista 2000, leyenda de colores) ya no existen; el gestor de foco y la lista virtualizada se conservan para la fase 2.

## Notas de implementación

- `src/ui/tv/TvScreen.tsx` (Ver TV) reemplaza las pantallas del spike: Tuner, Zapping con CH± / ▲▼, último Canal en `Storage` (`lastChannel`) y la protección contra un arranque lento que pise el Zapping del espectador. OK vuelve a mostrar el Banner (el Selector llega en la fase 2).
- `src/ui/tv/ChannelBanner.tsx`: logo sobre crema (o la primera **letra** del nombre si no hay logo o falla, para no confundirla con el Número: "24 horas" → H), Grupo traducido con línea ámbar, `Número NOMBRE` en Big Shoulders y estado. Atenuado si el Canal no está disponible. Oculto con `opacity`/`transform` y luego `visibility: hidden`.
- `src/ui/tv/bannerVisibility.ts`: `show()` en cada sintonización y con OK; `hold()` mientras conecta o no está disponible. Reloj inyectado, igual que el Tuner.
- *Canal no disponible*: tarjeta central ("Probamos su fuente y no respondió." / "Probamos sus N fuentes y ninguna respondió."). *Conectando…*: tres puntos ámbar al centro y "Fuente n de m" en el Banner solo si el Canal tiene más de una.
- Punto de *En vivo*, anillo de *Conectando…* y flechas: CSS y SVG inline, no caracteres.
- Ayuda de teclas (`▲▼ Cambiar canal · OK Ver canal`) solo donde no hay puntero (`!platform.pointerInput`, hoy Tizen); en la web quedan dos botones *Anterior / Siguiente* provisorios hasta los controles del ticket 04.
- Back: pastilla "Back · Presiona otra vez para salir"; con Diagnóstico abierto, Back lo cierra en vez de pedir salir.
- Diagnóstico pasa a capa opaca sobre Ver TV (en el televisor el video se dibuja detrás de la página). Tecla azul, F4 o `?`. Sus filas nuevas miden los criterios de salida: **Apertura → video** (inicio de navegación → primer cuadro del primer Canal) y **Zapping** (último y mediana de los 10 últimos). La fila *Lista de Chile* ya no descarga por su cuenta: resume la Lista en uso y su origen (*descargada*, *copia guardada*, *copia guardada, actualizada*).
- Borrados: Shell del spike con leyenda de colores, `ui/playback/` (Reproducción), `ListScreen` (Lista 2000) y `probePlaylist`. Se conservan `VirtualList`, `frameMeter` y `focusMap` para la fase 2.
- `frameMeter.ts` usaba `Array.prototype.at`, que llegó en Chromium 92 (piso: 85, ADR-0002); se cambió por indexado.
- E2E: `e2e/support.ts` reúne las rutas falsas. Para probar *En vivo* y el ocultamiento a los 4 s, `playStreams` sirve `e2e/fixtures/stream/` (HLS fMP4 en VP9 de 4 s y 2 KB, hecho con ffmpeg): el Chromium de Playwright no decodifica el H.264 de los Canales reales.
