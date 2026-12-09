# probe-sources

Mide qué Fuentes de una Lista podría reproducir un navegador: hace un `GET` del manifiesto de cada Fuente con `Origin: https://nicosmico.github.io` (el de la web) y 10 s de límite, y, si es una lista maestra, también el primer manifiesto de variante (hls.js lo pide enseguida y también necesita CORS). Anota si responde (estado), si manda `access-control-allow-origin` (y con qué valor) y el `content-type`.

```
node scripts/probe-sources.mjs <ruta o URL del M3U> [--country CL] [--out probe-sources.json]
```

Node 20 o más, sin dependencias. Imprime el resumen por Canal y el total (total, con CORS, sin CORS, inalcanzables) y escribe el JSON completo. `--country CL` deja solo los Canales con la etiqueta `[CL]`.

Cómo se leen los números:

- **Con CORS**: responde 2xx y permite (en el JSON: `corsManifest` y `corsVariant`) el origen de la web (`*` o `https://nicosmico.github.io`). hls.js la puede cargar.
- **Sin CORS**: responde 2xx pero no permite el origen. En el televisor funciona; en el navegador solo con el HLS propio del navegador (ver la spec de la fase 5).
- **Inalcanzable**: no responde, da error o un estado que no es 2xx.

**Aviso:** el workflow `probe-sources` corre en los runners de GitHub, que están **fuera de Chile**. Una Fuente con restricción geográfica aparece ahí como inalcanzable aunque funcione en Chile. Para medir lo que ve un espectador chileno, corre el script desde una red de Chile. Solo se mide el manifiesto: una Fuente que responde puede igual fallar en sus segmentos.

El job de Verteles Chile (`scripts/chile.mjs`) usa este mismo probador por Fuente (`probe()`), con 8 s de límite y 20 a la vez, para ordenar las Fuentes y anotar `cors` en `chile.json`; ver `scripts/chile-probe.mjs` y la spec de la fase 5.
