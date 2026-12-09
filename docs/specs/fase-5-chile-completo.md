# Spec — Fase 5: Chile completo

**Versión:** `v0.6.0` · **Estado:** aprobada (09-12-2026), con las decisiones del dueño (ver *Decisiones del dueño*)

## Problema

Chile es el foco de Verteles, pero la Lista de Chile de hoy es la de Alplox filtrada por `[CL]`: **106 Canales** con **183 Fuentes** distintas, y solo 50 Canales tienen más de una Fuente. Cuando la única Fuente cae, el espectador ve *Canal no disponible*. Hay muchos más Canales chilenos y más Fuentes en otras Listas públicas (iptv-org tiene 220 entradas chilenas; ver la tabla), pero hoy el espectador tendría que agregarlas a mano, y cada una sería una Lista aparte con Canales duplicados.

Otros dos problemas:

- **Un mismo Canal con distintos nombres** (`CHV`, `Chilevisión`, `Chilevisión HD`; `Canal 13`, `13`, `T13`…) aparece duplicado o no se une a sus Fuentes (ADR-0009 lo aceptaba).
- **Los Canales principales no están a mano.** La Lista de Alplox viene ordenada por nombre: Chilevisión es el 21, Mega el 49, TVN el 88 y Canal 13 el 106 (como «Señal de Pruebas»).

## Solución

**Una sola Lista «Verteles Chile»**, la única que viene agregada y activa, con la mayor cantidad de Canales y de Fuentes posible. Lleva el nombre de la app para distinguirla de las Listas de origen (Alplox, iptv-org), que ya no se cargan por defecto:

- Une la Lista de Alplox, la de iptv-org y otras Listas públicas con Canales chilenos.
- Reconoce el mismo Canal bajo distintos nombres con una **tabla de equivalencias** editable.
- Numera seguido desde el 1, con los Canales principales primero; los nuevos se agregan al final y los números **no cambian nunca más**.
- **Prueba las Fuentes** y pone primero las que responden, para que haya menos *Canal no disponible*.

La fusión y la prueba **no las hace el televisor**: las hace un job programado de GitHub Actions que publica un `chile.m3u` ya listo en GitHub Pages. La app solo descarga ese archivo, como cualquier otra Lista. Además, la app aprende en el propio dispositivo qué Fuente funcionó la última vez y la prueba primero.

Para el espectador no cambia nada que aprender: abre la app y la Lista, ahora llamada *Verteles Chile*, tiene más Canales y menos «no disponible».

## Fuentes candidatas (verificado 02-12-2026)

Medido con los archivos reales descargados de `raw.githubusercontent.com`. La API de GitHub no estaba disponible en esta sesión, así que la fecha del último commit no se pudo leer; se indica lo que declara el propio archivo.

| Fuente | URL | Entradas chilenas | Formato | Actualización | Licencia |
|---|---|---|---|---|---|
| **Alplox** (la de hoy) | `raw.githubusercontent.com/Alplox/json-teles/refs/heads/main/channels.m3u` | 188 de 247 (los demás son de otros países) → **106 Canales**, 183 Fuentes | M3U, nombres con `(n)` y `[CL]`, sin `tvg-id` | Manual (JSON) y M3U generado por Actions; `channels.json` generado el 23-11-2026 | Unlicense (dominio público) |
| Alplox, archivo solo de Chile | `…/Alplox/json-teles/main/m3u-playlists/cl.m3u` | 188 (mismo contenido; el repo hoy lo publica aparte) | M3U | igual | igual |
| **iptv-org** | `iptv-org.github.io/iptv/countries/cl.m3u` (espejo: `…/iptv-org/iptv/gh-pages/countries/cl.m3u`) | **220** (220 Canales de 1 Fuente; ≈ 27 son señales de pago de Latinoamérica: Disney, ESPN, TNT…) | M3U con `tvg-id`, `(720p)`, `[Not 24/7]`; 36 URLs son `http://` | Automática (Actions) | Unlicense (dominio público) |
| iptv-org, `index.m3u` | `…/iptv-org/iptv/gh-pages/index.m3u` (2,6 MB) | 201 con id `.cl`; **6 que `cl.m3u` no trae** (EnerGeek, Suyai TV, TNT Sports Premium…) | igual | igual | igual |
| **Free-TV/IPTV** | `…/Free-TV/IPTV/master/playlist.m3u8` (todo el mundo, 585 KB; grupo `Chile`) | **26** (25 Canales; 10 no están en ninguna de las otras) | M3U con `tvg-id`, `tvg-chno`, `tvg-country`; marcas `Ⓖ`/`Ⓢ` en el nombre | No visible desde los archivos | **Sin licencia encontrada** (revisada el 09-12-2026, ticket 03): el repositorio no tiene `LICENSE`, `LICENSE.md`, `LICENSE.txt`, `LICENCE`, `COPYING` ni `UNLICENSE` (404 en `master` y en `main`), y su `README.md` no menciona ninguna licencia ni condiciones de uso (lo único con «license» es una nota sobre el *TV License*, el impuesto de algunos países). La API de GitHub no estaba disponible desde esta sesión, así que el campo `license` del repositorio no se pudo leer. **Pendiente del dueño** (ver *Decisiones del dueño*) |

