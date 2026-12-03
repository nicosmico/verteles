# 05 — Job programado y publicación en GitHub Pages

**Tipo:** AFK · **Depende de:** 02, 04 · **Issue:** pendiente

## Qué construir

Que todo corra solo y el archivo quede en una URL fija.

- `.github/workflows/chile.yml`: una vez al día (`17 7 * * *` UTC) y `workflow_dispatch`; Node del `.nvmrc`; corre el script, revisa la cordura (≥ 80 % de los Canales de la corrida anterior, ningún Canal de la tabla sin Fuentes) y publica `chile/chile.m3u` y `chile/chile.json` en `gh-pages` (`target-folder: chile`, `clean: false`, `concurrency: gh-pages`).
- **`deploy-web.yml` agrega `chile/` a `clean-exclude`**; si no, cada despliegue de la web borra el archivo. Se comprueba con un despliegue real.
- Si la cordura falla o el script revienta, el job **falla sin publicar**; Pages sigue con el archivo anterior y GitHub avisa al dueño.
- Numeración: el job escribe `data/chile/numeracion.json` en `main` solo cuando hay Canales nuevos (commit del bot, sin disparar otros workflows), o en `gh-pages/chile/` si `main` lo impide (pregunta 4).
- Se verifica en `nicosmico.github.io` que el archivo responde con `Access-Control-Allow-Origin: *` y con tipo de contenido razonable, para la web de otros orígenes (previews).

Demo: lanzar el job a mano, abrir `https://nicosmico.github.io/verteles/chile/chile.m3u` y agregarlo en la app por URL; lanzar un despliegue de la web y ver que el archivo sigue ahí.

## Criterios de aceptación

- [ ] Una corrida real termina en verde y publica ambos archivos.
- [ ] Un despliegue posterior de `main` no borra `chile/`; el PR preview tampoco.
- [ ] Prueba de falla (forzada): un origen caído usa su copia; una caída grande de Canales hace fallar el job sin publicar; el archivo anterior sigue sirviéndose.
- [ ] Cabeceras CORS verificadas en la URL real.
- [ ] El informe `chile.json` es legible (fecha, Canales, Fuentes, posibles duplicados, fallas).

## Notas

- GitHub pausa los workflows programados tras 60 días sin actividad del repositorio. Si pasa, el último archivo sigue sirviéndose y se reactiva a mano.
