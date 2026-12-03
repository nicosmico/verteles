# 06 — Lanzamiento v0.3.0 y prueba en el TV

**Tipo:** HITL · **Depende de:** todos · **Issue:** [#34](https://github.com/nicosmico/verteles/issues/34)

## Qué construir

Publicar `v0.3.0` con el workflow Release, instalarla en el televisor con `npm run tizen:deploy` y medir los criterios de salida de la spec. Los resultados van en `docs/specs/fase-2-resultados.md`.

## Criterios de aceptación

- [x] Release v0.3.0 publicado (web + build de Tizen). (Se saltó: salió dentro de v0.4.x.)
- [x] **HITL** (v0.3.1 con Diagnóstico y prueba del 03-12-2026; ver [resultados](../../specs/fase-2-resultados.md)):
  - el Selector abre en el mismo cuadro en que se suelta OK;
  - recorrerlo con ▼ mantenido da ≥ 50 FPS y ningún cuadro > 100 ms;
  - mantener OK marca un Favorito sin abrir el Selector, y OK al soltar no se siente lento;
  - los números saltan bien;
  - la monoespaciada y el logo VTL se leen bien desde el sillón.