No se encontraron otras Listas chilenas mantenidas y verificables por esta vía (los intentos con otros repositorios dieron 404). Si el dueño conoce alguna, entra como una línea más en `origenes.json`.

### Cuánto da la fusión (script desechable, no va al repo)

Normalización: minúsculas, sin tildes, sin `(n)`, calidad ni banderas, sin `[CL]`, `HD`, `Canal`, puntuación.

| | Canales únicos | Con 2+ Fuentes |
|---|---|---|
| Hoy (Alplox solo) | 106 | 50 |
| Alplox + iptv-org + Free-TV, solo con normalización | 299 | 78 |
| Lo mismo con 33 grupos de equivalencias de ejemplo (66 alias) | **270** | **87** (65 si se cuentan solo URLs distintas) |

- Alplox e iptv-org comparten 52 URLs idénticas: se deduplican, así que el total real es **358 Fuentes distintas** (hoy 183) y 36 son `http://` (funcionan en el televisor, no en la web `https`).
- Sin la tabla, los Principales no se unen: `T13 - Teletrece`/`T13 En Vivo`, `Canal 13 (Chile)`/`Canal 13 (Señal de Pruebas)`, `U de Chile TV`/`UChile TV`, `Cooperativa`/`Radio Cooperativa`, `El Pingüino TV`/`Pingüino TV`…
- Principales ya con 3 Fuentes distintas: TVN, Mega, Canal 13, UCV TV. Con una sola: La Red, Telecanal, NTV, CNN Chile (cada una está en una sola Lista).
- Con la tabla completa (revisada por el dueño) se espera ≈ 260–270 Canales. No hay forma de saber desde aquí cuántas Fuentes responden: el entorno de trabajo no llega a los servidores de los streams.

## Historias

1. Como espectador, quiero que Chile tenga todos los Canales chilenos que se puedan ver, sin agregar nada.
2. Como espectador, quiero que un Canal que se cae pase solo a otra Fuente, y que ojalá la primera ya funcione.
3. Como espectador, quiero encontrar TVN, Canal 13, Mega y Chilevisión en los primeros números, y que no cambien de número.
4. Como espectador que ya usa la app, quiero conservar mis Favoritos, mis Canales ocultos y el último Canal al actualizar.
5. Como espectador, quiero que el televisor no se vuelva más lento por tener más Canales.
6. Como dueño, quiero corregir un nombre o agregar una equivalencia editando un archivo del repo, sin tocar código.

## Comportamiento

| Situación | Comportamiento |
|---|---|
| Primera apertura (instalación nueva) | La Lista activa es *Verteles Chile* y baja `chile.m3u`; si no puede (sin red), el error de siempre con Reintentar |
| Actualización de la app (instala `v0.6.0`) | *Chile* pasa a llamarse *Verteles Chile* y sigue siendo la misma Lista: sus Favoritos, Canales ocultos y el último Canal se conservan. Se descarga el archivo nuevo; mientras tanto se ve lo ya guardado |
| Canal con varias Fuentes | Se prueban en orden: primero la que ya funcionó en este dispositivo, luego el orden del archivo (las que respondieron al job primero) |
| Todas fallan | *Canal no disponible*, como hoy |
| Número de canal | Seguidos desde el 1, Principales primero. El Canal conserva su número entre actualizaciones; un Canal nuevo recibe el siguiente libre; uno que desaparece deja su número reservado (hueco, como un Canal oculto) |
| Chile pasa a tener ≈ 270 Canales | Selector, Zapping y Grupos funcionan igual (virtualizado, ya probado con Listas de miles de Canales en la fase 3) |
| Se cae GitHub Pages o el job falla | Se sigue sirviendo el último archivo bueno, y la app mantiene su copia guardada: siempre hay una Lista, aunque esté desactualizada. No hay respaldo con otra Lista |
| Grupos | En español (`Noticias`, `Deportes`, `Música`, `Infantil`…), con la misma tabla que ya usa el importador de iptv-org |

