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

- [x] Unit (TDD, con un `fetch` falso): origen que falla usa su última copia buena; origen apagado (`activa: false`) se omite; tope de tamaño; cada origen con su filtro.
- [x] El informe cuenta Canales y Fuentes por origen y marca cuáles vienen de una copia vieja.
- [x] Free-TV se puede apagar sin tocar código (`activa: false`), y su licencia queda revisada y anotada: sin licencia visible; el dueño decidió mantenerla activa (09-12-2026).
  - Hecho: se apaga con `activa: false` (probado con un origen inactivo) y la revisión está anotada en `origenes.json` y en la spec: **no hay licencia ni condiciones de uso** en el repositorio (ver la spec). Pendiente: el dueño decide si se apaga; hasta entonces queda `activa: true` con `"licencia": "sin licencia encontrada"` y el informe la muestra.
- [x] Los números de la spec se reproducen con los archivos reales (≈ 270 Canales, 358 Fuentes distintas).
  - Descarga real del 09-12-2026 (`node scripts/chile.mjs --no-probe`): **261 Canales**, 67 con 2+ Fuentes, 367 Fuentes (**365 distintas**, 40 `http`). Por Lista: Alplox 106 Canales / 183 Fuentes (59 KB), iptv-org 224 / 176 (47 KB), Free-TV 26 / 8 (586 KB, todo el mundo). Los 261 caen en el rango que la spec daba con la tabla completa (≈ 260–270); las 365 Fuentes distintas, frente a 358, son las de las Listas de hoy.

## Notas

- La descarga usa `raw.githubusercontent.com` (alcanzable desde Actions); `iptv-org.github.io` se usa solo para el espejo si hace falta.

## Cómo quedó

- `data/chile/origenes.json` (con `filtro` además de los campos pedidos), `scripts/chile-origins.mjs` (lectura del archivo, descarga con tiempo y tope, última copia buena) y `scripts/chile.mjs` (sin `--local` descarga; `--previous` dice de dónde leer las copias y el informe de la corrida anterior). Detalle en la spec, *Última copia buena de cada Lista de origen*.
- Tests: `scripts/chile-origins.test.ts` y el informe por origen en `src/domain/playlist/chileMergeProbe.test.ts`.
