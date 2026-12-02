# 10 — Fuera de vivo y volver al vivo

**Tipo:** AFK · **Depende de:** 03 · **Issue:** #47 · **Estado:** hecho (decisión final del dueño, 01-12-2026)

## Problema

Al salir de la app y volver, el video sigue desde donde quedó, atrasado respecto a la señal en vivo, pero el Banner sigue diciendo "En vivo".

## Qué pidió el dueño (29-11-2026)

No le interesa *cuánto* atrás va el video. Solo quiere:
- que se vea que **ya no va en vivo**;
- y que **al tocar ese mismo estado** (o con OK en el TV) se vuelva al vivo.

## Decisión final (01-12-2026, issue #47)

**No hay estado «Diferido» ni botón «Volver al vivo»: la app se mantiene en vivo sola.**

- **Web:** si el video queda a más de ~10 s de su posición normal en vivo, salta solo al vivo (revisión cada 5 s contra `hls.liveSyncPosition`, que ya descuenta el atraso normal; si no hay posición en vivo —un VOD, o el nivel aún no carga— no salta; en HLS nativo, contra el final de `video.seekable` con un margen de 40 s, porque Safari reproduce normalmente unos 3 segmentos atrás). La revisión corre solo con un Canal cargado. Al volver a la pestaña ya lo hacía `liveResume`.
- **Estados del Banner** (en el espacio fijo de estado, así que cambiar no mueve nada; el Banner se queda visible mientras dura, como *Conectando*):
  - *En vivo*.
  - *Cargando…*: el video se detiene esperando datos (web: `waiting`/`stalled`; Tizen: `onbufferingstart`). Solo se muestra tras 500 ms de espera, para que un tirón corto no parpadee. Al reanudar vuelve a *En vivo*.
  - *Sin señal*: se cortó a mitad de transmisión (web: error fatal de hls.js o `error` del video; Tizen: `onerror`/`onstreamcompleted`). Reintenta las Fuentes desde la primera (la lógica de fallback del Tuner) y, si ninguna responde —o si se corta 3 veces en un minuto—, termina en *Canal no disponible* con Reintentar.
- **TV:** volver de Home ya re-sintoniza (ticket 03/homeResume); no se mide el atraso con AVPlay.

## Criterios de aceptación

- [x] Web: el video a más de ~10 s de su posición normal en vivo salta al vivo solo (lógica con tests unitarios).
- [x] *Cargando…* tras 500 ms de espera y vuelta a *En vivo* al reanudar, en web y Tizen.
- [x] *Sin señal* al cortarse a mitad de transmisión, reintento de Fuentes y paso a *Canal no disponible*.
- [x] Los estados no mueven nada en el Banner y lo mantienen visible.
- [x] Tests unitarios (Tuner, vigía del vivo) y e2e (web y Tizen con AVPlay simulado).
- [ ] Probado en el televisor real (HITL: el comportamiento real de `onbufferingstart` y del salto al vivo).