## Decisiones de implementación

### Fusionar al compilar (en la nube) y no al ejecutar (en la app)

| | En el televisor (runtime) | **Job programado (build) — recomendado** |
|---|---|---|
| Trabajo en el televisor | Bajar 3 Listas (≈ 650 KB, una de 585 KB), parsear, fusionar, probar cientos de URLs | Bajar **un** archivo de ≈ 70 KB, ya del tamaño de la Lista de hoy |
| Rendimiento (criterio de desempate del proyecto) | Peor: red, CPU y memoria en un televisor de bajos recursos | Igual a hoy |
| Probar Fuentes | No es viable en el televisor (cientos de conexiones) | Sí, con concurrencia, una vez al día para todos |
| Numeración estable | Cada dispositivo calcularía la suya | Una sola, en un archivo versionado |
| Corregir una equivalencia | Hay que lanzar una versión | Se edita el JSON; sale en la próxima corrida |
| CORS (web, ADR-0004) | Cada Lista de origen tiene sus cabeceras; `raw.githubusercontent.com` no siempre las envía bien | Un solo origen, GitHub Pages: es el mismo origen de la web oficial y envía `Access-Control-Allow-Origin: *` (confirmado en la fase 3 para `iptv-org.github.io`; se verifica en el ticket 05) |
| Costo | Cero | Cero (Actions y Pages gratis); sin servidor propio |
| Riesgo | — | Depende de que el job corra; mitigado con el último archivo bueno en Pages y la copia guardada en cada dispositivo |

**Decisión: job programado, y la app solo descarga y aprende.** Se registra en el **ADR-0013** («La Lista de Chile se arma en la nube, no en el televisor»): es difícil de revertir porque la URL del archivo queda grabada en cada televisor con la app instalada (un `.wgt` no se actualiza solo), así que esa URL es un compromiso permanente (aceptado por el dueño: si la web se muda a Firebase, esa ruta de GitHub Pages sigue viva). El ADR lo deja escrito, junto con que ADR-0009 sigue valiendo para las demás Listas.

### El job (`.github/workflows/chile.yml`)

- **Cuándo:** una vez al día (p. ej. `17 7 * * *` UTC, de madrugada en Chile) y a mano (`workflow_dispatch`). Nota: GitHub pausa los workflows programados de un repositorio sin actividad por 60 días; el repositorio se mueve seguido, y si el job se pausa, el último archivo sigue sirviéndose.
- **Qué hace:** descarga las Listas de origen (`data/chile/origenes.json`) → normaliza y une con la tabla de equivalencias → asigna números → prueba cada Fuente → ordena → escribe `chile.m3u` y `chile.json` (informe) → publica.
- **Código:** `domain/playlist/chileMerge.ts` (TypeScript puro, con tests; reutiliza la limpieza de nombres de `iptvOrg.ts`) y un script fino `scripts/chile.mjs` que solo hace la red y los archivos (mismo patrón que `scripts/large-playlist.mjs`). El job reutiliza el toolchain del repo (Node del `.nvmrc`).
- **Falla:** si una Lista de origen no baja (error, tiempo de 30 s, más de 5 MB o un cuerpo que no es M3U), se usa la última copia buena de esa Lista (guardada con el informe: `chile/origenes/<id>.m3u`, ver *Última copia buena*). Si el resultado no pasa la revisión de cordura (menos del 80 % de los Canales de la corrida anterior, o un Canal de la tabla sin Fuentes), el job **falla sin publicar** y GitHub Pages sigue con el archivo anterior. GitHub avisa por correo al dueño de que el workflow falló.

### Dónde se publica

`https://nicosmico.github.io/verteles/chile/chile.m3u` y `…/chile/chile.json`, en la rama `gh-pages` (subcarpeta `chile/`).

Cuidado conocido: `deploy-web.yml` publica `main` en la raíz de `gh-pages` con `clean-exclude: pr-preview/`; hay que agregar `chile/` o cada despliegue de la web borraría el archivo (hecho en el ticket 05). El job de Chile publica con `target-folder: chile` y `clean: false`, dentro del mismo `concurrency: gh-pages`.

