# 07 — Apertura rápida: sintonizar antes de cargar la Lista

**Tipo:** AFK + HITL (medir en el TV) · **Depende de:** 03, 06

## Por qué

En el televisor (ticket 06), *Apertura → video* con Lista guardada midió **2203 ms**; el criterio de salida es **< 2 s**. El tiempo está en una cadena en serie: abrir Storage → leer y procesar la Lista guardada → montar Ver TV → leer el último Canal → recién entonces sintonizar (~1,1 s de AVPlay).

## Qué construir

- El último Canal se guarda **completo** (Identidad, Número, nombre, logo, Grupo y Fuentes), no solo su Identidad.
- Al abrir, apenas Storage está listo, se lee el último Canal **en paralelo** con la Lista guardada, y Ver TV aparece y lo sintoniza sin esperar la Lista. Cuando la Lista llega, Ver TV ubica ese Canal en ella para que el Zapping siga desde ahí; si ya no existe, se queda en él hasta el próximo Zapping (spec, tabla de comportamiento).
- Un último Canal guardado en el formato anterior (solo la Identidad) se sigue respetando: se sintoniza cuando llega la Lista, como antes.
- Sin último Canal guardado (primera apertura), todo sigue igual.

## Criterios de aceptación

- [x] Unit (TDD): leer el último Canal guardado (formato nuevo, formato anterior, ausente o dañado).
- [x] E2E: con la lectura de la Lista guardada demorada, la reapertura muestra el Banner del último Canal antes de que la Lista esté lista, y el Zapping sigue desde él cuando llega.
- [x] HITL: medido en el televisor. La app pide el Canal a los 0,54–0,63 s; el total hasta el video (1,9–3,9 s) depende del servidor del Canal, y el criterio se redefinió (ver resultados de la fase 1).

## Notas de implementación

- `src/ui/tv/lastChannel.ts`: `readLastChannel` lee lo guardado en `lastChannel`. El formato nuevo es el Canal completo; el anterior, solo su Identidad de canal. Lo dañado se trata como ausente, o como solo la clave si esta sobrevive.
- `Shell` lee el último Canal **apenas abre Storage**, antes de contar la apertura y en paralelo con `loadPlaylist`. Ver TV se muestra en cuanto hay Lista **o** un último Canal completo.
- `TvScreen` recibe `channels` (null mientras carga) y `resume`. Si `resume` trae el Canal completo, lo sintoniza al montar. Cuando llega la Lista, ubica en ella el Canal en pantalla para que el Zapping siga desde ahí. Si ya no está, el Zapping parte desde su Número anterior. El Zapping no hace nada hasta que la Lista llega.
- Diagnóstico muestra *Lista de Chile: Cargando…* si se abre antes de que la Lista esté lista.
- E2E: la reapertura con la lectura de la Lista guardada demorada 3 s muestra el Canal 2 en menos de 1,5 s, y el Zapping sigue desde él (Canal 3).
