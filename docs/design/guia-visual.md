# Guía visual

Dirección elegida el 28-11-2026 a partir de tres exploraciones (Transmisión, Cristal y Cine). Mocks: [lienzo de diseño](https://claude.ai/artifact/GKqrF9XPChGnr7BEd2bViz), fila **Final**.

**Base: "Cristal"** (tarjetas flotantes, como Apple TV), con dos detalles de "Cine" (tipografía con presencia y línea de acento) y la paleta pizarra y ámbar.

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
- **Ayuda de teclas**: pastilla abajo al centro (`▲▼ Cambiar canal · OK Canales`), solo en el televisor.
- **Teléfono vertical**: video 16:9 arriba; debajo, el Banner como tarjeta y dos botones táctiles (Anterior en superficie, **Siguiente en ámbar**). Teléfono horizontal: el lienzo del televisor.