Detalles de implementación (ticket 05): el workflow tiene dos jobs, `build` y `publish`; solo `publish` toma el grupo `gh-pages`, así los minutos de la prueba no bloquean un despliegue de la web (un grupo guarda una sola ejecución en espera y una corrida de Chile podría reemplazar a un despliegue pendiente). La revisión de cordura está en `src/domain/playlist/chileSanity.ts` y la corre `scripts/chile.mjs` antes de escribir cualquier archivo: sin informe anterior no hay revisión del 80 %, y «un Canal de la tabla sin Fuentes» (`tablaSinFuentes`) falla siempre, porque solo ocurre si desapareció una Lista de origen sin copia. El commit de `numeracion.json` y qué pasa si `main` está protegido están en el ticket 05.

### Tabla de equivalencias y formato de los datos (en el repo, JSON simple)

Tres archivos en `data/chile/`, editables a mano:

- **`canales.json`**: un objeto por Canal conocido.
  ```json
  { "clave": "chilevision [cl]", "nombre": "Chilevisión", "grupo": "General",
    "alias": ["CHV", "Chilevision", "Chilevisión HD"] }
  ```
  Una entrada de cualquier Lista cuyo nombre normalizado coincida con el nombre o un alias va a ese Canal. Lo que no coincide con nada **no se pierde**: crea un Canal nuevo (al final) con clave `<nombre normalizado> [cl]`. Tiene también `excluir` (nombres que no se quieren) y `grupos` (traducción a español de los Grupos de origen).
- **`numeracion.json`**: `{ "siguiente": 271, "numeros": { "<clave>": 7, … } }`. Es la fuente de verdad de los números. Vive en `main`; el job lo actualiza con un commit del bot solo cuando aparece un Canal nuevo.
- **`origenes.json`**: las Listas de origen: `{ "id", "url", "prioridad", "activa", "filtro", "licencia" }`; `filtro` dice qué entradas son de Chile (`country-tag`: las que terminan en `[CL]`, Alplox; `all`: todas, iptv-org; `chile-group`: Grupo `Chile` o `tvg-country="CL"`, Free-TV). Es un interruptor interno, no del espectador: apagar una (p. ej. Free-TV) es poner `activa: false`. (No se llama `fuentes.json` para no confundirlo con *Fuente*, que en el vocabulario es una URL de stream de un Canal.)

El informe `chile.json` lista además los **posibles duplicados** (nombres parecidos que no se unieron) para que el dueño agregue el alias.

#### Última copia buena de cada Lista de origen

`scripts/chile.mjs` (sin `--local`) baja cada Lista de origen activa en paralelo, con 30 s de límite y 5 MB de tope, y exige que el cuerpo empiece con `#EXTM3U` (una página de error con 200 no reemplaza una copia buena). Cada descarga buena se escribe en `<salida>/origenes/<id>.m3u`, junto a `chile.m3u` y `chile.json`; como el job publica toda la carpeta `chile/` en `gh-pages` (ticket 05), las copias quedan en `https://nicosmico.github.io/verteles/chile/origenes/<id>.m3u`. **Cómo se restauran:** la corrida siguiente lee, de la corrida anterior, el informe y esas copias: `--previous <carpeta o URL>` (por ejemplo `--previous https://nicosmico.github.io/verteles/chile`, o la carpeta `chile/` de un checkout de `gh-pages`; por defecto, la propia carpeta de salida). Si una Lista no baja, se usa su copia (que se vuelve a escribir en `origenes/`, para que la siguiente corrida la tenga) y el informe dice `copiaVieja: true`, desde cuándo es (`descargadoEn`) y por qué falló (`error`). Si no baja y no hay copia, aporta cero Canales y el informe muestra el error sin `copiaVieja` (la revisión de cordura del ticket 05 lo detiene si importa). Una Lista con `activa: false` ni se pide.

#### Formato de `chile.json` (informe)

```json
{
  "generadoEn": "2026-12-09T07:17:00.000Z",
  "canales": 261, "conVariasFuentes": 67, "fuentes": 367, "fuentesDistintas": 365, "http": 40,
  "tablaSinFuentes": [], "posiblesDuplicados": [ … ],
  "origenes": [
    { "id": "alplox", "prioridad": 1, "activa": true, "licencia": "Unlicense (dominio público)",
      "canales": 106, "fuentes": 183, "copiaVieja": false, "descargadoEn": "2026-12-09T07:17:00.000Z", "error": null }
  ],
  "prueba": { "desde": "fuera de Chile (runner de GitHub): …", "probadoEn": "…", "fuentes": 365,
              "ok": 0, "geo": 0, "falla": 0, "fallando": 0, "sinProbar": 0, "conCors": 0, "canalesSinFuenteViva": [ "clave [cl]" ] },
  "fuentesProbadas": { "https://…/x.m3u8": { "estado": "ok", "fallasSeguidas": 0, "cors": true } }
}
```

