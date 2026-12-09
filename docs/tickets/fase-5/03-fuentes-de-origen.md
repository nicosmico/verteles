# 03 — Listas de origen y última copia buena

**Tipo:** AFK · **Depende de:** 01 · **Issue:** [#80](https://github.com/nicosmico/verteles/issues/80)

## Qué construir

Que el generador baje de verdad las Listas de origen y no dependa de que todas respondan.

- `data/chile/origenes.json` con las Listas de origen: Alplox, iptv-org `cl.m3u` y Free-TV (`playlist.m3u8`, solo `tvg-country="CL"`), cada una con `id`, `url`, `prioridad`, `activa` y `licencia`. Alplox primero (curada y solo `https`).
- `scripts/chile.mjs` (solo red y archivos): descarga cada origen con tiempo límite y tope de tamaño, y pasa el texto a `chileMerge`. Cada descarga buena se guarda como **última copia buena**; si falla, se usa esa copia y el informe lo dice.
- Filtros por origen: Alplox por `[CL]`, iptv-org entero (también las 6 `.cl` que solo trae `index.m3u`, si se decide), Free-TV por `tvg-country`. Las cabeceras `http-referrer` y `http-user-agent` se ignoran (como en la fase 3).
- Las señales de pago de Latinoamérica quedan al final; `excluir` permite sacarlas.
- `chile.json` incluye de dónde salió cada Fuente y la licencia de cada origen (atribución).

Demo: `node scripts/chile.mjs` baja los tres orígenes y deja `chile.m3u` con ≈ 270 Canales; cortar uno (URL mala) y volver a correr usa la última copia buena.

## Criterios de aceptación

- [ ] Unit (TDD, con un `fetch` falso): origen que falla usa su última copia buena; origen apagado (`activa: false`) se omite; tope de tamaño; cada origen con su filtro.
- [ ] El informe cuenta Canales y Fuentes por origen y marca cuáles vienen de una copia vieja.
- [ ] Free-TV se puede apagar sin tocar código (`activa: false`), y su licencia queda revisada y anotada; si no es clara, se apaga.
- [ ] Los números de la spec se reproducen con los archivos reales (≈ 270 Canales, 358 Fuentes distintas).

## Notas

- La descarga usa `raw.githubusercontent.com` (alcanzable desde Actions); `iptv-org.github.io` se usa solo para el espejo si hace falta.
