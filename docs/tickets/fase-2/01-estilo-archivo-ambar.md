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

- [ ] `tokens.css` con la paleta nueva y sin colores sueltos en los módulos CSS.
- [ ] IBM Plex Mono desde el bundle; ninguna petición a Google Fonts (web y Tizen).
- [ ] Banner, ayuda de teclas, pastillas, carga, error, *Canal no disponible*, Diagnóstico y controles según la guía visual y el lienzo (página 3).
- [ ] Logo VTL en trazos: `logo.svg`, ícono del TV y favicon.
- [ ] E2E existentes en verde; JS inicial < 60 KiB; peso de las fuentes anotado en el PR; capturas en el PR.
