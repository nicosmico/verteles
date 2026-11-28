# 01 — Marca, fuentes y tokens

**Tipo:** AFK · **Depende de:** —

## Qué construir

La base visual de la fase 1, sin cambiar comportamiento:

- `tokens.css` con la paleta de `docs/design/guia-visual.md` (pizarra `#1C2832`/`#283845`/`#3A4C5B`, crema `#F6EFE6`, ámbar `#FFA649`), tipografías y zona segura del 5 % (`--safe-x: 96px`, `--safe-y: 54px`).
- Fuentes **Big Shoulders Display 900** e **Inter 400/500/600** como woff2 propios con subconjunto latino (incluye á é í ó ú ñ ü ¿ ¡ ·), en `src/ui/styles/fonts/`, con `@font-face` y `font-display: swap`. Licencias OFL en el repo.
- Ícono del televisor `src/platform/tizen/public/icon.png` (512×512) y favicon web (`public/favicon.svg` + `favicon.png` 32×32), generados desde `docs/design/logo.svg`.

## Criterios de aceptación

- [ ] Las pantallas actuales usan la paleta nueva sin regresiones en los e2e.
- [ ] Las fuentes cargan desde el bundle (ninguna petición a Google Fonts) en web y en el build de Tizen desde `file://`.
- [ ] `npm run size` sigue bajo 60 KiB de JS inicial; el peso total de las fuentes queda anotado en el PR.
- [ ] Ícono y favicon con el logo A.
