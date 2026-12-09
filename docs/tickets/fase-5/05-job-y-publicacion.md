# 05 — Job programado y publicación en GitHub Pages

**Tipo:** AFK · **Depende de:** 02, 04 · **Issue:** [#82](https://github.com/nicosmico/verteles/issues/82)

## Qué construir

Que todo corra solo y el archivo quede en una URL fija.

- `.github/workflows/chile.yml`: una vez al día (`17 7 * * *` UTC) y `workflow_dispatch`; Node del `.nvmrc`; corre el script, revisa la cordura (≥ 80 % de los Canales de la corrida anterior, ningún Canal de la tabla sin Fuentes) y publica `chile/chile.m3u` y `chile/chile.json` en `gh-pages` (`target-folder: chile`, `clean: false`, `concurrency: gh-pages`).
- **`deploy-web.yml` agrega `chile/` a `clean-exclude`**; si no, cada despliegue de la web borra el archivo. Se comprueba con un despliegue real.
- Si la cordura falla o el script revienta, el job **falla sin publicar**; Pages sigue con el archivo anterior y GitHub avisa al dueño.
- Numeración: el job escribe `data/chile/numeracion.json` en `main` solo cuando hay Canales nuevos (commit del bot, sin disparar otros workflows).
- Se verifica en `nicosmico.github.io` que el archivo responde con `Access-Control-Allow-Origin: *` y con tipo de contenido razonable, para la web de otros orígenes (previews).

Demo: lanzar el job a mano, abrir `https://nicosmico.github.io/verteles/chile/chile.m3u` y agregarlo en la app por URL; lanzar un despliegue de la web y ver que el archivo sigue ahí.

## Criterios de aceptación

- [x] `.github/workflows/chile.yml` (diario y a mano), con Node del `.nvmrc`, que corre el script, revisa la cordura y publica en `gh-pages/chile/` con `clean: false` dentro del grupo `gh-pages`.
- [x] `deploy-web.yml` excluye `chile/` de la limpieza; el PR preview no puede tocarlo (ver *Cómo quedó*).
- [x] Unit: la revisión de cordura (≥ 80 % de los Canales de la corrida anterior, ningún Canal de la tabla sin Fuentes, primera corrida sin informe anterior) y el resumen del job.
- [x] La numeración nueva se guarda en `main` con un commit del bot sin disparar otros workflows; si el `push` falla, la publicación sigue y el resumen del job avisa.
- [x] El resumen del job dice Canales, con 2+ Fuentes, Fuentes ok / bloqueo por país / fallando, CORS, Listas de origen con copia vieja y posibles duplicados.
- [ ] Una corrida real termina en verde y publica ambos archivos.
- [ ] Un despliegue posterior de `main` no borra `chile/`; el PR preview tampoco.
- [ ] Prueba de falla (forzada): un origen caído usa su copia; una caída grande de Canales hace fallar el job sin publicar; el archivo anterior sigue sirviéndose.
- [ ] Cabeceras CORS verificadas en la URL real.
- [ ] El informe `chile.json` es legible (fecha, Canales, Fuentes, posibles duplicados, fallas).

## Notas

- GitHub pausa los workflows programados tras 60 días sin actividad del repositorio. Si pasa, el último archivo sigue sirviéndose y se reactiva a mano.

## Cómo quedó

- **Dos jobs.** `build` (descarga, fusiona, prueba, revisa la cordura, guarda la numeración y sube `chile-out/` como artefacto) y `publish` (copia el artefacto a `gh-pages/chile/`). Solo `publish` está en el grupo `gh-pages`: así los minutos de la prueba no hacen esperar un despliegue de la web, y el grupo se ocupa unos segundos. (Un grupo de `concurrency` guarda una sola ejecución en espera: si la corrida de Chile esperara con el job entero, podría reemplazar a un despliegue de la web pendiente.)
- **Cordura** (`src/domain/playlist/chileSanity.ts`, la corre `scripts/chile.mjs` antes de escribir nada; si falla sale con código 1, no escribe ni siquiera `numeracion.json`, y `publish` no corre):
  - menos del 80 % de los Canales del informe anterior (`canales` en `chile.json`, leído con `--previous https://nicosmico.github.io/verteles/chile`) o una Lista vacía;
  - un Canal de la tabla sin Fuentes (`tablaSinFuentes`): `mergeChile` lo deja fuera de la Lista, y solo ocurre si desaparecieron todas las Listas de origen que lo traían (una Lista que falla pero tiene copia buena sigue aportando). **Falla el job y no se vuelve a un aviso:** una Lista que se cae sin copia no debe publicar una Lista sin ese Canal. Contra la fragilidad: un Canal escrito en la tabla que ninguna Lista de origen trae nunca haría pasar la revisión; hay que sacarlo de la tabla o agregarle el alias que lo une, no apagar la revisión.
  - **Primera corrida** (no hay informe anterior, o el sitio no se pudo leer): no hay 80 %, y el script lo avisa en el registro.
- **Numeración.** Si la corrida asignó números, el job hace un commit a `main` de solo `data/chile/numeracion.json` como `github-actions[bot]` con `[skip ci]` en el mensaje (GitHub no dispara otros workflows). Antes del `push` reintenta con `git pull --rebase` (hasta 3 veces). Si `main` está protegido y el `push` se rechaza, el job **no falla**: publica igual, deja un `::warning::` y una nota en el resumen. Los números nuevos no quedan guardados y la corrida siguiente vuelve a asignarlos (los Canales nuevos van al final, así que salen iguales mientras no cambie otra cosa); el dueño puede permitir al bot, o guardar el archivo a mano.
- **A mano.** Actions › Chile › *Run workflow*. La entrada `skip_probe` hace una corrida de prueba rápida sin probar las Fuentes **y sin publicar ni hacer el commit** (una Lista sin prueba borraría las rachas de fallas de las Fuentes). Fuera de `main`, el job también arma y resume pero no publica.
- **Despliegue de la web.** `deploy-web.yml` ahora tiene `clean-exclude` con `pr-preview/` y `chile/`. **PR preview no cambia:** `rossjrw/pr-preview-action` despliega con `target-folder: pr-preview/pr-<n>` y la limpieza de `JamesIves/github-pages-deploy-action` solo alcanza esa carpeta.
- **CORS.** GitHub Pages envía `Access-Control-Allow-Origin: *` en todos los archivos; se confirma con `curl -sI` en la URL real tras la primera corrida (queda sin marcar arriba).
- **Resumen del job** (`scripts/chile-summary.mjs`, desde `chile.json`) y, si el job falla, las últimas líneas del registro.
- No se pudo correr el workflow aquí: el YAML se validó con el paquete `yaml`, el commit de la numeración se probó contra un remoto local (con `push` aceptado y rechazado) y el script se probó con `--local` (la cordura rechaza un informe anterior de 1000 Canales y no escribe nada).
