# 01 — Estilo Archivo ámbar y logo VTL

**Tipo:** AFK · **Depende de:** — · **Issue:** [#29](https://github.com/nicosmico/verteles/issues/29)

## Qué construir

La dirección **Archivo ámbar** de `docs/design/guia-visual.md` aplicada a lo que ya existe, sin cambiar comportamiento:

- `tokens.css` con la paleta nueva: `--color-bg #17110C`, `--color-surface #241A13`, `--color-surface-raised #33261C`, `--color-line`, `--color-text #F3E6D0`, `--color-text-muted` y `--color-accent #F08A3E`.
- **IBM Plex Mono** 400/500/600 como woff2 propio con subconjunto latino (OFL), para rótulos y datos. Big Shoulders queda para el Número y el nombre; Inter, para las frases.
- **Componentes**:
  - **Panel** (borde de 2 px, esquinas de 28 px y franja de rótulos opcional).
  - **Banner de canal** con franja `CANAL 007 · GRUPO · ● EN VIVO`.
  - Ayuda de teclas, pastillas de salida y de sonido.
  - Carga, error, *Canal no disponible*, Diagnóstico y controles (barra de puntero, teléfono).
- **Logo VTL** (guía, *Marca*): `docs/design/logo.svg` con la sigla convertida a trazos, ícono del televisor `icon.png` 512×512, favicon SVG y PNG 32×32 con las variantes chicas, y el logo de la pantalla de carga.

## Criterios de aceptación

- [x] `tokens.css` con la paleta nueva y sin colores sueltos en los módulos CSS.
- [x] IBM Plex Mono desde el bundle; ninguna petición a Google Fonts (web y Tizen).
- [x] Banner, ayuda de teclas, pastillas, carga, error, *Canal no disponible*, Diagnóstico y controles según la guía visual y el lienzo (página 3).
- [x] Logo VTL en trazos: `logo.svg`, ícono del TV y favicon.
- [x] E2E existentes en verde; JS inicial < 60 KiB; peso de las fuentes anotado en el PR; capturas en el PR.

## Notas de implementación

- Implementado por un subagente Sonnet. Los E2E existentes siguen en verde (44); `typecheck`, `test`, `build`, `build:tizen` y `size` también. JS inicial: 16,7 KiB gzip en la web y 19,6 KiB en Tizen (presupuesto: 60).
- **Tokens**: `tokens.css` con la paleta Archivo ámbar y algunos tokens derivados, para que los módulos CSS no lleven colores sueltos: `--color-text-soft`, `--color-line-soft`, `--color-line-strong`, `--color-accent-halo`, `--color-letterbox`, `--font-mono`, `--panel-border` y `--panel-radius` (el **Panel**: borde de 2 px, esquinas de 28 px, fondo opaco `--color-bg`; sin sombras ni `backdrop-filter`).
- **IBM Plex Mono** 400/500/600 (OFL), de `@fontsource/ibm-plex-mono` y reducida con `pyftsubset` a ASCII, Latin-1 (á é í ó ú ñ ü ¿ ¡ ·) y las comillas, rayas, viñeta y puntos suspensivos. Peso: **3 × ≈ 7,6 KB = ≈ 22,8 KB** (la versión latina completa de Fontsource pesa 14,7–15,6 KB c/u). Las tres familias suman ≈ 107 KiB. Sin `→ ● ○ ▲ ▼`: el navegador usa la fuente de respaldo para la flecha de "Apertura → video", y el resto se dibuja en SVG o CSS. `OFL.txt` ahora nombra también a IBM Plex Mono.
- **Banner de canal**: Panel con franja `CANAL 007 · GRUPO · ● EN VIVO` (`○ CONECTANDO…` mientras conecta), cuerpo con logo en cuadrado crema y `7 TVN` en Big Shoulders, y "Fuente n de m" en monoespaciada bajo el nombre (solo conectando y con más de una Fuente, como antes). Las mayúsculas salen de `text-transform`, así que el texto del DOM no cambia. En el teléfono vertical el Grupo se queda en la franja, con puntos suspensivos si no cabe; el mock lo ponía sobre el nombre.
- **Ayuda de teclas, pastilla de salida y de sonido**: paneles pequeños (esquinas de 16 px) en monoespaciada mayúscula. La ayuda sigue diciendo "Ver canal" para OK; pasa a "Canales" con el Selector (ticket 02).
- **Controles**: barra de puntero como Panel; el hover rellena de ámbar con el ícono en `--color-bg` (el estilo del foco). Teléfono vertical: Anterior con borde, **Siguiente en ámbar**, rótulos en monoespaciada.
- **Carga y error**: nuevo componente `src/ui/brand/VtlLogo.tsx` (el diseño de 96 px, con la sigla en trazos) y la composición logo + `VERTELES` + `TV EN VIVO`. La pantalla de error lleva la versión compacta sobre un Panel.
- **Logo VTL**: la sigla es IBM Plex Mono Bold convertida a trazos con `fontTools` (`SVGPathPen`, tamaños y posiciones del mock `VTL-4-Rotulo`: 96 px 34/68, 48 px 38/66, 32 px 42/66, 16 px solo la V 62/68). Con ellos se escribieron `docs/design/logo.svg` (diseño de 96 px) y `public/favicon.svg` (variante de 32 px, sin borde ni punto). `icon.png` (512×512) y `favicon.png` (32×32) se rasterizaron con Playwright (`omitBackground`, `deviceScaleFactor` 1). Las variantes de 48 px y 16 px se revisaron a la vista, pero no hay archivo para ellas todavía.
- **E2E modificados** (dos aserciones, mismo comportamiento): el hover de los controles ahora comprueba `background-color: rgb(240, 138, 62)` en lugar de `box-shadow` con el ámbar viejo (`e2e/input.spec.ts`), y "Conectando… · Fuente 1 de 2" se separa en dos `toContainText`, porque el estado va en la franja y la Fuente bajo el nombre (`e2e/tv.spec.ts`).
- Pendiente, fuera de este ticket: con el sonido bloqueado, la pastilla de sonido tapa parte del cuadro de *Canal no disponible* en el teléfono vertical (la geometría ya se solapaba antes del cambio).
