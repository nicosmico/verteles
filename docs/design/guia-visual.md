# Guía visual

**Dirección actual: "Archivo ámbar"** (elegida el 28-11-2026 para la fase 2). Es una oficina retro-futurista de los 70: fondo marrón casi negro, paneles con forma de aparato, ámbar y crema, y rótulos en monoespaciada. Mocks: [lienzo de diseño](https://claude.ai/artifact/GKqrF9XPChGnr7BEd2bViz), página **3 · Archivo ámbar**.

**Inspiración, no simulación**: la época se nota en la paleta, la tipografía y las formas. Nada de parpadeos, ruido, scanlines ni glitches. Además de ser una decisión de estilo, es una regla de rendimiento: todo se dibuja con colores planos y bordes.

La fase 1 se lanzó con la dirección anterior, *Cristal* (tarjetas flotantes y paleta pizarra, página **1** del lienzo). La fase 2 aplica *Archivo ámbar* a lo existente y construye el Selector con ella.

## Marca

- **Logo VTL** (elegido el 29-11-2026, página **4 · Logo VTL** del lienzo): un pequeño panel de la propia interfaz.
  - Cuadrado `--color-bg` con esquinas de 22 % y un borde fino crema al 18 %.
  - La sigla **VTL** en IBM Plex Mono 700 crema y una **línea fina** ámbar debajo forman un bloque **centrado** (horizontal y verticalmente) en el panel.
  - La parte baja de la sigla se **corta con tres franjas horizontales** que se ensanchan hacia abajo, como los logos de TV y VHS de los 70 y 80 (a 54,5–59,8 %, 68,9–76,1 % y 84,1–92,9 % de la altura de la letra).
  - El punto ámbar de "en vivo", como la luz de "al aire" de un estudio, es **chico** (radio 4 u de 100) y va junto a la parte alta de la L, arriba a la derecha: su borde derecho coincide con el de la L y la línea.
- (Cambio del 01-12-2026, probado en el televisor: bloque centrado y punto más chico, en el logo y en todos los íconos.)
- (Cambio del 09-12-2026, ticket 09 de la fase 5: letras cortadas y línea fina en lugar de la barra, para un aire más retro sin cambiar fuente ni colores.)
- **En tamaños chicos** se simplifica:
  - a 48 px desaparece el borde;
  - a 32 px, también el punto, y la sigla y la línea crecen (`public/favicon.svg`).
- **Logotipo VERTELES** (pantallas de carga y de error): el nombre en IBM Plex Mono 700 crema con los mismos cortes, el punto y la línea fina, **abombado como el vidrio de una tele de tubo** (el centro se acerca al espectador y los bordes se curvan hacia atrás). Sin panel. Debajo, `TV EN VIVO` en monoespaciada. Es `src/ui/brand/VtlWordmark.tsx`.
- **Íconos de lanzador y de reproducción** (televisor, Now Playing del iPhone, `apple-touch-icon`): **sin borde**, fondo `--color-bg` a sangre completa y el contenido (punto, sigla y línea) dentro del 72 % central (el bloque a escala 0,72), porque el sistema los recorta con su propia máscara. Fuente: `docs/design/icono-app.svg`; se rasterizan con `node scripts/brand-icons.mjs`.
- El logo genera el ícono de la app en el televisor y el favicon. En los archivos de la app, la sigla y el logotipo van **convertidos a trazos** con los cortes y la curvatura ya resueltos: sin fuentes, máscaras ni filtros.
- `docs/design/logo.svg` es el logo VTL con la sigla en trazos (ticket 01 de la fase 2). El logo anterior (dos tarjetas pizarra con la V en el hueco) se descartó.

## Paleta

| Token | Color | Uso |
|---|---|---|
| `--color-bg` | `#17110C` | Fondo de pantallas sin video y de los paneles sobre el video |
| `--color-surface` | `#241A13` | Botones, chips, superficies dentro de un panel |
| `--color-surface-raised` | `#33261C` | Elementos atenuados (Canal no disponible, inicial sin logo) |
| `--color-line` | `rgba(243, 230, 208, 0.16)` | Bordes de paneles y líneas divisorias (2 px) |
| `--color-text` | `#F3E6D0` | Texto principal (crema "papel") |
| `--color-text-muted` | `rgba(243, 230, 208, 0.62)` | Rótulos y texto secundario |
| `--color-accent` | `#F08A3E` | **Único acento**: Número de canal, "En vivo", foco, acción principal. El texto sobre ámbar va en `--color-bg` |

Los paneles sobre video son opacos (`--color-bg`) con borde `--color-line`. **Nunca `backdrop-filter`**: el desenfoque es lo más caro para la GPU del televisor.


## Tipografía

| Familia | Uso |
|---|---|
| **Big Shoulders Display** 900, mayúsculas | **Solo** el Número y el nombre del Canal |
| **IBM Plex Mono** 400–600, mayúsculas con espaciado | **Rótulos y datos**: `CANAL 007`, Grupo, estado (`EN VIVO`), Números en listas, encabezados de panel, ayuda de teclas, Diagnóstico |
| **Inter** 400–600 | **Frases para el usuario**: "Canal no disponible", "Prueba con otro canal", "Cargando la Lista de Chile…", Reintentar |

Regla rápida: si es una etiqueta o un dato, va en monoespaciada; si es una frase, en Inter. Las tres fuentes se incluyen en el paquete de la app (woff2 propio, subconjunto latino, licencia OFL): el televisor no las descarga al abrir.

## Componentes

- **Panel**: la pieza básica. Fondo `--color-bg`, borde de 2 px `--color-line` y esquinas de 28 px (de aparato, no de tarjeta flotante). Opcionalmente lleva una **franja de rótulos** arriba, separada por una línea: tres datos en monoespaciada repartidos a lo ancho.
- **Banner de canal**: un panel arriba a la izquierda.
  - Franja: `CANAL 007` (el Número en ámbar) · `NOTICIAS` · `● EN VIVO`. El estado ocupa un **hueco de ancho fijo** (el del más largo, `○ CONECTANDO (2/3)`; también `NO DISPONIBLE`), así que cambiar de estado no mueve nada más de la franja. **El Número vive solo aquí.** Con Favoritos como Lista activa dice `★ FAVORITO 01`: la posición entre los Favoritos.
  - Cuerpo: el logo en un cuadrado crema y, al lado, **el nombre** (`TVN`, crema, Big Shoulders), y nada más debajo: el Banner mide lo mismo en todos los estados.
  - Sin logo: la inicial del nombre sobre `--color-surface-raised`.
- **Conectando…**: el mismo Banner con `○ CONECTANDO` en la franja (`○ CONECTANDO (1/2)` si el Canal tiene varias Fuentes) y tres puntos ámbar al centro (solo `opacity` animada).
- **Canal no disponible**: Banner atenuado (sin ámbar) y un panel central con ícono, mensaje en Inter, "Prueba con otro canal" y el botón **Reintentar** (borde fino; con control remoto, siempre enfocado: lleno de ámbar con su `OK`; con puntero, hover lo llena).
- **Leyendas de teclas** (key caps): todo nombre o ícono de tecla del control remoto en una leyenda (`OK`, `Back`, ▲▼, ◀▶, `Mantener OK`) va dentro de una **tecla dibujada**: borde fino de 2 px `--color-line-strong`, esquinas de 8 px, texto o ícono en crema; la acción va al lado, sin marco. Un solo componente (`KeyCap`) para la pastilla de abajo, el pie del Selector y "Back · Presiona otra vez para salir".
- **Ayuda de teclas**: panel pequeño abajo al centro, en monoespaciada (`[▲▼] CAMBIAR CANAL · [OK] CANALES`), solo con control remoto o teclado. Aparece y se oculta junto al Banner. Las flechas se dibujan en SVG: las fuentes no traen ▲▼.
- **Teléfono vertical**: video 16:9 arriba; debajo, el Banner como panel y una fila con `LISTA: <NOMBRE> ▾` a la izquierda (abre la Hoja inferior de Listas) y, a la derecha, ▲ Anterior con borde y **▼ Siguiente en ámbar**, compactos (≥ 44 px CSS; los íconos apuntan hacia donde se mueve la lista, que crece hacia abajo), y luego los chips (★ Favoritos, un divisor vertical y los Grupos de la Lista) y los Canales que siguen. Teléfono horizontal: el lienzo del televisor.

## Selector de canales (fase 2)

- **Televisor**: OK abre un panel a la izquierda (~55 % del ancho) sobre el video, que sigue visible a la derecha.
  - Encabezado: `LISTA DE CHILE` · `106 CANALES`.
  - Dos columnas: **Grupos** en monoespaciada (Favoritos, Todos, Grupos de la Lista; al final, tras una línea, Listas y Ajustes) y **Canales** (filas con Número en monoespaciada `007`, logo y nombre en Big Shoulders; el Canal actual dice `VIENDO`).
  - Pie: la ayuda de teclas con key caps (`[▲▼] RECORRER · [OK] VER · [◀▶] GRUPOS · [BACK] CERRAR · [MANTENER OK] FAVORITO`); la última solo con control remoto, en una sola línea.
  - Abre con el foco en el Canal actual. ◀ / ▶ cambia de columna, conservando la posición de cada una. OK sintoniza y cierra; Back cierra.
- **Foco** (control remoto y teclado): la fila se **llena de ámbar** con el texto en `--color-bg`. Es inequívoco desde el sillón y no anima nada. **Seleccionado** (el Grupo activo, sin foco): borde de 2 px crema al 40 %.
- **Teléfono vertical**: la lista vive siempre bajo el video (Canal actual, fila LISTA ▾ con ▲▼, chips de Grupos deslizables y filas tocables con Número, logo, nombre y ★; la fila del Canal actual dice `VIENDO`). Pulsación larga sobre una fila abre Opciones del canal en una hoja inferior. No hace falta abrir nada.
- **Puntero y teléfono horizontal**: el botón **Canales** de la barra abre el mismo panel. Con el mouse, pasar por una fila la llena de ámbar (hover = foco) y muestra su ★; hay un ✕ para cerrar. Con el dedo, las filas son más altas (≥ 44 px CSS) y la ★ siempre se ve.
- La alternativa *Menú de video* (estilo videograbadora, VT323 sobre azul) quedó en el lienzo como idea. Podría volver en algún detalle, pero se descartó como base porque se aleja de la paleta y la fuente pixelada se lee peor desde lejos.

## Mis Listas: Explorar listas y Agregar por URL (fase 3)

Maquetas aprobadas: [`fase-3/explorar/`](fase-3/explorar/) (`a`–`c` televisor, `d`–`f` teléfono).

- Tras las Listas y una línea divisoria, **dos entradas** de borde punteado de 2 px, con un ícono de trazo ámbar a la izquierda, el título en monoespaciada mayúscula (`EXPLORAR LISTAS`, `AGREGAR POR URL`) y un subtítulo en la tipografía de texto: *Elige un país y mira sus canales* (globo) y *Si tienes el enlace de una lista* (enlace). Explorar va primero.
- En el televisor y con el puntero la entrada con foco se llena de ámbar (como una fila); el subtítulo y el ícono pasan a `--color-bg`. En el teléfono son botones de al menos 128 px de alto en el lienzo.
- Reemplazan a la fila única *+ Agregar lista*. Con 10 Listas no se ofrecen y aparece "Llegaste al máximo de 10 listas.".
- El catálogo se titula `EXPLORAR LISTAS` (con `250 PAÍSES` a la derecha en el teléfono); el formulario, `AGREGAR POR URL`, sin botón de catálogo.

## Tres formas de uso

Una sola interfaz; la app detecta la última forma de uso y se adapta (detalle en ADR-0012).

| | Control remoto / teclado | Puntero | Toque |
|---|---|---|---|
| Se ve | Foco ámbar, sin botones | Barra de controles al mover el mouse; se oculta (con el cursor) tras 3 s quieto | Controles al tocar el video; otro toque los oculta |
| Cambiar Canal | ▲▼ / CH± | Botones ▲▼ | Botones ▲▼ (el deslizar sobre el video se quitó el 29-11-2026) |
| Selector | OK | Botón "Canales" | Vertical: lista bajo el video; horizontal: botón "Canales" |
| Sonido / pantalla completa | La TV | Botones de la barra | Botones sobre el video |

El hover del puntero usa el mismo estilo que el foco. Objetivos táctiles de al menos 44 px CSS.

## Estados de la app

- **Primera apertura** (sin Lista guardada): logo y "Cargando la Lista de Chile…". Las siguientes aperturas sintonizan de inmediato el último Canal con la Lista guardada y la actualizan en segundo plano.
- **Sin internet y sin Lista guardada**: mensaje y botón **Reintentar** (con foco).
- **Salir**: el primer Back muestra la pastilla "Back · Presiona otra vez para salir".

## Reglas de experiencia

- **Respuesta inmediata**: al presionar CH± el Banner cambia en el mismo cuadro, aunque el video tarde; nunca se espera a la red para dar feedback.
- **Zona segura**: todo el contenido dentro del 5 % de margen del lienzo (96 px a los lados, 54 px arriba y abajo), porque algunos televisores recortan los bordes.
- **Animaciones**: solo `transform` y `opacity`, ≤ 200 ms.
- **Canal sin video** (solo audio, pendiente para una fase posterior): mostrar el logo grande con **ondas animadas que indican sonido**, al estilo de la animación de voz de Claude en el celular, en vez de pantalla negra. En el televisor, AVPlay no entrega el audio a la página, así que las ondas son decorativas (animadas solo con `transform`/`opacity`), no una lectura real del volumen; en la web podrían reaccionar al audio cuando el stream lo permita (CORS).
