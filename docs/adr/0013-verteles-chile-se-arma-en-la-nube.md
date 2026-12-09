# Verteles Chile se arma en la nube, no en el televisor

**Estado:** aceptado (09-12-2026)

Chile es el foco de Verteles, y una sola Lista de origen (hoy Alplox) no alcanza: faltan Canales y Fuentes que otras Listas públicas sí tienen, y un mismo Canal aparece con nombres distintos (`CHV`, `Chilevisión`; `T13 - Teletrece`, `T13 En Vivo`). Hay que unir varias Listas, reconocer el mismo Canal bajo distintos nombres, numerarlo de forma estable y probar sus Fuentes.

Decidimos que **Verteles Chile la arma un job diario de GitHub Actions** (`.github/workflows/chile.yml`, también a mano con `workflow_dispatch`), que descarga las Listas de origen, las fusiona con una tabla de equivalencias editable (`data/chile/canales.json`), numera y ordena las Fuentes, y publica el resultado en GitHub Pages. **El televisor y la app solo descargan ese archivo**, como cualquier otra Lista: no fusionan, no prueban Fuentes ni traen el código de la fusión (`domain/playlist/chileMerge.ts` corre en Node, en el job; la app no lo importa).

Criterios: el rendimiento en el televisor decide los empates (bajar un archivo de ≈ 70 KB en vez de tres Listas de ≈ 650 KB, y cero CPU de fusión), la numeración tiene que ser una sola para todos los dispositivos, y probar cientos de URLs no es viable desde un televisor.

## La URL es permanente

`https://nicosmico.github.io/verteles/chile/chile.m3u` queda grabada en cada televisor que tenga la app instalada (un `.wgt` no se actualiza solo), así que **es un compromiso permanente**. El dueño lo aceptó el 09-12-2026: si la web se muda de GitHub Pages (por ejemplo a Firebase), esa ruta de Pages sigue viva y el job sigue publicándola. Es la parte difícil de revertir de esta decisión. El informe `chile.json` se publica junto a él, en `…/chile/chile.json`.

## ADR-0009 sigue valiendo

La unión por nombre exacto (Identidad de canal = `tvg-id`, o nombre normalizado más País) **sigue siendo la regla de todas las demás Listas**: las que el espectador agrega por URL y las Listas sugeridas por país de iptv-org. Verteles Chile la extiende solo para sí misma: ya entrega un `tvg-id` por Canal, igual para todas sus Fuentes, y es la tabla (no la app) la que decide qué nombres son el mismo Canal. La clave de cada Canal de Alplox que existe hoy se conserva tal cual, para que Favoritos, Canales ocultos y el último Canal sigan funcionando.

## Consequences

- Si GitHub Pages cae o el job falla, se sigue sirviendo el último archivo bueno (el job no publica si no pasa la revisión de cordura) y cada dispositivo conserva su copia guardada; no hay Lista de respaldo.
- Corregir una equivalencia es editar un JSON del repo; sale en la próxima corrida, sin lanzar versión.
- El despliegue de la web (`deploy-web.yml`) no debe borrar `chile/` en la rama `gh-pages`.
- GitHub pausa los workflows programados de un repositorio sin actividad por 60 días; si pasa, el último archivo sigue sirviéndose.
- Cambiar la URL de `chile.m3u` exigiría lanzar una versión y que cada televisor se actualice: por eso no se cambia.
