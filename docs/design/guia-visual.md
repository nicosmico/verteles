# Guía visual

Dirección elegida el 28-11-2026 a partir de tres exploraciones (Transmisión, Cristal y Cine). Mocks: [lienzo de diseño](https://claude.ai/artifact/GKqrF9XPChGnr7BEd2bViz), fila **Final**.

**Base: "Cristal"** (tarjetas flotantes, como Apple TV), con dos detalles de "Cine" (tipografía con presencia y línea de acento) y la paleta pizarra y ámbar.

## Marca

- **Logo** ([`logo.svg`](logo.svg)): dos tarjetas pizarra inclinadas sobre fondo ámbar; **la V aparece en el hueco** entre ellas. Usa el mismo lenguaje de tarjetas que la interfaz. Elegido el 28-11-2026 entre cuatro ideas (las otras quedan en la página Exploración del lienzo); puede revisarse más adelante.
- **Nombre**: `VERTELES` en Big Shoulders Display 900, con **VER** en crema y **TELES** en ámbar (ver + teles).
- El logo es la fuente del ícono de la app en el televisor, el favicon y la pantalla de carga.

## Paleta

| Token | Color | Uso |
|---|---|---|
| `--color-bg` | `#1C2832` | Fondo de pantallas sin video |
| `--color-surface` | `#283845` | Tarjetas, botones, pastillas |
| `--color-surface-raised` | `#3A4C5B` | Elementos atenuados (Canal no disponible) |
| `--color-text` | `#F6EFE6` | Texto principal (crema, menos duro que el blanco en TV) |
| `--color-text-muted` | `rgba(246, 239, 230, 0.7)` | Texto secundario |
| `--color-accent` | `#FFA649` | **Único acento**: Número de canal, línea de Grupo, "En vivo", acción principal |

Sobre video, las tarjetas usan la superficie con opacidad (`rgba(28, 40, 50, 0.9)`). **Nunca `backdrop-filter`**: el desenfoque es lo más caro para la GPU del televisor.

## Tipografía

| Familia | Uso |
|---|---|
| **Big Shoulders Display** 900, mayúsculas | **Solo** el Número y el nombre del Canal |
| **Inter** 400–600 | Todo lo demás: mensajes al usuario, Grupo, estados, ayudas |

Los mensajes al usuario ("Canal no disponible", "Conectando…") van en Inter: la tipografía condensada pierde fuerza si aparece en todas partes. Las fuentes se incluyen en el paquete de la app (woff2 propio, subconjunto latino): el televisor no las descarga al abrir.

## Componentes

- **Banner de canal**: tarjeta arriba a la izquierda con **un solo cuadrado, el logo**, y al lado `Grupo` (con línea de acento), **`7 TVN`** (Número en ámbar + nombre en crema, misma tipografía condensada) y `● En vivo`. Sin logo: la inicial del nombre sobre `--color-surface-raised`.
- **Conectando…**: el mismo Banner con `○ Conectando… · Fuente 1 de 2` y tres puntos ámbar al centro (solo `opacity` animada).
- **Canal no disponible**: Banner atenuado (sin ámbar) y una tarjeta central con ícono, mensaje en Inter y "Prueba con otro canal".
- **Ayuda de teclas**: pastilla abajo al centro (`▲▼ Cambiar canal · OK Canales`), solo en el televisor; aparece y se oculta junto al Banner. En la fase 1, sin Selector, dice `OK Ver canal` (OK vuelve a mostrar el Banner). Las flechas se dibujan en SVG: las fuentes no traen ▲▼.
- **Teléfono vertical**: video 16:9 arriba; debajo, el Banner como tarjeta y dos botones táctiles (Anterior en superficie, **Siguiente en ámbar**). Teléfono horizontal: el lienzo del televisor.

## Selector de canales (fase 2)

- **Televisor**: OK abre un panel a la izquierda (~55 % del ancho) sobre el video, que sigue visible a la derecha. Dos columnas: **Grupos** (Favoritos, Todos, Grupos de la Lista; al final Listas y Ajustes) y **Canales** (filas con logo y `Número NOMBRE`, el Canal actual marcado "● Viendo"). Abre con el foco en el Canal actual. ◀ / ▶ cambia de columna, conservando la posición de cada una. OK sintoniza y cierra; Back cierra.
- **Foco** (control remoto y teclado): superficie `--color-surface-raised`, borde interior ámbar de 4 px y `scale(1.02)`. **Seleccionado** (el Grupo activo): texto ámbar y fondo ámbar al 12 %, sin borde.
- **Teléfono vertical**: la lista vive siempre bajo el video (Canal actual, chips de Grupos deslizables, filas tocables). No hace falta abrir nada.

## Tres formas de uso

Una sola interfaz; la app detecta la última forma de uso y se adapta (detalle en ADR-0012).

| | Control remoto / teclado | Puntero | Toque |
|---|---|---|---|
| Se ve | Foco ámbar, sin botones | Barra de controles al mover el mouse; se oculta (con el cursor) tras 3 s quieto | Controles al tocar el video; otro toque los oculta |
| Cambiar Canal | ▲▼ / CH± | Botones ▲▼ | Botones ▲▼ o deslizar ▲▼ sobre el video |
| Selector | OK | Botón "Canales" | Vertical: lista bajo el video; horizontal: botón "Canales" |
| Sonido / pantalla completa | La TV | Botones de la barra | Botones sobre el video |

El hover del puntero usa el mismo borde ámbar que el foco. Objetivos táctiles de al menos 44 px CSS.

## Estados de la app

- **Primera apertura** (sin Lista guardada): logo y "Cargando la Lista de Chile…". Las siguientes aperturas sintonizan de inmediato el último Canal con la Lista guardada y la actualizan en segundo plano.
- **Sin internet y sin Lista guardada**: mensaje y botón **Reintentar** (con foco).
- **Salir**: el primer Back muestra la pastilla "Back · Presiona otra vez para salir".

## Reglas de experiencia

- **Respuesta inmediata**: al presionar CH± el Banner cambia en el mismo cuadro, aunque el video tarde; nunca se espera a la red para dar feedback.
- **Zona segura**: todo el contenido dentro del 5 % de margen del lienzo (96 px a los lados, 54 px arriba y abajo), porque algunos televisores recortan los bordes.
- **Animaciones**: solo `transform` y `opacity`, ≤ 200 ms.
- **Canal sin video** (solo audio, pendiente para una fase posterior): mostrar el logo grande con **ondas animadas que indican sonido**, al estilo de la animación de voz de Claude en el celular, en vez de pantalla negra. En el televisor, AVPlay no entrega el audio a la página, así que las ondas son decorativas (animadas solo con `transform`/`opacity`), no una lectura real del volumen; en la web podrían reaccionar al audio cuando el stream lo permita (CORS).