- `origenes[].canales` cuenta los Canales con al menos una entrada de esa Lista; `fuentes`, las Fuentes que esa Lista aportó primero (una URL que dos Listas comparten cuenta para la de menor prioridad). `licencia` va para la atribución.
- `prueba` y `fuentesProbadas` solo están si se probaron las Fuentes (no con `--local` ni `--no-probe`). La corrida siguiente lee de ahí las `fallasSeguidas`.

### Identidad de canal: compatible con la de hoy

Hoy la clave de un Canal de Alplox es el nombre sin `(n)` ni `[CL]`, sin tildes y en minúsculas, más ` [cl]` (p. ej. `chilevision [cl]`). La tabla guarda **esa misma clave** para cada uno de los 106 Canales actuales, y el archivo la emite como `tvg-id`. Así, Favoritos, Canales ocultos y el último Canal (todos por clave) siguen funcionando. Un Canal nuevo recibe una clave con la misma receta; una vez asignada, la clave no cambia aunque el nombre sí.

### Formato de `chile.m3u`

El mismo que ya entiende el importador, para no tocar el parseo ni cargar el televisor: una entrada por Fuente, con el mismo `tvg-id` para todas las de un Canal, en el orden en que se prueban. Nombre con `[CL]` (así la Lista conserva su filtro por País, como hoy), `group-title` en español, `tvg-logo` y `tvg-chno` (el número). Las Fuentes `http://` van detrás de las `https://` (la web no reproduce `http`). Un cambio chico en el importador: **respetar `tvg-chno`** si viene (hueco permitido; ordena por número), y usar la posición si no.

### Numeración estable

- Los números salen de `numeracion.json`, no de la posición en el archivo.
- **Un número asignado no cambia ni se reutiliza.** Si un Canal desaparece, su número queda reservado; si vuelve, recupera el suyo.
- **Los Canales nuevos van al final** (`siguiente`, sin saltarse ninguno).
- **Una sola reasignación en `v0.6.0`**: seguidos desde el 1, primero los Principales (el orden aprobado va abajo), luego el resto de los Canales de Alplox en su orden actual, luego los nuevos. Desde ahí no cambia nunca más. El número no se guarda en ningún lado del dispositivo (Favoritos, ocultos y último Canal van por clave), así que el cambio único no rompe nada.
- **Orden aprobado (09-12-2026):** 1 Canal 13 · 2 Mega · 3 Chilevisión · 4 TVN · 5 La Red · 6 TV+ · 7 Telecanal · 8 UCV TV · 9 24 Horas · 10 T13 En Vivo · 11 Meganoticias · 12 CHV Noticias · 13 CNN Chile · 14 NTV · 15 TV Senado · 16 UChile TV · 17 TV Chile · 18 13 Prime · 19 13 Cultura · 20 13 Entretención · 21 13 Teleseries · 22 Mega 2 · 23 Mega Ficción · 24 Deportes13 · 25 CHV Deportes · 26 TVN 3. Desde el 27, el resto de Alplox en su orden actual; luego los que solo traen iptv-org y Free-TV; al final las señales de pago de Latinoamérica. Canal 13 va en el 1 y no TVN porque las Fuentes de TVN suelen fallar y el 1 es el primer Canal al elegir la Lista.
- Hoy el orden de Alplox ya no es estable: viene ordenado por nombre, así que cuando agregan un Canal, los números de los siguientes se corren. La numeración propia arregla eso.

### Probar las Fuentes

Para cada Fuente, `GET` del `.m3u8` con límite de tiempo (8 s), 20 a la vez: cuenta como viva si responde 200 y el cuerpo empieza con `#EXTM3U`. Si es una lista maestra, se pide una vez su primera variante. Sin `HEAD` (muchos servidores no lo soportan).

**Los runners de GitHub no están en Chile**: algunos servidores solo responden desde Chile. Por eso **solo se reordena, nunca se elimina una Fuente**, y la prueba se pondera:

| Resultado desde GitHub | Qué significa | Qué se hace |
|---|---|---|
| Responde bien | Funciona | Va primero |
| 403 / 451 (o redirección a una página de bloqueo) | Probable bloqueo por país | Se trata como desconocida: no se castiga |
| Timeout, 404, 410, DNS, cuerpo que no es M3U | Probablemente caída | Cuenta una falla; **con 3 corridas seguidas fallando** pasa al final |

Orden final de las Fuentes de un Canal: respondieron › desconocidas › fallando (3+ veces); dentro de cada grupo `https` antes que `http`, luego la prioridad de la Lista de origen (Alplox, curada y solo `https`, primero), luego la mejor calidad, y al final las marcadas `[Geo-blocked]`. Las fallas seguidas se guardan en `chile.json` (la corrida siguiente lo lee) para que el orden no salte de un día a otro. Un Canal sin ninguna Fuente viva se queda igual en la Lista.

Detalles de implementación (ticket 04):

- **Quién hace qué.** El probador por Fuente es el de `scripts/probe-sources.mjs` (el mismo que mide CORS; no se duplicó): `scripts/chile-probe.mjs` decide qué significa cada respuesta y acota la corrida (20 a la vez, 8 s por petición, **240 s en total**: al vencer se cancelan las peticiones en curso y no se empieza ninguna otra; las que no se alcanzaron cuentan como `sin probar`, no como fallas). El orden y las rachas son puros, en `domain/playlist/chileProbe.ts` y `chileMerge.ts`.
- **Qué es `geo`:** 403 o 451 en el manifiesto o en su primera variante, o una redirección a **otro sitio** que termina en una página HTML (no en un manifiesto). Una Fuente `geo` no suma fallas y reinicia su racha (su servidor está vivo). Una página HTML en el mismo sitio es una falla normal.
- **Qué es `falla`:** sin respuesta (timeout, DNS, conexión), cualquier estado que no sea 200 (404, 410, 5xx…), un 200 cuyo cuerpo no empieza con `#EXTM3U`, o una lista maestra cuya primera variante no responde 200 con `#EXTM3U`. Una falla suma uno a la racha de la corrida anterior.
- **Orden por estado:** `ok` (grupo 1) › `geo`, `sin probar` y fallas de menos de 3 corridas (grupo 2) › 3+ fallas seguidas (grupo 3). Una Fuente `sin probar` conserva la racha que tenía.
- **`cors`:** `true` si el manifiesto (con `Origin: https://nicosmico.github.io`) responde `Access-Control-Allow-Origin` con `*` o con ese origen **y**, si es una lista maestra, también su primera variante (hls.js necesita las dos; es la misma regla de «con CORS» de `probe-sources`). Solo una Fuente `ok` puede tener `cors: true`.
- **En `chile.m3u`** la Fuente con `cors: true` lleva `verteles-cors="1"` en su línea `#EXTINF`; las demás, nada (así el archivo crece ≈ 17 bytes por Fuente con CORS). El importador ignora los atributos que no conoce, y esta fase **no cambia el comportamiento de la app**: solo emite el dato para que la web lo use después.

### La app aprende de su propio dispositivo

Cuando un Canal llega a su primer cuadro con una Fuente, la app la recuerda (clave del Canal → URL, con tope de ≈ 200 y los más recientes) y la próxima vez la prueba primero; si falla, sigue con el resto en el orden de siempre y olvida la recordada. Es barato (un registro chico en `Storage`, sin red extra) y es la única señal que sabe qué funciona **desde Chile**. Vive en `domain/playback` (puro) y lo usa el sintonizador al ordenar las Fuentes de un Canal; los Favoritos también lo aprovechan, porque se sintonizan igual.

Detalles de implementación: la clave del registro es la del Favorito (`channelRef`: Lista + Identidad de canal), así que dos Listas con el mismo Canal no se mezclan; se guarda bajo la clave `sources` como pares `[clave, URL]` (el más reciente al final); solo se escribe cuando cambia, y un Canal que conecta con su primera Fuente de siempre no deja entrada (zapear por Canales que funcionan como dice la Lista no escribe nada). Se lee junto al último Canal, así que ya vale al abrir la app.

### Migración (la Lista de Chile cambia de URL y de nombre)

- El `id` de una Lista guardada es hoy su URL, y de él cuelgan los Favoritos (`listId`), los Canales ocultos (`hidden:<id>`) y la Lista activa. Por eso la Lista de Chile **conserva su `id` antiguo** (la URL de Alplox) y solo cambia su `url`, a `chile.m3u`, y su nombre, a *Verteles Chile* (si el espectador no lo cambió). Al leer el registro guardado, una Lista con ese `id` y esa `url` se migra sola. Quien eliminó Chile no la recupera.
- La copia guardada (`playlist:<url>`) se indexa por `url`: la primera apertura no tendrá copia nueva. El último Canal se guarda entero (Fuentes incluidas), así que se sintoniza igual mientras llega el archivo; sin red, se sigue usando la copia guardada de antes. La copia antigua se borra cuando la nueva está lista.
- Instalaciones nuevas: `initialLibrary()` ya usa la URL nueva.
- Fallo al descargar `chile.m3u` sin ninguna copia (solo una instalación nueva sin red): el error de siempre con Reintentar. No hay Lista de respaldo.
- Los números cambian una sola vez; las claves no, así que Favoritos, ocultos y último Canal siguen.

### Rendimiento y arquitectura

- El televisor descarga ≈ 70 KB (hoy 59 KB) y parsea unas 370 entradas (hoy 247), por tandas como ya hace. Sin trabajo nuevo en el arranque. El JS inicial no cambia (la app no trae el fusionador: vive en el job).
- `domain/playlist/chileMerge.ts` es TypeScript puro y corre en Node; la app **no lo importa** (cada build incluye solo lo que usa).
- Todo corre en ES2020 donde corre en el televisor (solo el cambio de `tvg-chno` y las Fuentes recordadas).

### Streams sin CORS en la web

Hecho medido por el dueño: en el televisor se ven muchos Canales que en la web salen *no disponible*. Las 247 Fuentes de la Lista de Chile son `https` (no es contenido mixto): los servidores de los streams **no envían `Access-Control-Allow-Origin`**, así que hls.js (XHR) no puede cargarlos desde la página. Tizen no tiene ese límite. Decisión (aprobada, relacionada con ADR-0004, que sigue sin proxy):

- **Respaldo con el HLS del navegador** (hecho en `v0.4.4`). Si hls.js falla una Fuente con un error de red *parecido a CORS* (la petición del manifiesto o de un segmento termina con estado 0 mientras `navigator.onLine` es `true`, antes del primer cuadro) y el navegador reproduce HLS (`canPlayType('application/vnd.apple.mpegurl')`), se reintenta **la misma Fuente** con `video.src = url`, que carga el medio sin CORS; solo si eso falla se pasa a la siguiente. En Safari y en todos los navegadores de iOS el HLS propio va primero; en el resto, hls.js va primero (sabe dónde está el vivo). Tizen no cambia.
- **Mensaje claro.** El sintonizador anota por Fuente *por qué* falló (`blocked` si el navegador la bloqueó, nada si fue 404, timeout o sin red). Si todas las Fuentes de un Canal fallaron como `blocked`, la tarjeta dice «Este canal no se puede ver en el navegador» y «Probablemente funciona en la app del televisor.» en lugar de «Canal no disponible». Sigue el botón Reintentar.
- **Medirlo.** `scripts/probe-sources.mjs` (y el workflow manual `probe-sources`) hace `GET` de cada manifiesto con `Origin: https://nicosmico.github.io` y cuenta las Fuentes que responden con CORS, sin CORS e inalcanzables, por Canal y en total. Los runners están fuera de Chile: una Fuente con bloqueo geográfico se ve inalcanzable.
- **En el job diario**, la prueba de «Probar las Fuentes» guarda además por Fuente `cors: true|false` (si manda `Access-Control-Allow-Origin` con `*` o con el origen de la web) en `chile.json`. La web prueba primero las Fuentes con `cors: true` (se acompaña de la regla `https` antes que `http`); el televisor ignora el dato y sigue el orden normal. Es un criterio de orden, nunca elimina una Fuente.

## Decisiones de testing

Seams (TDD):

- **Unit** (`chileMerge`, con Listas de ejemplo reales de Alplox, iptv-org y Free-TV guardadas como *fixtures*):
  - normalización de nombres y coincidencia por alias; nombres sin alias crean Canal nuevo; `excluir`;
  - unión de Fuentes sin duplicar URLs; orden (`https` primero, prioridad, calidad, `[Geo-blocked]` al final);
  - numeración: se respetan los números existentes, los nuevos van al final, un Canal que desaparece reserva su número y al volver lo recupera;
  - **compatibilidad de claves**: cada uno de los 106 Canales de la fixture de Alplox sale con la misma clave que le da hoy el importador;
  - ponderación de la prueba (falla seguida, 403/451 no castiga, nunca elimina) con un probador falso;
  - revisión de cordura (caída del 80 %, Canal de la tabla sin Fuentes).
- **Unit** (web, hecho): el tipo de falla por Fuente en el sintonizador, la elección de motor, la detección de error parecido a CORS y la decisión del respaldo nativo; **E2E web** (hecho): un manifiesto que el navegador bloquea para hls.js se reproduce con el HLS propio, y sin HLS propio la tarjeta dice que funciona en el televisor.
- **Unit** (app): el importador respeta `tvg-chno`; migración del registro (mismo `id`, nueva `url`, nuevo nombre); Fuente recordada (se prueba primero, se olvida si falla, tope).
- **E2E web** (Listas de ejemplo servidas localmente, sin red): Verteles Chile baja `chile.m3u`; con ese archivo caído sigue la copia guardada; un usuario con el estado de `v0.4.x` conserva Favorito, Canal oculto y último Canal tras la migración; una Fuente caída pasa a la siguiente y en la segunda sintonización se prueba primero la que funcionó.
- **Job**: corrida de prueba con `workflow_dispatch` y revisión de `chile.m3u` y `chile.json`; comprobar que un despliegue de la web no borra `chile/`.
- **En el televisor (HITL)**: abrir la app con la Lista nueva, comparar apertura → video con `v0.4.0`, recorrer ≈ 270 Canales con ▼ mantenido, sintonizar los Principales y contar cuántos dan *Canal no disponible* frente a antes.

## Fuera de alcance

- Un proxy o servidor propio (ADR-0004); probar Fuentes **desde el dispositivo** de forma masiva.
- EPG, ordenar Listas, un catálogo de otros países armado igual (se puede copiar el método después).
- Verificar que cada Canal sea legal o filtrar contenido (decisión de la fase 3); la licencia de las Listas de origen sí se revisa (Free-TV, en el ticket 03).
- Cambiar Listas ya agregadas a mano por el espectador, incluidas las de iptv-org de la fase 3.

## Criterios de salida (televisor real)

| | Umbral |
|---|---|
| Abrir la app con la Lista de Chile guardada | Sin cambio frente a `v0.4.0` (apertura → video) |
| Recorrer el Selector de Chile manteniendo ▼ | ≥ 50 FPS de promedio; ningún cuadro > 100 ms |
| Canales con 2+ Fuentes | Más que los 50 de hoy |
| Principales (TVN, Canal 13, Mega, Chilevisión…) | Con número bajo y estable; se sintonizan |
| Favoritos, Canales ocultos y último Canal tras actualizar desde `v0.4.x` | Se conservan |
| JS inicial | < 60 KiB gzip |

## Tickets

Ver [`docs/tickets/fase-5/`](../tickets/fase-5/README.md). Issue de la fase: [#77](https://github.com/nicosmico/verteles/issues/77).

## Decisiones del dueño (09-12-2026)

1. **Numeración:** una sola reasignación en `v0.6.0`, **seguida desde el 1** con los Principales primero; luego no cambia nunca más. El orden de los Principales está en *Numeración estable*.
2. **Free-TV se incluye** (aporta Canales que nadie más tiene: UCV, UChile TV, NTV, CHV Noticias, señales de 13…), con su interruptor interno `activa` en `origenes.json`. Su licencia se revisa en el ticket 03; si no es clara, se apaga. **Revisión (09-12-2026): no hay licencia ni condiciones de uso en el repositorio** (ver la tabla de candidatas). **Decisión del dueño (09-12-2026): se mantiene activa.** Free-TV solo enlaza señales públicas de canales abiertos y Verteles solo las reproduce (ver el aviso legal). Queda `"licencia": "sin licencia encontrada"` para que el informe lo muestre; apagarla es poner `activa: false`, sin tocar código.
3. **Señales de pago de Latinoamérica** (Disney, ESPN, TNT…): quedan al final, con su Grupo, sin filtrar.
4. **Nunca se borra un Canal ni una Fuente**; solo se reordenan las Fuentes. Una Fuente que falla **3 corridas seguidas** pasa al final de su Canal. Única excepción, a mano: `excluirFuentes` en `canales.json` saca una URL que no es el Canal (p. ej. la *Señal de Pruebas* de Canal 13 en Alplox, barras de color; detectada por el dueño el 09-12-2026, y la de TVN en `mdstrm.com/live-stream-playlist-v/…`, que en Alplox ya se veía con rayas y que iptv-org y Free-TV dejaron de usar).
5. **Nombre:** la Lista se llama **Verteles Chile** y es la única que viene cargada; Alplox e iptv-org ya no se cargan por defecto ni hacen de respaldo (siempre hay un archivo, aunque esté desactualizado).
6. **`numeracion.json` vive en `main`** y el job lo actualiza con un commit del bot.
7. **La URL `https://nicosmico.github.io/verteles/chile/chile.m3u` es permanente** (ADR-0013).
